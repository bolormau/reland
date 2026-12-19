"""AI explanation of one area in Mongolian (Gemini), with a number check and a cache.

1. Only the area's measured values are sent, as JSON.
2. Every number in the reply must match a number in that JSON. If not, we ask again, and after 3 tries we show nothing.
3. A reply that passes is saved in data/explanations.json, so each area needs one call only.
"""
import hashlib
import json
import os
import re
from pathlib import Path

from dotenv import load_dotenv

ROOT = Path(__file__).resolve().parents[1]
CACHE = ROOT / "data" / "explanations.json"
load_dotenv(ROOT / ".env")
# If the first model is busy, the next one is used.
MODELS = os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite,gemini-3.1-flash-lite,gemini-3.8-flash").split(",")

FIRST, MID, LAST = 2019, 2023, 2025  # the years that ml/build_changes.py compares
STATUS = {"growth": "талбай тэлсэн", "decline": "талбай багассан", "unclear": "тодорхой өөрчлөлт илрээгүй",
          "too_small": "талбай хэт жижиг тул өөрчлөлтийг хэмжих боломжгүй",
          "unreliable": "загвар энэ бүсэд найдвартай ажиллаагүй тул өөрчлөлтийг автоматаар хэмжээгүй, зургаас болон газар дээр нь шалгах шаардлагатай"}

PROMPT = """Чи байгаль орчны улсын байцаагчид тусалдаг ReLand систем. Доорх JSON бол нэг уурхайн бүсийн хиймэл дагуулын хэмжилт.
Албан ёсны, ойлгомжтой монгол хэлээр нийт 4-5 өгүүлбэр бичээд гурван хэсэгт хуваа:
- observed: юу ажиглагдсан (1-2 өгүүлбэр);
- why: үүнийг яагаад нягтлах хэрэгтэй (1 өгүүлбэр);
- check: газар дээр нь юуг шалгах (1-2 өгүүлбэр). Овоолго, зам, ил уурхайн ухаш, 2019 оны хилтэй зөрүү зэрэг шалгах зүйлийг тодорхой нэрлэ.
Өгүүлбэр бүр 25 үгээс хэтрэхгүй. Дүгнэлтийг JSON-д байгаагаар нь хэл.
Дүрэм:
- Хэмжилт өнгөрсөн хугацаанд хийгдсэн. Ирээдүйг бүү таамагла.
- Зөвхөн JSON дахь тоог яг байгаагаар нь ашигла. Шинэ тоо бүү гарга, бүү дугуйл, бүү тооцоол.
- JSON-д байхгүй баримт, компани, хууль, шалтгаан бүү дурд. Хэн нэгнийг зөрчил гаргасан гэж бүү дүгнэ.
- JSON-д «шинжээчийн урьдчилсан тэмдэглэл» байвал түүнийг дурд, урьдчилсан гэдгийг хэл. Байхгүй бол «шинжээч» гэдэг үгийг огт бүү хэрэглэ:
  бусад бүх тоо бол хиймэл дагуулын хэмжилт, шинжээчийн дүгнэлт биш.
- Өөрчлөлтийг хэмжиж чадаагүй нь шалгах шаардлагагүй гэсэн үг биш. Анхаарах шаардлагагүй гэж бүү бич.
- Үр дүн урьдчилсан гэдгийг дурд. Жагсаалт, гарчиг, тэмдэглэгээ бүү ашигла.

JSON:
"""
PARTS = ("observed", "why", "check")
SCHEMA = {"type": "object", "properties": {k: {"type": "string"} for k in PARTS}, "required": list(PARTS)}
EXPERT = json.loads((ROOT / "data" / "expert" / "area_notes.json").read_text(encoding="utf-8"))["notes"]


class NotReady(Exception):
    pass


class CheckFailed(Exception):
    """An AI reply that may not be shown. reason: "numbers", "sources" or "empty", for the web to explain why."""

    def __init__(self, message: str, reason: str = "empty"):
        super().__init__(message)
        self.reason = reason


def save(path: Path, data: dict) -> None:
    try:
        path.write_text(json.dumps(data, ensure_ascii=False, indent=1), encoding="utf-8")
    except OSError:
        pass  # a server may not allow writing; the answer is still shown


def network_errors() -> tuple:
    """Connection errors from Gemini. Newer google-genai versions send requests with httpx2, not httpx."""
    import httpx
    try:
        import httpx2
        return httpx.HTTPError, httpx2.HTTPError
    except ImportError:
        return (httpx.HTTPError,)


def ready() -> bool:
    return bool(os.getenv("GEMINI_API_KEY"))


def trend_text(a: dict) -> str | None:
    """The trend over all measured years in words. The verdict (steady growth, steady decline, no clear trend) is made here in code."""
    t = a.get("trend")
    if not t:
        return None
    lo, hi = t["range"]
    verdict = "тогтвортой тэлж байна" if lo > 0 else "тогтвортой багасч байна" if hi < 0 else "тодорхой хандлагагүй"
    return (f"{len(t['years'])} жилийн хэмжилтээр жилд дунджаар {abs(t['km2_per_year']):.2f} км² "
            f"{'нэмэгдсэн' if t['km2_per_year'] >= 0 else 'буурсан'} (90%-ийн хязгаар: доод {lo:.2f}, дээд {hi:.2f}): {verdict}")


def facts(a: dict) -> dict:
    """The only values the AI may see and use. The conclusions are made here in code, and the AI only words them.
    The mapped 2019 area and the model's area are never sent together: they are measured differently,
    and in a test the AI compared them and described a growth that was too large."""
    f = {"нэр": a["name"] or f"Бүс {a['id'][-2:]}"}
    status = a.get("change_status")
    if status in ("growth", "decline"):
        f[f"{FIRST}-{LAST} оны талбайн өөрчлөлт"] = f"{abs(a['change_km2'])} км² {'тэлсэн' if status == 'growth' else 'багассан'}"
    else:
        f["2019 онд зурагласан талбай"] = f"{a['area_km2']['2019']} км²"
        if status:
            f["өөрчлөлтийн дүгнэлт"] = STATUS[status]
    if s := size_text(a):
        f["АНХААР, хэмжээний эргэлзээ"] = s
    if t := trend_text(a):
        f[f"{FIRST}-{LAST} оны жил бүрийн хэмжилтийн хандлага"] = t
    if p := a.get("point_change"):
        if (o := outside_text(p)):
            f["2019 оны хилийн гаднах 1 км доторх шинэ хөндөлт"] = o
        f["2019 оны хил доторх газар"] = f"цэгийн {p['in_stay_pct']}% нь хөндөгдсөн хэвээр, " + (f"{p['in_back_pct']}% нь сэргэсэн байж болзошгүй (газар дээр нь батлах шаардлагатай)"
                                       if p["in_back_pct"] else "сэргэсэн байж болзошгүй цэг илрээгүй")
    if note := EXPERT.get(a["id"]):
        f["шинжээчийн урьдчилсан тэмдэглэл"] = note["mn"]
    return f


def size_text(a: dict) -> str | None:
    """The growth is visible, but the checked points do not support its km². Said in code, so the AI cannot drop or soften it."""
    s = a.get("size_check")
    if not s or not a.get("model_area_km2"):
        return None
    lo, hi = s["by_eye_range_km2"]
    return (f"тэлсэн нь зурагт харагдаж байгаа ч тэлэлтийн км² хэт их гарсан байж болзошгүй: AI {LAST} онд уурхайг {a['model_area_km2'][str(LAST)]} км² гэж тооцсон, "
            f"харин энэ бүсийн {s['points']} цэгийг нүдээр шалгахад {s['by_eye_km2']} км² орчим (90%: {lo}–{hi}) гарсан. Тэлэлтийн хэмжээг газар дээр нь хэмжиж батална")


def outside_text(p: dict) -> str | None:
    """New disturbance just outside the 2019 border, against the false-alarm rate in undisturbed land 2-5 km away.
    "Higher" only when a one-sided Fisher test on the point counts gives p < 0.05: 200 and 100 points are few."""
    if not all(k in p for k in ("out_points", "out_new_pct", "ref_new_pct")):
        return None
    from scipy.stats import fisher_exact

    n_out, n_ref = p["out_points"], p.get("ref_points", 100)
    new_out, new_ref = round(n_out * p["out_new_pct"] / 100), round(n_ref * p["ref_new_pct"] / 100)
    pval = fisher_exact([[new_out, n_out - new_out], [new_ref, n_ref - new_ref]], alternative="greater")[1]
    if new_out == 0:
        return f"хилийн гаднах {n_out} цэгийн аль нь ч {FIRST}-{LAST} онд шинээр уурхай болоогүй"
    verdict = ("хуурамч дохионы түвшнээс илүү өндөр, хилийн гадна шинэ хөндөлт гарсныг харуулна" if pval < 0.05 else
               "зөвхөн эдгээр цэгээр харвал хуурамч дохионы түвшнээс ялгагдахгүй (нийт талбайн өөрчлөлтийн дүгнэлтийг өөрчлөхгүй)")
    return (f"хилийн гаднах {n_out} цэгийн {new_out} нь ({p['out_new_pct']}%) {FIRST} онд уурхай биш байсан бол {LAST} онд уурхай гэж гарсан; "
            f"хөндөгдөөгүй лавлах газарт энэ нь {p['ref_new_pct']}%: {verdict}")


def numbers(text: str) -> set[float]:
    text = re.sub(r"(?<=\d),(?=\d)", ".", text.replace("−", "-"))
    return {abs(float(n)) for n in re.findall(r"\d+(?:\.\d+)?", text)}


def foreign(text: str) -> str | None:
    """A word with letters that Mongolian and plain English do not use. Gemini once put a Vietnamese word in an answer."""
    strange = lambda w: any(c.isalpha() and not re.match("[A-Za-zА-Яа-яЁёӨөҮү]", c) for c in w)  # "²" in км² is not a letter
    return next((w for w in re.findall(r"\w+", text) if strange(w) and not w.startswith("Ömnögovi")), None)


def check(reply: str, f: dict) -> set[float]:
    """Numbers in the reply that are not in the facts."""
    return numbers(reply) - numbers(json.dumps(f, ensure_ascii=False).replace(",", " ; "))


def explain(area: dict) -> dict:
    """{text, parts: {observed, why, check}, model, cached}. text is the parts joined, for older clients."""
    f = facts(area)
    key = hashlib.sha256((PROMPT + json.dumps(f, ensure_ascii=False, sort_keys=True)).encode()).hexdigest()[:16]
    cache = json.loads(CACHE.read_text(encoding="utf-8")) if CACHE.exists() else {}
    if (c := cache.get(area["id"], {})).get("key") == key and "parts" in c:
        return {"text": c["text"], "parts": c["parts"], "model": c["model"], "cached": True}
    if not ready():
        raise NotReady("GEMINI_API_KEY is not set")
    from google import genai
    from google.genai.errors import APIError

    client = genai.Client(api_key=os.environ["GEMINI_API_KEY"], http_options={"timeout": 30_000})
    config = {"temperature": 0, "response_mime_type": "application/json", "response_schema": SCHEMA}
    why, reason = "", "empty"
    for _ in range(3):
        raw, error = "", None
        for model in MODELS:
            try:
                raw = client.models.generate_content(model=model, contents=PROMPT + json.dumps(f, ensure_ascii=False, indent=1),
                                                     config=config).text or ""
                break
            except (APIError, *network_errors()) as e:
                error = e
        else:
            raise NotReady(f"Gemini is not available: {getattr(error, 'code', type(error).__name__)}")
        try:
            parts = {k: " ".join(str(json.loads(raw)[k]).split()) for k in PARTS}
        except (ValueError, KeyError, TypeError):
            why, reason = "not valid JSON", "empty"
            continue
        if not all(parts.values()):
            why, reason = "a part is empty", "empty"
            continue
        text = " ".join(parts[k] for k in PARTS)
        if "шинжээч" in text.lower() and "шинжээчийн урьдчилсан тэмдэглэл" not in f:
            why, reason = "credits an expert, but this area has no expert note", "sources"
            continue
        if word := foreign(text):
            why, reason = f"a foreign word: {word}", "empty"
            continue
        if bad := check(text, f):
            why, reason = f"numbers that are not in the data: {sorted(bad)}", "numbers"
            continue
        cache[area["id"]] = {"key": key, "text": text, "parts": parts, "model": model}
        save(CACHE, cache)
        return {"text": text, "parts": parts, "model": model, "cached": False}
    raise CheckFailed(f"The reply did not pass the check: {why}", reason)
