"""Builds the model the app uses since 12/17: the average of two Random Forests.

Usage: python ml/build_average.py <v3_train.csv>

  first forest:  the 12 features (backend/models/model.joblib, made by ml/train.py, not changed here)
  second forest: the 12 features + Google's 64 satellite embedding numbers (backend/models/model_emb.joblib)

Why the average: it passed two rules that were fixed in advance, docs/experiments/embeddings.md and docs/experiments/checked_points.md.
The site scores below use the same folds as ml/train.py, so the rows of the table can be compared.
"""
import json
import sys
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from sklearn.metrics import average_precision_score, f1_score, precision_score, recall_score
from sklearn.model_selection import StratifiedGroupKFold

sys.path.insert(0, str(Path(__file__).resolve().parent / "experiments"))
from embeddings import E, F, forest  # noqa: E402  the same forests as in the test

ROOT = Path(__file__).resolve().parents[1]
MODELS, WEB = ROOT / "backend/models", ROOT / "web/public/data"


def scores(d, p):
    """The same measures as ml/train.py."""
    y, omn, far = d.label.values, (d.aimag == "O'mnogovi").values, (d.source == "far").values
    pred = (p >= 0.5).astype(int)
    site = [f1_score(y[k], pred[k], zero_division=0) for k in ((d.group == g).values for g in d.loc[omn & ~far, "group"].unique())]
    return {"precision": precision_score(y[omn], pred[omn]), "recall": recall_score(y[omn], pred[omn]), "f1": f1_score(y[omn], pred[omn]),
            "pr_auc": average_precision_score(y[omn], p[omn]), "site_f1": float(np.mean(site)), "worst_site_f1": float(np.min(site)),
            "far_false_alarm": float(pred[far].mean())}


def main(path):
    d = pd.read_csv(path)
    first, second = np.full(len(d), np.nan), np.full(len(d), np.nan)
    for tr, te in StratifiedGroupKFold(5, shuffle=True, random_state=42).split(d, d.label, d.group):
        assert not set(d.group.iloc[tr]) & set(d.group.iloc[te])
        first[te] = forest(d.iloc[tr], F).predict_proba(d[F].iloc[te])[:, 1]
        second[te] = forest(d.iloc[tr], F + E).predict_proba(d[F + E].iloc[te])[:, 1]
    web = json.loads((WEB / "model.json").read_text())
    rows = [r for r in web["results"] if r["setup"] != "G"]
    old = next(r for r in rows if r["setup"] == "C" and r["model"] == "Random Forest")
    new = {k: round(v, 3) for k, v in scores(d, (first + second) / 2).items()}
    assert abs(scores(d, first)["site_f1"] - old["site_f1"]) < 0.002, "the first forest does not match the saved scores"
    joblib.dump(forest(d, F + E), MODELS / "model_emb.joblib", compress=3)
    info = json.loads((MODELS / "model_info.json").read_text())
    info |= {"model": "Average of two Random Forests", "setup": "G", "setup_label": "average of (spectral + texture) and (spectral + texture + embeddings)",
             "features": F, "emb_features": E, "train_rows": len(d), "scores": {k: float(v) for k, v in new.items()}}
    (MODELS / "model_info.json").write_text(json.dumps(info, ensure_ascii=False, indent=1))
    rows.append({"setup": "G", "features": info["setup_label"], "model": info["model"], "usable": True, **info["scores"]})
    (WEB / "model.json").write_text(json.dumps({"info": info, "results": rows}, ensure_ascii=False, indent=1))
    print("second forest alone:", {k: round(v, 3) for k, v in scores(d, second).items()})
    print("before:", {k: old[k] for k in new}, "\nnow:   ", new)


if __name__ == "__main__":
    main(*sys.argv[1:])
