# Experiment E: Sentinel-1 radar, stopped (rule fixed on 12/15, before any radar data was fetched)

**Question.** Does radar help the model find mines that photos miss, and does it cut false alarms?

**Why it could help.** Sentinel-2 takes photos: it sees colour, so dark gravel or coal dust can look like a mine. Sentinel-1 sends its own
microwaves and measures how strongly the ground sends them back. Rough, broken rock and steep walls send back more than flat desert. It also works through
clouds, dust and at night, and it has data for 2026, which Google's embeddings do not.

**Why it could fail.** Natural rocky hills are rough too. Old, levelled dumps can be smooth. Radar is noisy, and its pixels really cover about
20 × 22 m. After rain, wet soil also looks brighter. We expect a small gain at best.

**Data.** The 13,099 training points in 2019 and the app's 10,350 points in 2019–2026, June to September. One orbit per place for all years,
at least 4 images per summer. Five numbers: VV, VH, VV − VH, change within the summer, roughness pattern.
Sentinel-1B stopped in December 2021, so later years have fewer images; the script prints how many.

**Setups.** The same Random Forest and cutoff 0.5: `current` (12 features), `radar` (12 + 5), `average` (mean of the two probabilities).

**Fair test and pass rule.** The same as in `embeddings.md`: no training point within about 20 km, and all five rules must be true
(Tavan Tolgoi at least 50% found; large areas not worse on average; no large area becomes unreliable; reference false alarms do not rise;
reference land is not less stable between 2019 and 2026). If fewer than 90% of the points of any area have radar, the test stops.

**How big is luck?** We ran the test with random numbers in place of radar. It failed, as it should, but the share found on large areas still rose by
0.016 and on small areas by 0.020. So a gain of 0.02 or less is not evidence that radar helps.

**What happens next.** If it passes, radar is compared with the embeddings candidate on the points checked by eye. If it fails, we say so and leave it out.

Run: `ml/colab_area_radar.py` in Colab, then `python ml/experiments/radar.py v3_train.csv area_points_yearly.csv radar_points.csv`.

## Results (12/16): stopped, radar is left out
The test could not be run. Our rule needs radar for at least 90% of the points of every area, and 19 of the 23 areas have no orbit with 4 images in every summer.
That is the count from Earth Engine. A second public catalogue (Microsoft Planetary Computer), checked at one point in the middle of each area, is stricter:
none of the 23 has such an orbit. In the 4 areas that passed in Earth Engine, the 2022 images touch the area but miss its middle.

| Summer images at Tavan Tolgoi | 2019 | 2020 | 2021 | 2022 | 2023 | 2024 | 2025 | 2026 |
|---|---|---|---|---|---|---|---|---|
| Orbit 84, satellite 1A, looking from the west | 10 | 9 | 6 | 2 | 3 | 8 | 17 | 0 |
| Orbits 62 and 135, satellites 1C and 1D, looking from the east | 0 | 0 | 0 | 0 | 0 | 0 | 14 | 20 |

- **Why it matters.** Radar looks from the side, so the same pit wall looks different from the west and from the east. A model trained on 2019 would see a "change" in 2026
  even where nothing changed. That is the false alarm we want to avoid.
- Area 09 has no radar images at all before 2025.
- The message `If one image has no bands` in the Colab cell has the same cause: some orbits cover only a part of an area, so some batches had no images.
- **We did not loosen the rule** to make the test run. Nothing is known about whether radar would help the model.
- **Mistake in our plan:** we should have counted the images before writing the cell.
- **Later:** all 23 areas have one orbit with at least 4 images in both 2025 and 2026. A model for 2025 onward could use radar if we get new training points for those years.
