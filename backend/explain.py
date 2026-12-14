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

STATUS = {"growth": "талбай тэлсэн", "decline": "талбай багассан", "unclear": "тодорхой өөрчлөлт илрээгүй",
          "too_small": "талбай хэт жижиг тул өөрчлөлтийг хэмжих боломжгүй",
          "unreliable": "загвар энэ бүсэд найдвартай ажиллаагүй тул өөрчлөлтийг автоматаар хэмжээгүй, зургаас болон газар дээр нь шалгах шаардлагатай"}

PROMPT = """Чи байгаль орчны улсын байцаагчид туслах шинжээч. Доорх JSON бол нэг уурхайн бүсийн хиймэл дагуулын хэмжилт.
3 богино өгүүлбэрээр, албан ёсны, ойлгомжтой монгол хэлээр бич. Өгүүлбэр бүр 20 үгээс хэтрэхгүй, дүгнэлтийг JSON-д байгаагаар нь хэл:
1) юу ажиглагдсан, 2) үүнийг яагаад нягтлах хэрэгтэй, 3) газар дээр нь юуг шалгах.
Дүрэм:
- Хэмжилт өнгөрсөн хугацаанд хийгдсэн. Ирээдүйг бүү таамагла.
- Зөвхөн JSON дахь тоог яг байгаагаар нь ашигла. Шинэ тоо бүү гарга, бүү дугуйл, бүү тооцоол.
- JSON-д байхгүй баримт, компани, хууль, шалтгаан бүү дурд. Хэн нэгнийг зөрчил гаргасан гэж бүү дүгнэ.
- Өөрчлөлтийг хэмжиж чадаагүй нь шалгах шаардлагагүй гэсэн үг биш. Анхаарах шаардлагагүй гэж бүү бич.
- Үр дүн урьдчилсан гэдгийг дурд. Жагсаалт, гарчиг, тэмдэглэгээ бүү ашигла.

JSON:
"""


class NotReady(Exception):
    pass


class CheckFailed(Exception):
    pass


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
    """The 8-year trend in words. The verdict (steady growth, steady decline, no clear trend) is made here in code."""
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
        f["2019-2026 оны талбайн өөрчлөлт"] = f"{abs(a['change_km2'])} км² {'тэлсэн' if status == 'growth' else 'багассан'}"
    else:
        f["2019 онд зурагласан талбай"] = f"{a['area_km2']['2019']} км²"
        if status:
            f["өөрчлөлтийн дүгнэлт"] = STATUS[status]
    if t := trend_text(a):
        f["2019-2026 оны жил бүрийн хэмжилтийн хандлага"] = t
    if p := a.get("point_change"):
        f["2019 оны хил доторх газар"] = f"цэгийн {p['in_stay_pct']}% нь хөндөгдсөн хэвээр, {p['in_back_pct']}% нь сэргэсэн байж болзошгүй (газар дээр нь батлах шаардлагатай)"
    return f


def numbers(text: str) -> set[float]:
    text = re.sub(r"(?<=\d),(?=\d)", ".", text.replace("−", "-"))
    return {abs(float(n)) for n in re.findall(r"\d+(?:\.\d+)?", text)}


def check(reply: str, f: dict) -> set[float]:
    """Numbers in the reply that are not in the facts."""
    return numbers(reply) - numbers(json.dumps(f, ensure_ascii=False).replace(",", " ; "))


def explain(area: dict) -> dict:
    f = facts(area)
    key = hashlib.sha256((PROMPT + json.dumps(f, ensure_ascii=False, sort_keys=True)).encode()).hexdigest()[:16]
    cache = json.loads(CACHE.read_text(encoding="utf-8")) if CACHE.exists() else {}
    if cache.get(area["id"], {}).get("key") == key:
        return {"text": cache[area["id"]]["text"], "model": cache[area["id"]]["model"], "cached": True}
    if not ready():
        raise NotReady("GEMINI_API_KEY is not set")
    from google import genai
    from google.genai.errors import APIError

    client = genai.Client(api_key=os.environ["GEMINI_API_KEY"], http_options={"timeout": 30_000})
    bad: set[float] = set()
    for _ in range(3):
        reply, error = "", None
        for model in MODELS:
            try:
                reply = client.models.generate_content(model=model, contents=PROMPT + json.dumps(f, ensure_ascii=False, indent=1)).text or ""
                break
            except (APIError, *network_errors()) as e:
                error = e
        else:
            raise NotReady(f"Gemini is not available: {getattr(error, 'code', type(error).__name__)}")
        bad = check(reply, f)
        if reply.strip() and not bad:
            cache[area["id"]] = {"key": key, "text": reply.strip(), "model": model}
            save(CACHE, cache)
            return {"text": reply.strip(), "model": model, "cached": False}
    raise CheckFailed(f"The reply used numbers that are not in the data: {sorted(bad)}")
