# Neural Memory Research Explorer

Interactive companion of the article *When Does Neural Memory Fail? Investigating Distractors in Multi-Hop Reasoning* (Hamza Bjibji), [10.5281/zenodo.25701679](https://doi.org/10.5281/zenodo.25701679).

It shows published results, and runs the published models on published test questions. It trains nothing and changes nothing.
The model code is installed from the [research repository](https://github.com/Bjibjihamza/neural-memory-reasoning) at commit `4a7752e`. The data come from the [published package](https://doi.org/10.5281/zenodo.25701730).

Pages: Explorer, Results, Which ages matter, and About. Version 1.0.0, prepared for https://memnet.bjibjihamza.tech, not yet online.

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

## Production image
One image contains the interface, the API, the models and the data. It needs no database, no secret and no storage. After `build_data.py`:
```
docker build --platform linux/amd64 --build-arg VERSION=1.0.0 --build-arg REVISION=$(git rev-parse HEAD) -t neural-memory-explorer:1.0.0 .
docker compose up -d
python deploy/check.py http://127.0.0.1:18100
```
`compose.yml` sets the limits: 1 CPU, 768 MB of memory, 128 processes, read-only, no administrator rights, reachable only from the same computer.
`deploy/nginx.conf` is the site for the web server in front of it. `deploy/check.py` checks a running Explorer with requests that a reader could make.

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

## License
Code: [MIT](LICENSE). Published models, results and texts of the research: CC BY 4.0. The test stories are changed versions of the [bAbI data](https://huggingface.co/datasets/facebook/babi_qa), CC BY 3.0, Facebook, Inc.
The fonts IBM Plex Sans and STIX Two Text have the SIL Open Font License. To cite the work, use the [article](https://doi.org/10.5281/zenodo.25701679).
