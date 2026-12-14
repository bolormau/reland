"""Experiment B (12/14): do undisturbed reference-ring points (2-5 km from any mine, 2019) help as extra 'not mine' training data?
Usage: python ml/experiments/hard_negatives.py <v3_train.csv> <area_points.csv> [per_area.csv]
Scores: (1) train.py's grouped CV on v3 rows only (ref rows only ever added to training, with nearby ones dropped);
(2) build_changes' leave-area-out run on the 23 areas: found_2019, reference false alarm, growth."""
import sys, json, numpy as np, pandas as pd
from sklearn.base import clone
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import f1_score, precision_score, recall_score, average_precision_score
from sklearn.model_selection import StratifiedGroupKFold
v3 = pd.read_csv(sys.argv[1]); a = pd.read_csv(sys.argv[2])
F = ["B2","B3","B4","B8","B11","B12","NDVI","NDWI","BSI","B4_tex","B11_tex","NDVI_tex"]
RF = RandomForestClassifier(300, min_samples_leaf=5, class_weight="balanced", n_jobs=-1, random_state=42)
ref = a[(a.part == "ref") & (a.year == 2019)].dropna(subset=F).copy(); ref["label"] = 0
y = v3.label.values; omn, far = (v3.aimag == "O'mnogovi").values, (v3.source == "far").values
folds = list(StratifiedGroupKFold(5, shuffle=True, random_state=42).split(v3, y, v3.group))
sites = v3.loc[omn & ~far, "group"].unique()
def near(df, pts, pad=0.05):
    m = np.zeros(len(df), bool)
    for _, g in pts.groupby("group"):
        m |= df.lon.between(g.lon.min()-pad, g.lon.max()+pad).values & df.lat.between(g.lat.min()-pad, g.lat.max()+pad).values
    return m
res = {}
for name, extra in [("baseline", False), ("+ref negatives", True)]:
    p = np.full(len(v3), np.nan)
    for tr, te in folds:
        X, Y = v3[F].iloc[tr], y[tr]
        if extra:
            r = ref[~near(ref, v3.iloc[te][~far[te]])]
            X, Y = pd.concat([X, r[F]]), np.r_[Y, r.label.values]
        p[te] = clone(RF).fit(X, Y).predict_proba(v3[F].iloc[te])[:, 1]
    pr = (p >= .5).astype(int)
    sf = [f1_score(y[k], pr[k], zero_division=0) for k in ((v3.group == g).values for g in sites)]
    res[name] = {"precision": precision_score(y[omn], pr[omn]), "recall": recall_score(y[omn], pr[omn]), "f1": f1_score(y[omn], pr[omn]),
                 "pr_auc": average_precision_score(y[omn], p[omn]), "site_f1": np.mean(sf), "worst_site_f1": np.min(sf), "far_false_alarm": pr[far].mean()}
print(pd.DataFrame(res).round(3).to_string())
# leave-area-out on the 23 areas
rows = []
for name, extra in [("baseline", False), ("+ref negatives", True)]:
    for aid, pts in a.dropna(subset=F).groupby("aid"):
        nb = v3.lon.between(pts.lon.min()-.02, pts.lon.max()+.02) & v3.lat.between(pts.lat.min()-.02, pts.lat.max()+.02)
        tr = v3[~v3.group.isin(v3.loc[nb, "group"].unique())]
        X, Y = tr[F], tr.label.values
        if extra:
            r = ref[ref.aid != aid]; X, Y = pd.concat([X, r[F]]), np.r_[Y, r.label.values]
        pm = clone(RF).fit(X, Y).predict_proba(pts[F])[:, 1] >= .5
        s = pts.assign(m=pm)
        g = s.groupby(["part", "year"]).m.mean()
        km = s.groupby("part").part_km2.first()
        est = {yr: km["in"]*g["in", yr] + km["out"]*max(0, g["out", yr]-g["ref", yr]) for yr in (2019, 2026)}
        rows.append({"setup": name, "aid": aid, "found_2019": g["in", 2019], "ref_fa_2019": g["ref", 2019], "ref_fa_2026": g["ref", 2026],
                     "out_2019": g["out", 2019], "out_2026": g["out", 2026], "growth_km2": est[2026]-est[2019]})
R = pd.DataFrame(rows)
print(R.groupby("setup")[["found_2019", "ref_fa_2019", "ref_fa_2026"]].mean().round(3).to_string())
W = R.pivot(index="aid", columns="setup", values=["found_2019", "ref_fa_2026", "growth_km2"]).round(2)
print(W.to_string())
R.round(4).to_csv(sys.argv[3], index=False) if len(sys.argv) > 3 else None
