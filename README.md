# Neural Memory Research Explorer

Interactive companion of the article *When Does Neural Memory Fail? Investigating Distractors in Multi-Hop Reasoning* (Hamza Bjibji), [10.5281/zenodo.25701679](https://doi.org/10.5281/zenodo.25701679).

It shows published results, and runs the published models on published test questions. It trains nothing and changes nothing.
The model code is installed from the [research repository](https://github.com/Bjibjihamza/neural-memory-reasoning) at commit `4a7752e`. The data come from the [published package](https://doi.org/10.5281/zenodo.25701730).

State: complete on a local computer, with the pages Explorer, Results, Which ages matter and About. Not deployed.

## Start
```
python -m pip install -r backend/requirements-dev.txt
python data/build_data.py
cd frontend
npm ci
npm run build
cd ../backend
python -m uvicorn app.main:app
```
Open http://127.0.0.1:8000. For work on the interface, `npm run dev` in `frontend/` updates the page while the API runs.

`build_data.py` downloads 33 MB from Zenodo and stops if a checksum is wrong. The description of the API is at http://127.0.0.1:8000/api/openapi.json.

The Docker image contains the interface, the API and the data: `python data/build_data.py`, then `docker compose up --build`.
`deploy/` has the nginx site and `check.py`, which checks a running Explorer: `python deploy/check.py http://127.0.0.1:8000`.

## Check
From `backend/`:
```
python -m pytest
python check_models.py --attention FOLDER/predictions_attention.zip
```
The second command runs the 100 models on all test questions and compares them with the published answers. It also repeats the gap experiments and compares them with the published accuracies. Its last result is in `data/validation.json`. Without `--attention`, attention weights are not compared.

## API
| Endpoint | Returns |
|---|---|
| `GET /api/health` | number of models and questions, DOIs, commit |
| `GET /api/models` | the experiments that exist, and the default example |
| `GET /api/questions` | test questions with the saved result of one model, with a filter |
| `GET /api/questions/{task}/{index}` | one question, with its story and ages in the three conditions |
| `POST /api/trace` | one live run, compared with the saved answer |
| `POST /api/gap` | one question with normal ages and with every published gap before and after the anchor |
| `GET /data/results/index.json`, `/data/results/{name}.json` | published tables, with their status and source |

## Interface
React and TypeScript, without other libraries. The page follows the signs of the article: teal only for ages, hatching for distractors, a filled diamond for the anchor, no red or green for right and wrong.
The types of the API come from `frontend/openapi.json` (`npm run types`). The choices of the reader are in the address, so a view can be shared.

## Data
`data/build_data.py` makes `data/built/` (not in Git):

| Folder | Content |
|---|---|
| `models/` | the 100 published checkpoints, unchanged |
| `predictions/` | their saved answers, unchanged |
| `questions/` | 2,959 test questions with 20 distractors; stories with fewer distractors are parts of these |
| `results/` | 14 published tables as JSON |
| `info.json` | DOIs, commit, default example and its rule |

**Names:** `standard` is no noise, `original_rn` original noise, `random_age` extended noise. `age_shift` is the age-only control: the clean story with the ages of the story with distractors.
