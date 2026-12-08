# ReLand

Satellite- and AI-based monitoring of mining land disturbance and rehabilitation in Ömnögovi, Mongolia.

> Status: work in progress (AI Changemakers 100×100 Capstone, team 20).

## Problem
_TODO: 2–3 sentences on why mining disturbance and rehabilitation are hard to monitor today._

## Users
Aimag and soum environmental inspectors.

## How it works
Sentinel-2 imagery → pixel classifier (mine / not mine) → per-mine area, change and vegetation recovery → ranked inspection list → AI explanation in Mongolian.

## Features
| # | Feature | Description |
|---|---|---|
| F1 | 3D map | Mines on a 3D globe (Next.js + CesiumJS) |
| F2 | Inspection list | Top-10 mines ranked for inspection |
| F3 | Mine scorecard | Area, change, vegetation recovery, flags |
| F4 | AI explanation | Gemini + RAG explanation in Mongolian |

## Tech stack
- **Data & ML:** Google Earth Engine (Python), Colab, pandas, geopandas, scikit-learn, XGBoost
- **Backend:** FastAPI
- **Frontend:** Next.js + CesiumJS (Vercel)
- **GenAI:** Gemini API, retrieval-augmented generation (RAG)

## Repository structure
```
web/        Next.js + CesiumJS app
frontend/   first Leaflet prototype
backend/    FastAPI service
genai/      knowledge base, RAG, explanations
ml/         notebooks and training code
data/       small committed outputs (e.g. mines.json); raw data is not in git
docs/       project documentation
```

## Setup
1. Copy `.env.example` to `.env` and fill in the values. Never commit `.env`.
2. **ML:** run `ml/notebooks/01_data_extraction.ipynb` and `ml/colab_area_points.py` in Colab, then locally:
   ```bash
   python ml/train.py v3_train.csv            # compares the models and saves backend/models/model.joblib
   python ml/build_changes.py area_points.csv # yearly change, vegetation and priority -> mines.json
   ```
3. **Backend** (from the repo folder):
   ```bash
   pip install -r backend/requirements.txt
   python -m uvicorn main:app --app-dir backend --port 8000
   ```
4. **Web app** (in a second terminal): `cd web && npm install && npm run dev`, then open http://localhost:3000

## Data
- Sentinel-2 surface reflectance (Copernicus, via Google Earth Engine)
- Mining polygons: Maus et al. (2022), global mining areas v2
- Administrative boundaries: FAO GAUL 2015

Raw and processed data files (CSV, GeoTIFF, GPKG) are kept in the team's shared drive, not in this repository.

## Evaluation
_TODO: model comparison (spatial vs random cross-validation) and GenAI test-question accuracy._

| Model | CV type | Metric | Score |
|---|---|---|---|
| _TODO_ | | | |

## Team
| Name | Role |
|---|---|
| Болормаа | PM, data & ML, frontend, 3D map |
| Шүрэнцэцэг | Backend (FastAPI), API, deployment |
| Отгонбаяр | GenAI: knowledge base, RAG |
| Отгонжаргал | Domain expert: mining geotechnics, evaluation questions |
| Хувьтөгөлдөр | GenAI scoring, checklist |

## Ethics and limitations
_TODO_

## License
_To decide._
