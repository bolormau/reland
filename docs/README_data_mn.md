# ReLand — CP1 өгөгдөл

## CP2 — Backend болон фронтэнд

ReLand-ийн `/health`, `/mines`, `/mines/{id}`, `/predict` болон `/explain/{id}` API-ууд болон хариуцагчдад зориулсан веб интерфейс нэмэгдсэн.

### Файлын бүтэц

| Зам | Агуулга |
|---|---|
| `backend/main.py` | FastAPI application, model inference, mines болон explanation endpoints |
| `backend/models/reland_best_model.pkl` | CP1-ийн сургасан HistGradientBoostingClassifier болон `0.33` cutoff |
| `backend/requirements.txt` | Backend Python dependency-үүд |
| `data/mines.json` | 10 үлгэрийн/үнэлгээний уурхайны бүртгэл |
| `frontend/index.html` | Хяналтын самбарын HTML |
| `frontend/styles.css` | ReLand интерфэйсийн CSS |
| `frontend/app.js` | API холболт, Leaflet газрын зураг, ML form |

### Ажиллуулах

```powershell
cd <workspace>
py -m venv .venv
.venv\Scripts\Activate.ps1
py -m pip install -r backend/requirements.txt
py -m uvicorn backend.main:app --reload --port 8000
```

Дараа нь браузерээр `http://localhost:8000` хаяг нээнэ. Swagger UI нь `http://localhost:8000/docs` дээр байна.

### API contract

`POST /predict` хүсэлт нь доорх долоо хонжигч утгуудыг шаардлагатай:

```json
{
  "B2": 0.1058,
  "B3": 0.1346,
  "B4": 0.166,
  "B8": 0.185,
  "B11": 0.2488,
  "B12": 0.2404,
  "elev": 1159,
  "slope": 2.8
}
```

Derived feature-үүд нь API дотор дараах томъёогоор тооцогдоно:

- `NDVI = (B8 - B4) / (B8 + B4)`
- `NDWI = (B3 - B8) / (B3 + B8)`
- `BSI = ((B11 + B4) - (B8 + B2)) / ((B11 + B4) + (B8 + B2))`
- `NDMI = (B8 - B11) / (B8 + B11)`
- `SWIR_ratio = B11 / B12`
- `Brightness = (B2 + B3 + B4 + B8 + B11 + B12) / 6`
- `RedEdge_proxy = NDVI`

### Frontend

Фронтэнд нь Leaflet/OpenStreetMap-ыг ашиглан нүүр зураг болон 10 уурхайн соронзон байршлыг харуулна. Зүүн захын жагсаалтаас газар сонгож, талбай, өөрчлөлтийн хувь, эрэмбийн оноо болон тайлбарыг уншиж болно. "ML үнэлгээ" таб дээр Sentinel-2-ийн 6 band болон өндөр, налуу утга оруулж `/predict` endpoint-аар шууд магадлал авах боломжтой.

Газрын зураг дээр "Сансрын зураг" болон "Гудамжийн зураг" холбоосоор давхаргыг сольж болно. Сансны зургийн хувилбар Esri World Imagery tile ашиглан хуурай, цөлийн гадаргын нарийвчилсан өнгө, рельефийг илүү тод харуулна.

Сонгосон уурхайн `ndvi_recovery` утгыг ногоон, шар, улбар шар бүстэй байдлаар дүрсэлсэн байна: ≥ 0.10 сайн, 0.05–0.10 дунд, < 0.05 сул нөхөн сэргээлт. Энэ нь гео хязгаар биш, талбайн хэмжээгээр тооцсон хяналтын давхарга юм. Бодит нөхөн сэргээлтийн геометрийн контур (polygon) байгаа тохиолдолд `data/mines.json`-д recovery_geometry нэмээд L.geoJSON/Leaflet polygon-аар сольж болно.

### Шалгалтын тайлбар

- `v1_clean.csv` дээрх derived feature formula-тай загварын өгөгдөл дээр `accuracy = 94.23%` гарсан.
- Загварын cutoff `0.33` байна.
- Энэ demo дахь `data/mines.json` болон frontend дээрх координат/талбай нь `v1_clean.csv`-с сонгосон жишээ өгөгдөл бөгөөд бодит өмчийн бүртгэл биш.
- Веб интерфейс OpenStreetMap-ыг CDN-аас ачаалдаг.

Өмнөговь аймагт уул уурхайн үйл ажиллагаанд эвдэрсэн газрыг ангилах pixel түвшний өгөгдөл.

## Файлууд
| Файл | Агуулга |
|---|---|
| `v0_raw.csv` | Түүхий sample: 10,000 мөр × 14 багана |
| `v1_clean.csv` | Цэвэрлэсэн sample (хасагдсан мөр 0) + spatial cross-validation-д зориулсан `block` багана (86 блок) |
| `maus_mng.gpkg` | Монголын 429 уурхайн хил (Maus et al. 2022), 782.9 км² |
| `aoi_omnogovi.gpkg` | Судалгааны талбайн хил: Өмнөговь аймаг (FAO GAUL 2015), 164,581 км² |
| `eda_screenshot_1.png`, `eda_screenshot_2.png` | Colab дээрх EDA-ийн гаралт |

## Баганууд
| Багана | Тайлбар |
|---|---|
| `B2, B3, B4, B8, B11, B12` | Sentinel-2-ийн гадаргын ойлтын утга (0–1): цэнхэр, ногоон, улаан, ойрын хэт улаан (NIR), богино долгионы хэт улаан 1, 2 (SWIR1, SWIR2) |
| `NDVI` | Ургамлын индекс (B8−B4)/(B8+B4) |
| `NDWI` | Усны индекс (B3−B8)/(B3+B8) |
| `BSI` | Нүцгэн хөрсний индекс ((B11+B4)−(B8+B2))/((B11+B4)+(B8+B2)) |
| `elev` | Өндөр, м (Copernicus DEM GLO-30) |
| `slope` | Налуу, градус |
| `label` | **Target**: 1 = уурхай, 0 = уурхай биш (Maus-ийн хилээс) |
| `lon, lat` | Pixel-ийн координат (WGS 84) |
| `block` | Spatial cross-validation-д зориулсан ~10 км-ийн торын нүдний ID (зөвхөн `v1_clean.csv`-д) |

## Хэрхэн бэлтгэсэн бэ
1. 2019 оны 6–9 сарын Sentinel-2 L2A зураг (Өмнөговийг хамарсан 1,602 зураг), Cloud Score+ (≥ 0.6)-ээр үүлийг шүүж, median composite үүсгэсэн.
2. Шошго: Өмнөговь дахь Maus-ийн 81 уурхайн хилийг (159.4 км²) 10 м-ийн pixel болгосон. 2019 он нь хилүүдийг зурсан онтой таарна.
3. Sample авах бүс: уурхай бүрийн эргэн тойрны 5 км, аймгийн хилээр тайрсан (2,768.7 км²). Ойролцоох байгалийн нүцгэн цөл нь "уурхай биш" ангид хэцүү жишээ (hard negatives) болно.
4. Ангиллаар тэнцвэржүүлсэн sample: 6,000 "уурхай биш" + 4,000 "уурхай" pixel, `seed=42`.
5. Чанарын шалгалт: дутуу утга 0, давхардсан мөр болон байрлал 0, бүх ойлтын утга 0–1 хүрээнд.

## Мэдэгдэж буй хязгаарлалт
- Maus нь 2019 оны байдлаар мэдэгдэж буй уурхайнуудын ойролцоох газрыг хамардаг тул жижиг эсвэл шинэ уурхай орхигдсон байж болзошгүй (шошгоны алдаа).
- Уурхайн sample цөөн газарт төвлөрсөн: хамгийн нягт 5 блокт уурхайн мөрийн 74% нь байгаа тул үнэлгээнд заавал spatial cross-validation ашиглана.
- Онцгой утгууд (NDWI 0.70 хүртэл, налуу 41.6° хүртэл) нь уурхайн бодит хэсгүүд (цөөрөм, ухмалын хана) тул зориуд үлдээсэн.

## Эх сурвалж ба лиценз
- Maus, V. et al. (2022). Global-scale mining polygons v2. PANGAEA, https://doi.org/10.1594/PANGAEA.942325 (CC BY-SA 4.0)
- Copernicus Sentinel-2 өгөгдөл (2019), Google Earth Engine `COPERNICUS/S2_SR_HARMONIZED`
- Cloud Score+ `GOOGLE/CLOUD_SCORE_PLUS/V1/S2_HARMONIZED`
- Copernicus DEM GLO-30 `COPERNICUS/DEM/GLO30`
- FAO GAUL 2015, 1-р түвшний засаг захиргааны хил `FAO/GAUL/2015/level1`
