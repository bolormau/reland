# ReLand

Satellite- and AI-based monitoring of mining land disturbance and rehabilitation in Ömnögovi, Mongolia.

> Status: work in progress (AI Changemakers 100×100 Capstone, team 20).

**Live app:** https://reland-smoky.vercel.app

## Problem
Ömnögovi covers about 165,000 km², and its mines are spread across the desert. Visiting every site on the ground takes a lot of time and travel. ReLand uses free satellite images to suggest where to inspect first.

## Users
Aimag and soum environmental inspectors.

## How it works
Sentinel-2 imagery → pixel classifier (mine / not mine) → per-area change since 2019 → grouped inspection list → AI explanations in Mongolian.

## Features
| # | Feature | Description |
|---|---|---|
| F1 | 3D map | 23 mining areas on a 3D globe, with a satellite image for each year from 2019 to 2025 |
| F2 | AI view | The model's result at 450 points per area in 2019, 2023 and 2026. Click a point to run the trained model live |
| F3 | Change view | A year-by-year replay of what happened to each point since 2019 (measured in 2019, 2023 and 2026): newly disturbed, still disturbed, or possibly recovered (must be checked on site) |
| F4 | Inspection list | Areas in four groups: expanded, needs a visual check, no clear change, too small. No hidden weights |
| F5 | Area card and inspection sheet | Area over time, uncertainty range, and a printable A4 sheet with 2019 and 2025 images |
| F6 | AI note | Gemini words the measured facts in Mongolian. Code checks that every number matches the data |
| F7 | Ask ReLand | Answers questions from our own knowledge base and measurements only, names its sources, and says so when the data has no answer |

## Tech stack
- **Data & ML:** Google Earth Engine (Python), Colab, pandas, geopandas, scikit-learn, XGBoost
- **Backend:** FastAPI
- **Frontend:** Next.js + CesiumJS (Vercel)
- **GenAI:** Gemini API with a small knowledge base that is sent in full with each question (no search step yet), source links and a number check

## Repository structure
```
web/        Next.js + CesiumJS app
frontend/   first Leaflet prototype
backend/    FastAPI service
genai/      knowledge base, 20 test questions and scores
ml/         notebooks and training code
data/       small committed outputs (e.g. mines.json); raw data is not in git
docs/       project documentation
```

## Setup
1. Copy `.env.example` to `.env` and fill in the values. Never commit `.env`.
2. **ML:** run `ml/notebooks/01_data_extraction.ipynb` and `ml/colab_area_points.py` in Colab, then locally:
   ```bash
   python ml/train.py v3_train.csv            # compares the models and saves backend/models/model.joblib
   python ml/build_changes.py area_points.csv v3_train.csv # yearly change and inspection order -> mines.json
   ```
   Optional: `cd backend && python make_notes.py` writes the AI notes again (needs `GEMINI_API_KEY`), and the scripts in `web/scripts/` download the yearly images and photo dates.
3. **Backend** (from the repo folder):
   ```bash
   pip install -r backend/requirements.txt
   python -m uvicorn main:app --app-dir backend --port 8000
   ```
4. **Web app** (in a second terminal): `cd web && npm install && npm run dev`, then open http://localhost:3000

5. **Deploy on Vercel:** the API is deployed from the repo folder (`server.py`, `pyproject.toml`) and needs `GEMINI_API_KEY`. The web app is deployed from `web/` and needs `API_URL`, the address of the API. In each folder: `vercel deploy --prod`.

## Data
- Sentinel-2 surface reflectance (Copernicus, via Google Earth Engine)
- Mining polygons: Maus et al. (2022), global mining areas v2
- Administrative boundaries: FAO GAUL 2015
- Yearly images: EOxCloudless (https://cloudless.eox.at) by EOX IT Services GmbH, contains modified Copernicus Sentinel data 2019–2025, CC BY-NC-SA 4.0 (non-commercial)
- Sharpest photo and terrain: Esri World Imagery, Esri World Elevation

Raw and processed data files (CSV, GeoTIFF, GPKG) are kept in the team's shared drive, not in this repository.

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

The later runs use the same questions that showed us the problems, so the first score is the fairer one. The score checks for expected words. A person still has to check the meaning and the Mongolian.

## Team
| Name | Role |
|---|---|
| Болормаа | PM, data & ML, frontend, 3D map |
| Шүрэнцэцэг | Backend (FastAPI), API, deployment |
| Отгонбаяр | GenAI: knowledge base, RAG |
| Отгонжаргал | Domain expert: mining geotechnics, evaluation questions |
| Хувьтөгөлдөр | GenAI scoring, checklist |

## Ethics and limitations
- The list suggests where to look first. It does not say that anyone broke a rule, and the inspector decides.
- The white border is the 2019 map by Maus et al. (2022), not our result. Mining outside it can be new, or missing from that map.
- We do not confirm rehabilitation. "Possibly recovered" means mine in 2019 but not in 2023 and 2026, and levelled bare ground can look the same. Vegetation is not used, because even undisturbed land here has almost none.
- An area that we could not measure can still need an inspection.
- The number check does not prove that a sentence is right. So the conclusions are made in code, and the AI only words them.
- The area names still need to be confirmed by a domain expert.

## License
_To decide._
