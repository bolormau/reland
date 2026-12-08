"""Saves the date and resolution of the Esri satellite photo at the centre of each area.
Run from web/:  python3 scripts/photo_dates.py"""
import json, urllib.parse, urllib.request
from pathlib import Path

DATA = Path(__file__).resolve().parents[1] / "public" / "data"
URL = "https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/identify?"
out = {}
for a in json.loads((DATA / "mines.json").read_text()):
    lon, lat = a["lon"], a["lat"]
    q = urllib.parse.urlencode({
        "geometry": f"{lon},{lat}", "geometryType": "esriGeometryPoint", "sr": 4326, "layers": "all", "tolerance": 1,
        "mapExtent": f"{lon-.01},{lat-.01},{lon+.01},{lat+.01}", "imageDisplay": "800,800,96", "returnGeometry": "false", "f": "json"})
    hits = [r["attributes"] for r in json.load(urllib.request.urlopen(URL + q, timeout=30)).get("results", [])]
    hits = [h for h in hits if str(h.get("DATE (YYYYMMDD)", "Null")).isdigit()]
    if hits:
        best = min(hits, key=lambda h: float(h["RESOLUTION (M)"]))
        d = best["DATE (YYYYMMDD)"]
        out[a["id"]] = {"date": f"{d[:4]}.{d[4:6]}.{d[6:]}", "res_m": float(best["RESOLUTION (M)"])}
(DATA / "photo_dates.json").write_text(json.dumps(out, indent=1))
print(len(out), "areas", out)
