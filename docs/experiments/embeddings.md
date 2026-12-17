# Experiment D: Google satellite embeddings (rule fixed on 12/15, before the data was fetched)

**Question.** The current model misses more than half of Tavan Tolgoi. Our earlier experiments showed that the 12 features hold too
little information. Do Google's satellite embeddings (64 numbers per 10 m pixel that summarise one year of satellite data) fix this?

**What we had already seen (said openly, because it influenced this plan).** On the 2019 training points, with no training point
within 20 km, adding the embeddings raised the share found at Tavan Tolgoi from 47% to 84% and at Nariin Sukhait from 79% to 100%, and lowered
false alarms near mines from 12% to 8%. It also lowered the mean F1 per area from 0.675 to 0.600, because several
smaller areas got worse (areas 10, 11, 12, 13, 14 and 22). "Average" has not been tried.

**Data.** The app's own 10,350 points (`area_points_yearly.csv`) with the embeddings of the same place and year, 2019–2025.
Google has no 2026 embeddings yet, so a new model could measure change only to its last year.

**Setups.** The same Random Forest and cutoff 0.5 in all three.

| Setup | What it uses |
|---|---|
| current | the 12 features of the live model |
| embeddings | 12 features + 64 embedding numbers |
| average | the mean of the two probabilities |

**Fair test.** Each area is judged by a model trained without its sites and without any point within about 20 km.

**Pass rule.** A setup passes only if all five are true:
1. Tavan Tolgoi can be measured: at least 50% of the mapped 2019 mine is found (the app's own limit).
2. The mean share found on the large areas (0.5 km² and over, without areas 06 and 07) does not drop.
3. No large area that is reliable now falls below 50%.
4. False alarms on the reference land, over all years and 23 areas, do not rise.
5. Reference land does not change its answer between 2019 and the last year more often than with the current model.

Areas 06 and 07 are left out of rules 2 and 3 because the expert review found no clear pit there. Small areas are reported, but their change
is not measured in the app. If both setups pass, we take the one with the higher (mean found on large areas − reference false alarms).

**A pass is not yet a new live model.** The labels are still the 2019 borders. Before any switch we also need points checked by eye
on recent high-resolution images, kept out of training.

Run: `ml/colab_area_embeddings.py` in Colab, then
`python ml/experiments/embeddings.py v3_train.csv area_points_yearly.csv area_embeddings.csv`.

## Results (12/15)
All 7 years (2019–2025) were available. The 24 check points match the training file (median similarity 1.00).

| | Current | Embeddings | Average |
|---|---|---|---|
| Tavan Tolgoi, share of the 2019 mine found | 0.41 | 0.79 | **0.65** |
| Mean found, 10 large areas | 0.631 | 0.636 | **0.661** |
| Mean found, 11 small areas | **0.625** | 0.510 | 0.602 |
| False alarms on reference land, 2019–2025 | 11.8% | 6.3% | **7.0%** |
| Reference points that change answer, 2019 to 2025 | 12.2% | 7.3% | **7.4%** |
| Rules passed | – | 4 of 5 (area 12 falls from 0.89 to 0.39) | **5 of 5** |

**Decision: "average" passes and becomes the candidate.** It then passed the test on 300 points checked by eye (`checked_points.md`, 12/17), and the app uses it.
The app's ranges differ slightly from the table below, because the resampling is random.

Growth 2019–2025 measured the same way as `build_changes.py`, km² (90% range). Provisional, for comparison only:

| Area | Current | Average |
|---|---|---|
| Tavan Tolgoi | not reliable | 22.6 (15.3–30.7) |
| Oyu Tolgoi | 8.4 (3.0–14.0) | 10.5 (5.6–15.0) |
| Nariin Sukhait | 5.1 (1.0–9.1) | 9.5 (5.5–13.1) |
| Area 04 | 6.3 (5.0–7.7) | 8.1 (6.8–9.4) |

**What got worse.** Area 11 falls from 0.38 to 0.18, area 14 from 0.50 to 0.17, area 21 from 0.86 to 0.67. Areas 09, 10 and 11 stay unreliable, and areas 06
and 07 are not found at all, which agrees with the expert's doubt about their labels. Small areas lose 2 points on average.

**Also learned.** "Possibly restored" points look partly like model noise: at Tavan Tolgoi they fall from 14.7% to 4.7% of the points
inside the border, at area 04 from 6.7% to 2.0% (both models, 2019, 2023 and 2025). This number must not be used as evidence of rehabilitation.

**Limits.** The labels are the 2019 borders, and 2019 is also the year the model learned from. There are no 2026 embeddings, so this
candidate measures to 2025 only.
