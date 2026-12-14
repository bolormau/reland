# ReLand: pixel values for the 23 Ömnögovi areas in every summer from 2019 to 2026.
# Run in Colab after sections 1-4 of 01_data_extraction.ipynb. Output: area_points_yearly.csv in Drive.
# Batches already in area_parts (2019, 2023, 2026 from the first run) are reused, so only the new years are fetched.
# The same points are used in every year, so a change comes from the land, not from new points.
import os, time
import numpy as np, pandas as pd, shapely
from concurrent.futures import ThreadPoolExecutor

UTM, YEARS = 32648, list(range(2019, 2027))
N_IN, N_OUT, N_REF = 150, 200, 100        # inside the 2019 border / within 1 km / undisturbed reference 2-5 km away
PARTS = f"{OUT}/area_parts"; os.makedirs(PARTS, exist_ok=True)
rng = np.random.default_rng(7)

# 1. The same 23 areas and IDs as in the app (omn-01 is the largest)
m = mng[mng.intersects(omno.geometry.iloc[0])].to_crs(UTM).reset_index(drop=True)
m["geometry"] = m.geometry.buffer(0)
zones = gpd.GeoSeries([m.buffer(1000).union_all()], crs=UTM).explode(index_parts=False).reset_index(drop=True)
m["zone"] = [int(zones.index[zones.contains(p)][0]) for p in m.representative_point()]
order = m.groupby("zone")["AREA"].sum().sort_values(ascending=False)
assert len(m) == 81 and len(order) == 23, (len(m), len(order))
all_m = mng.to_crs(UTM).buffer(0).union_all()

def rand_points(poly, n):
    if poly.is_empty: return np.empty((0, 2))
    shapely.prepare(poly); x0, y0, x1, y1 = poly.bounds; got = np.empty((0, 2))
    for _ in range(500):
        xy = np.c_[rng.uniform(x0, x1, 4000), rng.uniform(y0, y1, 4000)]
        got = np.r_[got, xy[shapely.contains_xy(poly, xy[:, 0], xy[:, 1])]]
        if len(got) >= n: break
    return got[:n]

rows = []
for rank, z in enumerate(order.index, 1):
    core = m[m.zone == z].union_all()
    out = core.buffer(1000).difference(all_m)
    ref = core.buffer(5000).difference(all_m.buffer(2000))
    for part, poly, n in [("in", core, N_IN), ("out", out, N_OUT), ("ref", ref, N_REF)]:
        rows += [(f"omn-{rank:02d}", part, poly.area / 1e6, x, y) for x, y in rand_points(poly, n)]
P = pd.DataFrame(rows, columns=["aid", "part", "part_km2", "x", "y"])
ll = gpd.GeoSeries(gpd.points_from_xy(P.x, P.y), crs=UTM).to_crs(4326)
P["lon"], P["lat"], P["pid"] = ll.x.values, ll.y.values, P.index
P = P.drop(columns=["x", "y"])
print("Points per year:", len(P), "|", P.part.value_counts().to_dict())

# 2. The same features as in v3, without the embeddings (they do not cover 2026)
def fetch(k, d, year):
    path = f"{PARTS}/{k}.csv"
    if os.path.exists(path): return None
    box = ee.Geometry.Rectangle([d.lon.min() - .02, d.lat.min() - .02, d.lon.max() + .02, d.lat.max() + .02])
    im = s2_composite(box, year)
    tex = im.select(["B4", "B11", "NDVI"]).reduceNeighborhood(
        ee.Reducer.stdDev(), ee.Kernel.square(2, "pixels")).rename(["B4_tex", "B11_tex", "NDVI_tex"])
    fc = ee.FeatureCollection([ee.Feature(ee.Geometry.Point([float(r.lon), float(r.lat)]), {"pid": int(r.pid)})
                               for r in d.itertuples()])
    s = im.addBands([dem, slope, tex]).sampleRegions(collection=fc, scale=10, tileScale=4)
    for t in range(3):
        try:
            ee.data.computeFeatures({"expression": s, "fileFormat": "PANDAS_DATAFRAME"}).to_csv(path, index=False)
            return None
        except Exception as e:
            err = str(e)[:150]; time.sleep(5 * (t + 1))
    return f"{k}: {err}"

jobs = [(f"{aid}_{year}_{j}", d.iloc[j:j+150], year)
        for year in YEARS for aid, d in P.groupby("aid") for j in range(0, len(d), 150)]
errors = []
with ThreadPoolExecutor(8) as ex:
    for n, e in enumerate(ex.map(lambda a: fetch(*a), jobs), 1):
        if e: errors.append(e)
        if n % 10 == 0 or n == len(jobs): print(f"{n}/{len(jobs)} batches | failed: {len(errors)}")

# 3. Join and save
if errors:
    print("Run this cell again to retry. First errors:\n", "\n".join(errors[:3]))
else:
    X = pd.concat([pd.read_csv(f"{PARTS}/{k}.csv").assign(year=y_) for k, _, y_ in jobs], ignore_index=True)
    A = P.merge(X.drop(columns=["geo"], errors="ignore"), on="pid").dropna()
    A.to_csv(f"{OUT}/area_points_yearly.csv", index=False)
    print("Saved area_points_yearly.csv:", A.shape, "| points per year:", A.year.value_counts().to_dict())
