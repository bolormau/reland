# Do the plot-report rules hold at other mines?

**Verdict: holds with changed limits.** The "worked" rules hold as they are. The dry-summer limit (`DRY = 1.4` in `ml/plot_report.py`) does not: one number cannot work at every mine. Nothing in `plot_report.py` was changed.

## What was tested
The rules in `ml/plot_report.py` were set at Таван толгой (omn-01), partly on the same five plots they are shown with (see `docs/PLOT_REPORT.md`). Here they were run, unchanged, at two other mines:

- **Оюу толгой (omn-02):** copper, with a large tailings dam.
- **Нарийн сухайт (omn-03):** coal, in a barer desert further west.

Бүс 04 (omn-04) was left out for time.

For each mine:
1. I downloaded the 8 summers 2019–2026, with 8 Sentinel-2 scenes each, for the mine's bounds plus 4 km. This uses the same images and code as the report.
2. I drew plots by eye on the true-colour pictures of 2020, 2023, 2024 and 2026.
3. I wrote down what I saw, and committed it before running the rules (commit `58ea94f`, `ml/experiments/report_rules_plots.json`).
4. Then I ran the rules (`ml/experiments/report_rules.py`).

**The by-eye plots are not ground truth.** They are one person's reading of 10 m pictures, and nobody visited the sites.

What each label means:
- **worked:** the land was dug, dumped or built on in 2024 or later. The rules agree if the plot's last "worked" summer is 2024 or later.
- **quiet:** no change since 2020. The rules agree if no summer after 2020 shows 10% or more of the plot changed.
- **unsure:** left out of the count.

## Numbers

| | Таван толгой (from PLOT_REPORT.md) | Оюу толгой | Нарийн сухайт |
|---|---|---|---|
| Untouched 300 m patches | 2,483 | 1,521 | 1,524 |
| Yearly checks wrongly called "worked" (false_worked) | 2% | **0.3%** | **0.7%** |
| Worst single summer | – | 1.4% (2025) | 1.8% (2026) |
| By-eye plots the rules got right | – | **5 of 5** | **5 of 5** (+1 unsure) |
| Summers called dry | 2022, 2026 | **none** | **6 of 7** (all but 2021) |

### Plots

| Mine | Plot | Seen by eye | Rules | Share of plot changed, by summer (2020 → 2026) |
|---|---|---|---|---|
| omn-02 | W1 north tailings cell | worked (filled from 2024) | worked, last 2026 | 12, 8, 14, 32, **95**, 71, 46 % |
| omn-02 | W2 new pad west of the plant | worked (new in 2025–26) | worked, last 2025 | 0, 0, 0, 0, 0, **49**, 11 % |
| omn-02 | Q1 desert 6 km SE | quiet | quiet | all under 1% |
| omn-02 | Q2 desert with a stream bed | quiet (stream bed darker in 2024) | quiet | all under 1% |
| omn-02 | Q3 desert NE | quiet | quiet | all under 1% |
| omn-03 | W1 new dump north of the pits | worked (2025–26) | worked, last 2026 | 3, 3, 3, 3, 2, **22**, **24** % |
| omn-03 | W2 new dump NE | worked (2026) | worked, last 2026 | 0, 0, 0, 0, 3, **30**, **23** % |
| omn-03 | W3 east dump edge | worked (road 2024, dump 2026) | worked, last 2025 | 0, 0, 0, 0, 11, **59**, 18 % |
| omn-03 | Q1 top of the old west dump | unsure (surface reshaped, date unknown) | worked, last 2025 | 46, 33, 25, 18, 9, 34, 6 % |
| omn-03 | Q2 desert SW | quiet (white washed sand in 2024) | quiet | all under 4% |
| omn-03 | Q3 desert NW | quiet (a small well or camp in 2026) | quiet | all under 2% |

The by-eye date and the rules' date differ by a year in a few plots:
- At W2 and W3, the rules saw most of the change in 2025, while I first saw it clearly in 2026.
- At W1 (omn-02), the rules called 2023 worked (32%), while I saw the dykes built by 2023.

None of these differences changes the answer.

## Cases the rules got wrong

### Worked or not
None among the 10 counted plots. The two hard quiet cases, a stream bed that darkened in 2024 and washed sand, stayed below 1% and 4%. The rules also did not see the small well or camp in omn-03 Q3, which is correct, because it is far below 20% of the plot.

### Dry and green summers: wrong at both mines
The rule judges plants only if untouched land is at least 1.4 times greener (NDVI) than ground that changed a lot that summer ("fresh ground"). That ratio depends on what a mine's fresh ground is made of, not only on the weather.

| Summer | Untouched NDVI omn-02 | Ratio omn-02 | Untouched NDVI omn-03 | Ratio omn-03 |
|---|---|---|---|---|
| 2020 | 0.085 | 8.5 | 0.058 | 1.24 (dry) |
| 2021 | 0.092 | 9.2 | 0.054 | 1.94 |
| 2022 | 0.082 | 8.2 | 0.056 | 1.09 (dry) |
| 2023 | **0.060** | 6.0 | **0.045** | 1.05 (dry) |
| 2024 | 0.063 | 6.3 | 0.056 | 1.19 (dry) |
| 2025 | **0.101** | 10.1 | **0.077** | 1.38 (dry) |
| 2026 | 0.061 | 6.1 | 0.060 | 1.02 (dry) |

At both mines, 2023 was the barest summer on untouched land and 2025 the greenest. So the weather moves the same way at both, but the rule answers in opposite ways.

- **Оюу толгой: no summer is ever dry, so dry summers are wrongly called green.** About a third of the fresh ground is water or wet tailings (30–45%). Even without it, fresh tailings and ore ground has NDVI near 0, so the ratio is 2.7 to 10 every summer. 2023, 2024 and 2026 were the barest summers on untouched land, yet all get a plant score. This is the drought-looks-like-recovery mistake that `PLOT_REPORT.md` describes, back again: the quiet desert plot Q1 scores 10 in 2023 and 73 in 2024.
- **Нарийн сухайт: almost every summer is dry, so green summers are wrongly called dry.** Fresh coal dumps (NDVI about 0.05) are as green as this bare desert. The ratio stays between 1.0 and 1.4 even in 2025, the greenest summer. As a result, no plot can get "plants like untouched land", and every biological claim would end as "can't tell". This is safe, because it never gives a wrong "yes", but it makes the report useless for plants here.

## What to change (not done here)
- **Keep** `BIG = 0.20`, `WORKED = 0.20` and `SOME = 0.10`. They held at both mines, and the false "worked" rate was lower than at Таван толгой.
- **Replace** the dry test, rather than tune `DRY`. No single ratio fits both mines: Оюу толгой would need about 6 or more to catch its barest summers, and Нарийн сухайт less than 1.4. Two possible ways, both untested:
  - Judge a summer only by untouched land, against the same area's other summers. For example, skip a summer whose untouched NDVI is in the lowest third of the area's summers.
  - Compare with a fixed kind of fresh ground: dry dumped rock only, with water, wet tailings and dark ore left out.

  Either way, test it at all three mines before using it.

## Limits of this test
- **The plots are not ground truth.** They are 11 plots drawn by one person, with no site visit, and only 10 are counted. 10 of 10 right says the rules do not break on clear cases. It says little about borderline plots or about how much real work the rules miss.
- **Both mines are large and active.** Small mines and mines with real rehabilitation were not tested.
- **The rules have no other source for whether a summer was dry.** The table above compares summers within each mine, and across the two mines.

## How to repeat
```bash
pip install rasterio numpy pillow
python ml/experiments/report_rules.py fetch omn-02 --pictures /tmp/pictures   # about 8 minutes per summer, cached in ~/.cache/reland-sentinel
python ml/experiments/report_rules.py run ml/experiments/report_rules_plots.json omn-02
```
The script imports the rules from `ml/plot_report.py` and only prints. It writes nothing into `web/`. The pictures contain modified Copernicus Sentinel data, and they are not committed.
