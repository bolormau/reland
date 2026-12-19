"""Collects what a person needs to judge each point: Sentinel-2 summer pictures of 2019, 2025 and 2026, and the date of the sharp image.
Usage: python ml/check_point_images.py <check_points folder>   (needs rasterio, pillow; reads only public data)"""
import base64
import io
import json
import sys
import time
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np
import pandas as pd
import rasterio
from PIL import Image
from rasterio.enums import Resampling
from rasterio.warp import transform
from rasterio.windows import from_bounds

SEARCH = "https://earth-search.aws.element84.com/v1/search"
ESRI = "https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/identify"
YEARS, SCENES, HALF = (2019, 2025, 2026), 3, 640  # pictures are 1280 m wide
CLEAR = (2, 4, 5, 6, 7, 11)                       # scene classes that are not cloud, shadow or empty


def retry(f, n=4):
    for k in range(n):
        try:
            return f()
        except Exception:
            if k == n - 1:
                raise
            time.sleep(3 * (k + 1))


def scenes(box, year):
    body = {"collections": ["sentinel-2-l2a"], "bbox": box, "datetime": f"{year}-06-01T00:00:00Z/{year}-09-30T23:59:59Z",
            "query": {"eo:cloud_cover": {"lt": 30}}, "limit": 250}
    req = urllib.request.Request(SEARCH, json.dumps(body).encode(), {"Content-Type": "application/json"})
    best = {}
    for f in retry(lambda: json.load(urllib.request.urlopen(req, timeout=60)))["features"]:
        b, p = f["bbox"], f["properties"]
        if b[0] <= box[0] and b[1] <= box[1] and b[2] >= box[2] and b[3] >= box[3] and p.get("s2:nodata_pixel_percentage", 0) < 40:
            key = p["datetime"][:10]
            if key not in best or p["s2:processing_baseline"] > best[key]["properties"]["s2:processing_baseline"]:
                best[key] = f
    tiles = [f["properties"]["grid:code"] for f in best.values()]
    tile = max(sorted(set(tiles)), key=tiles.count)
    return sorted((f for f in best.values() if f["properties"]["grid:code"] == tile), key=lambda f: f["properties"]["eo:cloud_cover"])[:SCENES]


def read(f, asset, bounds, shape):
    def go():
        with rasterio.open(f["assets"][asset]["href"]) as d:
            many = d.count > 1
            return d.read(window=from_bounds(*bounds, d.transform), out_shape=(d.count, *shape), boundless=True, fill_value=0,
                          resampling=Resampling.bilinear if many else Resampling.nearest)
    return retry(go)


def area(job):
    """The median clear picture of one area and summer, cut into one small picture per point."""
    aid, d, year, cache = job
    saved = cache / f"{aid}_{year}.json"
    if saved.exists():
        return year, {int(k): v for k, v in json.loads(saved.read_text()).items()}
    box = [float(d.lon.min()) - .009, float(d.lat.min()) - .007, float(d.lon.max()) + .009, float(d.lat.max()) + .007]
    ss = scenes(box, year)
    with rasterio.open(ss[0]["assets"]["visual"]["href"]) as r:
        crs = r.crs
    xs, ys = transform("EPSG:4326", crs, d.lon.tolist(), d.lat.tolist())
    l, b, rr, t = min(xs) - HALF, min(ys) - HALF, max(xs) + HALF, max(ys) + HALF
    l, b = np.floor(l / 10) * 10, np.floor(b / 10) * 10
    w, h = int(np.ceil((rr - l) / 10)), int(np.ceil((t - b) / 10))
    bounds = (l, b, l + w * 10, b + h * 10)
    stack = []
    for s in ss:
        rgb, scl = read(s, "visual", bounds, (h, w)).astype("float32"), read(s, "scl", bounds, (h, w))[0]
        rgb[:, ~np.isin(scl, CLEAR) | (rgb.sum(0) == 0)] = np.nan
        stack.append(rgb)
    with np.errstate(all="ignore"):
        im = np.nanmedian(np.stack(stack), axis=0)
    out, n = {}, HALF // 10
    for pid, x, y in zip(d.n, xs, ys):
        c, r = round((x - bounds[0]) / 10), round((bounds[3] - y) / 10)
        c, r = min(max(c, n), w - n), min(max(r, n), h - n)
        chip = im[:, r - n:r + n, c - n:c + n]
        assert chip.shape == (3, 2 * n, 2 * n), (aid, pid, chip.shape)
        gap = float(np.isnan(chip[0]).mean())
        buf = io.BytesIO()
        Image.fromarray(np.nan_to_num(chip).clip(0, 255).astype("u1").transpose(1, 2, 0)).save(buf, "WEBP", quality=88)
        out[int(pid)] = (base64.b64encode(buf.getvalue()).decode(), round(gap, 3))
    print(aid, year, len(ss), "scenes", (h, w), flush=True)
    saved.with_suffix(".tmp").write_text(json.dumps(out))
    saved.with_suffix(".tmp").rename(saved)  # if the job stops, run it again: finished areas are kept
    return year, out


def sharp(r):
    """Date and detail of the high-resolution image at a point, or None."""
    q = {"geometry": f"{r.lon},{r.lat}", "geometryType": "esriGeometryPoint", "sr": 4326, "layers": "visible:0", "tolerance": 1, "returnGeometry": "false",
         "mapExtent": f"{r.lon-.005},{r.lat-.005},{r.lon+.005},{r.lat+.005}", "imageDisplay": "600,600,96", "f": "json"}
    res = retry(lambda: json.load(urllib.request.urlopen(f"{ESRI}?{urllib.parse.urlencode(q)}", timeout=40))).get("results", [])
    for x in res:
        a = x["attributes"]
        day = str(a.get("DATE (YYYYMMDD)", ""))
        if x["layerId"] == 0 and len(day) == 8 and day.isdigit():
            return int(r.n), f"{day[:4]}-{day[4:6]}-{day[6:]}", float(a["RESOLUTION (M)"])
    return int(r.n), None, None


def main(folder):
    folder = Path(folder)
    # The area is needed only to read the pictures in groups. It is not written to the output.
    p = pd.read_csv(folder / "points.csv").merge(pd.read_csv(folder / "key.csv", usecols=["n", "aid"]), on="n")
    with ThreadPoolExecutor(4) as ex:
        dates = {n: (d, m) for n, d, m in ex.map(sharp, p.itertuples())}
    print("sharp images by year:", pd.Series([(d or "none")[:4] for d, _ in dates.values()]).value_counts().to_dict(), flush=True)
    pics = {n: {} for n in p.n}
    cache = folder / "parts"
    cache.mkdir(exist_ok=True)
    with ThreadPoolExecutor(8) as ex:
        for year, out in ex.map(area, [(a, d, y, cache) for a, d in p.groupby("aid") for y in YEARS]):
            for n, v in out.items():
                pics[n][year] = v
    data = [{"n": int(r.n), "lon": round(r.lon, 6), "lat": round(r.lat, 6), "date": dates[r.n][0], "res": dates[r.n][1],
             "pics": {y: pics[r.n][y][0] for y in YEARS}} for r in p.sort_values("n").itertuples()]
    gaps = [(n, y, v[1]) for n, q in pics.items() for y, v in q.items() if v[1] > 0.02]
    print("pictures with more than 2% empty pixels:", gaps[:20], len(gaps))
    (folder / "images.json").write_text(json.dumps(data))


if __name__ == "__main__":
    main(sys.argv[1])
