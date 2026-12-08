from pathlib import Path
import json
import os

import joblib
import pandas as pd
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, ConfigDict, Field

ROOT = Path(__file__).resolve().parent
WORKSPACE = ROOT.parent
MINES_PATH = WORKSPACE / "data" / "mines.json"
MODEL_PATH = ROOT / "models" / "reland_best_model.pkl"

MINES = json.loads(MINES_PATH.read_text(encoding="utf-8"))
FEATURES = [
    "B2", "B3", "B4", "B8", "B11", "B12",
    "NDVI", "NDWI", "BSI", "elev", "slope",
    "NDMI", "SWIR_ratio", "Brightness", "RedEdge_proxy",
]


def load_model():
    if not MODEL_PATH.exists():
        return None
    bundle = joblib.load(MODEL_PATH)
    model = bundle["model"]
    if list(bundle["features"]) != FEATURES:
        raise RuntimeError("Model feature order does not match API feature contract")
    return model, float(bundle["threshold"])


MODEL_BUNDLE = load_model()
app = FastAPI(title="ReLand API", version="1.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


class PixelFeatures(BaseModel):
    model_config = ConfigDict(extra="forbid")

    B2: float = Field(ge=0, le=1)
    B3: float = Field(ge=0, le=1)
    B4: float = Field(ge=0, le=1)
    B8: float = Field(ge=0, le=1)
    B11: float = Field(ge=0, le=1)
    B12: float = Field(ge=0, le=1)
    elev: float = Field(ge=-500, le=9000)
    slope: float = Field(ge=0, le=90)
    NDVI: float | None = None
    NDWI: float | None = None
    BSI: float | None = None
    NDMI: float | None = None
    SWIR_ratio: float | None = None
    Brightness: float | None = None
    RedEdge_proxy: float | None = None


def engineered_features(pixel: PixelFeatures) -> dict:
    values = pixel.model_dump()
    ndvi = values["NDVI"]
    ndwi = values["NDWI"]
    bsi = values["BSI"]
    ndmi = values["NDMI"]
    swir_ratio = values["SWIR_ratio"]
    brightness = values["Brightness"]
    red_edge = values["RedEdge_proxy"]

    values["NDVI"] = ndvi if ndvi is not None else (pixel.B8 - pixel.B4) / (pixel.B8 + pixel.B4)
    values["NDWI"] = ndwi if ndwi is not None else (pixel.B3 - pixel.B8) / (pixel.B3 + pixel.B8)
    values["BSI"] = bsi if bsi is not None else ((pixel.B11 + pixel.B4) - (pixel.B8 + pixel.B2)) / ((pixel.B11 + pixel.B4) + (pixel.B8 + pixel.B2))
    values["NDMI"] = ndmi if ndmi is not None else (pixel.B8 - pixel.B11) / (pixel.B8 + pixel.B11)
    values["SWIR_ratio"] = swir_ratio if swir_ratio is not None else pixel.B11 / pixel.B12
    values["Brightness"] = brightness if brightness is not None else (pixel.B2 + pixel.B3 + pixel.B4 + pixel.B8 + pixel.B11 + pixel.B12) / 6
    values["RedEdge_proxy"] = red_edge if red_edge is not None else values["NDVI"]
    return values


@app.get("/health")
def health():
    return {
        "status": "ok",
        "model_loaded": MODEL_BUNDLE is not None,
        "model_type": "HistGradientBoostingClassifier",
        "threshold": MODEL_BUNDLE[1] if MODEL_BUNDLE else None,
        "feature_count": len(FEATURES),
        "mines": len(MINES),
    }


@app.get("/mines")
def list_mines():
    return sorted(MINES, key=lambda mine: mine["priority_score"], reverse=True)


@app.get("/mines/{mine_id}")
def get_mine(mine_id: str):
    mine = next((item for item in MINES if item["id"] == mine_id), None)
    if mine is None:
        raise HTTPException(status_code=404, detail="Mine not found")
    return mine


@app.post("/predict")
def predict(pixel: PixelFeatures):
    if MODEL_BUNDLE is None:
        raise HTTPException(status_code=503, detail="Model not loaded")
    model, threshold = MODEL_BUNDLE
    features = engineered_features(pixel)
    row = pd.DataFrame([[features[name] for name in FEATURES]], columns=FEATURES)
    probability = float(model.predict_proba(row)[0, 1])
    return {
        "mine_probability": round(probability, 4),
        "label": int(probability >= threshold),
        "label_text": "Уурхай" if probability >= threshold else "Уурхай биш",
        "threshold": threshold,
        "features_used": FEATURES,
    }


@app.post("/explain/{mine_id}")
def explain(mine_id: str):
    mine = get_mine(mine_id)
    changes = mine["area_km2"]
    start = changes.get("2019", 0)
    end = changes.get("2025", start)
    flags = ", ".join(mine["flags"]) if mine["flags"] else "онцгой тэмдэглэгээгүй"
    text = (
        f"{mine['name']} газрын эвдэрсэн талбай нь 2019 онд {start:.1f} км², "
        f"2025 онд {end:.1f} км² болж {mine['change_pct']:.1f}%-иар өөрчлөгдсөн. "
        f"Ургамлын нөхөн сэргэлтийн үзүүлэлт {mine['ndvi_recovery']:.2f}, "
        f"онцлог тэмдэг: {flags}. Энэ газрыг хөндөлттэй/эрсдэлтэй гэж урьдчилан "
        f"{mine['priority_score']:.2f} эрэмбийн оноогоор ангилсан."
    )
    return {"mine_id": mine_id, "explanation": text, "provider": "ReLand heuristic"}


FRONTEND = WORKSPACE / "frontend"
if FRONTEND.exists():
    app.mount("/", StaticFiles(directory=FRONTEND, html=True), name="frontend")
