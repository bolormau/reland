"""Run: python -m pytest backend"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import ask  # noqa: E402
import explain  # noqa: E402
import main  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

client = TestClient(main.app)
PIXEL = {"B2": 0.10, "B3": 0.13, "B4": 0.16, "B8": 0.18, "B11": 0.25, "B12": 0.24,
         "B4_tex": 0.01, "B11_tex": 0.01, "NDVI_tex": 0.01, "elev": 1159, "slope": 2.8}


def test_areas():
    assert client.get("/health").json()["mines"] == 23
    assert len(client.get("/mines").json()) == 23
    assert client.get("/mines/omn-01").json()["area_km2"]["2019"] == 87.68
    assert client.get("/mines/nope").status_code == 404


def test_predict():
    r = client.post("/predict", json=PIXEL)
    assert r.status_code == (200 if main.MODEL is not None else 503)
    if r.status_code == 200:
        assert 0 <= r.json()["probability"] <= 1
    assert client.post("/predict", json={**PIXEL, "B2": 5}).status_code == 422


def test_number_check():
    f = {"талбай": 87.68, "он": {"2019": 90.1, "2026": 101.5}}
    assert explain.check("2019 онд 87,68 км² байсан.", f) == set()
    assert explain.check("Талбай 2026 онд 101.5 км², өсөлт 12.7%.", f) == {12.7}


def test_answer_check():
    src = {"a": {"title": "А", "text": "7.55 км² тэлсэн"}, "b": {"title": "Б", "text": "8.83 км² тэлсэн"}}
    ok = {"answer": "7.55 км² тэлсэн.", "answered": True, "sources": ["a"]}
    assert ask.problem(ok, src, "Хэр тэлсэн бэ?") is None
    assert ask.problem({**ok, "sources": ["b"]}, src, "Хэр тэлсэн бэ?")  # right number, wrong source
    assert ask.problem({**ok, "sources": []}, src, "Хэр тэлсэн бэ?")
    assert ask.problem({**ok, "sources": ["c"]}, src, "Хэр тэлсэн бэ?")
    assert len(ask.sources(main.MINES)) == 23 + 1 + len(ask.KB)


def test_same_questions():
    """The web app and the API each need their own copy of the suggested questions."""
    web = explain.ROOT / "web/public/data/questions.json"
    assert web.read_text(encoding="utf-8") == (explain.ROOT / "data/questions.json").read_text(encoding="utf-8")


def test_law_search():
    import laws
    ids = [c["id"] for c in laws.chunks()]
    assert len(ids) == len(set(ids))
    assert laws.search("Оюу толгой 2019 оноос хойш хэр тэлсэн бэ?") == []  # not about rules: no law parts
    assert not laws.about_rules("Өөрчлөлт хэмжигдээгүй бүсийг шалгах шаардлагагүй юу?")
    assert laws.about_rules("39.7-д юу гэж заасан бэ?") and laws.about_rules("45 дугаар зүйл юу вэ?")
    first = laws.search("Ашигт малтмалын тухай хуулийн 39 дүгээр зүйлд юу гэж заасан бэ?")[0]["id"]
    assert first.startswith("law_minerals:39")
    found = [c["id"] for c in laws.search("Нөхөн сэргээлтийн баталгааны тусгай данс гэж юу вэ?")]
    assert any(i.startswith("order_rehab_guarantee_account") for i in found)


def test_rate_limit():
    import limits
    limits.reset()
    n, window = limits.PER_CALLER[0]
    assert all(limits.allow("a", now=1000 + i) for i in range(n))
    assert not limits.allow("a", now=1000 + n)       # the same caller is stopped
    assert limits.allow("b", now=1000 + n)           # another caller is not
    assert limits.allow("a", now=1000 + window + 1)  # a minute later it works again
    limits.reset()


def test_ask_limited():
    import limits
    limits.reset()
    limits.PER_CALLER, saved = [(1, 60)], limits.PER_CALLER
    try:
        client.post("/ask", json={"question": "Энэ бол шинэ асуулт мөн үү?"})
        r = client.post("/ask", json={"question": "Энэ бол шинэ асуулт мөн үү?"})
        assert r.status_code == 429 and r.headers["retry-after"] == "60"
    finally:
        limits.PER_CALLER = saved
        limits.reset()
