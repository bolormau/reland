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
| **Change view** | Points that are newly disturbed, still disturbed, or possibly recovered (compared in 2019, 2023 and 2026), and an 8-year trend |
| **Live model** | Click a point and the trained model calculates the probability of a mine |
| **Before and after** | A slider on the map and on the start page: 2019 on the left, 2025 on the right |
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
  A[Sentinel-2 images<br>Earth Engine] --> B[450 points per area<br>every summer 2019–2026]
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
ml/         data extraction, training, change measurement, experiments
genai/      knowledge base (incl. 7 laws and 4 orders), test questions and scores
data/       small outputs used by the API, expert judgments (data/expert)
docs/       model card, expert review, experiments, images
.github/    CI, uptime check, pull request template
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

**Experiment (12/14):** extra "not mine" examples from undisturbed land near mines cut false alarms on that land (12.6% → 10.4%) but lowered the mean site F1 (0.675 → 0.666), so the model stayed (`docs/experiments/hard_negatives.md`).

The embeddings do not cover 2026, so the app does not use them. The worst site scored 0.09, so the model does not work equally well everywhere.
Of 23 areas, 4 show clear growth from 2019 to 2026, 3 show no clear change, 5 are not measured reliably (including Tavan Tolgoi) and 11 are too small. All changes are provisional, because no labels exist after 2019.

**GenAI** (`genai/questions.json`: 20 questions; `genai/questions_law.json`: 9 law questions). Run with
`python genai/run_test.py <run name> [questions file] --repeat=3`. The AI does not give the same answer every time, so
since 12/14 every question is asked 3 times and we report the mean, the range, and how many questions were right in every run.

| Run | 20 questions | Law questions |
|---|---|---|
| First run, one pass (12/08) | 17 / 20 | – |
| One pass after fixes and law search (12/08–12/14) | 18–19 / 20 | 5–6 / 8 |
| 3 runs, before the law fixes (12/14) | 18.7 / 20 (range 18–19; 18 right in every run) | 6.3 / 8 (range 6–7; 6 right in every run) |
| **3 runs, final version (12/14)** | **19.0 / 20** (19 in every run) | **9.0 / 9** (9 in every run) |

The first score is the fairest: later runs use the same questions that showed us the problems, and the last row has one law
question more and stricter checks. The one miss is question 20: the answers are right, but the check now also wants
Tavan Tolgoi named, and they do not name it.

The score checks for expected words, so we also read the law answers against the law text. Reading found errors the score had
counted as right: a fine quoted from the old Criminal Code, and Minerals Law 39.7 quoted from an outdated copy inside the 2015
rehabilitation method. Both old texts are now out of the search, law parts are no longer cut in the middle of a sentence when a
sentence end is in reach, and an answer must name its article or order. The same question can still get a different answer, so a
person must check every law answer before using it.

### API responses (`backend/main.py`)
| Endpoint | Returns | Errors |
|---|---|---|
| `GET /health`, `/mines`, `/mines/{id}` | status, areas | 404 unknown area |
| `POST /predict` | `probability`, `is_mine`, `cutoff` for one pixel's 11 values | 422 missing or out-of-range value, 503 no model |
| `POST /explain/{id}` | `text` and `parts` {`observed`, `why`, `check`}: the AI note in 3 parts, 4–5 sentences | 502 `{detail, reason}` with `reason` = `numbers`, `sources` or `empty`; 429 too many requests; 503 Gemini not available |
| `POST /ask` | `answer`, `answered`, `sources`, and for law questions `notice` (not legal advice, date of the law copy) | 429 too many questions, 502 and 503 as above |

The 17 example questions on the Ask page (`data/questions.json`) have saved answers: they answer at once, cost no AI call and skip the API's own limit. The firewall's limit per visitor still counts them.

## Running in production
| What | How |
|---|---|
| Deploy | Vercel. The web app (`web/`) and the API (repo root) deploy from `main` on merge; each skips the build when only the other's files changed |
| Tests | GitHub Actions on every pull request: API tests (pytest) and the web type check and build |
| Uptime | GitHub Actions every 30 minutes: pages, `/api/health` and one saved answer (`.github/workflows/uptime.yml`) |
| Cost guard | Prepared questions and area notes are saved, so they cost nothing. New AI calls are rate-limited in the API (`backend/limits.py`), and the Vercel firewall allows 20 AI requests a minute per visitor |
| Secrets | The Gemini key lives only in Vercel and a local `.env`, never in git |

## Ethics and limitations
- The list suggests where to look first. It does not say that anyone broke a rule, and the inspector decides.
- The white border is the 2019 map by Maus et al. (2022), not our result. Mining outside it can be new, or missing from that map.
- We do not confirm rehabilitation. "Possibly recovered" means mine in 2019 but not in 2023 and 2026, and levelled bare ground can look the same. Vegetation is not used, because even undisturbed land here has almost none.
- An area that we could not measure can still need an inspection.
- The number check does not prove that a sentence is right. So the conclusions are made in code, and the AI only words them.
- A mining specialist confirmed 3 area names on satellite images (`docs/expert/EXPERT_REVIEW.md`); the other 20 are unknown, not guessed. Nothing is confirmed on site yet.

## Data
- Sentinel-2 surface reflectance (Copernicus, via Google Earth Engine)
- Mining polygons: Maus et al. (2022), global mining areas v2
- Administrative boundaries: FAO GAUL 2015
- Yearly images: EOxCloudless (https://cloudless.eox.at) by EOX IT Services GmbH, contains modified Copernicus Sentinel data 2019–2025, CC BY-NC-SA 4.0 (non-commercial)
- Sharpest photo and terrain: Esri World Imagery, Esri World Elevation

Raw and processed data files (CSV, GeoTIFF, GPKG) are kept in the team's shared drive, not in this repository.

### Licences and terms we follow
| Source | Licence or terms | What it means for ReLand |
|---|---|---|
| Maus et al. (2022) mine polygons, PANGAEA | CC BY-SA 4.0 | Files derived from them (`web/public/data/mines.geojson`, the 2019 borders and areas in `data/`) are shared under **CC BY-SA 4.0**, with credit to Maus et al. |
| EOxCloudless yearly images | CC BY-NC-SA 4.0 | Non-commercial use only, with credit to EOX and Copernicus. ReLand is a non-commercial student project |
| Sentinel-2 (Copernicus) | Free and open, with attribution | Credited in the app and here |
| Esri World Imagery and Elevation | Esri terms of use, attribution | Credit shown on the map |
| FAO GAUL 2015 boundaries | FAO terms: non-commercial use | Used only to select the study area |
| Laws and orders (`genai/knowledge_base/`) | Official texts from legalinfo.mn and FAOLEX | Copied as published, with the source link and the date taken (`sources.csv`). Every law answer in the app says it is **not legal advice** and to check the current text on legalinfo.mn (to check: that official texts are free of copyright under Mongolian law) |
| Reports (GROM, Asia Foundation, EITI, ADB, Maus paper) | Copyright or CC BY | Only short summaries written by the team, with links; no full text |
| Gemini API | Google API terms | Only our own facts and the user's question are sent; no personal data |

## Roadmap
- [x] Domain expert review on satellite images: names, 20 sample borders, 5 areas (`docs/expert/`)
- [ ] Domain expert checks the AI answers
- [ ] Compare results with high-resolution images of 10–15 mines
- [x] Measure every year 2019–2026, with an 8-year trend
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
