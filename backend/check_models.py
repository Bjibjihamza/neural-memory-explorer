"""Run all 100 models on all test questions, and compare with the published answers and accuracies.

From backend/:  python check_models.py [--attention predictions_attention.zip] [--threads 4]

It uses the functions of the API (app/store.py) in batches: one encoding for each task and condition, shared by its models.
A sample of questions also goes through POST /api/trace, one by one. The result is written to data/validation.json.
"""
import argparse
import io
import json
import platform
import sys
import time
import zipfile
from pathlib import Path

import numpy as np
import torch
from fastapi.testclient import TestClient

from app.main import app
from app.store import GAPS, LEVELS, TASKS, anchor_id, saved_key, story

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "data"))
from build_data import SOURCES, sha256  # noqa: E402

CASES = [("clean", 0)] + [(c, level) for c in ("age_shift", "distractors") for level in LEVELS[1:]]
SAMPLE = 7  # questions of each model and condition that also go through the API


def table(name):
    return json.loads((ROOT / f"data/built/results/{name}.json").read_text(encoding="utf-8"))["rows"]


def check_gaps(client, store, task, result):
    """Gaps before and after the anchor: accuracy of each model, and accuracy by the new age of the anchor (QA2)."""
    count = len(store.questions[task])
    published = {(r["training"], r["seed"], r["where"], r["amount"]): r["accuracy"] for r in table("gaps") if r["task"] == task}
    by_age = {(r["seed"], r["gap"], r["anchor age"]): (r["questions"], r["accuracy"]) for r in table("anchor_age_accuracy")}
    normal = []
    for question in store.questions[task]:
        ids = story(question, 0)["context_ids"]
        normal.append(len(ids) - 1 - ids.index(anchor_id(question)))
    normal = np.array(normal)
    cases = [("after", 0)] + [(where, amount) for where in ("before", "after") for amount in GAPS]
    encoded = {case: store.encode_gap(task, range(count), case[1], case[0]) for case in cases}
    for run in store.runs:
        if run["task"] != task or run["model"] != "3-hop" or run["training"] == "original_rn":
            continue
        name, right, probability = f"{task}_3-hop_{run['training']}_seed{run['seed']}", {}, {}
        for (where, amount), (tensors, ages) in encoded.items():
            probabilities, _ = store.predict(name, tensors, ages)
            right[where, amount] = (probabilities.argmax(dim=-1) == tensors[2]).numpy()
            probability[where, amount] = probabilities[torch.arange(count), tensors[2]].numpy()
            result["gap_answers"] += count
            result["gap_accuracies"] += 1
            result["different_gap_accuracies"] += int(abs(right[where, amount].mean() - published[run["training"], run["seed"], where, amount]) > 1e-9)
            if task == "QA2" and run["training"] == "standard" and where == "after" and amount in (0, 1, 2, 3, 5):
                for age in range(5):
                    group = normal == age
                    questions, accuracy = by_age[run["seed"], amount, age + amount]
                    result["anchor_age_accuracies"] += 1
                    result["different_anchor_age_accuracies"] += int(group.sum() != questions or abs(right[where, amount][group].mean() - accuracy) > 1e-9)
        for index in range(run["seed"] - 42, count, count // SAMPLE):
            answer = client.post("/api/gap", json={k: run[k] for k in ("task", "training", "seed")} | {"index": index}).json()
            same = answer["matches_published"] and all(
                a["correct"] == right[a["where"] if a["amount"] else "after", a["amount"]][index]
                and abs(a["probability_of_correct"] - probability[a["where"] if a["amount"] else "after", a["amount"]][index]) < 1e-4
                for a in answer["answers"])
            result["api_answers"] += 1
            result["api_answers_not_equal"] += not same


def main(attention_zip, threads):
    start = time.perf_counter()
    archive, paths = None, {}
    if attention_zip:
        if sha256(attention_zip) != SOURCES["files"]["predictions_attention.zip"]:
            raise SystemExit("predictions_attention.zip is not the published file (SHA-256)")
        archive = zipfile.ZipFile(attention_zip)
        paths = {Path(p).stem: p for p in archive.namelist()}

    result = {"models": 0, "predictions": 0, "different_predictions": 0, "largest_probability_difference": 0.0,
              "models_with_attention": 0, "attention_weights": 0, "largest_attention_difference": 0.0,
              "accuracies": 0, "different_accuracies": 0, "api_answers": 0, "api_answers_not_equal": 0,
              "gap_answers": 0, "gap_accuracies": 0, "different_gap_accuracies": 0, "anchor_age_accuracies": 0, "different_anchor_age_accuracies": 0}
    with TestClient(app) as client:  # starts the application
        torch.set_num_threads(threads)
        store = app.state.store
        rows = json.loads((ROOT / "data/built/results/accuracy_by_seed.json").read_text(encoding="utf-8"))["rows"]
        accuracy = {(r["task"], r["model"], r["training"], r["seed"], f"{r['condition']}_{r['level']}"): r["accuracy"] for r in rows}
        for task in TASKS:
            count = len(store.questions[task])
            encoded = {case: store.encode(task, range(count), *case) for case in CASES}
            for number, run in enumerate(r for r in store.runs if r["task"] == task):
                name = f"{task}_{run['model']}_{run['training']}_seed{run['seed']}"
                full = np.load(io.BytesIO(archive.read(paths[name]))) if archive and run["model"] != "BoW" else None
                result["models"] += 1
                result["models_with_attention"] += full is not None
                for case, (tensors, ages) in encoded.items():
                    if run["model"] == "BoW" and case[0] == "age_shift":
                        continue
                    key, saved = saved_key(*case), store.saved[name]
                    probabilities, attention = store.predict(name, tensors, ages)
                    answers, predicted = tensors[2], probabilities.argmax(dim=-1).numpy()
                    probability = probabilities[torch.arange(count), answers].numpy()
                    assert (answers.numpy() == saved["answers"]).all(), f"{name}: other questions than the published ones"
                    result["predictions"] += count
                    result["different_predictions"] += int((predicted != saved[f"{key}_prediction"]).sum())
                    difference = float(np.abs(probability - saved[f"{key}_probability"]).max())
                    result["largest_probability_difference"] = max(result["largest_probability_difference"], difference)
                    result["accuracies"] += 1
                    published = accuracy[task, run["model"], run["training"], run["seed"], key]
                    result["different_accuracies"] += int(abs((predicted == answers.numpy()).mean() - published) > 1e-9)
                    if full is not None:
                        old, new = full[f"{key}_attention"], attention.numpy()
                        assert not old[:, :, new.shape[2]:].any()  # only empty places after the longest story
                        difference = float(np.abs(new - old[:, :, :new.shape[2]]).max())
                        result["attention_weights"] += new.size
                        result["largest_attention_difference"] = max(result["largest_attention_difference"], difference)
                    for index in range(number, count, count // SAMPLE):
                        body = {**run, "index": index, "condition": case[0], "level": case[1]}
                        answer = client.post("/api/trace", json=body)
                        result["api_answers"] += 1
                        result["api_answers_not_equal"] += answer.status_code != 200 or not answer.json()["matches_published"]
            check_gaps(client, store, task, result)
            print(f"{task} done, {time.perf_counter() - start:.0f} s", flush=True)

    good = (result["models"] == 100 and result["different_predictions"] == 0 and result["different_accuracies"] == 0
            and result["api_answers_not_equal"] == 0
            and result["gap_accuracies"] == 330 and result["different_gap_accuracies"] == 0
            and result["anchor_age_accuracies"] == 125 and result["different_anchor_age_accuracies"] == 0 and result["largest_probability_difference"] < 1e-4
            and result["largest_attention_difference"] < 1e-4)
    result = {"passed": good, "package_doi": SOURCES["doi"], "commit": SOURCES["commit"], "torch": torch.__version__,
              "system": platform.system(), "seconds": round(time.perf_counter() - start), **result}
    (ROOT / "data/validation.json").write_text(json.dumps(result, indent=1) + "\n", encoding="utf-8")
    print(json.dumps(result, indent=1))
    print("PASS" if good else "FAIL")
    return 0 if good else 1


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--attention", type=Path, help="predictions_attention.zip of the published package (138 MB), to compare attention too")
    parser.add_argument("--threads", type=int, default=4)
    arguments = parser.parse_args()
    sys.exit(main(arguments.attention, arguments.threads))
