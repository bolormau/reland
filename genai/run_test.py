"""Runs the 20 test questions against the live AI and writes the first score.

Usage, from the repo root:  python genai/run_test.py <run name> [questions file, default genai/questions.json]
Automatic score: the expected fact is in the answer, or the AI says it has no data. An answer that fails our own check counts as wrong.
The three criteria that need a person (numbers right, only our data, formal Mongolian) are left empty in the table for the team.
"""
import json
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "backend"))
import ask  # noqa: E402

areas = json.loads((ROOT / "data/mines.json").read_text(encoding="utf-8"))
rows = []
QUESTIONS = Path(sys.argv[2]) if len(sys.argv) > 2 else ROOT / "genai/questions.json"
for q in json.loads(QUESTIONS.read_text(encoding="utf-8")):
    r, error = None, None
    for wait in (4, 20, 40):
        time.sleep(wait)
        try:
            r = ask.ask(q["q"], areas, use_cache=False)
            break
        except ask.CheckFailed as e:
            error = str(e)
            break
        except ask.NotReady as e:
            error = str(e)
    text = r["answer"].replace(",", ".") if r else ""
    if r is None:
        ok = False
    elif q.get("refuse"):
        ok = not r["answered"]
    else:
        ok = all(any(w in text for w in group) for group in q["must"]) and not any(w in text for w in q.get("must_not", []))
    rows.append({**{k: q[k] for k in ("id", "type", "q", "expect")}, "ok": ok, "answer": r["answer"] if r else None, "error": error,
                 "sources": [s["id"] for s in r["sources"]] if r else [], "model": r["model"] if r else None})
    print(q["id"], "OK   " if ok else "WRONG", r["answer"] if r else error, flush=True)

right = sum(r["ok"] for r in rows)
name = sys.argv[1] if len(sys.argv) > 1 else "run"
(ROOT / f"genai/results_{name}.json").write_text(json.dumps({"right": right, "total": len(rows), "rows": rows}, ensure_ascii=False, indent=1), encoding="utf-8")
table = [f"# GenAI тест: {right}/{len(rows)} ({100 * right / len(rows):.0f}%)", "", "Автомат үнэлгээ. Сүүлийн гурван баганыг хүн шалгаж бөглөнө (1 = тийм, 0 = үгүй).", "",
         "| № | Асуулт | Хүлээгдэх хариулт | AI-ийн хариулт | Автомат | Тоо зөв | Зөвхөн манай өгөгдөл | Албан хэллэг |", "|---|---|---|---|---|---|---|---|"]
table += [f"| {r['id']} | {r['q']} | {r['expect']} | {r['answer'] or r['error']} | {'✓' if r['ok'] else '✗'} | | | |" for r in rows]
(ROOT / f"genai/results_{name}.md").write_text("\n".join(table) + "\n", encoding="utf-8")
print(f"{right}/{len(rows)}")
