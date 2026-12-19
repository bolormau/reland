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
| `/areas/omn-01/report` | Rehabilitation plot report (a sample). An area gets this page when `public/data/reports/<id>.json` exists; `ml/plot_report.py` writes it |
| `/ask` | Ask ReLand, with example questions |
| `/method` | How the model works and how well it scored. Not in the menu: the links are on `/` and `/areas` |

## Where things are
- `components/Globe.tsx`: the map and the before/after slider on it. `Dashboard.tsx`: the list and the selected area. `AreaCard.tsx`: the details card. `Timeline.tsx`: years, views and legend.
- `components/HandControl.tsx`, `lib/hand/`, `public/hand/`: hand control, see below.
- `components/Compare.tsx`: the slider on the start page. `SiteImage.tsx`: one yearly image with the 2019 border.
- `lib/i18n.ts`: every text, in Mongolian and English. `<T k="..." />` shows both and CSS hides one, so pages stay static.
- `lib/report-text.ts`: the texts of the plot report. Its sentences are built from the measurements, so the text and the table cannot disagree.
- `lib/ask-questions.ts`: the example questions. They must match `data/questions.json`; a backend test checks this.
- `lib/expert/`: copies of `data/expert/`, refreshed by `scripts/copy-expert.mjs`. Edit the originals.
- `app/globals.css`: all styles, including light and dark themes, print and motion.
- `public/data/mines.json`, `mines.geojson`: built by `scripts/build_areas.py` from Maus et al. (2022) v2. Values that are not calculated yet are `null` and the app says so.

## Hand control
On `/map`, the round hand button (top right) lets the presenter drive the map with one hand in front of the laptop camera. It is off by default. The mouse, touch and keyboard always work and take over at once: the hand waits until they have been quiet for 1.5 seconds. Below 800px the button is hidden.

| Gesture | What it does |
|---|---|
| Open hand | Moves the map. Closer to the camera zooms in, farther away zooms out; about 10 cm is twice as close. One at a time, so a sideways swing does not zoom. The map glides on a little |
| Fist, left or right | Turns the map. It follows the hand directly and stops when the hand stops |
| Point and hold still (0.85 s) | Selects a mine or presses a button. The light follows the palm, not the fingertip, so it is steady. Links are never pressed |
| Two fingers, left or right | Moves the 2019/2025 line from anywhere. Opens the comparison first if it is closed |
| Hand held sideways, its edge to the camera, left or right | Changes the year, one for every 4 to 5 cm. Halfway between open and sideways nothing happens |
| OK sign (0.55 s) | Finishes: the camera stays on, but nothing reacts, so the presenter can talk with both hands |
| Thumbs-up (0.55 s) | Starts again after an OK. While the guide is open it closes the guide |
| Point at a list or a slider, then make a fist | Scrolls the list or drags the slider. Not in the guide |

Why these: grabbing is the most natural way to move a map in the air, but tiring, so the reach is short and the map glides ([Satriadi et al., 2019](https://ilab.ucalgary.ca/publications/vr-2019-satriadi/)).

How it works:
- `lib/hand/gesture.ts`: hand positions in, map actions out. No camera or browser code. Smoothing, dead zones and hold times are in `TUNING`. Distances are in palms, so the same arm movement does the same thing near and far from the camera: a box of about 45 × 30 cm in front of the presenter covers the whole screen, and it moves along when the hand pushes past its edge. It follows one hand, the largest, and ignores others until that hand is gone.
- `components/HandMagic.ts`: a short ring on the map when something is pressed (nothing follows the hand there), and the preview, where `HandBones.ts` draws the hand with its bones.
- `lib/hand/session.ts`: the camera and its error messages. If the hand finder crashes, does not load or is silent for 8 seconds, it starts a new one by itself, up to 3 times in a row. `public/hand/worker.mjs`: finds the hand in a Web Worker, so the map stays smooth. It accepts a known hand at 0.4 certainty, because a hand with its edge to the camera is hard to see.
- `components/HandControl.tsx`: the button, preview, guide and cursor. It moves the map through `MapHandle` in `Globe.tsx`.
- `npm test` plays made-up hands and 5 real recorded ones to the gesture code.

Privacy: camera pictures stay in the browser tab's memory, are not saved, and are not sent anywhere. The library reports usage numbers (no pictures) to Google by default. We block that twice: in the worker, and with the worker's Content-Security-Policy in `next.config.ts`. Keep both.

Files: the library (`@mediapipe/tasks-vision`) and the model are both Apache 2.0 and served from our own site, see `public/hand/NOTICE.md`. About 22 MB before compression, loaded only after the button is clicked. To update the library, change its version in `package.json` and `LIB` in `lib/hand/session.ts`. A test fails if they differ.

Speed on a MacBook with an M2, production build, headless Chrome at 1440×900 with a drawn hand: the map ran at 60 frames per second with hand control off and on, and about 29 pictures per second were checked. On a low battery Chrome drops everything to 30 frames per second, so keep the laptop plugged in for a demo.

Good to know: the camera needs `https` or `localhost`, and the server must still run when the button is clicked. For a rehearsal, use the Vercel preview of the branch. Start about 1 m from the laptop, with light on the hand. The best distance still has to be tried with a real hand. Gloves, jewellery or something in the hand make it less reliable.

## Deploy
Vercel builds this folder when a merge to `main` changes `web/` or `data/expert/`. The skip command in the project settings runs inside `web/`: `git diff --quiet HEAD^ HEAD -- . ../data/expert/`. The `.vercelignore` in the repo root is shared with the API, so never list `/web` there: it deletes this app before the build.

## Before you push
```bash
npm test && npx tsc --noEmit && npm run build
```
Print an inspection sheet too: it must stay on one A4 page in both languages. The plot report takes five.
