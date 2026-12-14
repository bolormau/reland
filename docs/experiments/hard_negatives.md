# Experiment B: reference-ring points as extra "not mine" training data (12/14)

**Question.** The expert review found false alarms on reddish soil and roads near Oyu Tolgoi. Does adding undisturbed
land near mines as extra "not mine" examples reduce them without losing real mines?

**Data.** The 2,300 reference-ring points of `area_points.csv` (2–5 km from any mapped mine, 2019 image) were added as
label 0. Nothing else changed: same 12 features, same Random Forest, cutoff 0.5.

**Fair test.**
1. `train.py`'s 5-fold cross-validation, grouped by site, scored on the v3 rows only. Reference points within 0.05° of a
   test site were dropped from that fold's training.
2. `build_changes.py`'s leave-area-out run: each of the 23 areas is scored by a model trained without its nearby sites
   and without its own reference points.

Run: `python ml/experiments/hard_negatives.py <v3_train.csv> <area_points.csv>`

## Results

| Score (cross-validation, Ömnögovi) | Current model | + reference negatives |
|---|---|---|
| Precision | 0.695 | 0.706 |
| Recall | 0.614 | 0.605 |
| F1 | 0.652 | 0.651 |
| PR-AUC | 0.722 | 0.729 |
| **Mean site F1** (choice rule) | **0.675** | 0.666 |
| Worst site F1 | 0.091 | 0.056 |
| False alarms on far desert | 13.2% | 12.6% |

| 23 areas, leave-area-out, mean | Current model | + reference negatives |
|---|---|---|
| Share of the mapped 2019 mine found | 59.1% | 55.6% |
| False alarms on reference land, 2019 | 12.6% | 10.4% |
| False alarms on reference land, 2026 | 9.6% | 8.5% |

## Decision
**Keep the current model.** The extra negatives cut false alarms a little but also miss more real mine, and the worst
site gets worse. Our rule, fixed before the experiment, is the highest mean site F1, and that is still the current model.
The weak point stays the same: dark coal pits and grey dumps (Tavan Tolgoi) are missed. Fixing that needs new labelled
mine examples of that kind, not more desert.
