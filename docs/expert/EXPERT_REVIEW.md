# ReLand: domain expert review

Expert: Otgonjargal (mining geotechnical engineering), 2026-12-08. The judgments are typed by hand in `data/expert/*.json`; `python ml/expert_review.py` calculates the areas, coordinates and model scores and writes this file.

> Images, tables and first-draft judgments prepared with Claude; read and accepted by Otgonjargal.

## 1. Mine names

Method: Sentinel-2 images (EOxCloudless) of 2019 and 2025; to be confirmed in QGIS on Esri World Imagery.

| Area | Name | Mineral | Sure | 2019 area, km² | lat, lon | Note |
|---|---|---|---|---|---|---|
| omn-01 | Tavan Tolgoi | coal | yes | 87.68 | 43.6288, 105.4733 | Several companies' mines are in one area. The separate dark pits to the north-east (P09) may be another mine. |
| omn-02 | Oyu Tolgoi | copper-gold | yes | 30.53 | 43.0168, 106.8886 | Open pit, concentrator and tailings facility are in one area. |
| omn-03 | Nariin Sukhait | coal | yes | 22.08 | 43.0044, 101.2609 | Check in QGIS whether the area holds two mines (Nariin Sukhait and Ovoot Tolgoi). |
| omn-04 | unknown | — | no | 6.83 | 43.5928, 105.2151 | Dark layered pit (possibly coal). Grew a lot from 2019 to 2025. |
| omn-05 | unknown | — | no | 4.05 | 44.3733, 104.1620 | Dark pit and dumps; almost no change from 2019 to 2025. |
| omn-06 | unknown | — | no | 1.96 | 43.1403, 106.8975 | No clear pit; only a faint grid pattern (possibly an exploration site). |
| omn-07 | unknown | — | no | 1.2 | 44.0433, 106.1553 | No clear pit; only a faint grid pattern (possibly an exploration site). |
| omn-08 | unknown | — | no | 0.92 | 43.1419, 105.7235 | A line of small pits running north-east; a new pit in the centre in 2025. |
| omn-09 | unknown | — | no | 0.82 | 44.3630, 104.3365 | — |
| omn-10 | unknown | — | no | 0.7 | 42.9827, 101.7176 | — |
| omn-11 | unknown | — | no | 0.61 | 42.9343, 107.0157 | — |
| omn-12 | unknown | — | no | 0.56 | 42.8850, 107.1282 | — |
| omn-13 | unknown | — | no | 0.36 | 42.9847, 101.5154 | — |
| omn-14 | unknown | — | no | 0.29 | 42.9507, 106.1514 | — |
| omn-15 | unknown | — | no | 0.22 | 43.0895, 106.8517 | — |
| omn-16 | unknown | — | no | 0.2 | 42.8711, 106.8071 | — |
| omn-17 | unknown | — | no | 0.11 | 42.9873, 101.5555 | — |
| omn-18 | unknown | — | no | 0.08 | 43.5921, 105.5516 | — |
| omn-19 | unknown | — | no | 0.05 | 43.2351, 107.2298 | — |
| omn-20 | unknown | — | no | 0.05 | 43.7083, 105.6198 | — |
| omn-21 | unknown | — | no | 0.04 | 42.9734, 106.1229 | — |
| omn-22 | unknown | — | no | 0.04 | 42.8890, 105.4478 | — |
| omn-23 | unknown | — | no | 0.03 | 43.7147, 105.5808 | Small open patch next to a settlement. |

3 of 23 areas are named with confidence. `name_checked` in `data/mines.json` changes only after the rest are checked in QGIS.

## 2. Label check of 20 Maus polygons

Status: preliminary: checked on 10 m satellite images; to be confirmed on Esri World Imagery. Sample: the 10 largest, plus 10 drawn with random.seed(20) from the polygons under 0.5 km². Yellow line = Maus 2019 border; left 2019, right 2025.

| Polygon | Area | km² | Mine? | Border | Missing | Note |
|---|---|---|---|---|---|---|
| [P01](img/P01.webp) | omn-01 | 85.440 | yes | fair | The dark pits to the north-east are outside the border (separate polygons). | In 2025 grey dumps spread past the border to the west and south. |
| [P02](img/P02.webp) | omn-02 | 27.836 | yes | good | — | In 2025 the tailings facility grew to the north-east. |
| [P03](img/P03.webp) | omn-03 | 15.485 | yes | fair | The large pit and dumps to the west are not in this polygon. | Covers the long eastern pit well. |
| [P04](img/P04.webp) | omn-04 | 6.277 | yes | good | — | In 2025 the area grew far past the border to the north-east (plant) and south-west (new pit). |
| [P05](img/P05.webp) | omn-05 | 3.793 | yes | good | — | Dark pit and dumps; almost no change. |
| [P06](img/P06.webp) | omn-03 | 3.184 | yes | fair | The dark dumps and pits to the north are outside the border. | — |
| [P07](img/P07.webp) | omn-06 | 1.949 | doubtful | poor | — | No clear pit; faint grid pattern (exploration?). |
| [P08](img/P08.webp) | omn-07 | 1.195 | doubtful | poor | — | Faint grid pattern, no pit visible (exploration?). |
| [P09](img/P09.webp) | omn-01 | 1.127 | yes | good | — | Dark coal pit or stockpile; partly lighter in 2025. |
| [P10](img/P10.webp) | omn-03 | 1.107 | yes | good | Much disturbed land around it. | — |
| [P11](img/P11.webp) | omn-02 | 0.246 | probably | fair | — | Light disturbed patch next to a road. |
| [P12](img/P12.webp) | omn-03 | 0.130 | infrastructure | good | — | Small site with buildings, not a pit. |
| [P13](img/P13.webp) | omn-12 | 0.129 | probably | fair | — | Disturbed patch next to a road (gravel or sand pit?). |
| [P14](img/P14.webp) | omn-17 | 0.059 | unclear | — | — | Not visible on a 10 m image. |
| [P15](img/P15.webp) | omn-17 | 0.048 | doubtful | poor | — | L-shaped, along a road; may be a road or a ditch. |
| [P16](img/P16.webp) | omn-10 | 0.045 | unclear | — | — | Not visible on a 10 m image. |
| [P17](img/P17.webp) | omn-10 | 0.041 | unclear | — | — | Faint trace; not clear. |
| [P18](img/P18.webp) | omn-23 | 0.030 | doubtful | — | — | Light patch next to a settlement. |
| [P19](img/P19.webp) | omn-01 | 0.026 | infrastructure | good | — | Pond or settling pond next to a coal stockpile. |
| [P20](img/P20.webp) | omn-13 | 0.017 | unclear | — | — | Not visible on a 10 m image. |

Border: good 7, fair 5, poor 3, not rated 5. Mine?: yes 8, doubtful 4, unclear 4, probably 2, infrastructure 2.

## 3. Model check on 5 areas

**This section judged the Random Forest that was in the app on 12/08. The app now uses the average of two forests and measures to 2025, so its numbers differ (see `docs/MODEL_CARD.md`).**

Status: preliminary: checked with model points and 10 m satellite images, not confirmed on site. Red = model says mine, blue = not mine, white = Maus 2019 border.

Share of points the model marks as mine, 2019 → 2026, from `web/public/data/points` and `data/mines.json`.

| Area | Status | Growth, km² (90% range) | Inside border | Within 1 km outside | Reference 2–5 km |
|---|---|---|---|---|---|
| [omn-01](img/model_omn-01.webp) | unreliable | not measured | 41% → 36% | 10% → 16% | 9% → 7% |
| [omn-02](img/model_omn-02.webp) | growth | 7.55 (2.39–12.84) | 90% → 92% | 32% → 46% | 12% → 15% |
| [omn-03](img/model_omn-03.webp) | growth | 8.83 (4.21–13.38) | 81% → 80% | 37% → 56% | 6% → 9% |
| [omn-04](img/model_omn-04.webp) | growth | 4.77 (3.2–6.31) | 64% → 51% | 12% → 34% | 8% → 2% |
| [omn-08](img/model_omn-08.webp) | growth | 1.54 (0.57–2.43) | 77% → 68% | 14% → 20% | 4% → 1% |

| Area | Whole mine found? | Non-mine land marked as mine? | Verdict |
|---|---|---|---|
| omn-01 | No. Most of the dark coal pit floors and grey dumps inside the border are marked "not mine". | Few on reference land, but not zero (see the table). | The app's verdict that the model is unreliable here is right. The 2025 image shows grey dumps spreading past the border to the west and south, but the model does not pick them up. Dark coal and grey dumps are a weak point of the model, so this area must be checked by eye and on site. |
| omn-02 | Yes. Most of the open pit, the tailings facility and the plant site are found. | The highest false alarm rate on reference land of the 5 areas. Red points on the reddish soil and along roads to the north. | The tailings facility clearly grew to the north-east in the 2025 image, and the model marks that part as mine, so the growth is real. The growth estimate subtracts false alarms on reference land, but they are high here, so always give the number with its range. |
| omn-03 | Yes. The long pit and the dark dumps are found well. | In 2019 a large share of the points outside the border were already marked mine. These are dumps the Maus border missed, so they are a label gap, not a model error. | Pits and dumps are dark here, so the model works well. The Maus border did not cover all the 2019 disturbance, so part of the "growth" may not be new. Compare the 2019 and 2026 borders on site. |
| omn-04 | Partly. Some grey pits and dumps inside the border are missed, and the share of mine points inside the border fell from 2019 to 2026. | Few. | The 2025 image clearly shows a long new dark pit to the south-west and a new plant site to the north-east, so the growth is real. There are few points on the new pit, so the growth may be underestimated. The drop inside the border may be a backfilled old pit or a model error; check it. |
| omn-08 | Yes. The line of small pits is found. | Very few on reference land. | New dark pits appeared in the centre in 2025, and the model marks that part as mine, so the growth is reasonable. The area is small, so the range of the growth estimate is wide. |

## 4. User interview

Questions and note template: [interview.md](interview.md).
