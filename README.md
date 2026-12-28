# Neural Memory Research Explorer

Interactive companion of the article *When Does Neural Memory Fail? Investigating Distractors in Multi-Hop Reasoning* (Hamza Bjibji), [10.5281/zenodo.25701679](https://doi.org/10.5281/zenodo.25701679).

It shows published results, and runs the published models on published test questions. It trains nothing and changes nothing.
The model code is installed from the [research repository](https://github.com/Bjibjihamza/neural-memory-reasoning) at commit `4a7752e`. The data come from the [published package](https://doi.org/10.5281/zenodo.25701730).

State: data and API. The interface is the next phase.

## Start
```
python -m pip install -r backend/requirements-dev.txt
python data/build_data.py
cd backend
python -m uvicorn app.main:app
```
`build_data.py` downloads 33 MB from Zenodo and stops if a checksum is wrong. The API documentation is at http://127.0.0.1:8000/api/docs.

With Docker, after `python data/build_data.py`: `docker compose up --build`.

## Check
From `backend/`:
```
python -m pytest
python check_models.py --attention FOLDER/predictions_attention.zip
```
The second command runs the 100 models on all test questions and compares them with the published answers. Its last result is in `data/validation.json`. Without `--attention`, attention weights are not compared.

## API
| Endpoint | Returns |
|---|---|
| `GET /api/health` | number of models and questions, DOIs, commit |
| `GET /api/models` | the experiments that exist, and the default example |
| `GET /api/questions` | test questions with the saved result of one model, with a filter |
| `GET /api/questions/{task}/{index}` | one question, with its story and ages in the three conditions |
| `POST /api/trace` | one live run, compared with the saved answer |
| `GET /data/results/index.json`, `/data/results/{name}.json` | published tables, with their status and source |

## Data
`data/build_data.py` makes `data/built/` (not in Git):

| Folder | Content |
|---|---|
| `models/` | the 100 published checkpoints, unchanged |
| `predictions/` | their saved answers, unchanged |
| `questions/` | 2,959 test questions with 20 distractors; stories with fewer distractors are parts of these |
| `results/` | 11 published tables as JSON |
| `info.json` | DOIs, commit, default example and its rule |

**Names:** `standard` is no noise, `original_rn` original noise, `random_age` extended noise. `age_shift` is the age-only control: the clean story with the ages of the story with distractors.
