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

## Results
Not run yet.
