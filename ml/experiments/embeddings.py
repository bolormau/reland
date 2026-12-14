"""Experiment D: do Google's satellite embeddings find the mines the current model misses?
The setups, the areas and the pass rule are written in docs/experiments/embeddings.md and were fixed before this data was fetched.
Usage: python ml/experiments/embeddings.py <v3_train.csv> <area_points_yearly.csv> <area_embeddings.csv> [out.csv]"""
import json
import sys
from pathlib import Path

import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestClassifier

ROOT = Path(__file__).resolve().parents[2]
F = ["B2", "B3", "B4", "B8", "B11", "B12", "NDVI", "NDWI", "BSI", "B4_tex", "B11_tex", "NDVI_tex"]
E = [f"A{i:02d}" for i in range(64)]
SETUPS = ["current", "embeddings", "average"]
DOUBTFUL = ["omn-06", "omn-07"]  # expert review, 12/08: no clear pit, so their labels cannot judge a model
MIN_KM2, MIN_FOUND, CUTOFF, BUFFER_KM = 0.5, 0.5, 0.5, 20


def check_match(v3, emb):
    """The 24 check points must have the same 2019 embedding as in the training file."""
    c = emb[(emb.aid == "check") & (emb.year == 2019)]
    assert len(c) >= 20, f"only {len(c)} check points"
    sims = []
    for r in c.itertuples():
        t = v3.loc[((v3.lon - r.lon).abs() + (v3.lat - r.lat).abs()).idxmin(), E].values.astype(float)
        u = np.array([getattr(r, b) for b in E], float)
        sims.append(t @ u / np.linalg.norm(t) / np.linalg.norm(u))
    assert np.median(sims) > 0.99, f"embeddings do not match the training file: median similarity {np.median(sims):.3f}"
    return float(np.median(sims))


def forest(tr, cols):
    return RandomForestClassifier(300, min_samples_leaf=5, class_weight="balanced", n_jobs=-1, random_state=42).fit(tr[cols], tr.label)


def predict(v3, a):
    """Every area is judged by models trained without its sites and without any point within about 20 km."""
    out = []
    for aid, p in a.groupby("aid"):
        dy, dx = BUFFER_KM / 111, BUFFER_KM / (111 * np.cos(np.radians(p.lat.mean())))
        near = v3.lon.between(p.lon.min() - dx, p.lon.max() + dx) & v3.lat.between(p.lat.min() - dy, p.lat.max() + dy)
        tr = v3[~near & ~v3.group.isin(v3.loc[near & (v3.source != "far"), "group"])]
        cur = forest(tr, F).predict_proba(p[F])[:, 1]
        emb = forest(tr, F + E).predict_proba(p[F + E])[:, 1]
        out.append(p[["aid", "part", "pid", "year"]].assign(current=cur, embeddings=emb, average=(cur + emb) / 2))
    return pd.concat(out, ignore_index=True)


def score(pr, last):
    rows = []
    for aid, g in pr.groupby("aid"):
        for s in SETUPS:
            m = g.assign(m=g[s] >= CUTOFF)
            ref = m[m.part == "ref"].pivot(index="pid", columns="year", values="m")
            two = ref[[2019, last]].dropna()
            rows.append({"aid": aid, "setup": s, "found_2019": m[(m.part == "in") & (m.year == 2019)].m.mean(),
                         "ref_fa": m[m.part == "ref"].m.mean(), "ref_flip": (two[2019] != two[last]).mean()})
    return pd.DataFrame(rows)


def judge(r, km2):
    big = [a for a in km2 if km2[a] >= MIN_KM2 and a not in DOUBTFUL]
    small = [a for a in km2 if km2[a] < MIN_KM2]
    t = {c: r.pivot(index="aid", columns="setup", values=c) for c in ["found_2019", "ref_fa", "ref_flip"]}
    found, res = t["found_2019"], {}
    ok_now = [a for a in big if found.loc[a, "current"] >= MIN_FOUND]
    for s in SETUPS[1:]:
        res[s] = {
            "1 Tavan Tolgoi can be measured (found >= 0.5)": found.loc["omn-01", s] >= MIN_FOUND,
            "2 mean found on large areas does not drop": found.loc[big, s].mean() >= found.loc[big, "current"].mean(),
            "3 no large area becomes unreliable": bool((found.loc[ok_now, s] >= MIN_FOUND).all()),
            "4 reference false alarms do not rise": t["ref_fa"][s].mean() <= t["ref_fa"]["current"].mean(),
            "5 reference land is not less stable": t["ref_flip"][s].mean() <= t["ref_flip"]["current"].mean(),
        }
    table = pd.DataFrame({s: {"found, large areas": found.loc[big, s].mean(), "found, small areas": found.loc[small, s].mean(),
                              "reference false alarms": t["ref_fa"][s].mean(), "reference points that flip": t["ref_flip"][s].mean()} for s in SETUPS})
    return found, table, res


def main(v3_path, yearly_path, emb_path, out=None):
    v3, a, emb = pd.read_csv(v3_path), pd.read_csv(yearly_path), pd.read_csv(emb_path)
    print("Check points, median similarity to the training file:", round(check_match(v3, emb), 4))
    a = a.merge(emb.loc[emb.aid != "check", ["pid", "year"] + E], on=["pid", "year"], validate="one_to_one").dropna(subset=F + E)
    last = int(a.year.max())
    print("Years:", sorted(a.year.unique().tolist()), "| rows:", len(a))
    assert a.aid.nunique() == 23 and {2019, last} <= set(a.year) and last >= 2024
    km2 = {m["id"]: m["area_km2"]["2019"] for m in json.loads((ROOT / "data/mines.json").read_text())}
    pr = predict(v3, a)
    found, table, res = judge(score(pr, last), km2)
    print("\nFound 2019, by area\n", found[SETUPS].round(2).to_string(), "\n\n", table.round(3).to_string())
    for s, rules in res.items():
        print(f"\n{s}: {'PASS' if all(rules.values()) else 'FAIL'}")
        for k, v in rules.items():
            print("  ", "yes" if v else "NO ", k)
    if out:
        pr.round(4).to_csv(out, index=False)


if __name__ == "__main__":
    main(*sys.argv[1:])
