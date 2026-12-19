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
         "B4_tex": 0.01, "B11_tex": 0.01, "NDVI_tex": 0.01, "elev": 1159, "slope": 2.8, "emb": [10, -20] * 32}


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
    for emb in (None, [1] * 63, [1] * 65, [200] * 64, [0.5] * 64):  # missing, too short, too long, out of range, not whole numbers
        assert client.post("/predict", json={**PIXEL, "emb": emb}).status_code == 422


def test_predict_is_the_average():
    """A real point: the API gives the mean of both forests, and the stored bytes are Google's own values."""
    import json
    import pandas as pd
    points = explain.ROOT / "web/public/data/points"
    if main.MODEL is None or not points.exists():
        return
    d = json.loads((points / "omn-02.json").read_text())
    raw = (points / "omn-02.emb.bin").read_bytes()
    assert len(raw) == len(d["points"]) * len(d["years"]) * 64
    i, y = 7, len(d["years"]) - 1
    at = (i * len(d["years"]) + y) * 64
    emb = [b - 256 if b > 127 else b for b in raw[at:at + 64]]
    v = dict(zip(d["inputs"], d["points"][i]["v"][y]))
    got = client.post("/predict", json={**v, "emb": emb}).json()["probability"]
    f = main.INFO["features"]
    v |= {"NDVI": (v["B8"] - v["B4"]) / (v["B8"] + v["B4"]), "NDWI": (v["B3"] - v["B8"]) / (v["B3"] + v["B8"]),
          "BSI": ((v["B11"] + v["B4"]) - (v["B8"] + v["B2"])) / ((v["B11"] + v["B4"]) + (v["B8"] + v["B2"]))}
    v |= {f"A{n:02d}": (1 if q >= 0 else -1) * (q / 127.5) ** 2 for n, q in enumerate(emb)}
    each = [m.predict_proba(pd.DataFrame([v])[c])[0, 1] for m, c in zip(main.MODEL, (f, f + main.INFO["emb_features"]))]
    assert abs(got - sum(each) / 2) < 1e-4


def test_years_match_the_data():
    """The years named in the AI facts are the years that were measured."""
    years = [int(y) for y in main.MINES[0]["reference_false_alarm"]]
    assert (explain.FIRST, explain.LAST) == (min(years), max(years)) and explain.MID in years


def test_no_recovered_points_is_said_plainly():
    """"0% possibly restored" once became "this suggests restoration" in an AI answer."""
    a = next(m for m in main.MINES if m["id"] == "omn-02")
    none, some = ({**a, "point_change": {**a["point_change"], "in_back_pct": v}} for v in (0.0, 2.0))
    for text in (ask.area_line, lambda m: str(explain.facts(m))):
        assert "цэг илрээгүй" in text(none) and not re.search(r"(?<!\d)0\.0%", text(none))
        assert "2.0% нь" in text(some) and "цэг илрээгүй" not in text(some)


def test_foreign_words():
    assert explain.foreign("хамгийн lớn 3 уурхайд") == "lớn"
    assert explain.foreign("Өмнөговийн Random Forest загвар, Sentinel-2, Ömnögovi, А-132/112, км²") is None
    src = {"a": {"title": "А", "text": "3 уурхай"}}
    assert "foreign" in ask.problem({"answer": "Хамгийн lớn 3 уурхай.", "answered": True, "sources": ["a"]}, src, "Аль нь?")
    for saved in ("answers.json", "explanations.json"):
        assert explain.foreign((explain.ROOT / "data" / saved).read_text(encoding="utf-8")) is None, saved


def test_checked_numbers_match():
    """The knowledge base repeats the checked points and the model scores. They must be the current ones."""
    import json
    c = json.loads((explain.ROOT / "data/checked_points.json").read_text())
    said = explain.numbers(ask.KB["checked"]["text"])
    assert {float(v) for v in (c["points"], c["sure"], c["found_pct"], c["largest3"]["found_pct"], c["others"]["found_pct"], c["largest3"]["right_when_mine_pct"], c["others"]["right_when_mine_pct"])} <= said
    s = main.INFO["scores"]
    assert {round(s["site_f1"], 3), round(100 * s["far_false_alarm"], 1)} <= explain.numbers(ask.KB["model"]["text"])
    web = explain.ROOT / "web/public/data/checked_points.json"
    assert not web.exists() or json.loads(web.read_text()) == c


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
    t = explain.trend_text({"trend": {"km2_per_year": -0.3, "range": [-0.5, -0.1], "years": list(range(2019, 2026))}})
    assert "буурсан" in t and "тогтвортой багасч" in t
    assert explain.trend_text({"trend": None}) is None


def test_size_check():
    """Area 04 grew, but the checked points do not support its km²: the AI and the Ask page must say so, other areas must not."""
    m = {a["id"]: a for a in main.MINES}
    flagged = [a["id"] for a in main.MINES if a.get("size_check")]
    assert flagged == ["omn-04"] and m["omn-04"]["change_status"] == "growth"
    s = explain.facts(m["omn-04"])["АНХААР, хэмжээний эргэлзээ"]
    assert "2.9" in s and "14.9" in s and "газар дээр" in s
    assert "хэмжээний эргэлзээ" in ask.area_line(m["omn-04"])
    assert all("АНХААР, хэмжээний эргэлзээ" not in explain.facts(a) for a in main.MINES if a["id"] != "omn-04")
    assert all("хэмжээний эргэлзээ" not in ask.area_line(a) for a in main.MINES if a["id"] != "omn-04")
    assert explain.size_text({"size_check": None}) is None
    assert explain.size_text({"size_check": m["omn-04"]["size_check"], "model_area_km2": None}) is None


def test_saved_answers_are_current(monkeypatch):
    """Every area note and every example question is answered from the saved files, with no live AI call.
    If an area's facts change, the saved text no longer matches and must be made again."""
    monkeypatch.setattr(explain, "ready", lambda: False)
    monkeypatch.setattr(ask, "ready", lambda: False)
    for a in main.MINES:
        if a.get("change_status"):
            assert explain.explain(a)["cached"], a["id"]
    for q in ask.PREPARED:
        assert ask.ask(q, main.MINES)["cached"], q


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
    grew = f"{area['change_km2']}"
    good = json.dumps({"observed": f"Оюу толгой {grew} км² тэлсэн.", "why": "Урьдчилсан дүн.", "check": "Овоолго, замыг шалгана."})
    bad = json.dumps({"observed": "Оюу толгой 99 км² тэлсэн.", "why": "Урьдчилсан дүн.", "check": "Овоолгыг шалгана."})
    fake_gemini(monkeypatch, tmp_path, [bad, good])
    r = explain.explain(area)
    assert set(r["parts"]) == {"observed", "why", "check"} and r["text"].startswith(f"Оюу толгой {grew}")
    assert explain.explain(area)["cached"] is True
    expert = json.dumps({"observed": "Шинжээчийн дүгнэлтээр талбай өөрчлөгдсөн.", "why": "Урьдчилсан.", "check": "Овоолго."})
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
