# Model card: ReLand mine classifier

| | |
|---|---|
| **Model** | Random Forest (scikit-learn 1.9.1), `backend/models/model.joblib` |
| **Task** | Is a 10 × 10 m Sentinel-2 pixel a mine or not? Cutoff 0.5 |
| **Inputs** | 12: bands B2, B3, B4, B8, B11, B12; indices NDVI, NDWI, BSI; texture of B4, B11 and NDVI |
| **Training data** | 13,099 points at 54 Gobi sites, summer 2019. Labels from Maus et al. (2022) |
| **Built by** | Team 20, December 2026 |

## Intended use
Helping environmental inspectors in Ömnögovi decide where to look first. A person always checks on site.

**Not for:** proving that a rule was broken, confirming rehabilitation, measuring areas under 0.5 km², or use outside the Gobi without a new test.

## Performance
5-fold cross-validation grouped by site, scored on 23 Ömnögovi sites that were not in training.

| Measure | Random Forest | One-feature rule |
|---|---|---|
| Mean site F1 | **0.675** | 0.630 |
| Precision | 0.695 | 0.523 |
| Recall | 0.614 | 0.623 |
| False alarms on desert more than 5 km from a mine | **13.2%** | 25.3% |

The worst site scored an F1 of 0.09. Logistic Regression (0.668) and XGBoost (0.673) were close, so the choice of model matters less than the features: texture gave the largest gain.

## How change is measured
1. Each area has up to 450 points: 150 inside the 2019 border, 200 within 1 km outside it, and 100 on reference land 2–5 km away.
2. The area is measured with a model trained **without** that area. A model that had seen it found more mine in 2019 than in other years and showed false decreases.
3. The false-alarm share on the reference land is subtracted from the share outside the border.
4. A change is shown only if its 90% bootstrap range excludes zero.
5. Growth compares the model with itself (its 2019 result and its 2026 result), not the model with the 2019 border. Old
   disturbance that the 2019 border missed is therefore already in the 2019 baseline. Example, Nariin Sukhait: the model
   marks 37% of the land within 1 km outside the border as mine in 2019 and 56% in 2026; only the rise counts as growth.

## Experiments that did not change the model
| Date | Idea | Result | Decision |
|---|---|---|---|
| 12/14 | Add 2,300 undisturbed points near mines as extra "not mine" examples (`docs/experiments/hard_negatives.md`) | False alarms on reference land 12.6% → 10.4%, but mean site F1 0.675 → 0.666 and worst site 0.091 → 0.056 | Kept the current model (rule fixed in advance: highest mean site F1) |
| 12/14 | Three training changes for Tavan Tolgoi: dump-like points ×3, gradient boosting, a deeper forest (`docs/experiments/grey_dumps.md`) | Best case finds 46% of Tavan Tolgoi instead of 41%, but mean site F1 0.675 → 0.644 | Kept the current model (none passed the rule set before the run) |

## Expert review (preliminary)
A mining specialist (geotechnical field) checked the names, 20 sample borders and 5 areas on 10 m images (`docs/expert/EXPERT_REVIEW.md`):
3 names confirmed (Tavan Tolgoi, Oyu Tolgoi, Nariin Sukhait), 8 of 20 sampled borders clearly show a mine, the "unreliable"
verdict for Tavan Tolgoi is right, and Oyu Tolgoi has the most false alarms on reddish soil and roads. Not yet checked on site
or on high-resolution images.

## Known limits
- No labels exist after about 2019, so results for 2023 and 2026 have not been checked against real borders.
- The model finds only 41% of the mapped mine at Tavan Tolgoi, so no change is shown there.
- Dark coal pit floors and grey dumps are often missed (expert review, Tavan Tolgoi); reddish soil and roads cause false alarms (Oyu Tolgoi).
- Growth more than 1 km outside the 2019 border is not measured, so large expansions may be underestimated (expert review, area 04).
- Two 2019 borders (areas 06 and 07) may be exploration sites, not mines.
- "Possibly recovered" can also be levelled bare ground. It is a reason to visit, not proof.
- The app's live prediction uses one model trained on all sites. It agrees with the measuring models on 94.4% of 31,050 results.
