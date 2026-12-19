"""Do the plot-report rules (ml/plot_report.py) hold at mines other than Tavan Tolgoi?

Uses the rules exactly as they are in ml/plot_report.py (it imports them; nothing is changed) and writes nothing into the app.

  python ml/experiments/report_rules.py fetch omn-02 --pictures DIR
      downloads the summers 2019-2026 for the mine's box (mine bounds + 4 km) into ~/.cache/reland-sentinel
      and saves one true-colour picture per summer with a lon/lat grid in DIR, so plots can be drawn by eye.
  python ml/experiments/report_rules.py run ml/experiments/report_rules_plots.json omn-02
      runs the rules on the plots drawn by eye for that mine and compares them with what was written down
      before the run (expect: "worked" = worked in 2024 or later, "quiet" = untouched since 2020).

Output is printed only. Pictures stay outside the repository (they are Copernicus images, and large).
"""
import argparse
import json
import math
import sys
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "ml"))
import plot_report as pr  # noqa: E402

CACHE = Path.home() / ".cache/reland-sentinel"


def box_of(mine_id):
    """The mine's bounds with the same 4 km margin that plot_report.py puts around plots."""
    m = next(m for m in json.loads((ROOT / "data/mines.json").read_text()) if m["id"] == mine_id)
    w, s, e, n = m["bbox"]
    ky, kx = pr.MARGIN_KM / 111.2, pr.MARGIN_KM / (111.2 * math.cos(math.radians((s + n) / 2)))
    return [round(w - kx, 5), round(s - ky, 5), round(e + kx, 5), round(n + ky, 5)]


def load(box):
    images, dates, bounds, crs = {}, {}, None, None
    for y in pr.YEARS:
        got = pr.composite(box, y, CACHE)
        if got is None:
            print(y, "no clear images", flush=True)
            continue
        images[y], bounds, crs, dates[y] = got
        print(y, len(dates[y]), "images", flush=True)
    return images, dates, bounds, crs


def grid_picture(x, bounds, crs, path):
    """True colour with a grid line every 0.01 degree (about 0.8 x 1.1 km), labelled, to draw plots by eye."""
    from PIL import Image, ImageDraw
    from rasterio.warp import transform
    rgb = np.nan_to_num(np.clip((x[[2, 1, 0]] - 0.02) / 0.28, 0, 1) ** 0.8)
    im = Image.fromarray((rgb.transpose(1, 2, 0) * 255).astype("u1"))
    d = ImageDraw.Draw(im)

    def px(lon, lat):
        xs, ys = transform("EPSG:4326", crs, [lon], [lat])
        return (xs[0] - bounds[0]) / 10, (bounds[3] - ys[0]) / 10

    lo, la = transform(crs, "EPSG:4326", [bounds[0], bounds[2]], [bounds[1], bounds[3]])
    for lon in np.arange(math.ceil(lo[0] * 100) / 100, lo[1], 0.01):
        a, b = px(lon, la[0]), px(lon, la[1])
        d.line([a, b], fill=(255, 255, 0) if round(lon * 100) % 5 == 0 else (130, 130, 0), width=1)
        d.text((b[0] + 2, 2), f"{lon:.2f}", fill=(255, 255, 0))
    for lat in np.arange(math.ceil(la[0] * 100) / 100, la[1], 0.01):
        a, b = px(lo[0], lat), px(lo[1], lat)
        d.line([a, b], fill=(255, 255, 0) if round(lat * 100) % 5 == 0 else (130, 130, 0), width=1)
        d.text((2, a[1] + 2), f"{lat:.2f}", fill=(255, 255, 0))
    im.save(path)


def fetch(o):
    box = box_of(o.mine)
    images, dates, bounds, crs = load(box)
    out = Path(o.pictures)
    out.mkdir(parents=True, exist_ok=True)
    for y, x in images.items():
        grid_picture(x, bounds, crs, out / f"{o.mine}-{y}.png")
    print("box", box, "pictures in", out)


def run(o):
    spec = json.loads(Path(o.plots).read_text())[o.mine]
    box = box_of(o.mine)
    images, dates, bounds, crs = load(box)
    geo = {"type": "FeatureCollection", "features": [
        {"type": "Feature", "properties": {"id": p["id"]}, "geometry": {"type": "Polygon", "coordinates": [p["ring"] + [p["ring"][0]]]}}
        for p in spec["plots"]]}
    shape = images[min(images)].shape[1:]
    plots, ref = pr.masks(geo, bounds, crs, shape)
    ctx, quality = pr.context(images, ref)
    # The same count that context() makes for all years together, split by year.
    spots, per_year = pr.patches(ref), {}
    for y in sorted(images):
        c = ctx[y]["change"]
        if c is None:
            continue
        fin = [b for b in (np.nanmean(c[s] > pr.BIG) for s in spots) if np.isfinite(b)]
        per_year[y] = round(float(np.mean([b >= pr.WORKED for b in fin])), 3) if fin else None
    summers = {}
    for y in sorted(images):
        v, c = ctx[y]["ndvi"], ctx[y]["change"]
        fresh = None if c is None else (~ref & (c > 0.3))
        ratio = None if fresh is None or fresh.sum() < pr.MIN_PIXELS else float(np.nanmedian(v[ref]) / max(np.nanmedian(v[fresh]), 0.01))
        row = {"untouched_ndvi": round(float(np.nanmedian(v[ref])), 3), "fresh_ndvi": None if ratio is None else round(float(np.nanmedian(v[fresh])), 3),
               "ratio": None if ratio is None else round(ratio, 2), "dry": ctx[y]["dry"], "false_worked": per_year.get(y), "scenes": len(dates[y])}
        if ratio is not None:
            # What the "fresh ground" of the dry test is made of: water and wet tailings (green brighter than near-infrared), and the
            # ratio again without them. Only to explain the result; the rule itself is not changed.
            x = images[y]
            water = (x[1] - x[3]) / (x[1] + x[3]) > 0
            land = fresh & ~water
            row["fresh_water_share"] = round(float(water[fresh].mean()), 2)
            row["ratio_without_water"] = round(float(np.nanmedian(v[ref]) / max(np.nanmedian(v[land]), 0.01)), 2) if land.sum() >= pr.MIN_PIXELS else None
        summers[y] = row
    rows = []
    for p in spec["plots"]:
        r = pr.measure(images, plots[p["id"]], ref, ctx)
        s = pr.state(r)
        got = "worked" if s["last_worked"] and s["last_worked"] >= 2024 else "quiet" if s["last_change"] is None or s["last_change"] <= 2020 else "other"
        rows.append({"id": p["id"], "expect": p["expect"], "ha": round(float(plots[p["id"]].sum()) / 100, 1), **s,
                     "plants": pr.plants_state(r), "verdict": got, "right": got == p["expect"],
                     "changed": {q["year"]: q["changed"] for q in r}, "plant_rank": {q["year"]: q["plants"] for q in r}})
    result = {"mine": o.mine, "box": box, "patches": quality["patches"], "false_worked": quality["false_worked"], "summers": summers,
              "plots": rows,
              "right": sum(r["right"] for r in rows if r["expect"] != "unsure"), "of": sum(r["expect"] != "unsure" for r in rows)}
    print(json.dumps(result, indent=1, default=str))


def main():
    ap = argparse.ArgumentParser()
    sub = ap.add_subparsers(dest="cmd", required=True)
    f = sub.add_parser("fetch")
    f.add_argument("mine")
    f.add_argument("--pictures", required=True)
    r = sub.add_parser("run")
    r.add_argument("plots")
    r.add_argument("mine")
    o = ap.parse_args()
    fetch(o) if o.cmd == "fetch" else run(o)


if __name__ == "__main__":
    main()
