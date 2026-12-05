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
frontend/   Next.js + CesiumJS app
backend/    FastAPI service
genai/      knowledge base, RAG, explanations
ml/         notebooks and training code
data/       small committed outputs (e.g. mines.json); raw data is not in git
docs/       project documentation
```

## Setup
1. Copy `.env.example` to `.env` and fill in the values. Never commit `.env`.
2. **ML:** _TODO_
3. **Backend:** _TODO_
4. **Frontend:** _TODO_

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
