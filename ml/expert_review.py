"""Build the domain expert review: images for each checked polygon and area, and docs/expert/EXPERT_REVIEW.md.

Usage, from the repo root:  python ml/expert_review.py
Needs Pillow and the yearly images in web/public/data/years (made by web/scripts/year_images.py).

The expert's judgments are typed by hand in data/expert/*.json. Everything else in the report
(areas, coordinates, model scores, counts) is calculated here from the repo's own data.
Polygon sample: the 10 largest 2019 polygons, plus 10 drawn with random.seed(20) from the polygons under 0.5 km².
"""
import json
import math
import random
from collections import Counter
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "web/public/data"
OUT = ROOT / "docs/expert"
IMG = OUT / "img"
IMG.mkdir(parents=True, exist_ok=True)

areas = {a["id"]: a for a in json.loads((ROOT / "data/mines.json").read_text(encoding="utf-8"))}
boxes = json.loads((DATA / "year_boxes.json").read_text())
features = json.loads((DATA / "mines.geojson").read_text())["features"]
names = json.loads((ROOT / "data/expert/mine_names.json").read_text(encoding="utf-8"))
polys = json.loads((ROOT / "data/expert/polygon_check.json").read_text(encoding="utf-8"))
model = json.loads((ROOT / "data/expert/model_check.json").read_text(encoding="utf-8"))
FONT = ImageFont.load_default(size=22)


def rings(f):
    g = f["geometry"]
    return [r for p in ([g["coordinates"]] if g["type"] == "Polygon" else g["coordinates"]) for r in p]


def km2(ring):
    lat0 = sum(p[1] for p in ring) / len(ring)
    kx, ky = 111.32 * math.cos(math.radians(lat0)), 110.57
    return abs(sum(ring[i][0] * kx * ring[i + 1][1] * ky - ring[i + 1][0] * kx * ring[i][1] * ky for i in range(len(ring) - 1))) / 2


def image(area_id, year):
    im = Image.open(DATA / f"years/{area_id}-{year}.webp").convert("RGBA")
    white = Image.new("RGBA", im.size, "white")
    white.alpha_composite(im)
    w, s, e, n = boxes[area_id]
    return white.convert("RGB"), lambda lon, lat: ((lon - w) / (e - w) * im.width, (n - lat) / (n - s) * im.height)


def label(im, text):
    d = ImageDraw.Draw(im)
    d.rectangle([0, 0, im.width, 34], fill="black")
    d.text((8, 5), text, fill="white", font=FONT)


def pair(a, b, height):
    a = a.resize((round(a.width * height / a.height), height))
    b = b.resize((round(b.width * height / b.height), height))
    out = Image.new("RGB", (a.width + b.width + 8, height), "white")
    out.paste(a, (0, 0))
    out.paste(b, (a.width + 8, 0))
    return out


# --- the 20 polygons: the sample must be the one the expert checked ---
ranked = sorted(((km2(rings(f)[0]), i) for i, f in enumerate(features)), reverse=True)
random.seed(20)
small = sorted(random.sample([t for t in ranked[10:] if t[0] < 0.5], 10), reverse=True)
sample = ranked[:10] + small
checked = [p["feature"] for p in polys["polygons"].values()]
assert [i for _, i in sample] == checked, "the polygon sample changed; check data/expert/polygon_check.json"

for (size, i), pid in zip(sample, polys["polygons"]):
    f = features[i]
    area_id, shots = f["properties"]["id"], []
    for year in (2019, 2025):
        im, xy = image(area_id, year)
        pts = [xy(*p) for p in rings(f)[0]]
        xs, ys = [p[0] for p in pts], [p[1] for p in pts]
        pad = max(max(xs) - min(xs), max(ys) - min(ys)) * 0.6 + 40
        d = ImageDraw.Draw(im)
        for r in rings(f):
            d.line([xy(*p) for p in r], fill=(255, 255, 0), width=5 if size >= 1 else 3)
        crop = im.crop((int(max(0, min(xs) - pad)), int(max(0, min(ys) - pad)), int(min(im.width, max(xs) + pad)), int(min(im.height, max(ys) + pad))))
        crop = crop.resize((400, round(400 * crop.height / crop.width)))
        label(crop, f"{pid} {area_id} {year}")
        shots.append(crop)
    pair(*shots, 360).save(IMG / f"{pid}.webp", quality=72)

# --- model maps: red = model says mine, blue = not mine, white = 2019 border ---
for area_id in model["areas"]:
    pts = json.loads((DATA / f"points/{area_id}.json").read_text())["points"]
    shots = []
    for year, k in ((2019, 0), (2025, 2)):
        im, xy = image(area_id, year)
        d = ImageDraw.Draw(im)
        for f in features:
            if f["properties"]["id"] == area_id:
                for r in rings(f):
                    d.line([xy(*p) for p in r], fill="white", width=4)
        for p in pts:
            x, y = xy(p["lon"], p["lat"])
            d.ellipse([x - 8, y - 8, x + 8, y + 8], fill=(230, 30, 30) if p["p"][k] >= 0.5 else (40, 120, 255), outline="black")
        im.thumbnail((700, 700))
        label(im, f"{area_id}: image {year}, model {2019 if k == 0 else 2026}")
        shots.append(im)
    pair(*shots, 700).save(IMG / f"model_{area_id}.webp", quality=72)

# --- report ---
L = ["# ReLand: domain expert review", "",
     f"Expert: {names['checked_by']}, {names['checked_on']}. The judgments are typed by hand in `data/expert/*.json`; "
     "`python ml/expert_review.py` calculates the areas, coordinates and model scores and writes this file.", "",
     "> Images, tables and first-draft judgments prepared with Claude; read and accepted by Otgonjargal.", "",
     "## 1. Mine names", "", f"Method: {names['method']}.", "",
     "| Area | Name | Mineral | Sure | 2019 area, km² | lat, lon | Note |", "|---|---|---|---|---|---|---|"]
for k, n in names["areas"].items():
    a = areas[k]
    L.append(f"| {k} | {n['name'] or 'unknown'} | {n['mineral'] or '—'} | {'yes' if n['sure'] else 'no'} | {a['area_km2']['2019']} | "
             f"{a['lat']:.4f}, {a['lon']:.4f} | {n['note'] or '—'} |")
sure = sum(n["sure"] for n in names["areas"].values())
L += ["", f"{sure} of {len(names['areas'])} areas are named with confidence. `name_checked` in `data/mines.json` changes only after the rest are checked in QGIS.", "",
      "## 2. Label check of 20 Maus polygons", "", f"Status: {polys['status']}. Sample: {polys['selection']}. Yellow line = Maus 2019 border; left 2019, right 2025.", "",
      "| Polygon | Area | km² | Mine? | Border | Missing | Note |", "|---|---|---|---|---|---|---|"]
for (size, i), (pid, p) in zip(sample, polys["polygons"].items()):
    L.append(f"| [{pid}](img/{pid}.webp) | {p['area']} | {size:.3f} | {p['is_mine']} | {p['border'] or '—'} | {p['missing'] or '—'} | {p['note'] or '—'} |")
borders, mines = Counter(p["border"] for p in polys["polygons"].values()), Counter(p["is_mine"] for p in polys["polygons"].values())
L += ["", "Border: " + ", ".join(f"{k} {borders[k]}" for k in ("good", "fair", "poor")) + f", not rated {borders[None]}. "
      "Mine?: " + ", ".join(f"{k} {v}" for k, v in mines.most_common()) + ".", "",
      "## 3. Model check on 5 areas", "",
      "**This section judged the Random Forest that was in the app on 12/08. The app now uses the average of two forests and measures to 2025, "
      "so its numbers differ (see `docs/MODEL_CARD.md`).**", "", f"Status: {model['status']}. Red = model says mine, blue = not mine, white = Maus 2019 border.", "",
      "Share of points the model marks as mine, 2019 → 2026, from `web/public/data/points` and `data/mines.json`.", "",
      "| Area | Status | Growth, km² (90% range) | Inside border | Within 1 km outside | Reference 2–5 km |", "|---|---|---|---|---|---|"]


def share(points, part, k):
    p = [x for x in points if x["part"] == part]
    return sum(x["p"][k] >= 0.5 for x in p) / len(p)


for k in model["areas"]:
    a, pts = areas[k], json.loads((DATA / f"points/{k}.json").read_text())["points"]
    change = f"{a['change_km2']} ({a['change_range_km2'][0]}–{a['change_range_km2'][1]})" if a["change_km2"] is not None else "not measured"
    cells = " | ".join(f"{share(pts, part, 0):.0%} → {share(pts, part, 2):.0%}" for part in ("in", "out", "ref"))
    L.append(f"| [{k}](img/model_{k}.webp) | {a['change_status']} | {change} | {cells} |")
L += ["", "| Area | Whole mine found? | Non-mine land marked as mine? | Verdict |", "|---|---|---|---|"]
L += [f"| {k} | {m['found_all']} | {m['false_alarms']} | {m['verdict']} |" for k, m in model["areas"].items()]
L += ["", "## 4. User interview", "", "Questions and note template: [interview.md](interview.md).", ""]
(OUT / "EXPERT_REVIEW.md").write_text("\n".join(L), encoding="utf-8")
print("wrote", OUT / "EXPERT_REVIEW.md", "and", len(list(IMG.glob("*.webp"))), "images")
