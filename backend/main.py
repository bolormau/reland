"""ReLand API: mining areas, live model predictions and AI explanations.

Based on the first API version by Шүрэнцэцэг (feat/backend-api).
"""
import json
import math
from pathlib import Path
from typing import Annotated

import joblib
import pandas as pd
from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import JSONResponse
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, ConfigDict, Field

import ask as qa
import explain as ai
import limits

ROOT = Path(__file__).resolve().parent
MODELS = ROOT / "models"


def load_mines() -> list[dict]:
    path = ROOT.parent / "data" / "mines.json"
    return json.loads(path.read_text(encoding="utf-8")) if path.exists() else []


def load_model():
    """Two Random Forests. Their average is the answer (ml/build_average.py)."""
    files = [MODELS / "model.joblib", MODELS / "model_emb.joblib"]
    if not all(f.exists() for f in files):
        return None, None
    return [joblib.load(f) for f in files], json.loads((MODELS / "model_info.json").read_text(encoding="utf-8"))


MINES = load_mines()
MODEL, INFO = load_model()

app = FastAPI(title="ReLand API", version="1.2.0")
app.add_middleware(CORSMiddleware, allow_origins=["http://localhost:3000"], allow_methods=["GET", "POST"], allow_headers=["*"])


class Pixel(BaseModel):
    """Reflectance is 0-1. The indices are calculated here, so a caller cannot send ones that do not match the bands."""
    model_config = ConfigDict(extra="ignore")
    B2: float = Field(ge=0, le=1)
    B3: float = Field(ge=0, le=1)
    B4: float = Field(ge=0, le=1)
    B8: float = Field(ge=0, le=1)
    B11: float = Field(ge=0, le=1)
    B12: float = Field(ge=0, le=1)
    B4_tex: float | None = Field(None, ge=0, le=1)
    B11_tex: float | None = Field(None, ge=0, le=1)
    NDVI_tex: float | None = Field(None, ge=0, le=2)
    elev: float | None = Field(None, ge=-500, le=9000)
    slope: float | None = Field(None, ge=0, le=90)
    # Google's satellite embedding of the same place and year: 64 signed bytes, as Google stores them.
    emb: list[Annotated[int, Field(ge=-127, le=127)]] | None = Field(None, min_length=64, max_length=64)


class Question(BaseModel):
    question: str = Field(min_length=3, max_length=300)


def ratio(a: float, b: float) -> float:
    return a / b if b else 0.0


def get_area(area_id: str) -> dict:
    area = next((m for m in MINES if m["id"] == area_id), None)
    if area is None:
        raise HTTPException(404, "Area not found")
    return area


@app.get("/health")
def health():
    return {"status": "ok", "mines": len(MINES), "model_loaded": MODEL is not None,
            "model": INFO["model"] if INFO else None, "ai_ready": ai.ready()}


@app.get("/mines")
def list_mines():
    return sorted(MINES, key=lambda m: m.get("priority_rank") or m["rank_2019_area"])


@app.get("/mines/{area_id}")
def one_mine(area_id: str):
    return get_area(area_id)


@app.post("/predict")
def predict(pixel: Pixel):
    if MODEL is None:
        raise HTTPException(503, "Model not loaded")
    v = pixel.model_dump()
    v["NDVI"] = ratio(pixel.B8 - pixel.B4, pixel.B8 + pixel.B4)
    v["NDWI"] = ratio(pixel.B3 - pixel.B8, pixel.B3 + pixel.B8)
    v["BSI"] = ratio((pixel.B11 + pixel.B4) - (pixel.B8 + pixel.B2), (pixel.B11 + pixel.B4) + (pixel.B8 + pixel.B2))
    missing = [f for f in INFO["features"] if v.get(f) is None] + (["emb"] if pixel.emb is None else [])
    if missing:
        raise HTTPException(422, f"Missing values: {', '.join(missing)}")
    v |= {name: math.copysign((q / 127.5) ** 2, q) for name, q in zip(INFO["emb_features"], pixel.emb)}
    columns = [INFO["features"], INFO["features"] + INFO["emb_features"]]
    p = sum(float(m.predict_proba(pd.DataFrame([[v[f] for f in c]], columns=c))[0, 1]) for m, c in zip(MODEL, columns)) / 2
    return {"probability": round(p, 4), "is_mine": p >= INFO["cutoff"], "cutoff": INFO["cutoff"], "model": INFO["model"]}


def held_back(e: "ai.CheckFailed") -> JSONResponse:
    """502 with why the AI reply was not shown: "numbers", "sources" or "empty"."""
    return JSONResponse({"detail": str(e), "reason": e.reason}, status_code=502)


SAVED_NOTES = set(json.loads(ai.CACHE.read_text(encoding="utf-8"))) if ai.CACHE.exists() else set()
PREPARED = {q if isinstance(q, str) else q.get("q", "") for q in qa.PREPARED}
BUSY = "Хэт олон асуулт ирлээ. Нэг минутын дараа дахин оролдоно уу. (Too many requests, try again in a minute.)"


def check_limit(request: Request) -> None:
    if not limits.allow(limits.caller(request.headers, request.client.host if request.client else None)):
        raise HTTPException(429, BUSY, headers={"Retry-After": "60"})


@app.post("/explain/{area_id}")
def explain(area_id: str, request: Request):
    area = get_area(area_id)
    if area_id not in SAVED_NOTES:  # saved notes cost nothing
        check_limit(request)
    try:
        return {"id": area_id, **ai.explain(area)}
    except ai.NotReady as e:
        raise HTTPException(503, str(e))
    except ai.CheckFailed as e:
        return held_back(e)


@app.post("/ask")
def ask(q: Question, request: Request):
    if q.question.strip() not in PREPARED:  # prepared questions have saved answers
        check_limit(request)
    try:
        return qa.ask(q.question.strip(), MINES)
    except ai.NotReady as e:
        raise HTTPException(503, str(e))
    except ai.CheckFailed as e:
        return held_back(e)
