"""Estimate each area's disturbed land and relative vegetation for every measured year (2019-2025), and update mines.json.

Usage: python ml/build_changes.py <area_points_yearly.csv> <v3_train.csv> <area_embeddings.csv>

Method: the same points and the same model are used in every year.
The model is the average of two Random Forests, one with Google's satellite embeddings (ml/build_average.py). The embeddings end in 2025, so the app does too.
Each area is measured with models trained WITHOUT that area and without any point within about 20 km, exactly as in ml/experiments/embeddings.py. Otherwise the model remembers the 2019 pixels it was
trained on, finds more mine in 2019 than in other years, and shows false decreases.
  disturbed area = km2 inside the 2019 border x share of points called "mine"
                 + km2 within 1 km outside it x (share called "mine" - share in the undisturbed reference ring)
The reference ring (2-5 km away) shows how often the model is wrong on ordinary desert in that year.
A change is shown only if its 90% bootstrap interval excludes zero. Areas under 0.5 km2 are too small to measure.
If the model finds less than half of the mapped 2019 mine, it is not reliable there and no change is shown.
Yearly data (2019-2025): a cloudy summer leaves a gap for that point, not a lost point. A year is used only if at least
half of the points in each part were clear; skipped years are listed in cloudy_years. With 5 or more usable years the
trend is the least-squares slope in km2 per year, with a 90% range from resampling points.
No borders exist after ~2019, so every result is provisional. 300 points of 2025 were checked by eye (docs/experiments/checked_points.md).
"""
import json
import sys
from pathlib import Path

import numpy as np
import pandas as pd

sys.path.insert(0, str(Path(__file__).resolve().parent / "experiments"))
from embeddings import E, F, check_match, predict  # noqa: E402

ROOT = Path(__file__).resolve().parents[1]
MIN_KM2, MIN_FOUND, BOOT = 0.5, 0.5, 1000
MIN_CLEAR, MIN_TREND_YEARS, BOOT_TREND = 0.5, 5, 300  # a year needs half the points clear; a trend needs 5 years
# Areas whose measured size the checked points do not support (docs/experiments/checked_points.md, MODEL_CARD.md).
# The growth itself is visible in the images, so the area stays in its group, but the app asks a person to check the km².
# By eye: 2025 mine area estimated from the checked points that fall in this area, with a 90% range. Never used for training.
SIZE_CHECK = {"omn-04": {"by_eye_km2": 2.9, "by_eye_range_km2": [0.4, 5.9], "points": 14}}
info = json.loads((ROOT / "backend/models/model_info.json").read_text())
a, v3, emb = (pd.read_csv(p) for p in sys.argv[1:4])
check_match(v3, emb)
# Only the years that have embeddings stay.
a = a.merge(emb.loc[emb.aid != "check", ["pid", "year"] + E], on=["pid", "year"], validate="one_to_one")
clear = a.dropna(subset=F + E)
a["prob"] = predict(v3, clear).set_index(["pid", "year"])["average"].reindex(pd.MultiIndex.from_frame(a[["pid", "year"]])).values
a = a[a["prob"].notna()].copy()
a["mine"] = (a["prob"] >= info["cutoff"]).astype(float)
years = sorted(a["year"].unique())
first, last = years[0], years[-1]
# The point history (new / still / possibly recovered) needs two later years that agree: 2023 and the last one, 2025.
MID = 2023 if 2023 in years else years[len(years) // 2]
THREE = [first, MID, last]
rng = np.random.default_rng(42)
rng_trend = np.random.default_rng(43)  # its own seed, so adding the trend does not move the change ranges


def area(km2_in, km2_out, p_in, p_out, p_ref):
    return km2_in * p_in + km2_out * np.maximum(0, p_out - p_ref)


path = ROOT / "web/public/data/mines.json"
mines = json.loads(path.read_text())
for mine in mines:
    s = a[a["aid"] == mine["id"]]
    km2 = s.groupby("part")["part_km2"].first()
    # t: points with a clear image in 2019, 2023 and 2025. The change and its range compare the same points (paired).
    # tall: every point and every year; a cloudy summer leaves a gap, not a lost point.
    tall = {part: s[s["part"] == part].pivot(index="pid", columns="year", values="mine").reindex(columns=years) for part in ["in", "out", "ref"]}
    t = {k: v[THREE].dropna() for k, v in tall.items()}
    share = lambda idx, yr: {k: t[k][yr].values[idx[k]].mean(axis=-1) for k in t}
    full = {k: np.arange(len(t[k])) for k in t}
    # A year counts only if at least MIN_CLEAR of the points in every part had a clear image.
    clear_share = {yr: min(float(tall[k][yr].notna().mean()) for k in tall) for yr in years}
    used = [yr for yr in years if yr in THREE or clear_share[yr] >= MIN_CLEAR]
    est = {}
    for yr in used:
        if yr in THREE:
            p = share(full, yr)
        else:
            p = {k: float(np.nanmean(tall[k][yr].values)) for k in tall}
        est[yr] = float(area(km2["in"], km2["out"], p["in"], p["out"], p["ref"]))
    idx = {k: rng.integers(0, len(t[k]), (BOOT, len(t[k]))) for k in t}
    p0, p1 = share(idx, first), share(idx, last)
    diff = area(km2["in"], km2["out"], p1["in"], p1["out"], p1["ref"]) - area(km2["in"], km2["out"], p0["in"], p0["out"], p0["ref"])
    lo, hi = np.percentile(diff, [5, 95])
    # Trend over every usable year: least-squares slope, with a 90% range from resampling points.
    trend = None
    if mine["area_km2"]["2019"] >= MIN_KM2 and len(used) >= MIN_TREND_YEARS:
        yrs = np.array(used, float)
        arr = {k: tall[k][used].values for k in tall}  # points x years, NaN where cloudy
        def slope(rows):
            with np.errstate(invalid="ignore"):
                p = {k: np.nanmean(arr[k][rows[k]], axis=0) for k in arr}
            y = area(km2["in"], km2["out"], p["in"], p["out"], p["ref"])
            return float(np.polyfit(yrs, y, 1)[0])
        boot = [slope({k: rng_trend.integers(0, len(arr[k]), len(arr[k])) for k in arr}) for _ in range(BOOT_TREND)]
        trend = {"km2_per_year": round(slope({k: np.arange(len(arr[k])) for k in arr}), 3),
                 "range": [round(float(np.percentile(boot, 5)), 3), round(float(np.percentile(boot, 95)), 3)], "years": [int(y) for y in used]}
    found = float(t["in"][first].mean())  # share of the mapped 2019 mine that the model finds
    mine["found_2019"] = round(found, 2)
    big, clear = mine["area_km2"]["2019"] >= MIN_KM2 and found >= MIN_FOUND, bool(lo > 0 or hi < 0)
    nd = s.groupby(["part", "year"])["NDVI"].median()
    veg = {str(yr): round(float(nd["in", yr] / nd["ref", yr]), 2) for yr in THREE}
    mine["model_area_km2"] = {str(yr): round(est[yr], 2) for yr in used} if big else None
    mine["trend"] = trend if big else None
    mine["cloudy_years"] = [int(yr) for yr in years if yr not in used]
    mine["change_km2"] = round(est[last] - est[first], 2) if big else None
    mine["change_range_km2"] = [round(float(lo), 2), round(float(hi), 2)] if big else None
    mine["change_pct"] = round(100 * (est[last] - est[first]) / est[first], 1) if big and clear and est[first] > 0 else None
    mine["change_status"] = "too_small" if mine["area_km2"]["2019"] < MIN_KM2 else "unreliable" if found < MIN_FOUND else "unclear" if not clear else "growth" if lo > 0 else "decline"
    # What happened to each point. A change counts only if 2023 and 2025 agree, which removes most one-year mistakes.
    # The same numbers for the reference ring show how many changes the model "sees" on land that nobody touched.
    if big:
        pct = lambda v: round(100 * float(v.mean()), 1)
        new = {k: (t[k][first] == 0) & (t[k][MID] == 1) & (t[k][last] == 1) for k in t}
        back = {k: (t[k][first] == 1) & (t[k][MID] == 0) & (t[k][last] == 0) for k in t}
        mine["point_change"] = {"in_points": len(t["in"]), "out_points": len(t["out"]), "ref_points": len(t["ref"]), "in_stay_pct": pct(t["in"][THREE].all(axis=1)),
                                "in_back_pct": pct(back["in"]), "out_new_pct": pct(new["out"]), "ref_new_pct": pct(new["ref"])}
    else:
        mine["point_change"] = None
    mine["veg_ratio"] = veg  # kept for research only: natural vegetation here is too sparse to judge rehabilitation
    mine["ndvi_recovery"] = round(veg[str(last)] - veg[str(first)], 2)
    mine["reference_false_alarm"] = {str(yr): round(float(tall["ref"][yr].mean()), 3) for yr in used}

# Inspection order: by group, then by measured growth or by size. No weights, so anyone can check it.
# Areas where the model failed come second: we know least about them, so a person should look.
GROUPS = ["growth", "decline", "unreliable", "unclear", "too_small"]
order = lambda m: (GROUPS.index(m["change_status"]), -m["change_km2"] if m["change_status"] == "growth" else -m["area_km2"]["2019"])
for r, m in enumerate(sorted(mines, key=order), 1):
    m["priority_rank"] = r
    m["flags"] = ["growth"] if m["change_status"] == "growth" else []
    m["size_check"] = SIZE_CHECK.get(m["id"]) if m["change_status"] in ("growth", "decline") else None
    if m["size_check"] is None:
        m.pop("size_check")
    for old in ("priority_score", "priority_parts"):
        m.pop(old, None)

# One small file per area for the "AI" view on the map: each point, the result in each year, and the values the model needs.
INPUTS = ["B2", "B3", "B4", "B8", "B11", "B12", "B4_tex", "B11_tex", "NDVI_tex"]
out = ROOT / "web/public/data/points"
out.mkdir(exist_ok=True)
# A point is shown if 2019, 2023 and 2025 are clear. A cloudy year in between repeats the year before it,
# like the map, which keeps the last measured result until the next one.
for aid, s in a.dropna(subset=INPUTS).groupby("aid"):
    pts, codes = [], []
    for (part, _), g in s.groupby(["part", "pid"]):
        g = g.set_index("year").reindex(years)
        if g.loc[THREE, "prob"].isna().any():
            continue
        g = g.ffill()
        pts.append({"lon": round(g["lon"].iloc[0], 5), "lat": round(g["lat"].iloc[0], 5), "part": part, "p": [round(v, 2) for v in g["prob"]],
                    "v": [[round(x, 4) for x in r] for r in g[INPUTS].values.tolist()]})
        # Google stores each embedding number as one signed byte q, with value = sign(q) * (q / 127.5)^2. We store the same byte.
        x = g[E].values
        codes.append(np.round(np.sign(x) * np.sqrt(np.abs(x)) * 127.5).astype(np.int8))
    (out / f"{aid}.json").write_text(json.dumps({"years": [int(y) for y in years], "inputs": INPUTS, "cutoff": info["cutoff"], "points": pts}, separators=(",", ":")))
    (out / f"{aid}.emb.bin").write_bytes(np.stack(codes).tobytes())  # points x years x 64, read only when a point is tapped

text = json.dumps(mines, ensure_ascii=False, indent=1)
path.write_text(text)
(ROOT / "data/mines.json").write_text(text)
cols = ["id", "name", "priority_rank", "change_km2", "change_range_km2", "change_status", "found_2019"]
t = pd.DataFrame(mines)
t["maus"] = [m["area_km2"]["2019"] for m in mines]
t["model"] = t["model_area_km2"]
print(t.sort_values("priority_rank")[cols + ["maus", "model"]].to_string(index=False))
print(a.groupby(["part", "year"])["mine"].mean().unstack().round(3))
print("Reference false alarms:", {yr: round(float(a[(a.part == 'ref') & (a.year == yr)].mine.mean()), 3) for yr in years})
