"""Build the 23 Ömnögovi mining areas for the web app from the Maus et al. (2022) v2 polygons.

Usage: python build_areas.py <global_mining_polygons_v2.gpkg> <output folder>

Polygons within ~2 km of each other become one area, as in the model's by-site split.
Only measured values are written. Change and recovery stay null until they are calculated.
"""
import json
import sys

import geopandas as gpd

SRC, OUT = sys.argv[1], sys.argv[2]
UTM = 32648
# This box selects the same polygons as the GAUL Ömnögovi boundary in the CP1 notebook (checked below).
BBOX = (100.0, 41.6, 107.5, 44.5)
# Known from location only. A domain expert still has to confirm them.
NAMES = {"Таван толгой": (43.62, 105.47), "Оюу толгой": (43.01, 106.86), "Нарийн сухайт": (42.99, 101.2)}

m = gpd.read_file(SRC, bbox=BBOX)
m = m[m["ISO3_CODE"] == "MNG"].to_crs(4326).reset_index(drop=True)
print("polygons:", len(m), "| km2:", round(m["AREA"].sum(), 1))
assert len(m) == 81 and round(m["AREA"].sum(), 1) == 159.4, "Does not match the CP1 notebook"

u = m.to_crs(UTM)
zones = gpd.GeoSeries([u.buffer(1000).union_all()], crs=UTM).explode(index_parts=False).reset_index(drop=True)
assert len(zones) == 23
m["zone"] = [int(zones.index[zones.contains(p)][0]) for p in u.representative_point()]

order = m.groupby("zone")["AREA"].sum().sort_values(ascending=False)
areas, features = [], []
for rank, (zone, km2) in enumerate(order.items(), 1):
    part, aid = m[m.zone == zone], f"omn-{rank:02d}"
    # Centre on the largest polygon, so the point always falls on mined land.
    c = part.loc[part["AREA"].idxmax()].geometry.representative_point()
    name = next((n for n, (la, lo) in NAMES.items() if abs(c.y - la) < 0.12 and abs(c.x - lo) < 0.2), None)
    NAMES.pop(name, None)  # only the largest area near each place gets the name
    areas.append({
        "id": aid, "name": name, "name_checked": False, "aimag": "Өмнөговь",
        "lat": round(c.y, 5), "lon": round(c.x, 5),
        "bbox": [round(float(v), 5) for v in part.total_bounds],
        "polygons": len(part), "area_km2": {"2019": round(float(km2), 2)},
        "change_pct": None, "ndvi_recovery": None, "status": None, "flags": [],
        "priority_score": None, "rank_2019_area": rank, "sample": False,
    })
    for g in part.geometry.simplify(0.00005):
        features.append({"type": "Feature", "properties": {"id": aid}, "geometry": json.loads(
            gpd.GeoSeries([g]).to_json(drop_id=True))["features"][0]["geometry"]})

def rnd(x):
    return round(x, 5) if isinstance(x, float) else [rnd(i) for i in x]
for f in features:
    f["geometry"]["coordinates"] = rnd(f["geometry"]["coordinates"])
json.dump(areas, open(f"{OUT}/mines.json", "w"), ensure_ascii=False, indent=1)
json.dump({"type": "FeatureCollection", "features": features}, open(f"{OUT}/mines.geojson", "w"), separators=(",", ":"))
for a in areas:
    print(a["id"], a["name"], a["lat"], a["lon"], a["area_km2"]["2019"], a["polygons"])
