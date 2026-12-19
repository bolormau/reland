# ReLand: Google satellite embeddings for the 23 areas, every year from 2019 to 2025 (2026 does not exist yet).
# Run in Colab after section 1 of 01_data_extraction.ipynb (it needs ee and OUT). Input: area_points_yearly.csv in OUT.
# Output: area_embeddings.csv in OUT. If it stops, run the cell again: finished batches are kept.
# Data: "The AlphaEarth Foundations Satellite Embedding dataset is produced by Google and Google DeepMind." (CC-BY 4.0)
import os, time
import pandas as pd
from concurrent.futures import ThreadPoolExecutor

EMB_YEARS = list(range(2019, 2026))
BANDS64 = [f"A{i:02d}" for i in range(64)]
EMB = ee.ImageCollection("GOOGLE/SATELLITE_EMBEDDING/V1/ANNUAL")
EPARTS = f"{OUT}/embedding_parts"; os.makedirs(EPARTS, exist_ok=True)

# The same points as in the app, so old and new results can be compared one by one.
EP = pd.read_csv(f"{OUT}/area_points_yearly.csv", usecols=["aid", "pid", "lon", "lat"]).drop_duplicates("pid")
assert len(EP) == 10350 and EP.aid.nunique() == 23, (len(EP), EP.aid.nunique())
# 24 training points: their 2019 values must match the training file, or the two sets cannot be used together.
CHECK = [(109.22817179736975, 45.776731217232225), (106.76244557633851, 42.898481235914346), (106.48903364114464, 44.04965352479224), (110.24261616945746, 46.482910263574574), (108.8067148778218, 46.024132951393526), (94.18029104140213, 46.5659084283105), (108.5040344059241, 46.18454605283136), (104.3166508896337, 44.33927251871906), (101.2021614113471, 43.055268429212575), (101.00984939718604, 43.70128685761069), (99.22075769815144, 44.558105070135476), (99.1761855108092, 44.55122821301847), (107.31117178917084, 43.380498469651606), (106.83485318178397, 42.832534535745936), (110.03645510093436, 44.293087388299256), (104.61074621357912, 42.30530490608895), (98.69526292926577, 44.06884537366464), (109.58486197712345, 45.67997167132145), (104.33470604178873, 44.358720192601645), (106.8248413706012, 43.040609729571), (108.76223239391874, 45.91584997603343), (109.51014103115166, 45.69310438778511), (109.64907084969212, 44.21823984905603), (99.22582014932595, 44.56054895574943)]
EP = pd.concat([EP, pd.DataFrame([("check", -1 - i, lo, la) for i, (lo, la) in enumerate(CHECK)], columns=["aid", "pid", "lon", "lat"])],
               ignore_index=True)

# A year is used only if Earth Engine has it for this region (2025 may be missing).
gobi = ee.Geometry.Rectangle([101, 42.8, 107.5, 44.5])
n_img = {y: EMB.filterDate(f"{y}-01-01", f"{y+1}-01-01").filterBounds(gobi).size().getInfo() for y in EMB_YEARS}
print("Images per year:", n_img)
years = [y for y in EMB_YEARS if n_img[y]]
assert 2019 in years, "2019 is missing"
if 2025 not in years: print("NOTE: 2025 is not in Earth Engine yet. The test will run to", max(years))

def fetch_emb(k, d, year):
    path = f"{EPARTS}/{k}.csv"
    if os.path.exists(path): return None
    fc = ee.FeatureCollection([ee.Feature(ee.Geometry.Point([float(r.lon), float(r.lat)]), {"pid": int(r.pid)}) for r in d.itertuples()])
    im = EMB.filterDate(f"{year}-01-01", f"{year+1}-01-01").filterBounds(fc.geometry()).mosaic().select(BANDS64)
    err = ""
    for t in range(3):
        try:
            r = ee.data.computeFeatures({"expression": im.sampleRegions(collection=fc, scale=10, tileScale=4), "fileFormat": "PANDAS_DATAFRAME"})
            r[["pid"] + BANDS64].round(5).to_csv(path + ".tmp", index=False)
            os.replace(path + ".tmp", path)  # a half-written file never counts as finished
            return None
        except Exception as e:
            err = str(e)[:150]; time.sleep(5 * (t + 1))
    return f"{k}: {err}"

ejobs = [(f"{aid}_{y}_{j}", d.iloc[j:j+150], y) for y in years for aid, d in EP.groupby("aid") for j in range(0, len(d), 150)]
errors = []
with ThreadPoolExecutor(8) as ex:
    for n, e in enumerate(ex.map(lambda a: fetch_emb(*a), ejobs), 1):
        if e: errors.append(e)
        if n % 25 == 0 or n == len(ejobs): print(f"{n}/{len(ejobs)} batches | failed: {len(errors)}")

if errors:
    print("Run this cell again to retry. First errors:\n", "\n".join(errors[:3]))
else:
    X = pd.concat([pd.read_csv(f"{EPARTS}/{k}.csv").assign(year=y) for k, _, y in ejobs], ignore_index=True)
    A = EP.merge(X, on="pid").dropna()
    A.to_csv(f"{OUT}/area_embeddings.csv", index=False)
    print("Saved area_embeddings.csv:", A.shape, "| points per year:", A[A.aid != "check"].year.value_counts().sort_index().to_dict())
