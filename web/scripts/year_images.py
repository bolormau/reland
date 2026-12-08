"""Saves one Sentinel-2 image per area and year, so the year view is fast and does not depend on a live server.
Source: EOxCloudless by EOX, CC BY-NC-SA 4.0 (non-commercial, credit must stay visible).
The edges fade out, so the image blends into the map. Needs Pillow.
Run from web/:  python3 scripts/year_images.py"""
import io, json, math, time, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from PIL import Image, ImageFilter

DATA = Path(__file__).resolve().parents[1] / "public" / "data"
OUT = DATA / "years"
OUT.mkdir(exist_ok=True)
YEARS = range(2019, 2026)
boxes, jobs = {}, []
for a in json.loads((DATA / "mines.json").read_text()):
    w, s, e, n = a["bbox"]
    ky, kx = 111.2, 111.2 * math.cos(math.radians((s + n) / 2))  # km per degree
    half = max((e - w) * kx, (n - s) * ky) / 2 * 1.5 + 1.5        # a square with room around the mine, in km
    cx, cy = (w + e) / 2, (s + n) / 2
    boxes[a["id"]] = [round(v, 5) for v in (cx - half / kx, cy - half / ky, cx + half / kx, cy + half / ky)]
    size = min(2048, round(2 * half * 1000 / 10))                 # 10 m pixels, as in Sentinel-2
    jobs += [(a["id"], y, size) for y in YEARS]

def save(b, f):
    im = Image.open(io.BytesIO(b)).convert("RGB")
    k = int(im.width * 0.06)
    mask = Image.new("L", im.size, 0)
    mask.paste(255, (k, k, im.width - k, im.height - k))
    im.putalpha(mask.filter(ImageFilter.GaussianBlur(k / 2.2)))
    im.save(f, quality=80, method=4)

def get(job):
    i, y, size = job
    f = OUT / f"{i}-{y}.webp"
    if f.exists(): return True
    q = urllib.parse.urlencode({"service": "WMS", "request": "GetMap", "version": "1.1.1", "layers": f"s2cloudless-{y}", "styles": "",
        "srs": "EPSG:4326", "bbox": ",".join(map(str, boxes[i])), "width": size, "height": size, "format": "image/jpeg"})
    for k in range(4):
        try:
            r = urllib.request.urlopen("https://tiles.maps.eox.at/wms?" + q, timeout=90)
            b = r.read()
            if b[:2] == b"\xff\xd8": save(b, f); return True
        except Exception: pass
        time.sleep(3 * (k + 1))
    print("failed", job); return False

with ThreadPoolExecutor(4) as ex: ok = list(ex.map(get, jobs))
(DATA / "year_boxes.json").write_text(json.dumps(boxes))
print(sum(ok), "of", len(jobs), "images,", round(sum(f.stat().st_size for f in OUT.glob("*.webp")) / 1e6, 1), "MB")
