# Model card: ReLand mine classifier

| | |
|---|---|
| **Model** | Average of two Random Forests (scikit-learn 1.9.1): `backend/models/model.joblib` and `model_emb.joblib` |
| **Task** | Is a 10 × 10 m Sentinel-2 pixel a mine or not? Cutoff 0.5 |
| **Inputs** | 12: bands B2, B3, B4, B8, B11, B12; indices NDVI, NDWI, BSI; texture of B4, B11 and NDVI. The second forest also reads the 64 numbers of Google's AlphaEarth satellite embedding (CC BY 4.0) |
| **Training data** | 13,099 points at 54 Gobi sites, summer 2019. Labels from Maus et al. (2022) |
| **Built by** | Team 20, December 2026 |

## Intended use
Helping environmental inspectors in Ömnögovi decide where to look first. A person always checks on site.

**Not for:** proving that a rule was broken, confirming rehabilitation, measuring areas under 0.5 km², or use outside the Gobi without a new test.

## Performance
5-fold cross-validation grouped by site, scored on 23 Ömnögovi sites that were not in training.

| Measure | Average (in the app) | Random Forest (before) | One-feature rule |
|---|---|---|---|
| Mean site F1 | **0.687** | 0.675 | 0.630 |
| Precision | **0.778** | 0.695 | 0.523 |
| Recall | **0.625** | 0.614 | 0.623 |
| False alarms on desert more than 5 km from a mine | **8.4%** | 13.2% | 25.3% |

The worst site scored 0.00: the model found no mine there (0.09 before). On the 12 features, Logistic Regression (0.668) and XGBoost (0.673) were close to the Random Forest, so the choice of
model matters less than the features: texture gave the largest gain.

**300 points checked by eye on sharp 2025 images** (`docs/experiments/checked_points.md`). The checker did not see the AI's answers, and the six pass rules were fixed before scoring.

| Where | Mine points found | Right when it says "mine" |
|---|---|---|
| 3 largest mines | 92% (86–97) | 80% (71–89) |
| Other 20 areas | 51% (23–85) | 22% (8–38) |
| All areas | 67% (48–86) | 36% (24–50) |

Outside the three largest mines, most "mine" answers are wrong, so a person must look there. The split by size was made after scoring.

## How change is measured
1. Each area has up to 450 points: 150 inside the 2019 border, 200 within 1 km outside it, and 100 on reference land 2–5 km away.
2. The area is measured with a model trained **without** that area. A model that had seen it found more mine in 2019 than in other years and showed false decreases.
3. The last year is 2025, because Google has no 2026 embeddings yet.
4. The false-alarm share on the reference land is subtracted from the share outside the border.
5. A change is shown only if its 90% bootstrap range excludes zero.
6. Growth compares the model with itself (its 2019 result and its 2025 result), not the model with the 2019 border. Old
   disturbance that the 2019 border missed is therefore already in the 2019 baseline. Example, Nariin Sukhait: the model
   marks 37% of the land within 1 km outside the border as mine in 2019 and 56% in 2026; only the rise counts as growth.

## Experiments
The 12/14 rows were compared with the Random Forest that was in the app at that time.

| Date | Idea | Result | Decision |
|---|---|---|---|
| 12/14 | Add 2,300 undisturbed points near mines as extra "not mine" examples (`docs/experiments/hard_negatives.md`) | False alarms on reference land 12.6% → 10.4%, but mean site F1 0.675 → 0.666 and worst site 0.091 → 0.056 | Kept the current model (rule fixed in advance: highest mean site F1) |
| 12/14 | Three training changes for Tavan Tolgoi: dump-like points ×3, gradient boosting, a deeper forest (`docs/experiments/grey_dumps.md`) | Best case finds 46% of Tavan Tolgoi instead of 41%, but mean site F1 0.675 → 0.644 | Kept the current model (none passed the rule set before the run) |
| 12/15–12/17 | Google satellite embeddings, averaged with the old model (`docs/experiments/embeddings.md`), then 300 points checked by eye | Tavan Tolgoi 41% → 65% of the 2019 mine found, reference false alarms 11.8% → 7.0%; all rules passed | **In the app** |
| 12/15 | Sentinel-1 radar (`docs/experiments/radar.md`) | Stopped: too few images in 2019 | Not used |

## Expert review (preliminary)
A mining specialist (geotechnical field) checked the names, 20 sample borders and 5 areas on 10 m images (`docs/expert/EXPERT_REVIEW.md`):
3 names confirmed (Tavan Tolgoi, Oyu Tolgoi, Nariin Sukhait), 8 of 20 sampled borders clearly show a mine, the "unreliable"
verdict that the earlier model had for Tavan Tolgoi was right, and Oyu Tolgoi has the most false alarms on reddish soil and roads. Not yet checked on site
or on high-resolution images.

## Known limits
- No labels exist after about 2019, so change has not been checked against real borders. The 300 checked points test the 2025 state, not the change.
- **The measured areas are estimates.** The AI also counts natural ground between pits. Mine area in 2025 from the checked points, against the app, km²: Tavan Tolgoi 92.5 (80–103) and 85.5,
  Oyu Tolgoi 39.7 (32–52) and 48.9, Nariin Sukhait 34.1 (24–48) and 50.2, area 04 2.9 (0.4–5.9, only 14 checked points) and 14.9. New pits and dumps are visible in area 04, but the app's
  growth there (8.08 km²) may be much too large. The app, the inspection sheet and the AI answers mark it "size to check" and give both numbers (`size_check` in `data/mines.json`).
- The model cannot measure areas 06, 07, 09, 10 and 11: it finds less than half of their mapped 2019 mine.
- False alarms on reference land are higher in 2025 (8.7%) than in the other years (about 6–8%). The measurement subtracts them, and growth in the same four areas is already visible to 2024.
- Some dark coal pit floors and grey dumps may still be missed; reddish soil and roads cause false alarms (Oyu Tolgoi).
- Growth more than 1 km outside the 2019 border is not measured, so large expansions may be underestimated (expert review, area 04).
- Two 2019 borders (areas 06 and 07) may be exploration sites, not mines.
- "Possibly recovered" can also be levelled bare ground. It is a reason to visit, not proof.
- The app's live prediction uses one model trained on all sites. It agrees with the measuring models on 94.4% of 31,050 results.
