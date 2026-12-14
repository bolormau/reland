"""Experiment E: does Sentinel-1 radar help to find mines?
The setups, the areas and the pass rule are written in docs/experiments/radar.md and were fixed before this data was fetched.
Usage: python ml/experiments/radar.py <v3_train.csv> <area_points_yearly.csv> <radar_points.csv> [out.csv]"""
import json
import sys
from pathlib import Path

import numpy as np
import pandas as pd

sys.path.insert(0, str(Path(__file__).resolve().parent))
import embeddings as d  # noqa: E402  the same areas, limits, forest and scoring as experiment D

R = ["VV", "VH", "VV_VH", "VV_std", "VV_tex"]
SETUPS = ["current", "radar", "average"]
MIN_COVER = 0.9


def join(v3, a, radar):
    """Only points with radar are compared, so every setup is judged on exactly the same points."""
    tr = v3.merge(radar.loc[radar.set == "train", ["pid"] + R], on="pid", validate="one_to_one").dropna(subset=d.F + R)
    ar = a.merge(radar.loc[radar.set == "area", ["pid", "year"] + R], on=["pid", "year"], validate="one_to_one").dropna(subset=d.F + R)
    cover = {"train": len(tr) / len(v3), **(ar.groupby("aid").size() / a.groupby("aid").size()).fillna(0).to_dict()}
    low = {k: round(v, 2) for k, v in cover.items() if v < MIN_COVER}
    if low:
        raise SystemExit(f"Too many points without radar, the test would not be fair: {low}")
    return tr, ar


def predict(v3, a):
    out = []
    for aid, p in a.groupby("aid"):
        dy, dx = d.BUFFER_KM / 111, d.BUFFER_KM / (111 * np.cos(np.radians(p.lat.mean())))
        near = v3.lon.between(p.lon.min() - dx, p.lon.max() + dx) & v3.lat.between(p.lat.min() - dy, p.lat.max() + dy)
        tr = v3[~near & ~v3.group.isin(v3.loc[near & (v3.source != "far"), "group"])]
        cur = d.forest(tr, d.F).predict_proba(p[d.F])[:, 1]
        rad = d.forest(tr, d.F + R).predict_proba(p[d.F + R])[:, 1]
        out.append(p[["aid", "part", "pid", "year"]].assign(current=cur, radar=rad, average=(cur + rad) / 2))
    return pd.concat(out, ignore_index=True)


def main(v3_path, yearly_path, radar_path, out=None):
    v3, a = join(pd.read_csv(v3_path), pd.read_csv(yearly_path), pd.read_csv(radar_path))
    d.SETUPS = SETUPS
    last = int(a.year.max())
    print("Years:", sorted(a.year.unique().tolist()), "| training points:", len(v3), "| rows:", len(a))
    assert a.aid.nunique() == 23 and {2019, 2026} <= set(a.year)
    km2 = {m["id"]: m["area_km2"]["2019"] for m in json.loads((d.ROOT / "data/mines.json").read_text())}
    pr = predict(v3, a)
    found, table, res = d.judge(d.score(pr, last), km2)
    print("\nFound 2019, by area\n", found[SETUPS].round(2).to_string(), "\n\n", table.round(3).to_string())
    for s, rules in res.items():
        print(f"\n{s}: {'PASS' if all(rules.values()) else 'FAIL'}")
        for k, v in rules.items():
            print("  ", "yes" if v else "NO ", k)
    if out:
        pr.round(4).to_csv(out, index=False)


if __name__ == "__main__":
    main(*sys.argv[1:])
