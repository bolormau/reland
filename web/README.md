# ReLand web app

Next.js + CesiumJS. Shows the 23 mining areas of Ömnögovi on a satellite map, in Mongolian and English.

```bash
npm install   # also copies Cesium's static files into public/cesium
npm run dev   # http://localhost:3000
```

The map, areas and sheets work without the API. Ask ReLand, the AI explanation and the live model need it: `/api/*` goes to `API_URL` (default `http://localhost:8000`).

## Pages
| Page | What it shows |
|---|---|
| `/` | What ReLand is, with a 2019 and 2025 slider |
| `/map` | 3D map, inspection list, area card and timeline. Each area has its own link, e.g. `/map#omn-02` |
| `/areas`, `/areas/omn-02` | All areas, and the printable inspection sheet of one area |
| `/areas/omn-01/report` | Rehabilitation plot report (a sample). An area gets this page when `public/data/reports/<id>.json` exists; `ml/plot_report.py` writes it |
| `/ask` | Ask ReLand, with example questions |
| `/method` | How the model works and how well it scored |

## Where things are
- `components/Globe.tsx`: the map and the before/after slider on it. `Dashboard.tsx`: the list and the selected area. `AreaCard.tsx`: the details card. `Timeline.tsx`: years, views and legend.
- `components/Compare.tsx`: the slider on the start page. `SiteImage.tsx`: one yearly image with the 2019 border.
- `lib/i18n.ts`: every text, in Mongolian and English. `<T k="..." />` shows both and CSS hides one, so pages stay static.
- `lib/report-text.ts`: the texts of the plot report. Its sentences are built from the measurements, so the text and the table cannot disagree.
- `lib/ask-questions.ts`: the example questions. They must match `data/questions.json`; a backend test checks this.
- `lib/expert/`: copies of `data/expert/`, refreshed by `scripts/copy-expert.mjs`. Edit the originals.
- `app/globals.css`: all styles, including light and dark themes, print and motion.
- `public/data/mines.json`, `mines.geojson`: built by `scripts/build_areas.py` from Maus et al. (2022) v2. Values that are not calculated yet are `null` and the app says so.

## Deploy
Vercel builds this folder when a merge to `main` changes `web/` or `data/expert/`. The skip command in the project settings runs inside `web/`: `git diff --quiet HEAD^ HEAD -- . ../data/expert/`. The `.vercelignore` in the repo root is shared with the API, so never list `/web` there: it deletes this app before the build.

## Before you push
```bash
npx tsc --noEmit && npm run build
```
Print an inspection sheet too: it must stay on one A4 page in both languages. The plot report takes five.
