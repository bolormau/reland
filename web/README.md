# ReLand web app

Next.js + CesiumJS. Shows the 23 mining areas of Ömnögovi on a satellite map.

```bash
npm install   # also copies Cesium's static files into public/cesium
npm run dev   # http://localhost:3000
```

- `public/data/mines.json`, `mines.geojson`: built by `scripts/build_areas.py` from Maus et al. (2022) v2. Values that are not calculated yet are `null` and the app says so.
- `components/Globe.tsx`: the map. `Dashboard.tsx`: the list and the selected area. `AreaCard.tsx`: the details card.
- Each area has its own link, e.g. `/#omn-02`.
