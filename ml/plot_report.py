"""Checks rehabilitation plots from space: was the land left alone, and is it as green as the untouched land around it?

Usage:  python ml/plot_report.py <plots.geojson> <report id> [--cache DIR]
Writes: web/public/data/reports/<report id>.json and one image per plot and year shown.
Needs:  numpy, rasterio, pillow (pip install rasterio pillow). No login and no key.

Data: Copernicus Sentinel-2 L2A, summers (June-September), read from the public archive on AWS. Free for commercial use with the
credit "Contains modified Copernicus Sentinel data". The app's EOX yearly images are NON-commercial, so a report never uses them.

plots.geojson: one Polygon per plot in WGS84 with these properties
  id, name_mn, name_en, why_mn, why_en
  claim: null, or {"year": 2022, "kind": "technical" | "biological"} = what the company says it finished, and when

How a plot is judged (fixed rules, no AI model, so anyone can check them):
  changed[y]  share of the plot whose brightness changed by more than about 20% since the last clear summer, after removing the
              change that the untouched land also shows (light, dust in the air, rain)
  worked      changed >= 20%: digging, dumping or levelling. 10-20%: some change, a person must look.
  plants[y]   the share of untouched patches (300 m) nearby that are less green than the plot in the same summer.
              0 = barer than all of them. In a dry summer even untouched desert is as bare as a fresh dump, so no value is given.
Answers to a claim:
  no       the land was worked again in a later summer
  yes      technical: no change after the claimed year, for at least 2 summers
           biological: the same, and in the last 2 summers with a plant value the plot is greener than 10% of the untouched patches
  unclear  everything else, also small yearly changes that add up to 10% of the plot since the claimed year. Few plants are never a "no": young Gobi plants are too sparse for 10 m images.
A "yes" means the images agree with the claim. It is not proof of rehabilitation: topsoil, soil tests and plants need a visit.
The limits were set on plots at Tavan Tolgoi that we could judge by eye. They have not been tested at another mine yet.
The report prints how often untouched patches are called "worked" by mistake (false_worked).
"""
import argparse
import json
import math
import os
import sys
import time
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[1]
YEARS = list(range(2019, 2027))
BANDS = ["blue", "green", "red", "nir", "swir16", "swir22"]
SCENES, MAX_CLOUD = 8, 30
CLEAR = [4, 5, 6, 7]                # Sentinel-2 scene classes: plants, bare land, water, unclassified
MARGIN_KM, AWAY_KM = 4.0, 1.5       # image around the plots; untouched land is at least this far from mines and plots
BIG, WORKED, SOME = 0.20, 0.20, 0.10  # a pixel changed; a plot was worked; a plot shows some change
DRY = 1.4                           # plants are judged only if untouched land is 1.4 times greener than fresh dumps
PLANTS_OK, QUIET_YEARS = 10, 2
PATCH = 30                          # 300 m patches of untouched land
MIN_PIXELS, MIN_CLEAR = 100, 0.8    # 100 pixels = 1 ha; a summer counts only if 80% of the plot was clear
SEARCH = "https://earth-search.aws.element84.com/v1/search"


# ---------- rules (no internet needed, tested in backend/test_plot_report.py) ----------
def ndvi(x):
    return (x[3] - x[2]) / (x[3] + x[2])


def change(a, b, ref):
    """Size of each pixel's change between two summers (0.2 = about 20%), without the change that untouched land also shows."""
    with np.errstate(all="ignore"):
        d = np.log(np.clip(b, 1e-3, None)) - np.log(np.clip(a, 1e-3, None))
        d -= np.nanmedian(d[:, ref], axis=1)[:, None, None]
        return np.sqrt(np.mean(d ** 2, axis=0))


def patches(ref, size=PATCH):
    h, w = ref.shape
    return [np.s_[i:i + size, j:j + size] for i in range(0, h - size + 1, size) for j in range(0, w - size + 1, size)
            if ref[i:i + size, j:j + size].all()]


def context(images, ref, size=PATCH):
    """What every plot is compared with: the change maps, the greenness of untouched patches, dry summers and the error rate."""
    years, spots = sorted(images), patches(ref, size)
    if len(spots) < 20:
        raise ValueError(f"only {len(spots)} untouched patches near the plots; a fair comparison needs at least 20")
    ctx, wrong, prev = {}, [], None
    for y in years:
        v = ndvi(images[y])
        c = change(images[prev], images[y], ref) if prev is not None else None
        ratio = None
        if c is not None:
            fresh = ~ref & (c > 0.3)
            if fresh.sum() >= MIN_PIXELS:
                ratio = float(np.nanmedian(v[ref]) / max(np.nanmedian(v[fresh]), 0.01))
            big = [np.nanmean(c[s] > BIG) for s in spots]
            wrong += [b >= WORKED for b in big if np.isfinite(b)]
        ctx[y] = {"ndvi": v, "change": c, "dry": None if ratio is None else ratio < DRY,
                  "patches": np.array([np.nanmedian(v[s]) for s in spots if np.isfinite(v[s]).mean() > 0.5])}
        prev = y
    return ctx, {"false_worked": round(float(np.mean(wrong)), 3) if wrong else None, "patches": len(spots)}


def measure(images, plot, ref, ctx):
    """One row per summer: changed (share, or None), plants (0-100, or None) and whether the summer was dry."""
    rows, prev = [], None
    for y in sorted(images):
        ok = plot & np.isfinite(images[y]).all(axis=0)
        r = {"year": int(y), "changed": None, "plants": None, "dry": ctx[y]["dry"]}
        if ok.sum() / plot.sum() >= MIN_CLEAR:
            if prev is not None:
                # After a cloudy summer the plot is compared with its last clear summer.
                c = ctx[y]["change"] if prev == sorted(images)[sorted(images).index(y) - 1] else change(images[prev], images[y], ref)
                both = ok & np.isfinite(c)
                if both.sum() / plot.sum() >= MIN_CLEAR:
                    r["changed"] = round(float((c[both] > BIG).mean()), 3)
            if ctx[y]["dry"] is False:
                r["plants"] = round(100 * float((ctx[y]["patches"] < np.nanmedian(ctx[y]["ndvi"][ok])).mean()))
            prev = y
        rows.append(r)
    return rows


def state(rows):
    """What the images show without any claim."""
    seen = [r for r in rows if r["changed"] is not None]
    worked = [r["year"] for r in seen if r["changed"] >= WORKED]
    last = worked[-1] if worked else None
    moved = [r["year"] for r in seen if r["changed"] >= SOME]
    quiet = sum(r["year"] > (moved[-1] if moved else 0) for r in seen)
    kind = "unknown" if not seen else "quiet" if quiet >= QUIET_YEARS else "worked" if last and last >= seen[-1]["year"] - 1 else "some"
    return {"last_worked": last, "last_change": moved[-1] if moved else None, "quiet_summers": quiet, "state": kind}


def plants_state(rows):
    """like: within the normal range of untouched land; bare: barer; unknown: fewer than 2 summers wet enough to tell."""
    v = [r["plants"] for r in rows if r["plants"] is not None][-QUIET_YEARS:]
    if len(v) < QUIET_YEARS:
        return "unknown"
    return "like" if min(v) >= PLANTS_OK else "bare" if max(v) < PLANTS_OK else "unknown"


def slow_change(images, plot, ref, year):
    """Share of the plot that changed between the claimed year and the last clear summer. Catches small yearly changes that add up."""
    clear = [y for y in sorted(images) if (plot & np.isfinite(images[y]).all(axis=0)).sum() / plot.sum() >= MIN_CLEAR]
    if year not in clear or clear[-1] <= year:
        return None
    c = change(images[year], images[clear[-1]], ref)[plot]
    return round(float((c[np.isfinite(c)] > BIG).mean()), 3)


def answer(rows, claim, slow=None):
    """Compares a claim with the images: yes, no, unclear, or None without a claim."""
    if not claim:
        return None
    after = [r for r in rows if r["year"] > claim["year"] and r["changed"] is not None]
    if any(r["changed"] >= WORKED for r in after):
        return "no"
    if len(after) < QUIET_YEARS or any(r["changed"] >= SOME for r in after):
        return "unclear"
    if claim["kind"] == "technical":
        return "unclear" if slow is not None and slow >= SOME else "yes"
    return "yes" if plants_state([r for r in rows if r["year"] > claim["year"]]) == "like" else "unclear"


def check_plots(geo):
    """Stops early with a clear message instead of making a wrong report."""
    ids = [f["properties"].get("id") for f in geo["features"]]
    if not ids or len(set(ids)) != len(ids) or not all(ids):
        raise ValueError("every plot needs its own id")
    for f in geo["features"]:
        p, g = f["properties"], f["geometry"]
        if g["type"] != "Polygon":
            raise ValueError(f"{p['id']}: the geometry must be one Polygon")
        if not all(-180 <= x <= 180 and -90 <= y <= 90 for ring in g["coordinates"] for x, y, *_ in ring):
            raise ValueError(f"{p['id']}: coordinates must be longitude, latitude in WGS84")
        c = p.get("claim")
        if c and (c.get("kind") not in ("technical", "biological") or not isinstance(c.get("year"), int)):
            raise ValueError(f"{p['id']}: claim needs a year and a kind (technical or biological)")


# ---------- images ----------
def scenes(box, year):
    body = {"collections": ["sentinel-2-l2a"], "bbox": box, "datetime": f"{year}-06-01T00:00:00Z/{year}-09-30T23:59:59Z",
            "query": {"eo:cloud_cover": {"lt": MAX_CLOUD}}, "limit": 250}
    r = urllib.request.Request(SEARCH, data=json.dumps(body).encode(), headers={"Content-Type": "application/json"})
    found = json.load(urllib.request.urlopen(r, timeout=60))["features"]
    tiles = {}
    for f in found:
        tiles.setdefault(f["properties"].get("grid:code"), []).append(f)
    best = {}
    # One tile only, the one that covers the box; the newest processing of each day.
    for f in max((t for t in tiles.values() if covers(t[0]["bbox"], box)), key=len, default=[]):
        p, day = f["properties"], f["properties"]["datetime"][:10]
        if p.get("s2:nodata_pixel_percentage", 0) > 40:
            continue
        if day not in best or p.get("s2:processing_baseline", "0") > best[day]["properties"].get("s2:processing_baseline", "0"):
            best[day] = f
    return sorted(sorted(best.values(), key=lambda f: f["properties"]["eo:cloud_cover"])[:SCENES], key=lambda f: f["properties"]["datetime"])


def covers(outer, inner):
    return outer[0] <= inner[0] and outer[1] <= inner[1] and outer[2] >= inner[2] and outer[3] >= inner[3]


def read(job):
    import rasterio
    from rasterio.enums import Resampling
    from rasterio.windows import from_bounds
    f, band, bounds, shape = job
    err = None
    for k in range(4):
        try:
            with rasterio.open(f["assets"][band]["href"]) as d:
                return d.read(1, window=from_bounds(*bounds, d.transform), out_shape=shape,
                              resampling=Resampling.nearest if band == "scl" else Resampling.bilinear)
        except Exception as e:
            err = e
            time.sleep(3 * (k + 1))
    raise RuntimeError(f"{f['id']} {band}: {err}")


def composite(box, year, cache):
    """The median clear summer pixel, reflectance 0-1. Cached, because reading a year takes minutes."""
    import rasterio
    from rasterio.warp import transform_bounds
    path = cache / f"{'_'.join(f'{v:.3f}' for v in box)}_{year}.npz"
    if path.exists():
        z = np.load(path)
        return z["x"], tuple(z["bounds"].tolist()), str(z["crs"]), z["dates"].tolist()
    fs = scenes(box, year)
    if not fs:
        return None
    with rasterio.open(fs[0]["assets"]["red"]["href"]) as d:
        crs = str(d.crs)
        bounds = tuple(float(round(v / 20) * 20) for v in transform_bounds(4326, d.crs, *box))
    l, b, r, t = bounds
    shape = (int((t - b) / 10), int((r - l) / 10))
    jobs = [(f, band, bounds, shape) for f in fs for band in BANDS + ["scl"]]
    with ThreadPoolExecutor(12) as ex:
        got = list(ex.map(read, jobs))
    stack = []
    for i, f in enumerate(fs):
        q, p = got[i * 7:(i + 1) * 7], f["properties"]
        x = np.stack(q[:6]).astype("f4") / 10000
        if not p.get("earthsearch:boa_offset_applied") and p.get("s2:processing_baseline", "0") >= "04.00":
            x -= 0.1  # since 2022 the files hold reflectance + 0.1
        x[:, ~(np.isin(q[6], CLEAR) & (q[2] > 0))] = np.nan
        stack.append(x)
    with np.errstate(all="ignore"):
        x = np.nanmedian(np.stack(stack), axis=0).astype("f4")
    dates = [f["properties"]["datetime"][:10] for f in fs]
    cache.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(".tmp.npz")
    np.savez_compressed(tmp, x=x, bounds=bounds, crs=crs, dates=dates)
    os.replace(tmp, path)
    return x, bounds, crs, dates


# ---------- report ----------
def masks(geo, bounds, crs, shape):
    """Plot masks and the untouched land: more than AWAY_KM from every mapped mine and every plot."""
    from rasterio.features import rasterize
    from rasterio.transform import from_origin
    from rasterio.warp import transform_geom
    tf = from_origin(bounds[0], bounds[3], 10, 10)
    burn = lambda gs: rasterize([(transform_geom("EPSG:4326", crs, g), 1) for g in gs], shape, transform=tf).astype(bool)
    plots = {}
    for f in geo["features"]:
        m = burn([f["geometry"]])
        if m.sum() < MIN_PIXELS:
            raise ValueError(f"{f['properties']['id']}: smaller than 1 ha, too small for 10 m images")
        plots[f["properties"]["id"]] = m
    mines = json.loads((ROOT / "web/public/data/mines.geojson").read_text())["features"]
    near = burn([f["geometry"] for f in mines]) | np.any(list(plots.values()), axis=0)
    return plots, ~grow(near, int(AWAY_KM * 100))


def grow(mask, n):
    """Widens a mask by n pixels (a square, which is safe: it removes a little more land than a circle)."""
    for axis in (0, 1):
        c = np.cumsum(np.pad(mask.astype(int), [(n + 1, n) if a == axis else (0, 0) for a in (0, 1)]), axis=axis)
        take = lambda a, b: np.take(c, np.arange(a, b), axis=axis)
        size = mask.shape[axis]
        hi = np.take(c, np.minimum(np.arange(size) + 2 * n + 1, c.shape[axis] - 1), axis=axis)
        mask = (hi - take(0, size)) > 0
    return mask


def picture(x, path, win, width):
    from PIL import Image
    r0, r1, c0, c1 = win
    rgb = np.nan_to_num(np.clip((x[[2, 1, 0], r0:r1, c0:c1] - 0.02) / 0.28, 0, 1) ** 0.8)
    im = Image.fromarray((rgb.transpose(1, 2, 0) * 255).astype("u1"))
    im.resize((width, round(width * im.height / im.width)), Image.LANCZOS).save(path, quality=82, method=6)


def outline(geom, bounds, crs, win):
    """The plot border as fractions of the picture, for an SVG line."""
    from rasterio.warp import transform
    xs, ys = transform("EPSG:4326", crs, [p[0] for p in geom["coordinates"][0]], [p[1] for p in geom["coordinates"][0]])
    r0, r1, c0, c1 = win
    return [[round(((x - bounds[0]) / 10 - c0) / (c1 - c0), 4), round(((bounds[3] - y) / 10 - r0) / (r1 - r0), 4)] for x, y in zip(xs, ys)]


def window(mask, shape, pad=0.45, least=60):
    """A 4:3 frame around a mask that stays inside the image."""
    rr, cc = np.where(mask)
    h, w = np.ptp(rr) + 1, np.ptp(cc) + 1
    width = min(max(w * (1 + 2 * pad), h * (1 + 2 * pad) * 4 / 3, least), shape[1], shape[0] * 4 / 3)
    height = width * 3 / 4
    c0 = int(min(max(0, (cc.min() + cc.max() - width) / 2), shape[1] - width))
    r0 = int(min(max(0, (rr.min() + rr.max() - height) / 2), shape[0] - height))
    return r0, r0 + int(height), c0, c0 + int(width)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("plots")
    ap.add_argument("report")
    ap.add_argument("--cache", default=str(Path.home() / ".cache/reland-sentinel"))
    o = ap.parse_args()
    geo = json.loads(Path(o.plots).read_text())
    check_plots(geo)
    pts = np.array([p[:2] for f in geo["features"] for p in f["geometry"]["coordinates"][0]])
    ky, kx = MARGIN_KM / 111.2, MARGIN_KM / (111.2 * math.cos(math.radians(pts[:, 1].mean())))
    box = geo.get("box") or [pts[:, 0].min() - kx, pts[:, 1].min() - ky, pts[:, 0].max() + kx, pts[:, 1].max() + ky]
    images, dates = {}, {}
    for y in YEARS:
        got = composite(box, y, Path(o.cache))
        if got is None:
            print(y, "no clear images; left out")
            continue
        images[y], bounds, crs, dates[y] = got
        print(y, len(dates[y]), "images", flush=True)
    first, last = min(images), max(images)
    shape = images[first].shape[1:]
    plots, ref = masks(geo, bounds, crs, shape)
    ctx, quality = context(images, ref)
    out = ROOT / "web/public/data/reports"
    out.mkdir(parents=True, exist_ok=True)
    for old in out.glob(f"{o.report}-*.webp"):
        old.unlink()
    show = [first, 2022 if 2022 in images else sorted(images)[len(images) // 2], last]
    rows = []
    for f in geo["features"]:
        p, m = f["properties"], plots[f["properties"]["id"]]
        r = measure(images, m, ref, ctx)
        win = window(m, shape)
        for y in show:
            picture(images[y], out / f"{o.report}-{p['id']}-{y}.webp", win, 480)
        c = np.array(f["geometry"]["coordinates"][0])[:-1, :2].mean(axis=0)
        claim = p.get("claim")
        slow = slow_change(images, m, ref, claim["year"]) if claim else None
        rows.append({**{k: p[k] for k in ("id", "name_mn", "name_en", "why_mn", "why_en")}, "ha": round(float(m.sum()) / 100, 1),
                     "lat": round(float(c[1]), 5), "lon": round(float(c[0]), 5), "claim": claim, "since_claim": slow, "years": r, **state(r),
                     "plants": plants_state(r), "answer": answer(r, claim, slow), "outline": outline(f["geometry"], bounds, crs, win)})
        print(p["id"], rows[-1]["ha"], "ha", rows[-1]["state"], rows[-1]["last_worked"], "plants:", rows[-1]["plants"], "answer:", rows[-1]["answer"],
              [(q["year"], q["changed"], q["plants"]) for q in r])
    big = window(np.any(list(plots.values()), axis=0), shape, pad=0.12)
    picture(images[last], out / f"{o.report}-map.webp", big, 1200)
    for r, f in zip(rows, geo["features"]):
        r["on_map"] = outline(f["geometry"], bounds, crs, big)
    report = {"id": o.report, "sample": bool(geo.get("sample")), "made": geo.get("made"), "shown": show, "dry_years": [y for y in images if ctx[y]["dry"]], "dates": dates,
              **quality, "rules": {"worked": WORKED, "some": SOME, "plants": PLANTS_OK, "quiet": QUIET_YEARS}, "plots": rows}
    (out / f"{o.report}.json").write_text(json.dumps(report, ensure_ascii=False, indent=1))
    print("dry summers:", report["dry_years"], "| untouched patches called worked by mistake:", quality)


if __name__ == "__main__":
    main()
