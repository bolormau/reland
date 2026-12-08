"""Writes the AI note for every area once and saves it, so the demo needs no live AI call.
Usage, from backend/:  python make_notes.py"""
import json
import time

import explain as ai

mines = json.loads((ai.ROOT / "data/mines.json").read_text(encoding="utf-8"))
for m in sorted(mines, key=lambda m: m["priority_rank"]):
    for wait in (0, 10, 30):
        time.sleep(wait)
        try:
            r = ai.explain(m)
            print(m["id"], "saved before" if r["cached"] else r["model"], "|", r["text"], flush=True)
            break
        except (ai.NotReady, ai.CheckFailed) as e:
            print(m["id"], "failed:", e, flush=True)
