"""Experiment C (12/14): can the model find more of Tavan Tolgoi (omn-01)? It finds 41% of the 2019 mine.
Diagnosis: the missed points are mid-grey and smooth (grey dumps, flat ground), not dark pits.
Setups, all with the same 12 features, judged on ALL 23 areas with leave-area-out (as ml/build_changes.py):
  baseline     - the current model (Random Forest, 300 trees, min leaf 5, balanced)
  dump weight  - mine training points that look like dumps (smooth, mid-grey) count 3 times
  gradient     - HistGradientBoosting instead of Random Forest
  deeper       - Random Forest with min leaf 1
A setup is kept only if omn-01 improves AND the mean found share does not drop AND reference false alarms do not rise.
Usage: python ml/experiments/grey_dumps.py <v3_train.csv> <area_points_yearly.csv> [out.csv]"""
import sys
import numpy as np, pandas as pd
from sklearn.base import clone
from sklearn.ensemble import HistGradientBoostingClassifier, RandomForestClassifier
from sklearn.metrics import f1_score
from sklearn.model_selection import StratifiedGroupKFold

v3 = pd.read_csv(sys.argv[1]); a = pd.read_csv(sys.argv[2])
F = ["B2", "B3", "B4", "B8", "B11", "B12", "NDVI", "NDWI", "BSI", "B4_tex", "B11_tex", "NDVI_tex"]
VIS = ["B2", "B3", "B4", "B8", "B11", "B12"]
a = a[a.year.isin([2019, 2026])].dropna(subset=F)
RF = RandomForestClassifier(300, min_samples_leaf=5, class_weight="balanced", n_jobs=-1, random_state=42)


def dump_weights(df):
    """Mine points that are smooth and mid-grey (like the missed Tavan Tolgoi points) count 3 times."""
    pos = df.label == 1
    bright = df[VIS].mean(axis=1)
    lo, hi = bright[pos].quantile([0.25, 0.75])
    like = pos & bright.between(lo, hi) & (df.B11_tex <= df.loc[pos, "B11_tex"].median())
    return np.where(like, 3.0, 1.0)


SETUPS = {
    "baseline": (RF, None),
    "dump weight": (RF, dump_weights),
    "gradient": (HistGradientBoostingClassifier(max_iter=400, learning_rate=0.05, class_weight="balanced", random_state=42), None),
    "deeper": (RandomForestClassifier(300, min_samples_leaf=1, class_weight="balanced", n_jobs=-1, random_state=42), None),
}


def fit(model, w, tr):
    return clone(model).fit(tr[F], tr.label, **({"sample_weight": w(tr)} if w else {}))


# 1. grouped CV on the training sites (as train.py): site F1
y = v3.label.values
omn, far = (v3.aimag == "O'mnogovi").values, (v3.source == "far").values
folds = list(StratifiedGroupKFold(5, shuffle=True, random_state=42).split(v3, y, v3.group))
sites = v3.loc[omn & ~far, "group"].unique()
cv = {}
for name, (model, w) in SETUPS.items():
    p = np.zeros(len(v3))
    for tr, te in folds:
        p[te] = fit(model, w, v3.iloc[tr]).predict_proba(v3[F].iloc[te])[:, 1]
    pr = (p >= 0.5).astype(int)
    sf = [f1_score(y[k], pr[k], zero_division=0) for k in ((v3.group == g).values for g in sites)]
    cv[name] = {"site_f1": np.mean(sf), "worst_site_f1": np.min(sf), "far_false_alarm": pr[far].mean()}
print(pd.DataFrame(cv).round(3).to_string(), "\n")

# 2. leave-area-out on the 23 Omnogovi areas
rows = []
for aid, pts in a.groupby("aid"):
    nb = v3.lon.between(pts.lon.min() - .02, pts.lon.max() + .02) & v3.lat.between(pts.lat.min() - .02, pts.lat.max() + .02)
    tr = v3[~v3.group.isin(v3.loc[nb, "group"].unique())]
    for name, (model, w) in SETUPS.items():
        m = fit(model, w, tr).predict_proba(pts[F])[:, 1] >= 0.5
        g = pts.assign(m=m).groupby(["part", "year"]).m.mean()
        rows.append({"setup": name, "aid": aid, "found_2019": g["in", 2019], "ref_fa": (g["ref", 2019] + g["ref", 2026]) / 2})
R = pd.DataFrame(rows)
print(R.groupby("setup")[["found_2019", "ref_fa"]].mean().round(3).to_string(), "\n")
print(R.pivot(index="aid", columns="setup", values="found_2019").round(2).loc[["omn-01", "omn-02", "omn-03", "omn-04", "omn-06", "omn-07", "omn-09", "omn-11"]].to_string())
if len(sys.argv) > 3:
    R.round(4).to_csv(sys.argv[3], index=False)
