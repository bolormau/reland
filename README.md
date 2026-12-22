<div align="center">

<img src="web/app/icon.svg" width="72" alt="ReLand logo">

# ReLand

### Find where mines are growing in the Gobi, and where to inspect first

<a href="https://reland-smoky.vercel.app/map#omn-03"><picture><source media="(prefers-reduced-motion: reduce)" srcset="docs/images/before-after.jpg"><img src="docs/images/before-after.webp" width="100%" alt="A slider moves across the Nariin Sukhait mine in Ömnögovi and shows it in 2019 and in 2025"></picture></a>

<sub>The same place in 2019 and 2025. Images: EOxCloudless by EOX, contains modified Copernicus Sentinel data.</sub>

<br>

<a href="https://reland-smoky.vercel.app"><img src="https://img.shields.io/badge/Open_the_live_app-b83a26?style=for-the-badge" alt="Open the live app"></a>

**[Map](https://reland-smoky.vercel.app/map)** &nbsp;·&nbsp; **[Ask ReLand](https://reland-smoky.vercel.app/ask)** &nbsp;·&nbsp; **[Method](https://reland-smoky.vercel.app/method)** &nbsp;·&nbsp; **[Model card](docs/MODEL_CARD.md)** &nbsp;·&nbsp; **[Contributing](CONTRIBUTING.md)**

[![CI](https://github.com/bolormau/reland/actions/workflows/ci.yml/badge.svg)](https://github.com/bolormau/reland/actions/workflows/ci.yml)
![Python 3.12](https://img.shields.io/badge/Python-3.12-3776AB?logo=python&logoColor=white)
![Next.js 16](https://img.shields.io/badge/Next.js-16-black?logo=nextdotjs)

</div>

> **Монголоор:** ReLand хиймэл дагуулын зураг, AI ашиглан Өмнөговийн уурхай хаана тэлснийг олж, байцаагчид хаанаас эхэлж шалгахыг харуулдаг. Бүх үр дүн урьдчилсан тул газар дээр нь шалгах шаардлагатай.

**Contents:** [Why](#why) · [Results](#results) · [Explore the map](#explore-the-map) · [The app](#the-app) · [How it works](#how-it-works) · [Evaluation](#evaluation) · [Limits and ethics](#limits-and-ethics) · [Run it](#run-it-locally) · [Data and licences](#data-and-licences) · [AI tools](#ai-tools-we-used) · [Team](#team)

## Why

Ömnögovi covers about 165,000 km², and its mines are far apart. An inspector cannot visit them all regularly, and often has to rely on reports written by the mining companies.

ReLand gives inspectors an independent starting point. It uses free satellite images to show which mining areas have grown, which ones need a closer look, and what to check on site. **The inspector always makes the decision.**

## Results

<table>
<tr>
<td align="center" valign="top" width="50%"><h3>4 of 23</h3>mining areas show clear growth from 2019 to 2025</td>
<td align="center" valign="top" width="50%"><h3>92%</h3>of the mine points at the 3 largest mines were found, checked by eye. In the other 20 areas: 51%</td>
</tr>
<tr>
<td align="center" valign="top" width="50%"><h3>0.687</h3>mean F1 score on areas the model had never seen (simple rule: 0.630)</td>
<td align="center" valign="top" width="50%"><h3>28 of 29</h3>AI test questions were right in all three final runs</td>
</tr>
</table>

**Where to inspect first: growth from 2019 to 2025**

<picture>
<source media="(prefers-color-scheme: dark)" srcset="docs/images/growth-dark.svg">
<img src="docs/images/growth-light.svg" width="100%" alt="Growth in km² with 90% ranges: Tavan Tolgoi 22.63 (14.62–31.26), Oyu Tolgoi 10.47 (5.94–15.38), Nariin Sukhait 9.45 (5.79–13.13), Area 04 8.08 (6.84–9.33)">
</picture>

<sub>Each dot is our estimate, and each line is its 90% range.</sub>

> [!IMPORTANT]
> All changes are provisional: nothing has been confirmed on site yet. The areas are estimates and can be too large, because the AI also counts ground between pits (most clearly in Area 04, which the app marks "size to check"). The model cannot measure 5 areas reliably. The app says so and asks a person to look instead.

## Explore the map

Drag and zoom to separate the groups, then click a pin to see the result for that area.

```geojson
{"type":"FeatureCollection","features":[
  {"type": "Feature", "properties": {"Area": "Tavan Tolgoi", "Result": "Expanded", "Growth 2019–2025": "+22.63 km² (90% range 14.62–31.26)"}, "geometry": {"type": "Point", "coordinates": [105.4733, 43.6288]}},
  {"type": "Feature", "properties": {"Area": "Oyu Tolgoi", "Result": "Expanded", "Growth 2019–2025": "+10.47 km² (90% range 5.94–15.38)"}, "geometry": {"type": "Point", "coordinates": [106.8886, 43.0168]}},
  {"type": "Feature", "properties": {"Area": "Nariin Sukhait", "Result": "Expanded", "Growth 2019–2025": "+9.45 km² (90% range 5.79–13.13)"}, "geometry": {"type": "Point", "coordinates": [101.2609, 43.0044]}},
  {"type": "Feature", "properties": {"Area": "Area 04", "Result": "Expanded, size to check", "Growth 2019–2025": "+8.08 km² (90% range 6.84–9.33), may be much too large"}, "geometry": {"type": "Point", "coordinates": [105.2151, 43.5928]}},
  {"type": "Feature", "properties": {"Area": "Area 05", "Result": "No clear change"}, "geometry": {"type": "Point", "coordinates": [104.162, 44.3733]}},
  {"type": "Feature", "properties": {"Area": "Area 06", "Result": "Needs a visual check"}, "geometry": {"type": "Point", "coordinates": [106.8975, 43.1403]}},
  {"type": "Feature", "properties": {"Area": "Area 07", "Result": "Needs a visual check"}, "geometry": {"type": "Point", "coordinates": [106.1553, 44.0433]}},
  {"type": "Feature", "properties": {"Area": "Area 08", "Result": "No clear change"}, "geometry": {"type": "Point", "coordinates": [105.7235, 43.1419]}},
  {"type": "Feature", "properties": {"Area": "Area 09", "Result": "Needs a visual check"}, "geometry": {"type": "Point", "coordinates": [104.3365, 44.363]}},
  {"type": "Feature", "properties": {"Area": "Area 10", "Result": "Needs a visual check"}, "geometry": {"type": "Point", "coordinates": [101.7176, 42.9827]}},
  {"type": "Feature", "properties": {"Area": "Area 11", "Result": "Needs a visual check"}, "geometry": {"type": "Point", "coordinates": [107.0157, 42.9343]}},
  {"type": "Feature", "properties": {"Area": "Area 12", "Result": "No clear change"}, "geometry": {"type": "Point", "coordinates": [107.1282, 42.885]}},
  {"type": "Feature", "properties": {"Area": "Area 13", "Result": "Too small to measure"}, "geometry": {"type": "Point", "coordinates": [101.5154, 42.9847]}},
  {"type": "Feature", "properties": {"Area": "Area 14", "Result": "Too small to measure"}, "geometry": {"type": "Point", "coordinates": [106.1514, 42.9507]}},
  {"type": "Feature", "properties": {"Area": "Area 15", "Result": "Too small to measure"}, "geometry": {"type": "Point", "coordinates": [106.8517, 43.0895]}},
  {"type": "Feature", "properties": {"Area": "Area 16", "Result": "Too small to measure"}, "geometry": {"type": "Point", "coordinates": [106.8071, 42.8711]}},
  {"type": "Feature", "properties": {"Area": "Area 17", "Result": "Too small to measure"}, "geometry": {"type": "Point", "coordinates": [101.5555, 42.9873]}},
  {"type": "Feature", "properties": {"Area": "Area 18", "Result": "Too small to measure"}, "geometry": {"type": "Point", "coordinates": [105.5516, 43.5921]}},
  {"type": "Feature", "properties": {"Area": "Area 19", "Result": "Too small to measure"}, "geometry": {"type": "Point", "coordinates": [107.2298, 43.2351]}},
  {"type": "Feature", "properties": {"Area": "Area 20", "Result": "Too small to measure"}, "geometry": {"type": "Point", "coordinates": [105.6198, 43.7083]}},
  {"type": "Feature", "properties": {"Area": "Area 21", "Result": "Too small to measure"}, "geometry": {"type": "Point", "coordinates": [106.1229, 42.9734]}},
  {"type": "Feature", "properties": {"Area": "Area 22", "Result": "Too small to measure"}, "geometry": {"type": "Point", "coordinates": [105.4478, 42.889]}},
  {"type": "Feature", "properties": {"Area": "Area 23", "Result": "Too small to measure"}, "geometry": {"type": "Point", "coordinates": [105.5808, 43.7147]}}
]}
```

Of the 23 areas, 4 expanded, 5 need a visual check, 3 show no clear change and 11 are too small to measure.

## The app

Click any picture to open that page in the live app.

### 1. See what changed, year by year

Pick an area and move through the years. White dots mark newly disturbed land, and the panel shows the measured area with its range.

<a href="https://reland-smoky.vercel.app/map#omn-02"><picture><source media="(prefers-reduced-motion: reduce)" srcset="docs/images/change.jpg"><img src="docs/images/timeline.webp" width="100%" alt="The Oyu Tolgoi map moves from 2019 to 2025 while newly disturbed points appear"></picture></a>

### 2. Check it with your own eyes

Drag the slider to compare the 2019 and 2025 satellite images of the same place.

<a href="https://reland-smoky.vercel.app/map#omn-02"><picture><source media="(prefers-reduced-motion: reduce)" srcset="docs/images/compare.jpg"><img src="docs/images/compare.webp" width="100%" alt="A slider moves between the 2019 and 2025 images of Oyu Tolgoi"></picture></a>

### 3. Ask the model about one point

In AI detection mode, filled dots are points the AI calls a mine, and hollow dots are points it does not. Tap a dot, and the trained model answers live with its chance of being mine land.

<a href="https://reland-smoky.vercel.app/map#omn-02"><img src="docs/images/ai-detection.webp" width="100%" alt="AI detection at Oyu Tolgoi in 2025. A card on one tapped point says: chance this is mine land, 93%"></a>

### 4. Ask a question, then take the sheet to the site

<table>
<tr>
<td width="58%" valign="top">

**Answers that name their sources**

Ask in Mongolian about the areas, the method, or the 7 laws and 4 ministerial orders.

<a href="https://reland-smoky.vercel.app/ask"><picture><source media="(prefers-reduced-motion: reduce)" srcset="docs/images/ask.jpg"><img src="docs/images/ask.webp" width="100%" alt="A question is typed and ReLand answers with the inspection order and its source"></picture></a>

</td>
<td width="42%" valign="top">

**One page to print for each area**

Both images, up to 3 GPS points and a checklist.

<a href="https://reland-smoky.vercel.app/map"><img src="docs/images/sheet.jpg" alt="Printed inspection sheet with two satellite images"></a>

</td>
</tr>
</table>

### 5. Test a statement about rehabilitation

A company may say that it rehabilitated a plot in 2023. The plot report checks whether satellite images agree. For each plot it says **agrees**, **does not agree** or **can't tell**, and it never says that land "is rehabilitated". [How it works](docs/PLOT_REPORT.md).

<a href="https://reland-smoky.vercel.app/areas/omn-01/report"><img src="docs/images/plot-report.webp" width="100%" alt="Sample report for five plots at Tavan Tolgoi, with a summary table and a satellite image"></a>

<sub>This is a sample. Our team chose the plots and wrote the statements, so they are not a company's claims. The measurements are real. Contains modified Copernicus Sentinel data.</sub>

### 6. Move the map with your hand

Turn on hand control to move, zoom and compare without touching the screen, for example when presenting. The camera picture is processed on your device only. It is not saved or sent anywhere.

<a href="https://reland-smoky.vercel.app/map#omn-02"><img src="docs/images/hand-control.webp" width="100%" alt="Hand control is on: a small window shows an open hand, which moves the map"></a>

<sub>Recorded with a simulated hand. Map image in this picture: Esri World Imagery. Images in sections 1 to 3: EOxCloudless by EOX, contains modified Copernicus Sentinel data.</sub>

The app works in Mongolian and English, in light and dark mode, and on phones, tablets and computers.

### Try it yourself

| Try this | Open |
|---|---|
| Compare 2019 and 2025 at the area with the most growth | [Tavan Tolgoi](https://reland-smoky.vercel.app/map#omn-01) |
| See how the app handles an area that it cannot measure | [Area 06](https://reland-smoky.vercel.app/map#omn-06) |
| Tap a dot and get a live answer from the model | [Oyu Tolgoi](https://reland-smoky.vercel.app/map#omn-02), then *AI detection* |
| Read a sample rehabilitation report | [Tavan Tolgoi report](https://reland-smoky.vercel.app/areas/omn-01/report) |
| Ask *Хаанаас эхэлж шалгах вэ?* (Where should I start?) | [Ask ReLand](https://reland-smoky.vercel.app/ask) |

## How it works

```mermaid
flowchart LR
  L["7 laws and<br>4 orders"] --> G
  A["Sentinel-2 images and<br>Google embeddings<br>2019–2025"] --> B["Up to 450 points<br>per area, every year"]
  M["2019 mine map<br>Maus et al."] --> B
  B --> C["Average of two<br>Random Forests<br>mine or not a mine"]
  C --> D["Change in km²<br>with a 90% range"]
  D --> F["Code draws<br>the conclusions"]
  D --> E["Inspection list,<br>map and sheet"]
  F --> G["Gemini explains,<br>code checks numbers"]
```

Three decisions shape the project:

1. **Test on places the model has never seen.** In our second version, a random split scored 0.81, but new areas scored only 0.57. We therefore report new areas only.
2. **Show a change only when there is evidence.** Its 90% range must exclude zero, the area must be at least 0.5 km², and the model must find at least half of the mapped 2019 mine.
3. **Code decides, AI explains.** Code draws the conclusions about each area, and Gemini puts them into words. If an answer contains a number that is not in its sources, the app does not show it.

**Built with:** Google Earth Engine · scikit-learn · FastAPI · Gemini · Next.js · CesiumJS · Vercel

## Evaluation

### The model

We trained on 13,099 points from 54 Gobi sites and scored the models on 23 Ömnögovi sites. The sites were split into five groups, so no site was ever in both training and test.

| Model | Mean site F1 | Precision | Recall | False alarms |
|---|:---:|:---:|:---:|:---:|
| Simple rule (one feature) | 0.630 | 0.523 | 0.623 | 25.3% |
| Logistic Regression | 0.668 | 0.654 | 0.649 | 15.2% |
| XGBoost | 0.673 | 0.681 | 0.623 | 14.2% |
| Random Forest (in the app until this version) | 0.675 | 0.695 | 0.614 | 13.2% |
| **Average of two Random Forests (in the app)** | **0.687** | **0.778** | **0.625** | **8.4%** |

*False alarms: the share of ordinary desert, more than 5 km from any mine, that a model calls a mine.*

The second forest also reads Google's AlphaEarth satellite embeddings, 64 numbers that summarise one year of satellite data. Results differ a lot between sites: at the worst one the model found no mine at all (0.00).

### 300 points checked by eye

Cross-validation uses the 2019 borders, which are not exact. So a person looked at 300 points on sharp 2025 images without seeing the AI's answer. We fixed six rules before scoring, and the new model passed all six.

| Where | Mine points found | Right when it says "mine" |
|---|:---:|:---:|
| 3 largest mines | 92% (86–97) | 80% (71–89) |
| Other 20 areas | 51% (23–85) | 22% (8–38) |
| All areas | 67% (48–86) | 36% (24–50) |

*In brackets: the 90% range. The previous model found 51% of all mine points, and 34% at Tavan Tolgoi; the new one finds 76% there. The split by size was made after scoring.* [Full method and results](docs/experiments/checked_points.md).

<details>
<summary><b>Experiments we tried</b></summary>

| Idea | Result | Decision |
|---|---|---|
| [Add Google satellite embeddings](docs/experiments/embeddings.md) and average two forests | The share of the 2019 mine found at Tavan Tolgoi rose from 41% to 65%, and false alarms on reference land fell from 11.8% to 7.0% | **Used in the app.** The cost: change is measured to 2025, because there are no 2026 embeddings yet |
| [Add Sentinel-1 radar](docs/experiments/radar.md) | The test was stopped: too few radar images in 2019 | Not used |
| [Add undisturbed land near mines](docs/experiments/hard_negatives.md) as "not a mine" | False alarms on that land fell from 12.6% to 10.4%, but site F1 fell from 0.675 to 0.666 | Kept the current model |
| [Teach the model grey waste dumps](docs/experiments/grey_dumps.md) | It found 46% of Tavan Tolgoi instead of 41%, but site F1 fell to 0.644 | Kept the current model |
| [Test the plot-report rules at two other mines](docs/experiments/report_rules_other_mines.md) | The "land was worked" rule matched all 10 plots judged by eye. The dry-summer rule failed at both mines | Kept the first rule. The dry-summer rule still needs to be replaced |

</details>

### The AI answers

We ask every test question three times, because the AI does not always give the same answer.

| Test | First run | Final version, 3 runs |
|---|:---:|:---:|
| 20 questions about the data and method | 17 / 20 | **19 / 20** in every run |
| 9 questions about the law | – | **9 / 9** in every run |

The first run is the fairest score, because we used the same questions to fix the problems we found. The test looks for expected words, so we also compared the law answers with the law itself. That check found two outdated quotations that the test had marked as correct, and we removed them.

<details>
<summary><b>All test runs</b></summary>

| Run | 20 questions | Law questions |
|---|---|---|
| First run, one pass (12/08) | 17 / 20 | – |
| One pass after fixes and law search (12/08–12/14) | 18–19 / 20 | 5–6 / 8 |
| 3 runs, before the law fixes (12/14) | 18.7 / 20 on average | 6.3 / 8 on average |
| 3 runs, after the law fixes (12/14) | 19 / 20 in every run | 9 / 9 in every run |
| **3 runs, with the new model (12/18)** | **19 / 20** in every run | **9 / 9** in every run |

The last two rows have one more law question and stricter checks. The one miss is question 20: the answer is right, but it does not name Area 06, which the check expects.

To run the tests: `python genai/run_test.py <run name> [questions file] --repeat=3`. The questions are in `genai/questions.json` and `genai/questions_law.json`.

</details>

## Limits and ethics

- **ReLand does not accuse anyone.** Growth is a reason to visit, not proof that a rule was broken.
- **It does not confirm rehabilitation.** Levelled bare ground can look the same as restored land. The map does not use plants, because even untouched land here has very few. Only the plot report does: it compares a plot with untouched land in the same summer, and gives no plant score in dry summers. Our rule for dry summers was set at Tavan Tolgoi and does not work at the two other mines we tested.
- **The 2019 border is not ours.** It comes from Maus et al. (2022), and some mines are missing from it.
- **No result does not mean no problem.** An area that we could not measure may still need a visit.
- **The AI can be wrong.** The number check does not prove that a sentence is true. Law answers are not legal advice, so check the current text on [legalinfo.mn](https://legalinfo.mn).
- **Expert checks have only started.** A mining specialist confirmed 3 area names on satellite images ([review](docs/expert/EXPERT_REVIEW.md)). The other 20 stay unnamed.
- **No personal data is needed.** Only our own facts and the user's question are sent to Gemini.

## Run it locally

You need Python 3.12 and Node.js 24.

**1. Start the API**

```bash
git clone https://github.com/bolormau/reland.git && cd reland
cp .env.example .env
pip install -r backend/requirements.txt
python -m uvicorn main:app --app-dir backend --port 8000
```

**2. Start the web app in a second terminal**

```bash
cd web && npm install && npm run dev
```

Open http://localhost:3000. The map and sheets work without a key. New AI answers need a `GEMINI_API_KEY` in `.env`.

<details>
<summary><b>Train the model again</b></summary>

First run `ml/notebooks/01_data_extraction.ipynb` `ml/colab_area_points.py` and `ml/colab_area_embeddings.py` in Colab. Then:

```bash
python ml/train.py v3_train.csv                           # compares the models and saves the first forest
python ml/build_average.py v3_train.csv                   # trains the second forest and scores the average
python ml/build_changes.py area_points_yearly.csv v3_train.csv area_embeddings.csv   # measures change, updates mines.json
python genai/run_test.py my_run                           # runs the 20 questions (needs GEMINI_API_KEY)
cd backend && python make_notes.py                        # writes the AI notes again (needs GEMINI_API_KEY)
```

The scripts in `web/scripts/` download the yearly images and photo dates.

</details>

<details>
<summary><b>API reference</b></summary>

| Endpoint | Returns | Errors |
|---|---|---|
| `GET /health` | Status, and whether the model and AI are ready | – |
| `GET /mines`, `GET /mines/{id}` | All areas, or one area | 404 unknown area |
| `POST /predict` | `probability`, `is_mine` and `cutoff` for one pixel. Needs its satellite values and `emb`, the 64 embedding numbers as signed bytes | 422 bad input, 503 no model |
| `POST /explain/{id}` | `text` and `parts`: `observed`, `why`, `check` | 429, 502, 503 |
| `POST /ask` | `answer`, `answered`, `sources`, and a legal `notice` for law questions | 429, 502, 503 |

429 means too many requests, 502 that the answer failed our checks, and 503 that Gemini is not available. The 17 example questions have saved answers, so they cost no AI call.

</details>

<details>
<summary><b>Deployment and monitoring</b></summary>

| What | How |
|---|---|
| Deploy | Two Vercel projects, `web/` and the API at the repo root. Both deploy from `main` after a merge, and each skips the build when its files have not changed |
| Settings | The web app needs `API_URL`. The API needs `GEMINI_API_KEY`, which is never stored in git |
| Tests | GitHub Actions runs the API tests, the type check and the web build on every pull request |
| Uptime | A GitHub Actions workflow, scheduled every 30 minutes, checks the pages, the API and one saved answer |
| Cost limit | Common answers are saved. New AI calls are limited in the API and by the Vercel firewall |

</details>

<details>
<summary><b>Repository map</b></summary>

```
web/        Next.js and CesiumJS app
backend/    FastAPI service, trained model, law search, tests
ml/         data extraction, training, change measurement
genai/      knowledge base, test questions and scores
data/       results used by the API, expert judgments
docs/       model card, expert review, experiments, images
frontend/   first Leaflet prototype
.github/    CI, uptime check, pull request template
```

</details>

## Data and licences

| Source | Used for | Licence or terms |
|---|---|---|
| [Sentinel-2](https://developers.google.com/earth-engine/datasets/catalog/COPERNICUS_S2_SR_HARMONIZED) (Copernicus) | Model input | Free and open, with credit |
| [AlphaEarth Foundations Satellite Embedding](https://developers.google.com/earth-engine/datasets/catalog/GOOGLE_SATELLITE_EMBEDDING_V1_ANNUAL), produced by Google and Google DeepMind | Model input | CC BY 4.0 |
| [Maus et al. (2022)](https://doi.org/10.1594/PANGAEA.942325) | 2019 mine borders | CC BY-SA 4.0 |
| [EOxCloudless](https://cloudless.eox.at) by EOX IT Services GmbH, contains modified Copernicus Sentinel data 2019–2025 | Yearly images in the app | CC BY-NC-SA 4.0, **non-commercial only** |
| Esri World Imagery and World Elevation | Sharpest photo, terrain | Esri terms, credit shown on the map |
| FAO GAUL 2015 | Province border | Non-commercial use |
| [legalinfo.mn](https://legalinfo.mn) and FAOLEX | Laws and orders | Official texts, with source and date in `sources.csv` (reuse terms still to be confirmed) |
| GROM, Asia Foundation, EITI, ADB | Background knowledge | Short summaries in our own words, with links |

Files made from the Maus et al. borders (`web/public/data/mines.geojson` and the 2019 areas in `data/`) are shared under CC BY-SA 4.0. Raw data files stay in the team's shared drive. We have not chosen a licence for the code yet.

## AI tools we used

| Tool | Used for |
|---|---|
| Gemini API | Explanations and answers inside the app |
| Claude Code | Help with code, tests and documentation, cleaning the law texts, and first drafts of the expert review |

## Team

Team 20 · AI Changemakers 100×100 Capstone

| Name | Work |
|---|---|
| **Болормаа** | Team lead: dataset, model, system architecture, UI/UX, backend, change measurement, web app, deployment |
| **Шүрэнцэцэг** | Backend: first FastAPI service and a draft map prototype |
| **Отгонбаяр** | GenAI: knowledge base of laws and reports, law search, review of law answers |
| **Отгонжаргал** | Domain expert: area names, 2019 borders and model results |
| **Хувьтөгөлдөр** | Team member |

<div align="center">
<br>

**[Open the live app](https://reland-smoky.vercel.app)** &nbsp;·&nbsp; [Back to top](#reland)

</div>
