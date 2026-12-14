# Rehabilitation plot report

A company says "we rehabilitated this plot in 2023". The report answers one question: **do satellite images agree?** The answer is one of three: agrees, does not agree, can't tell. It never says that a plot "is rehabilitated": soil, seeds and safety need a visit.

## Sample
`/areas/omn-01/report` shows five plots at Таван толгой. The ReLand team chose them and wrote the statements that are tested. They are not a company's plots or claims, and the page says so. All measurements are real.

| Plot | What we see in the images | Result |
|---|---|---|
| P1 old mound | same shape in all years, very few plants | plants returned? **can't tell** |
| P2 south dump | in use, with roads on it in 2026 | no work since 2023? **does not agree** |
| P3 new dump | desert until 2022, then a dump | no work since 2023? **does not agree** |
| P4 west pit | same benches since 2020 | no work since 2023? **agrees** |
| P5 untouched land | desert, 1.5 km or more from the mine map | no work since 2023? **agrees** |

## Make a report
```bash
python ml/plot_report.py data/reports/omn-01_plots.geojson omn-01
```
Needs `rasterio`, `numpy` and `pillow`. It reads Sentinel-2 from the public Copernicus archive on AWS (no account), about 5 minutes per year, and keeps the images in `~/.cache/reland-sentinel`. Plots are polygons in WGS84 with `id`, names in both languages, and `claim` (`null`, or `{"year": 2023, "kind": "technical" | "biological"}`). A plot must be 1 ha or larger. For a company's real plots set `"sample": false` and ask for its permission before publishing.

## Rules
The full rules are at the top of `ml/plot_report.py`. There is no AI model. In short:
- A pixel changed if its brightness moved by more than about 20% since the last clear summer, after removing the change that untouched land also shows.
- A plot was worked if 20% or more of it changed. From 10% to 20% a person must look.
- Small yearly changes that add up to 10% since the claimed year also give "can't tell".
- Plants are compared with 300 m patches of untouched land in the same summer. Dry summers get no plant score.

## The mistake we found and fixed
Our first rule compared a plot's greenness with the untouched land as a ratio. At Таван толгой that ratio "improved" from 0.75 (2019) to 0.91 (2026), although the mine had not recovered: the desert had dried. A drought would have looked like rehabilitation. Now plants are judged only in summers when untouched land is at least 1.4 times greener than freshly worked ground. 2022 and 2026 fail this test.

## How far to trust it
- 2% of the yearly checks on 2,483 untouched patches were called "worked" by mistake. Some may be real roads or pits that the mine map misses.
- Our images match Earth Engine's at 435 points: band correlation 0.93 to 0.99 in every year; NDVI 0.79 to 0.93, lowest in 2020, 2022 and 2026.
- The limits were set on the images of Таван толгой, partly on these same plots. So this sample shows how the report works; it is **not** an independent test. **Not checked yet:** on the ground, at another mine, and how much real work the rules miss.
- Not measured: height and slope of dumps, soil, groundwater, plant species, pollution.

## Law
Clauses come from `genai/knowledge_base/`: Minerals Law 35.13 and 39.7, Environmental Impact Assessment Law 9.13, and the 2015 rehabilitation method (order A-138), which asks in 8.8.2 to compare rehabilitated land with undisturbed land next to it. **To check:** whether the 2015 method is still in force. The "plant growth above 80%" rule for handover stands in its section on tailings dams (8.8.3), so the report does not apply it to other plots.

## Licence
Contains modified Copernicus Sentinel data, which may be used commercially. The app's yearly EOX images may not, so this report does not use them.
