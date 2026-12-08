"""Compare models on the v3 dataset and save the one the app uses.

Usage: python ml/train.py <v3_train.csv>

Every score is measured on Ömnögovi sites that the model did not see in training (5-fold, grouped by site).
Choice rule, fixed before looking at the scores: highest mean site F1 among the setups without embeddings,
because the app needs 2026 and the embeddings do not cover it.
"""
import json
import sys
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
import sklearn
from sklearn.base import clone
from sklearn.ensemble import HistGradientBoostingClassifier, RandomForestClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import average_precision_score, f1_score, precision_score, recall_score
from sklearn.model_selection import StratifiedGroupKFold
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.tree import DecisionTreeClassifier

ROOT = Path(__file__).resolve().parents[1]
d = pd.read_csv(sys.argv[1])
y = d["label"].values
omn, far = (d["aimag"] == "O'mnogovi").values, (d["source"] == "far").values

SPEC = ["B2", "B3", "B4", "B8", "B11", "B12", "NDVI", "NDWI", "BSI"]
TEX, TER = ["B4_tex", "B11_tex", "NDVI_tex"], ["elev", "slope"]
EMB = [f"A{i:02d}" for i in range(64)]
SETUPS = {  # key: (label, features, train on all Gobi aimags?, usable in the app?)
    "A": ("Spectral, Ömnögovi only", SPEC, False, True),
    "B": ("Spectral, all Gobi", SPEC, True, True),
    "C": ("+ texture", SPEC + TEX, True, True),
    "D": ("+ terrain", SPEC + TEX + TER, True, True),
    "E": ("Embeddings only", EMB, True, False),
    "F": ("Spectral + texture + embeddings", SPEC + TEX + EMB, True, False),
}
MODELS = {
    "One-feature threshold": DecisionTreeClassifier(max_depth=1, class_weight="balanced", random_state=42),
    "Logistic Regression": make_pipeline(StandardScaler(), LogisticRegression(C=0.1, max_iter=2000, class_weight="balanced")),
    "Random Forest": RandomForestClassifier(300, min_samples_leaf=5, class_weight="balanced", n_jobs=-1, random_state=42),
    "Gradient Boosting": HistGradientBoostingClassifier(max_iter=200, learning_rate=0.05, max_depth=4,
                                                        class_weight="balanced", random_state=42),
}
try:
    from xgboost import XGBClassifier
    MODELS["XGBoost"] = XGBClassifier(n_estimators=300, max_depth=4, learning_rate=0.05, subsample=0.8, colsample_bytree=0.5,
                                      scale_pos_weight=(y == 0).sum() / (y == 1).sum(), n_jobs=-1, random_state=42)
except Exception as e:  # on a Mac without libomp XGBoost cannot load
    print("XGBoost skipped:", type(e).__name__)

folds = list(StratifiedGroupKFold(5, shuffle=True, random_state=42).split(d, y, d["group"]))
sites = d.loc[omn & ~far, "group"].unique()
rows = []
for key, (label, cols, all_gobi, usable) in SETUPS.items():
    for name, model in MODELS.items():
        p = np.full(len(d), np.nan)
        for tr, te in folds:
            assert not set(d["group"].iloc[tr]) & set(d["group"].iloc[te])
            tr = tr if all_gobi else tr[omn[tr]]
            p[te] = clone(model).fit(d[cols].iloc[tr], y[tr]).predict_proba(d[cols].iloc[te])[:, 1]
        pred = (p >= 0.5).astype(int)
        site_f1 = [f1_score(y[k], pred[k], zero_division=0) for k in ((d["group"] == g).values for g in sites)]
        rows.append({"setup": key, "features": label, "model": name, "usable": usable,
                     "precision": precision_score(y[omn], pred[omn], zero_division=0), "recall": recall_score(y[omn], pred[omn]),
                     "f1": f1_score(y[omn], pred[omn]), "pr_auc": average_precision_score(y[omn], p[omn]),
                     "site_f1": float(np.mean(site_f1)), "worst_site_f1": float(np.min(site_f1)),
                     "far_false_alarm": float(pred[far].mean())})
res = pd.DataFrame(rows)
print(res.round(3).to_string(index=False))

best = res[res["usable"]].sort_values("site_f1").iloc[-1]
_, cols, all_gobi, _ = SETUPS[best["setup"]]
keep = np.ones(len(d), bool) if all_gobi else omn
final = clone(MODELS[best["model"]]).fit(d.loc[keep, cols], y[keep])
out = ROOT / "backend" / "models"
out.mkdir(parents=True, exist_ok=True)
joblib.dump(final, out / "model.joblib", compress=3)
info = {"model": best["model"], "setup": best["setup"], "setup_label": best["features"], "features": cols, "cutoff": 0.5,
        "sklearn": sklearn.__version__, "train_rows": int(keep.sum()), "train_sites": int(d.loc[keep & ~far, "group"].nunique()),
        "test_sites": len(sites), "scores": {k: round(float(best[k]), 3) for k in
                                             ["precision", "recall", "f1", "pr_auc", "site_f1", "worst_site_f1", "far_false_alarm"]}}
(out / "model_info.json").write_text(json.dumps(info, ensure_ascii=False, indent=1))

# Real pixels for the "try the model" page. They come from training data, so they are a demo, not a test.
ex = []
for label, src, n in [(1, "near", 3), (0, "near", 2), (0, "far", 2)]:
    s = d[omn & (d["label"] == label) & (d["source"] == src)].sample(n, random_state=3)
    ex += [{"label": label, "source": src, "lat": round(r["lat"], 4), "lon": round(r["lon"], 4),
            "values": {c: round(float(r[c]), 5) for c in SPEC + TEX + TER}} for _, r in s.iterrows()]
web = ROOT / "web" / "public" / "data"
(web / "examples.json").write_text(json.dumps(ex, indent=1))
(web / "model.json").write_text(json.dumps({"info": info, "results": res.round(3).to_dict("records")}, ensure_ascii=False, indent=1))
print("\nSaved:", best["setup"], best["features"], "|", best["model"], "| mean site F1", round(best["site_f1"], 3))
