# ReLand: Sentinel-1 radar for the training points (2019) and the app's 10,350 points (2019 to 2026).
# Run in Colab after section 1 of 01_data_extraction.ipynb (it needs ee and OUT). Inputs in OUT: area_points_yearly.csv, v3_train.csv.
# Output: radar_points.csv in OUT. If it stops, run the cell again: finished batches are kept.
# Data: Contains modified Copernicus Sentinel data 2019-2026 (free, also for commercial use).
import os, time
import pandas as pd
from collections import Counter
from concurrent.futures import ThreadPoolExecutor

RYEARS = list(range(2019, 2027))
RB = ["VV", "VH", "VV_VH", "VV_std", "VV_tex"]  # strength in two directions, their difference, change within one summer, roughness pattern
MIN_IMAGES = 4                                   # fewer summer images than this: no value, instead of a noisy one
RPARTS = f"{OUT}/radar_parts"; os.makedirs(RPARTS, exist_ok=True)

A0 = pd.read_csv(f"{OUT}/area_points_yearly.csv", usecols=["aid", "pid", "lon", "lat"]).drop_duplicates("pid").assign(set="area")
assert len(A0) == 10350 and A0.aid.nunique() == 23, (len(A0), A0.aid.nunique())
T0 = pd.read_csv(f"{OUT}/v3_train.csv", usecols=["pid", "lon", "lat"]).assign(set="train")
assert len(T0) == 13099 and T0.pid.is_unique, len(T0)
T0["aid"] = "t" + (T0.lon * 2 // 1).astype(int).astype(str) + "_" + (T0.lat * 2 // 1).astype(int).astype(str)  # half-degree blocks, so one orbit covers each

def summer(box, year):
    return (ee.ImageCollection("COPERNICUS/S1_GRD").filterDate(f"{year}-06-01", f"{year}-10-01").filterBounds(box)
            .filter(ee.Filter.eq("instrumentMode", "IW"))
            .filter(ee.Filter.listContains("transmitterReceiverPolarisation", "VV"))
            .filter(ee.Filter.listContains("transmitterReceiverPolarisation", "VH")))

def retry(f):
    for t in range(4):
        try: return f()
        except Exception:
            if t == 3: raise
            time.sleep(5 * (t + 1))

# Radar looks from the side. A different orbit sees the same slope differently, so each place keeps ONE orbit for all its years.
def orbits(aid, d, years):
    box = ee.Geometry.Rectangle([float(d.lon.min()) - .001, float(d.lat.min()) - .001, float(d.lon.max()) + .001, float(d.lat.max()) + .001])
    n = {y: Counter(retry(lambda: summer(box, y).aggregate_array("relativeOrbitNumber_start").getInfo())) for y in years}
    every = set.intersection(*[{o for o, k in n[y].items() if k >= MIN_IMAGES} for y in years])
    best = max(every, key=lambda o: min(n[y][o] for y in years)) if every else None
    return aid, best, {y: n[y].get(best, 0) for y in years}

places = [(aid, d, RYEARS) for aid, d in A0.groupby("aid")] + [(aid, d, [2019]) for aid, d in T0.groupby("aid")]
with ThreadPoolExecutor(8) as ex: found = {a: (o, n) for a, o, n in ex.map(lambda p: orbits(*p), places)}
for a, (o, n) in found.items():
    if not a.startswith("t"): print(a, "orbit", o, "images per summer", list(n.values()))
lost = [a for a, (o, _) in found.items() if o is None]
print("Places without one orbit for every year:", lost or "none")

def radar(box, year, orbit):
    """Summer medians. Strength is averaged over 3 x 3 pixels first, because single radar pixels are noisy (speckle)."""
    def one(im):
        flat = im.select("angle").multiply(3.14159265 / 180).cos()             # removes most of the effect of the viewing angle
        p = ee.Image(10).pow(im.select(["VV", "VH"]).divide(10)).divide(flat)
        p = p.focalMean(1, "square", "pixels").log10().multiply(10)
        return p.rename(["VV", "VH"]).updateMask(im.select("VV").gt(-35)).copyProperties(im, ["system:time_start"])
    c = ee.ImageCollection(summer(box, year).filter(ee.Filter.eq("relativeOrbitNumber_start", int(orbit))).map(one))
    m = c.median()
    out = ee.Image.cat([m, m.select("VV").subtract(m.select("VH")).rename("VV_VH"), c.select("VV").reduce(ee.Reducer.stdDev()).rename("VV_std"),
                        m.select("VV").reduceNeighborhood(ee.Reducer.stdDev(), ee.Kernel.square(2)).rename("VV_tex")])
    return out.updateMask(c.select("VV").count().gte(MIN_IMAGES))

def fetch_radar(k, d, year, orbit):
    path = f"{RPARTS}/{k}.csv"
    if os.path.exists(path): return None
    fc = ee.FeatureCollection([ee.Feature(ee.Geometry.Point([float(r.lon), float(r.lat)]), {"pid": int(r.pid)}) for r in d.itertuples()])
    err = ""
    for t in range(3):
        try:
            s = radar(fc.geometry(), year, orbit).sampleRegions(collection=fc, scale=10, projection="EPSG:32648", tileScale=4)
            r = ee.data.computeFeatures({"expression": s, "fileFormat": "PANDAS_DATAFRAME"})
            (r[["pid"] + RB].round(4) if len(r) else pd.DataFrame(columns=["pid"] + RB)).to_csv(path + ".tmp", index=False)
            os.replace(path + ".tmp", path)  # a half-written file never counts as finished
            return None
        except Exception as e:
            err = str(e)[:150]; time.sleep(5 * (t + 1))
    return f"{k}: {err}"

rjobs = [(f"{s}_{aid}_{y}_{j}", d.iloc[j:j+150], y, found[aid][0], s) for s, P, ys in (("area", A0, RYEARS), ("train", T0, [2019]))
         for aid, d in P.groupby("aid") if found[aid][0] is not None for y in ys for j in range(0, len(d), 150)]
errors = []
with ThreadPoolExecutor(8) as ex:
    for n, e in enumerate(ex.map(lambda a: fetch_radar(*a[:4]), rjobs), 1):
        if e: errors.append(e)
        if n % 25 == 0 or n == len(rjobs): print(f"{n}/{len(rjobs)} batches | failed: {len(errors)}")

if errors:
    print("Run this cell again to retry. First errors:\n", "\n".join(errors[:3]))
else:
    X = pd.concat([pd.read_csv(f"{RPARTS}/{k}.csv").assign(year=y, set=s) for k, _, y, _, s in rjobs], ignore_index=True)
    X.to_csv(f"{OUT}/radar_points.csv", index=False)
    print("Saved radar_points.csv:", X.shape)
    for (s, y), g in X.groupby(["set", "year"]): print(s, y, f"{len(g) / {'area': 10350, 'train': 13099}[s]:.0%} of points have radar")
