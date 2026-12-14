"""Run: python -m pytest backend"""
import re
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
    ok = {"answer": "Урьдчилсан дүнгээр 7.55 км² тэлсэн.", "answered": True, "sources": ["a"]}
    assert ask.problem(ok, src, "Хэр тэлсэн бэ?") is None
    assert "provisional" in ask.problem({**ok, "answer": "7.55 км² тэлсэн."}, src, "Хэр тэлсэн бэ?")
    assert "16 бүс" in ask.sources(main.MINES)["summary"]["text"]  # 5 unreliable + 11 too small still need a check
    assert ask.problem({**ok, "sources": ["b"]}, src, "Хэр тэлсэн бэ?")  # right number, wrong source
    assert ask.problem({**ok, "sources": []}, src, "Хэр тэлсэн бэ?")
    assert ask.problem({**ok, "sources": ["c"]}, src, "Хэр тэлсэн бэ?")
    assert len(ask.sources(main.MINES)) == 23 + 1 + len(ask.KB)
    law = {"law_minerals:45": {"title": "Ашигт малтмалын тухай хууль, 45 дүгээр зүйл", "text": "нэгээс доошгүй жилийн өмнө мэдэгдэнэ"}}
    named = {"answer": "45 дугаар зүйлд нэгээс доошгүй жилийн өмнө мэдэгдэнэ гэж заасан.", "answered": True, "sources": ["law_minerals:45"]}
    assert ask.problem(named, law, "Уурхайг хаахад?") is None
    assert "article" in ask.problem({**named, "answer": "Нэгээс доошгүй жилийн өмнө мэдэгдэнэ."}, law, "Уурхайг хаахад?")
    order = {"order_x-6": {"title": "Зардлын аргачлал (А-132/112)", "text": "зардлыг нэгтгэнэ"}}
    cost = {"answer": "Зардлыг А-132/112 аргачлалаар тооцно.", "answered": True, "sources": ["order_x-6"]}
    assert ask.problem(cost, order, "Зардал?") is None
    assert "order number" in ask.problem({**cost, "answer": "Зардлыг нэгтгэнэ."}, order, "Зардал?")
    assert ask.problem({**named, "answer": "Эх сурвалжид алга.", "answered": False}, law, "Уурхайг хаахад?") is None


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
    # every law source says which copy it is, and the legal notice names that date
    assert all("байдлаар" in t for t in laws.titles().values())
    assert all("байдлаар" not in c["name"] and "байдлаар" in c["title"] for c in laws.chunks())  # dates shown, not searched
    assert any(c["article"] == "45" for c in laws.search("Уурхайг хаахад тусгай зөвшөөрөл эзэмшигч ямар шаардлага биелүүлэх ёстой вэ?"))
    found = {  # the same question in other words must find the same article
        "Уурхайн хаалтын үед хууль ёсоор юу хийх ёстой вэ?": "law_minerals:45",
        "Компани уурхайгаа хаахын өмнө хуулиар хэзээ мэдэгдэх ёстой вэ?": "law_minerals:45",
        "Нөхөн сэргээлт хийгээгүй бол хэдэн төгрөгөөр торгох вэ?": "law_minerals:39-5",
        "Нөхөн сэргээлт хийгээгүй компанид хуулиар ямар арга хэмжээ авах вэ?": "law_minerals:39-4",
        "Тухайн жилийн нөхөн сэргээлтийг бүрэн хийгээгүй бол хууль ёсоор юу болох вэ?": "law_minerals:39-5",
        "Байгаль орчны менежментийн төлөвлөгөөг хэрэгжүүлээгүй бол хуулийн этгээдийг хэрхэн торгох вэ?": "law_violations_ch7_environment:7.1",
        "Нөхөн сэргээлтийн зардлыг ямар аргачлалаар тооцдог вэ?": "order_rehab_cost_method"}
    for q, part in found.items():
        assert any(re.fullmatch(re.escape(part) + r"(-\d+)?", c["id"]) for c in laws.search(q)), q
    # parts end at a sentence: "3%-5%" is the cost of preparing the project, not of the rehabilitation
    assert all("төсөл боловсруулах зардал" in c["text"] for c in laws.chunks() if "3%-5% байна" in c["text"])
    assert "legalinfo.mn" in laws.notice() and "2026" in laws.notice()
    # old penalties quoted inside orders are never searchable
    assert not any(w in c["text"] for c in laws.chunks() if c["id"].startswith("order_") for w in laws.OUTDATED)
    # nor is the 2015 method's chapter that copies old law clauses: 39.7 comes only from the Minerals Law
    assert not any("заалтаас" in c["text"] for c in laws.chunks() if c["id"].startswith("order_"))
    assert {c["id"].split(":")[0] for c in laws.chunks() if "39.7.Тухайн жилийн" in c["text"]} == {"law_minerals"}
    assert any("MNS 5917:2008" in c["text"] for c in laws.chunks())  # the list of standards after it is kept


def test_example_questions():
    """Every example question on the Ask page is saved, so it answers at once and is not rate limited."""
    import re
    ts = explain.ROOT / "web/lib/ask-questions.ts"
    if ts.exists():
        chips = [q for b in re.findall(r"qs: \[(.*?)\]", ts.read_text(encoding="utf-8"), re.S) for q in re.findall(r'"([^"]+)"', b)]
        assert chips == ask.PREPARED
    assert len(ask.PREPARED) == len(set(ask.PREPARED)) == 17


def test_area_facts():
    m = {a["id"]: a for a in main.MINES}
    assert set(explain.EXPERT) <= set(m)
    assert "шинжээчийн урьдчилсан тэмдэглэл" in explain.facts(m["omn-03"])
    assert "Шинжээчийн" in ask.area_line(m["omn-07"]) and "Шинжээчийн" not in ask.area_line(m["omn-02"])
    p = {"out_points": 200, "ref_points": 100, "out_new_pct": 11.0, "ref_new_pct": 3.0}
    assert "илүү өндөр" in explain.outside_text(p)
    assert "ялгагдахгүй" in explain.outside_text({**p, "out_new_pct": 6.0, "ref_new_pct": 2.0})
    assert "аль нь ч" in explain.outside_text({**p, "out_new_pct": 0.0, "ref_new_pct": 0.0})
    assert explain.outside_text({"in_points": 150}) is None
    t = explain.trend_text({"trend": {"km2_per_year": -0.3, "range": [-0.5, -0.1], "years": list(range(2019, 2027))}})
    assert "буурсан" in t and "тогтвортой багасч" in t
    assert explain.trend_text({"trend": None}) is None


class FakeModels:
    def __init__(self, replies):
        self.replies = list(replies)

    def generate_content(self, **kw):
        return type("R", (), {"text": self.replies.pop(0)})()


def fake_gemini(monkeypatch, tmp_path, replies):
    from google import genai
    models = FakeModels(replies)
    monkeypatch.setattr(genai, "Client", lambda **kw: type("C", (), {"models": models})())
    monkeypatch.setattr(explain, "CACHE", tmp_path / "explanations.json")
    monkeypatch.setattr(explain, "ready", lambda: True)
    monkeypatch.setenv("GEMINI_API_KEY", "test")


def test_explain_parts(monkeypatch, tmp_path):
    import json
    area = next(a for a in main.MINES if a["id"] == "omn-02")
    good = json.dumps({"observed": "Оюу толгой 7.55 км² тэлсэн.", "why": "Урьдчилсан дүн.", "check": "Овоолго, замыг шалгана."})
    bad = json.dumps({"observed": "Оюу толгой 99 км² тэлсэн.", "why": "Урьдчилсан дүн.", "check": "Овоолгыг шалгана."})
    fake_gemini(monkeypatch, tmp_path, [bad, good])
    r = explain.explain(area)
    assert set(r["parts"]) == {"observed", "why", "check"} and r["text"].startswith("Оюу толгой 7.55")
    assert explain.explain(area)["cached"] is True
    expert = json.dumps({"observed": "Шинжээчийн дүгнэлтээр 7.55 км² тэлсэн.", "why": "Урьдчилсан.", "check": "Овоолго."})
    fake_gemini(monkeypatch, tmp_path, [expert, expert, expert])
    r = client.post("/explain/omn-08")  # no expert note for omn-08: crediting an expert is held back
    assert r.status_code == 502 and r.json()["reason"] == "sources"
    fake_gemini(monkeypatch, tmp_path, [bad, bad, bad])
    r = client.post("/explain/omn-04")
    assert r.status_code == 502 and r.json()["reason"] == "numbers"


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
