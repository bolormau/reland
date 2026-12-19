"""Picks 300 of the app's points for checking by eye. The rule is in docs/experiments/checked_points.md.
Usage: python ml/pick_check_points.py <predictions.csv> <area_points_yearly.csv> <out folder>
Predictions come from ml/experiments/embeddings.py. Writes points.csv (safe to show) and key.csv (model answers: do not open before checking)."""
import sys
from pathlib import Path

import numpy as np
import pandas as pd

YEAR, SEED, SECOND = 2025, 20261215, 30
# Where the models are weakest or the area matters most gets more points. "rest" is the other 15 areas together.
SIZE = {"omn-01": 70, "omn-02": 40, "omn-03": 25, "omn-04": 20, "omn-06": 12, "omn-07": 12, "omn-11": 20, "omn-14": 20, "rest": 81}


def split(n, counts):
    """Shares n between strata in proportion to counts, at least 1 each and never more than a stratum holds."""
    counts = {k: v for k, v in counts.items() if v}
    if not counts:
        return {}
    got = {k: 1 for k in counts}
    while sum(got.values()) < min(n, sum(counts.values())):
        k = max((k for k in counts if got[k] < counts[k]), key=lambda k: counts[k] / (got[k] + 0.5))
        got[k] += 1
    return got


def pick(pr):
    rng = np.random.default_rng(SEED)
    p = pr[pr.year == YEAR].copy()
    p["group"] = p.aid.where(p.aid.isin(SIZE), "rest")
    p["differ"] = (p.current >= 0.5) != (p.average >= 0.5)
    out = []
    for g, n in SIZE.items():
        q = p[p.group == g]
        # Half where the two models disagree: only these points can show which model is better. Half where they agree: both may be wrong there.
        a = split(n // 2, q[q.differ].part.value_counts().sort_index().to_dict())
        b = split(n - sum(a.values()), q[~q.differ].part.value_counts().sort_index().to_dict())
        for differ, take in ((True, a), (False, b)):
            for part, k in take.items():
                s = q[(q.differ == differ) & (q.part == part)]
                out.append(s.iloc[rng.choice(len(s), k, replace=False)].assign(weight=len(s) / k, stratum=f"{g}/{part}/{'differ' if differ else 'agree'}"))
    r = pd.concat(out).sample(frac=1, random_state=SEED).reset_index(drop=True)
    r["n"] = np.arange(1, len(r) + 1)
    return r


def main(pred, points, folder):
    pr, pos = pd.read_csv(pred), pd.read_csv(points, usecols=["pid", "lon", "lat"]).drop_duplicates("pid")
    r = pick(pr).merge(pos, on="pid", validate="one_to_one")
    assert len(r) == sum(SIZE.values()) == 300 and r.pid.is_unique
    total = r.weight.sum()
    assert abs(total - (pr.year == YEAR).sum()) < 1, total  # every point of the app is represented
    live = pr[pr.year == YEAR][["pid"]]
    assert r.pid.isin(live.pid).all()
    folder = Path(folder)
    folder.mkdir(parents=True, exist_ok=True)
    r["second"] = r.n <= SECOND  # already in random order, so the first 30 are a fair sample for the second person
    r[["n", "pid", "lon", "lat"]].to_csv(folder / "points.csv", index=False)
    r[["n", "pid", "aid", "part", "stratum", "weight", "second", "current", "average"]].round(4).to_csv(folder / "key.csv", index=False)
    print(r.groupby("stratum").agg(points=("n", "size"), stands_for=("weight", "sum")).to_string())


if __name__ == "__main__":
    main(*sys.argv[1:])
