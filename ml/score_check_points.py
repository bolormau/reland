"""Scores both models on the points checked by eye. The six rules are in docs/experiments/checked_points.md and were fixed before the checking.
Usage: python ml/score_check_points.py <check_points folder> <labels.csv> <second person's labels.csv> [last_look.csv]"""
import json
import sys
from pathlib import Path

import numpy as np
import pandas as pd

SURE, AGREE, FOUND_TT, SAMPLES = 0.8, 0.8, 0.5, 2000
MODELS = ["current", "average"]


def load(path):
    d = pd.read_csv(path)
    if not {"n", "answer"} <= set(d) or not d.answer.isin(["mine", "not", "unsure"]).all() or d.n.duplicated().any():
        raise SystemExit(f"{path}: needs one row per point, with n and answer (mine, not, unsure)")
    return d[["n", "answer"]]


def settle(passes, last):
    """The last look replaces the answers where the first person's two passes differed, and nothing else."""
    raw, second = passes
    differ = set(raw.merge(second, on="n", suffixes=("", "_2")).query("answer != answer_2").n)
    if set(last.n) != differ:
        raise SystemExit(f"The last look must hold exactly the {len(differ)} points where the two passes differ.")
    return pd.concat([second[~second.n.isin(differ)], last]).sort_values("n", ignore_index=True)


def rates(d):
    """Weighted shares: right answers, mine points found, false alarms."""
    out = {}
    for m in MODELS:
        said, true, w = d[m] >= 0.5, d.answer == "mine", d.weight
        part = lambda hit, of: float(w[hit & of].sum() / w[of].sum()) if w[of].sum() else float("nan")
        out[m] = {"right": part(said == true, w > 0), "found": part(said, true), "false alarms": part(said, ~true)}
    return pd.DataFrame(out)


def spread(d, seed=1):
    """90% range of (new - current) right answers. Points are drawn again inside each stratum, as they were chosen."""
    rng = np.random.default_rng(seed)
    gain = ((d.average >= 0.5) == (d.answer == "mine")).astype(int) - ((d.current >= 0.5) == (d.answer == "mine")).astype(int)
    total, sums = d.weight.sum(), np.zeros(SAMPLES)
    for _, k in d.groupby("stratum").indices.items():
        g, w = gain.values[k], d.weight.values[k]
        sums += (g * w)[rng.integers(0, len(k), (SAMPLES, len(k)))].sum(1)
    return np.percentile(sums / total, [5, 95])


def judge(key, first, second):
    d = key.merge(first, on="n", how="left")
    missing = int(d.answer.isna().sum())
    if missing:
        raise SystemExit(f"{missing} of {len(key)} points have no answer yet. Finish them first: a half-finished check cannot decide.")
    both = first.merge(second, on="n", suffixes=("", "_2"))
    if set(second.n) != set(key[key.second].n):
        raise SystemExit("The second person must answer exactly the first 30 points.")
    sure2 = both[(both.answer != "unsure") & (both.answer_2 != "unsure")]
    same = float((sure2.answer == sure2.answer_2).mean()) if len(sure2) else 0.0
    ok = d.answer != "unsure"
    group = d.stratum.str.split("/").str[0]
    s = d[ok].copy()
    # A stratum keeps its full weight when some of its points are "not sure".
    s["weight"] = s.weight * s.stratum.map(d.groupby("stratum").weight.sum() / s.groupby("stratum").weight.sum())
    r, tt = rates(s), rates(s[s.aid == "omn-01"])
    lo, hi = spread(s)
    rules = {
        "1 enough sure answers": ok.mean() >= SURE and ok.groupby(group).mean().min() >= 0.5,
        "2 the two people agree": same >= AGREE,
        "3 right more often, range above zero": lo > 0,
        "4 finds at least as much mine land": r.loc["found", "average"] >= r.loc["found", "current"],
        "5 no more false alarms": r.loc["false alarms", "average"] <= r.loc["false alarms", "current"],
        "6 finds half of Tavan Tolgoi": tt.loc["found", "average"] >= FOUND_TT,
    }
    return r, tt, {"sure": float(ok.mean()), "agree": same, "both sure": len(sure2), "gain": float(r.loc["right", "average"] - r.loc["right", "current"]), "range": (lo, hi)}, rules, s


def for_app(r, tt, info, d, sure):
    """The numbers the app shows. Only totals: no point and no answer leaves the check_points folder."""
    rng = np.random.default_rng(1)
    def share(s, m):
        said, true = s[m] >= 0.5, s.answer == "mine"
        return [s.weight[said & true].sum() / s.weight[true].sum(), s.weight[said & true].sum() / s.weight[said].sum()]
    pc = lambda v: round(100 * float(v))
    def both(s):
        strata = list(s.groupby("stratum").indices.values())
        boot = np.array([share(s.iloc[np.concatenate([rng.choice(k, len(k)) for k in strata])], "average") for _ in range(SAMPLES)])
        now, (lo, hi) = share(s, "average"), np.percentile(boot, [5, 95], axis=0)
        return {"found_pct": pc(now[0]), "found_range": [pc(lo[0]), pc(hi[0])], "right_when_mine_pct": pc(now[1]), "right_when_mine_range": [pc(lo[1]), pc(hi[1])]}
    largest = sure.aid.isin(["omn-01", "omn-02", "omn-03"])  # split made after scoring, so it describes and does not decide
    return {"year": 2025, "points": len(d), "sure": len(sure), "agree_pct": pc(info["agree"]), "agree_of": info["both sure"],
            **both(sure), "largest3": both(sure[largest]), "others": both(sure[~largest]),
            "false_alarm_pct": pc(r.loc["false alarms", "average"]), "tavan_found_pct": pc(tt.loc["found", "average"]),
            "before": {"found_pct": pc(r.loc["found", "current"]), "false_alarm_pct": pc(r.loc["false alarms", "current"]), "tavan_found_pct": pc(tt.loc["found", "current"])}}


def main(folder, first, second, last=None):
    answers = load(first)
    if last:
        answers = settle((load(Path(folder) / "labels_first_raw.csv"), answers), load(last))
    r, tt, info, rules, s = judge(pd.read_csv(Path(folder) / "key.csv"), answers, load(second))
    print("All areas (weighted)\n", r.round(3).to_string(), "\n\nTavan Tolgoi\n", tt.round(3).to_string())
    print(f"\nSure answers {info['sure']:.0%}; the two people agree on {info['agree']:.0%} of {info['both sure']} points")
    print(f"New model minus current, right answers: {info['gain']:+.3f} (90% range {info['range'][0]:+.3f} to {info['range'][1]:+.3f})\n")
    for k, v in rules.items():
        print("yes" if v else "NO ", k)
    print("\nRESULT:", "PASS, the new model may go live" if all(rules.values()) else "FAIL, the current model stays")
    root = Path(__file__).resolve().parents[1]
    for out in ("data/checked_points.json", "web/public/data/checked_points.json"):
        (root / out).write_text(json.dumps(for_app(r, tt, info, answers, s), indent=1) + "\n")


if __name__ == "__main__":
    main(*sys.argv[1:])
