# Contributing

## One change, one pull request
1. Start from the latest `main`: `git switch main && git pull && git switch -c feat/short-name`
2. Keep it small: one topic, ideally under 300 changed lines without data files.
3. Open a pull request and fill in the template. CI must be green.
4. One teammate reviews it, then it is merged. Nobody pushes to `main` directly.

## Names
| Kind | Branch | Commit message |
|---|---|---|
| New feature | `feat/area-search` | `feat(web): add area search` |
| Bug fix | `fix/wrong-card` | `fix(web): show the area in focus` |
| Documents | `docs/model-card` | `docs: add model card` |
| Model or data | `ml/yearly-points` | `ml: measure every year` |

## Check before you push
```bash
python -m pytest backend
cd web && npx tsc --noEmit && npm run build
```

## Rules
- Never commit `.env`, keys, or CSV, TIF and GPKG data.
- Never show example numbers as results. Every number in the app or README must come from a script in this repo.
- If a result gets worse, write it down too.
