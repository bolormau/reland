# Experiment C: can the model find more of Tavan Tolgoi? (12/14)

**Question.** The model finds only 41% of the 2019 mine at Tavan Tolgoi (omn-01), so the app does not measure its change.
Can a training change fix this without hurting the other areas?

**Diagnosis.** With the leave-area-out model, the Tavan Tolgoi points it misses are *not* dark coal pits (those it finds).
They are mid-grey and smooth: median brightness 0.187 against 0.128 for the found points, and low B11 texture.
This matches the expert review: grey dumps are missed. On 10 m pixels they look much like plain desert soil.

**Setups** (`ml/experiments/grey_dumps.py`, same 12 features, same points):
baseline Random Forest; mine points that look like dumps counted 3 times; HistGradientBoosting; a deeper Random Forest.
**Rule set before the run:** keep a setup only if omn-01 improves, the mean found share does not drop, and reference false alarms do not rise.

| Setup | Site F1 (grouped CV) | Worst site F1 | Found 2019, mean of 23 areas | Reference false alarms | Found 2019, omn-01 |
|---|---|---|---|---|---|
| **Baseline (kept)** | **0.675** | 0.091 | **0.591** | 0.111 | 0.41 |
| Dump points ×3 | 0.655 | 0.124 | 0.572 | 0.103 | 0.41 |
| Gradient boosting | 0.644 | 0.073 | 0.556 | 0.098 | 0.46 |
| Deeper forest | 0.657 | 0.073 | 0.563 | 0.100 | 0.40 |

**Result: no change to the model.** Only gradient boosting helps Tavan Tolgoi (+5 points), and it loses on the other areas
(Oyu Tolgoi 0.89 → 0.79) and on site F1. Fewer false alarms in every setup come with fewer mines found.

**What this tells us.** Grey dumps cannot be separated with these 10 m colour and texture features; re-weighting or a different
classifier does not add information. What could: Sentinel-1 radar (dumps are rough, loose material with a different backscatter),
a wider texture window, or labelled dump points from the expert. These need new data from Earth Engine (roadmap).
Until then the app's verdict for Tavan Tolgoi, "the model is not reliable here, check by eye and on site", stays.

Reproduce: `python ml/experiments/grey_dumps.py v3_train.csv area_points_yearly.csv` (about 10 minutes).
