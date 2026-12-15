# ReLand web app

Next.js + CesiumJS. Shows the 23 mining areas of Ömnögovi on a satellite map, in Mongolian and English.

```bash
npm install   # also copies Cesium's files into public/cesium and the hand control files into public/hand
npm run dev   # http://localhost:3000
```

The map, areas and sheets work without the API. Ask ReLand, the AI explanation and the live model need it: `/api/*` goes to `API_URL` (default `http://localhost:8000`).

## Pages
| Page | What it shows |
|---|---|
| `/` | What ReLand is, with a 2019 and 2025 slider |
| `/map` | 3D map, inspection list, area card and timeline. Each area has its own link, e.g. `/map#omn-02` |
| `/areas`, `/areas/omn-02` | All areas, and the printable inspection sheet of one area |
| `/ask` | Ask ReLand, with example questions |
| `/method` | How the model works and how well it scored |

## Where things are
- `components/Globe.tsx`: the map and the before/after slider on it. `Dashboard.tsx`: the list and the selected area. `AreaCard.tsx`: the details card. `Timeline.tsx`: years, views and legend.
- `components/HandControl.tsx`, `lib/hand/`, `public/hand/`: hand control, see below.
- `components/Compare.tsx`: the slider on the start page. `SiteImage.tsx`: one yearly image with the 2019 border.
- `lib/i18n.ts`: every text, in Mongolian and English. `<T k="..." />` shows both and CSS hides one, so pages stay static.
- `lib/ask-questions.ts`: the example questions. They must match `data/questions.json`; a backend test checks this.
- `lib/expert/`: copies of `data/expert/`, refreshed by `scripts/copy-expert.mjs`. Edit the originals.
- `app/globals.css`: all styles, including light and dark themes, print and motion.
- `public/data/mines.json`, `mines.geojson`: built by `scripts/build_areas.py` from Maus et al. (2022) v2. Values that are not calculated yet are `null` and the app says so.

## Hand control
On `/map`, the button **Гараар удирдах / Hand control** lets the presenter drive the map with one hand in front of the laptop camera. It is off by default. The mouse, touch and keyboard always work and take over at once: the hand waits until they have been quiet for 1.5 seconds. Below 800px the button is hidden.

| Gesture | What it does |
|---|---|
| Open hand | Moves the map |
| Pinch, then up or down / left or right | Zooms / turns the map. Further from the start is faster |
| Point and hold still (0.85 s) | Selects a mine or presses a button. The light follows the palm, not the fingertip, so it is steady. Links are never pressed |
| Point, then pinch | Drags the years, the 2019/2025 line or a list |
| Two fingers, move right or left | Next or previous year |
| Fist | Stops. Held for 0.9 s it pauses, until an open hand is held still for 0.9 s |

How it works:
- `lib/hand/gesture.ts`: hand positions in, map actions out. No camera or browser code. Smoothing, dead zones and hold times are in `TUNING`. Distances are in palms, so the same arm movement does the same thing near and far from the camera: a box of about 45 × 30 cm in front of the presenter covers the whole screen, and it moves along when the hand pushes past its edge. It follows one hand, the largest, and ignores others until that hand is gone.
- `components/HandMagic.ts`: the glowing hand in the preview, and the light, trail and sparks on the map. Drawn at the screen's frame rate and gliding between camera pictures. No sparks or trails with reduced motion.
- `lib/hand/session.ts`: the camera and its error messages. `public/hand/worker.mjs`: finds the hand in a Web Worker, so the map stays smooth.
- `components/HandControl.tsx`: the button, preview, guide and cursor. It moves the map through `MapHandle` in `Globe.tsx`.
- `npm test` plays made-up hands and 5 real recorded ones to the gesture code.

Privacy: camera pictures stay in the browser tab's memory, are not saved, and are not sent anywhere. The library reports usage numbers (no pictures) to Google by default. We block that twice: in the worker, and with the worker's Content-Security-Policy in `next.config.ts`. Keep both.

Files: the library (`@mediapipe/tasks-vision`) and the model are both Apache 2.0 and served from our own site, see `public/hand/NOTICE.md`. About 22 MB before compression, loaded only after the button is clicked. To update the library, change its version in `package.json` and `LIB` in `lib/hand/session.ts`. A test fails if they differ.

Speed on a MacBook with an M2, production build, headless Chrome at 1440×900 with a drawn hand: the map ran at 60 frames per second with hand control off and on, and about 29 pictures per second were checked. On a low battery Chrome drops everything to 30 frames per second, so keep the laptop plugged in for a demo.

Good to know: the camera needs `https` or `localhost`. Start about 1 m from the laptop, with light on the hand. The best distance still has to be tried with a real hand. Gloves, jewellery or something in the hand make it less reliable.

## Deploy
Vercel builds this folder when a merge to `main` changes `web/` or `data/expert/`. The skip command in the project settings runs inside `web/`: `git diff --quiet HEAD^ HEAD -- . ../data/expert/`. The `.vercelignore` in the repo root is shared with the API, so never list `/web` there: it deletes this app before the build.

## Before you push
```bash
npm test && npx tsc --noEmit && npm run build
```
Print an inspection sheet too: it must stay on one A4 page in both languages.
