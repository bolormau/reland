<div align="center">

<img src="web/app/icon.svg" width="72" alt="ReLand logo">

# ReLand

**See where mines are expanding in the Gobi, and where to inspect first.**

Satellite images and machine learning for environmental inspectors in Ömnögovi, Mongolia.

[**Open the live app**](https://reland-smoky.vercel.app) · [Model card](docs/MODEL_CARD.md) · [Contributing](CONTRIBUTING.md)

[![CI](https://github.com/bolormau/reland/actions/workflows/ci.yml/badge.svg)](https://github.com/bolormau/reland/actions/workflows/ci.yml)
![Next.js](https://img.shields.io/badge/Next.js_16-1c1c1e?logo=nextdotjs)
![CesiumJS](https://img.shields.io/badge/CesiumJS-1c1c1e?logo=cesium)
![FastAPI](https://img.shields.io/badge/FastAPI-1c1c1e?logo=fastapi)
![scikit-learn](https://img.shields.io/badge/scikit--learn-1c1c1e?logo=scikitlearn)

</div>

![Oyu Tolgoi in the change view](docs/images/change.jpg)

> **Монголоор:** ReLand нь хиймэл дагуулын зураг, AI ашиглан Өмнөговь аймаг дахь уурхайн тэлэлтийг илрүүлж, байгаль орчны байцаагчид хаанаас эхэлж шалгахыг санал болгоно. Бүх үр дүнг газар дээр нь батлах шаардлагатай.

## Why
Ömnögovi covers about 165,000 km², and its mines are spread across the desert. Visiting every site takes a lot of time and travel. ReLand uses free satellite images to suggest where aimag and soum inspectors should go first.

## Results at a glance

| | |
|---|---|
| **23** | mining areas, 159.4 km² mapped in 2019 |
| **4** | areas with clear growth from 2019 to 2026 (not yet confirmed on site) |
| **0.675** | mean F1 on 23 areas the model never saw; a simple rule gets 0.630 |
| **13.2%** | false alarms on ordinary desert; the simple rule has 25.3% |
| **17 / 20** | GenAI test questions right in the first run |

We also show what does not work: the model is not reliable at 5 areas, including Tavan Tolgoi, our largest. The app says so and sends a person to look.

## What it does

| Feature | What the inspector gets |
|---|---|
| **3D map and yearly replay** | A satellite image for each year from 2019 to 2025 |
| **Before and after** | A slider on the map and on the start page: 2019 on the left, 2025 on the right |
| **Change view** | Points that are newly disturbed, still disturbed, or possibly recovered (measured in 2019, 2023 and 2026) |
| **Yearly trend** | Growth in km² per year with a 90% range, where every summer could be measured |
| **Live model** | Click a point and the trained model calculates the probability of a mine |
| **Inspection list** | Four clear groups and no hidden weights: expanded, needs a visual check, no clear change, too small |
| **Inspection sheet** | One printable A4 page: 2019 and 2025 images with newly disturbed points in red, up to 3 GPS points to visit, a checklist for that area, conclusions and signatures |
| **AI explanation** | What was seen, why to check it and what to check on site, next to the measurements the AI was given |
| **Ask ReLand** | Answers in Mongolian from our own data only, with sources. It is told to say so when the data has no answer. 17 example questions in 4 topics answer at once |
| **For everyone** | Mongolian and English, light and dark, phone, tablet and computer; motion is off for people who turn it off on their device |

**Before and after at Nariin Sukhait: 2019 on the left, 2025 on the right**

![Nariin Sukhait with the 2019 and 2025 comparison slider](docs/images/compare.jpg)

| Ask ReLand | Inspection sheet |
|---|---|
| <img src="docs/images/ask.jpg" alt="Question page with an answer and its sources"> | <img src="docs/images/sheet.jpg" width="420" alt="Printed inspection sheet"> |

## How it works

```mermaid
flowchart LR
  A[Sentinel-2 images<br>Earth Engine] --> B[450 points per area<br>2019, 2023, 2026]
  M[2019 mine map<br>Maus et al.] --> B
  B --> C[Random Forest<br>trained without that area]
  C --> D[Change in km²<br>with a 90% range]
  D --> E[Inspection list, map and sheet]
  D --> F[Facts made in code] --> G[Gemini words them] --> H[Number check] --> E
```

Three decisions matter most:
1. **An honest test.** No area is in both training and test. A random split scored 0.81 in our second version, and unseen areas scored 0.57. We report unseen areas only.
2. **No change without evidence.** A change is shown only if its 90% range excludes zero, the area is at least 0.5 km², and the model finds at least half of the mapped 2019 mine.
3. **Code decides, AI words it.** Conclusions about each area are made in code. Every number in an AI answer must exist in its sources, or the answer is not shown.

## Run it locally
You need Python 3.12 and Node.js 24.

```bash
git clone https://github.com/bolormau/reland.git && cd reland
cp .env.example .env                                         # add GEMINI_API_KEY for new AI answers (optional)
pip install -r backend/requirements.txt
python -m uvicorn main:app --app-dir backend --port 8000     # API
```
```bash
cd web && npm install && npm run dev                         # in a second terminal, then open http://localhost:3000
```

<details>
<summary><b>Train the model again</b></summary>

Run `ml/notebooks/01_data_extraction.ipynb` and `ml/colab_area_points.py` in Colab, then:
```bash
python ml/train.py v3_train.csv                              # compares the models, saves backend/models/model.joblib
python ml/build_changes.py area_points.csv v3_train.csv      # yearly change and inspection order -> mines.json
python genai/run_test.py my_run                              # 20 GenAI questions (needs GEMINI_API_KEY)
cd backend && python make_notes.py                           # writes the AI notes again (needs GEMINI_API_KEY)
```
The scripts in `web/scripts/` download the yearly images and photo dates.
</details>

<details>
<summary><b>Deploy on Vercel</b></summary>

There are two projects. The API is deployed from the repo folder (`server.py`, `pyproject.toml`) and needs `GEMINI_API_KEY`. The web app is deployed from `web/` and needs `API_URL`, the address of the API. Run `vercel deploy --prod` in each folder.
</details>

## Repository
```
web/        Next.js + CesiumJS app
backend/    FastAPI service, trained model, AI notes and questions, tests
ml/         data extraction, training and change measurement
genai/      knowledge base, 20 test questions and scores
data/       small outputs used by the API
docs/       model card, data notes and images
frontend/   first Leaflet prototype
```

## Evaluation
5-fold cross-validation grouped by site, scored on 23 Ömnögovi sites that were not in training (`ml/train.py`).
False alarms = share of ordinary desert more than 5 km from any mine that is called "mine".

| Features (trained on all Gobi sites) | Model | Mean site F1 | Precision | Recall | False alarms |
|---|---|---|---|---|---|
| Spectral + texture | One-feature threshold (baseline) | 0.630 | 0.523 | 0.623 | 25.3% |
| Spectral + texture | Logistic Regression | 0.668 | 0.654 | 0.649 | 15.2% |
| Spectral + texture | XGBoost | 0.673 | 0.681 | 0.623 | 14.2% |
| **Spectral + texture (used in the app)** | **Random Forest** | **0.675** | **0.695** | **0.614** | **13.2%** |
| Spectral + texture + embeddings | Logistic Regression | 0.688 | 0.741 | 0.688 | 7.4% |

The embeddings do not cover 2026, so the app does not use them. The worst site scored 0.09, so the model does not work equally well everywhere.
Of 23 areas, 4 show clear growth from 2019 to 2026, 3 show no clear change, 5 are not measured reliably (including Tavan Tolgoi) and 11 are too small. All changes are provisional, because no labels exist after 2019.

**GenAI, 20 test questions** (`genai/questions.json`, run with `python genai/run_test.py <run name>`), scored automatically:

| Run | Correct |
|---|---|
| First run | 17 / 20 (85%) |
| After a clearer rule and clearer facts | 18 / 20 (90%) |
| After one more change to that rule | 19 / 20 (95%) |
| With law search (`backend/laws.py`); question 17 now expects an answer from the law instead of a refusal | 18 / 20 (90%) |
| With more sources (2 official methods in full, 7 summaries) | 19 / 20 (95%) |
| After a narrower law trigger, no fines from laws quoted inside orders, and the inspection order first in the facts (12/14) | 18 / 20 (90%) |

The later runs use the same questions that showed us the problems, so the first score is the fairer one. In the law-search run, question 12 failed as before, and question 17 failed because no law in the knowledge base sets a fine for unfinished rehabilitation, so the AI said it had no answer. Five extra law questions (`genai/questions_law.json`) scored 5 / 5 in their first run. With more sources there are 8 law questions, and they scored 6 / 8. In that run question 17 quoted a fine from the old Criminal Code that the 2015 rehabilitation method cites, so old law quotes inside orders can be out of date. After the fix (12/14) question 17 says the sources hold no amount instead of quoting the old code, and the 8 law questions scored 6 / 8. The score checks for expected words. A person still has to check the meaning and the Mongolian.

## Ethics and limitations
- The list suggests where to look first. It does not say that anyone broke a rule, and the inspector decides.
- The white border is the 2019 map by Maus et al. (2022), not our result. Mining outside it can be new, or missing from that map.
- We do not confirm rehabilitation. "Possibly recovered" means mine in 2019 but not in 2023 and 2026, and levelled bare ground can look the same. Vegetation is not used, because even undisturbed land here has almost none.
- An area that we could not measure can still need an inspection.
- The number check does not prove that a sentence is right. So the conclusions are made in code, and the AI only words them.
- The area names still need to be confirmed by a domain expert.

## Data
- Sentinel-2 surface reflectance (Copernicus, via Google Earth Engine)
- Mining polygons: Maus et al. (2022), global mining areas v2
- Administrative boundaries: FAO GAUL 2015
- Yearly images: EOxCloudless (https://cloudless.eox.at) by EOX IT Services GmbH, contains modified Copernicus Sentinel data 2019–2025, CC BY-NC-SA 4.0 (non-commercial)
- Sharpest photo and terrain: Esri World Imagery, Esri World Elevation

Raw and processed data files (CSV, GeoTIFF, GPKG) are kept in the team's shared drive, not in this repository.

## Roadmap
- [ ] Domain expert confirms the mine names and checks the AI answers
- [ ] Compare results with high-resolution images of 10–15 mines
- [ ] Measure every year, not only 2019, 2023 and 2026
- [x] Add official rehabilitation laws to the knowledge base (`genai/knowledge_base/`)
- [ ] Add the text of the rehabilitation rules attached to the orders (not on legalinfo.mn pages)
- [ ] Test on known rehabilitated sites

## Team
Team 20, AI Changemakers 100×100 Capstone.

| Name | Role |
|---|---|
| Болормаа | PM, data & ML, frontend, 3D map |
| Шүрэнцэцэг | Backend (FastAPI), API, deployment |
| Отгонбаяр | GenAI: knowledge base, RAG |
| Отгонжаргал | Domain expert: mining geotechnics, evaluation questions |
| Хувьтөгөлдөр | GenAI scoring, checklist |

## License
We have not chosen a license for the code yet. The data sources keep their own licenses, listed above. The yearly images are for non-commercial use only.
