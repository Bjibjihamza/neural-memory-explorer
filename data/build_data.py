"""Make data/built/ from the published Zenodo package. It selects and renames published values, and computes no new statistics.

python data/build_data.py                    download the package to data/package/ (32 MB), then build
python data/build_data.py --package FOLDER   use a package that is already on this computer

The build stops if the SHA-256 of an archive is not the one in sources.json.
"""
import argparse
import csv
import hashlib
import io
import json
import shutil
import urllib.request
import zipfile
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
SOURCES = json.loads((HERE / "sources.json").read_text(encoding="utf-8"))
TASKS = ["QA1", "QA2", "QA3"]
LEVELS = [0, 5, 10, 20]
MEMORY_LIMIT = 50
CODE = "neural-memory-reasoning/"  # main folder inside code.zip
TRAININGS = {"no-RN": "standard", "original RN": "original_rn", "extended-RN": "random_age"}  # names in the formatted tables

# name: (title, status, published files). The status is the one of the article.
TABLES = {
    "accuracy_summary": ("Mean accuracy of five seeds, no noise and extended noise", "planned", ["experiments/lab09/summary.csv"]),
    "accuracy_by_seed": ("Accuracy of each of the 100 models", "planned (original noise: follow-up)",
                         ["experiments/lab09/results_test.csv", "experiments/lab12_followup/results_original_rn.csv"]),
    "contrasts_by_seed": ("Total loss, age contrast and content contrast of each seed", "planned", ["experiments/lab09/effects.csv"]),
    "three_trainings": ("Three trainings, 3-hop model, in percent", "follow-up", ["experiments/lab12_followup/tables/three_trainings.csv"]),
    "hypotheses": ("Hypotheses fixed before the test, with verdicts", "planned", ["experiments/lab09/hypotheses.csv"]),
    "primary_without_one_seed": ("Primary hypothesis without one of the five seeds", "post-hoc", ["experiments/lab11/results/posthoc_P_without_one_seed.csv"]),
    "original_noise": ("Questions about the original noise", "follow-up", ["experiments/lab12_followup/original_rn.csv"]),
    "new_draws": ("The same quantities on 20 new draws of distractors", "follow-up", ["experiments/lab12_followup/draws.csv"]),
    "each_draw": ("Mean and verdict in each of the 20 new draws", "follow-up", ["experiments/lab12_followup/draws_each.csv"]),
    "other_questions": ("Another question on the same story", "follow-up", ["experiments/lab12_followup/questions.csv"]),
    "gaps": ("Accuracy after a change of ages, test questions", "post-hoc", ["experiments/lab10/results/posthoc_test_interventions.csv"]),
    "anchor_age_accuracy": ("Accuracy on QA2 by the new age of the anchor, 3-hop model without noise, test questions", "post-hoc",
                            ["experiments/lab10/results/posthoc_test_accuracy_by_anchor_age_qa2.csv"]),
    "age_scores": ("Score given to each age, validation questions", "exploratory", ["experiments/lab10/results/recency_curves.csv"]),
    "anchor_ages": ("Age of the anchor fact in training, validation and test", "description of the data",
                    ["reports/paper/figures/data/anchor_ages.csv"]),
}
HYPOTHESES_NOTE = ("\"Supported\" means that the rule fixed before the test was met. For P, the 95% interval over seeds starts at "
                   "0.7 points, so it does not establish a population effect of at least 5 points.")


def sha256(path):
    with open(path, "rb") as file:
        return hashlib.file_digest(file, "sha256").hexdigest()


def get_archive(name, folder, download):
    path = folder / name
    if not path.exists():
        if not download:
            raise SystemExit(f"{name} is not in {folder}")
        folder.mkdir(parents=True, exist_ok=True)
        print("download", name, flush=True)
        temporary = path.with_suffix(".part")
        with urllib.request.urlopen(SOURCES["download"].format(name=name)) as answer, open(temporary, "wb") as file:
            shutil.copyfileobj(answer, file)
        temporary.replace(path)
    if sha256(path) != SOURCES["files"][name]:
        raise SystemExit(f"{path} is not the published file (SHA-256)")
    return zipfile.ZipFile(path)


def write_json(path, content):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(content, ensure_ascii=False, allow_nan=False, separators=(",", ":")), encoding="utf-8")


# ---------------------------------------------------------------- questions

def compact(levels, number):
    """One question. Only the story with 20 distractors is kept: the others are this one without the later distractors."""
    published = {level: levels[str(level)][number] for level in LEVELS}
    longest = published[20]
    size = MEMORY_LIMIT + 20
    question = {
        "source_story": longest["source_story"], "question_id": longest["question_id"],
        "question": longest["question"].strip(), "answer": longest["answer"], "supporting_ids": longest["supporting_ids"],
        "sentences_removed": max(0, len(longest["context"]) - size),  # old sentences that no model sees
        "context": longest["context"][-size:], "context_ids": longest["context_ids"][-size:],
    }
    for level, example in published.items():  # the shorter stories must be exactly the published ones
        kept = [(i, s) for i, s in zip(question["context_ids"], question["context"]) if not i.startswith("d") or int(i[1:]) <= level]
        size = MEMORY_LIMIT + level
        if kept != list(zip(example["context_ids"], example["context"]))[-size:]:
            raise SystemExit(f"{question['source_story']}, question {question['question_id']}: level {level} is different")
        if not set(example["supporting_ids"]) <= {i for i, _ in kept}:
            raise SystemExit(f"{question['source_story']}, question {question['question_id']}: a supporting fact is missing")
    return question


# ---------------------------------------------------------------- published tables

def value(text):
    """CSV text to number, true/false, or None. Other text stays the same."""
    if text in ("", "–"):
        return None
    if text in ("True", "False"):
        return text == "True"
    try:
        number = float(text.replace("−", "-"))
    except ValueError:
        return text
    return int(number) if number.is_integer() and "." not in text and "e" not in text else number


def read_table(code, name):
    title, status, files = TABLES[name]
    rows = []
    for file in files:
        text = code.read(CODE + file).decode("utf-8-sig")
        rows += [{k: value(v) for k, v in row.items()} for row in csv.DictReader(io.StringIO(text))]
    if name == "three_trainings":
        for row in rows:
            row["Training"] = TRAININGS[row["Training"]]
            for column in ("Age, five seeds", "Content, five seeds"):
                row[column] = [value(part) for part in row[column].split(" / ")]
    for row in rows:
        if isinstance(row.get("values"), str):  # one value for each seed, "+0.0230 +0.0150 ..."
            row["values"] = [value(part) for part in row["values"].split()]
    table = {"name": name, "title": title, "status": status, "sources": files, "columns": list(rows[0]), "rows": rows}
    if name == "hypotheses":
        table["note"] = HYPOTHESES_NOTE
    return table


# ---------------------------------------------------------------- default example

EXAMPLE_RULE = ("The first QA2 test question with at most 10 sentences that the 3-hop model without noise (seed 42) answers "
                "correctly on the clean story and wrongly when only the ages change (ages of 20 distractors).")


def default_example(questions, predictions):
    answers = predictions["answers"]
    clean, ages = predictions["age_shift_0_prediction"], predictions["age_shift_20_prediction"]
    for index, question in enumerate(questions):
        sentences = question["sentences_removed"] + sum(not i.startswith("d") for i in question["context_ids"])
        if sentences <= 10 and clean[index] == answers[index] != ages[index]:
            return {"task": "QA2", "model": "3-hop", "training": "standard", "seed": 42, "level": 20, "index": index, "rule": EXAMPLE_RULE}
    raise SystemExit("No question follows the rule of the default example")


def build(package, download, target):
    archives = {name: get_archive(name, package, download) for name in SOURCES["files"] if name not in SOURCES["only_for_check"]}
    temporary = target.with_name(target.name + ".new")
    shutil.rmtree(temporary, ignore_errors=True)

    for archive, folder, suffix in (("checkpoints.zip", "models", ".pt"), ("predictions_core.zip", "predictions", ".npz")):
        (temporary / folder).mkdir(parents=True)
        for path in archives[archive].namelist():
            name = path.rsplit("/", 1)[-1]
            if name.endswith(suffix) and not name.startswith(("draw", "questions")):
                (temporary / folder / name).write_bytes(archives[archive].read(path))
    models = sorted(p.stem for p in (temporary / "models").iterdir())
    if len(models) != 100 or models != sorted(p.stem for p in (temporary / "predictions").iterdir()):
        raise SystemExit("There must be 100 models, each with its predictions")

    counts = {}
    for task in TASKS:
        levels = json.loads(archives["stories.zip"].read(f"data/distractors/{task}_test_seed42.json"))["levels"]
        questions = [compact(levels, number) for number in range(len(levels["0"]))]
        counts[task] = len(questions)
        write_json(temporary / f"questions/{task}.json", questions)
        if task == "QA2":
            with np.load(temporary / "predictions/QA2_3-hop_standard_seed42.npz") as predictions:
                example = default_example(questions, predictions)

    index = []
    for name in TABLES:
        table = read_table(archives["code.zip"], name)
        write_json(temporary / f"results/{name}.json", table)
        index.append({k: table[k] for k in ("name", "title", "status", "sources")} | {"rows": len(table["rows"])})
    write_json(temporary / "results/index.json", index)

    commit = archives["code.zip"].comment.decode() or SOURCES["commit"]  # Git writes the commit in the archive
    if commit != SOURCES["commit"]:
        raise SystemExit(f"code.zip is commit {commit}, not {SOURCES['commit']}")
    write_json(temporary / "info.json", {k: SOURCES[k] for k in ("doi", "article_doi", "version", "commit")}
               | {"models": len(models), "questions": counts, "example": example})

    shutil.rmtree(target, ignore_errors=True)
    temporary.rename(target)
    size = sum(p.stat().st_size for p in target.rglob("*") if p.is_file())
    print(f"built {target}: {len(models)} models, {counts} questions, {len(TABLES)} tables, {size / 1e6:.1f} MB")
    print("default example:", example)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--package", type=Path, help="folder with the files of the Zenodo package")
    arguments = parser.parse_args()
    build(arguments.package or HERE / "package", arguments.package is None, HERE / "built")
