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

## Known limits
- No labels exist after about 2019, so results for 2023 and 2026 have not been checked against real borders.
- The model finds only 41% of the mapped mine at Tavan Tolgoi, so no change is shown there.
- Dark coal, bare rock and dry riverbeds may be confused with each other (to check).
- "Possibly recovered" can also be levelled bare ground. It is a reason to visit, not proof.
- The app's live prediction uses one model trained on all sites. It agrees with the measuring models on 94.4% of 31,050 results.
