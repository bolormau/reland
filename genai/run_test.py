"""Runs the 20 test questions against the live AI and writes the first score.

Usage, from the repo root:  python genai/run_test.py <run name> [questions file, default genai/questions.json] [--repeat N]
With --repeat N (default 1) every question is asked N times. The AI is not deterministic, so the score is reported as the
mean and the lowest and highest of the N runs; a question counts as stable only if it is right in every run.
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
args = [a for a in sys.argv[1:] if not a.startswith("--repeat")]
REPEAT = int(next((a.split("=")[1] for a in sys.argv[1:] if a.startswith("--repeat=")), 1))
QUESTIONS = Path(args[1]) if len(args) > 1 else ROOT / "genai/questions.json"
rows = []
for run, q in [(r, q) for r in range(1, REPEAT + 1) for q in json.loads(QUESTIONS.read_text(encoding="utf-8"))]:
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
        low = text.lower()  # a capital letter at the start of a sentence is not a different answer
        ok = all(any(w.lower() in low for w in group) for group in q["must"]) and not any(w.lower() in low for w in q.get("must_not", []))
    rows.append({**{k: q[k] for k in ("id", "type", "q", "expect")}, "run": run, "ok": ok, "answer": r["answer"] if r else None, "error": error,
                 "sources": [s["id"] for s in r["sources"]] if r else [], "model": r["model"] if r else None})
    print(f"run {run}", q["id"], "OK   " if ok else "WRONG", r["answer"] if r else error, flush=True)

n = len(rows) // REPEAT
scores = [sum(r["ok"] for r in rows if r["run"] == k) for k in range(1, REPEAT + 1)]
stable = sum(all(r["ok"] for r in rows if r["id"] == i) for i in dict.fromkeys(r["id"] for r in rows))
right = round(sum(scores) / REPEAT, 1)
summary = f"{right}/{n} mean" + (f", lowest {min(scores)}, highest {max(scores)}, right in all {REPEAT} runs: {stable}/{n}" if REPEAT > 1 else "")
name = args[0] if args else "run"
(ROOT / f"genai/results_{name}.json").write_text(json.dumps({"right": right, "total": n, "runs": REPEAT, "scores": scores, "stable": stable, "rows": rows},
                                                           ensure_ascii=False, indent=1), encoding="utf-8")
table = [f"# GenAI тест: {summary}", "", "Автомат үнэлгээ. Сүүлийн гурван баганыг хүн шалгаж бөглөнө (1 = тийм, 0 = үгүй).", "",
         "| № | Давталт | Асуулт | Хүлээгдэх хариулт | AI-ийн хариулт | Автомат | Тоо зөв | Зөвхөн манай өгөгдөл | Албан хэллэг |", "|---|---|---|---|---|---|---|---|---|"]
table += [f"| {r['id']} | {r['run']} | {r['q']} | {r['expect']} | {r['answer'] or r['error']} | {'✓' if r['ok'] else '✗'} | | | |" for r in rows]
(ROOT / f"genai/results_{name}.md").write_text("\n".join(table) + "\n", encoding="utf-8")
print(summary)
