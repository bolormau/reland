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
MODEL = os.getenv("GEMINI_MODEL", "gemini-flash-latest")

STATUS = {"growth": "талбай тэлсэн", "decline": "талбай багассан", "unclear": "тодорхой өөрчлөлт илрээгүй",
          "too_small": "талбай хэт жижиг тул өөрчлөлтийг хэмжих боломжгүй",
          "unreliable": "загвар энэ бүсэд найдвартай ажиллаагүй тул өөрчлөлтийг нүдээр шалгах шаардлагатай"}

PROMPT = """Чи байгаль орчны улсын байцаагчид туслах шинжээч. Доорх JSON бол нэг уурхайн бүсийн хиймэл дагуулын хэмжилт.
3 өгүүлбэрээр, албан ёсны, ойлгомжтой монгол хэлээр бич:
1) юу ажиглагдсан, 2) яагаад анхаарах эсвэл анхаарахгүй байж болох, 3) газар дээр нь юуг шалгах.
Дүрэм:
- Зөвхөн JSON дахь тоог яг байгаагаар нь ашигла. Шинэ тоо бүү гарга, бүү дугуйл, бүү тооцоол.
- JSON-д байхгүй баримт, компани, хууль, шалтгаан бүү дурд. Хэн нэгнийг зөрчил гаргасан гэж бүү дүгнэ.
- Үр дүн урьдчилсан гэдгийг дурд. Жагсаалт, гарчиг, тэмдэглэгээ бүү ашигла.

JSON:
"""


class NotReady(Exception):
    pass


class CheckFailed(Exception):
    pass


def ready() -> bool:
    return bool(os.getenv("GEMINI_API_KEY"))


def facts(a: dict) -> dict:
    """The only values the AI may see and use."""
    f = {"нэр": a["name"] or f"Бүс {a['id'][-2:]}", "2019 онд зурагласан талбай, км²": a["area_km2"]["2019"]}
    if a.get("change_status"):
        f["өөрчлөлтийн дүгнэлт"] = STATUS[a["change_status"]]
        if a["change_status"] in ("growth", "decline"):
            f["загварын тооцсон талбай, км²"] = a["model_area_km2"]
            f["2019-2026 оны өөрчлөлт, км²"] = a["change_km2"]
        f["ургамлын түвшин, ойролцоох хөндөөгүй газартай харьцуулсан харьцаа"] = a["veg_ratio"]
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

    client = genai.Client(api_key=os.environ["GEMINI_API_KEY"])
    bad: set[float] = set()
    for _ in range(3):
        reply = client.models.generate_content(model=MODEL, contents=PROMPT + json.dumps(f, ensure_ascii=False, indent=1)).text or ""
        bad = check(reply, f)
        if reply.strip() and not bad:
            cache[area["id"]] = {"key": key, "text": reply.strip(), "model": MODEL}
            CACHE.write_text(json.dumps(cache, ensure_ascii=False, indent=1), encoding="utf-8")
            return {"text": reply.strip(), "model": MODEL, "cached": False}
    raise CheckFailed(f"The reply used numbers that are not in the data: {sorted(bad)}")
