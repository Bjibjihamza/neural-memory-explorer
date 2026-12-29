"""The published models, test questions and saved answers, loaded once and never changed.

The model, the sentence encoding and the age-only control are those of the published package ``memn2n``.
The API and the check of all models (``backend/check_models.py``) use the same functions of this file.
"""
import json
import os
import threading
from pathlib import Path

import numpy as np
import torch
from memn2n.data import PAD_ID, encode_examples
from memn2n.distractors import LEVELS, shifted_ages
from memn2n.model import BagOfWords, MemN2N
from memn2n.world import parse_sentence

DATA = Path(os.environ.get("EXPLORER_DATA", Path(__file__).resolve().parents[2] / "data/built"))
TASKS = ("QA1", "QA2", "QA3")
MAX_SLOTS = 70  # 50 clean sentences and 20 distractors
CONDITIONS = ("clean", "age_shift", "distractors")
GAPS = (1, 2, 3, 5, 10)  # empty ages, the published sizes


def run_name(task, model, training, seed):
    return f"{task}_{model}_{training}_seed{seed}"


def load_model(path):
    checkpoint = torch.load(path, weights_only=True)
    run, state = checkpoint["run"], checkpoint["model_state"]
    if run["model"] == "BoW":
        network = BagOfWords(*state["E.weight"].shape, PAD_ID)
    else:
        hops = int(run["model"].split("-")[0])
        network = MemN2N(*state["A.weight"].shape, PAD_ID, hops, max_slots=MAX_SLOTS, hop_matrix=True)
    network.load_state_dict(state)
    return run, checkpoint["word2id"], network.eval().requires_grad_(False)


def story(question, level):
    """The question with its story as the models see it, with this number of distractors."""
    kept = [k for k, i in enumerate(question["context_ids"]) if not i.startswith("d") or int(i[1:]) <= level]
    return {**question, "context": [question["context"][k] for k in kept], "context_ids": [question["context_ids"][k] for k in kept]}


def control_ages(question, level):
    """Age of each clean sentence in the story with distractors (published function of the age-only control)."""
    return shifted_ages({0: story(question, 0), level: story(question, level)}, level)


def anchor_id(question):
    """Supporting fact about the object (take or drop); in QA1, the only supporting fact. Same rule as the article."""
    texts = dict(zip(question["context_ids"], question["context"]))
    objects = [i for i in question["supporting_ids"] if parse_sentence(texts[i])["action"] != "move"]
    if len(objects) > 1 or (not objects and len(question["supporting_ids"]) > 1):
        raise ValueError(f"{question['source_story']}, question {question['question_id']}: no single anchor")
    return objects[0] if objects else question["supporting_ids"][0]


def gap_ages(question, amount, where):
    """Normal ages of the clean story, plus a gap of empty ages just after or just before the anchor (rule of experiments/lab10).

    "after": the anchor and all older sentences move. "before": only the older sentences move, and the anchor keeps its age.
    """
    ids = story(question, 0)["context_ids"]
    anchor = ids.index(anchor_id(question))
    return [len(ids) - 1 - k + amount * (k <= anchor if where == "after" else k < anchor) for k in range(len(ids))]


def saved_key(condition, level):
    """Name of a condition in the published prediction files."""
    return "distractors_0" if condition == "clean" else f"{condition}_{level}"


class Store:
    one_at_a_time = threading.Lock()  # on one CPU, runs that compete for it are slower than runs in a queue

    def __init__(self, folder=DATA):
        if not (folder / "info.json").exists():
            raise RuntimeError(f"No data in {folder}. Run: python data/build_data.py")
        self.info = json.loads((folder / "info.json").read_text(encoding="utf-8"))
        self.questions = {t: json.loads((folder / f"questions/{t}.json").read_text(encoding="utf-8")) for t in TASKS}
        self.networks, self.saved, self.word2id, self.runs = {}, {}, {}, []
        for path in sorted((folder / "models").glob("*.pt")):
            run, word2id, self.networks[path.stem] = load_model(path)
            if self.word2id.setdefault(run["task"], word2id) != word2id or run_name(**run) != path.stem:
                raise RuntimeError(f"{path.name}: unexpected vocabulary or name")
            with np.load(folder / f"predictions/{path.stem}.npz") as saved:
                self.saved[path.stem] = {key: saved[key] for key in saved.files}
            self.runs.append(run)
        self.words = {task: {i: word for word, i in word2id.items()} for task, word2id in self.word2id.items()}
        rows = json.loads((folder / "results/accuracy_by_seed.json").read_text(encoding="utf-8"))["rows"]
        self.learned = {run_name(r["task"], r["model"], r["training"], r["seed"]): r["converged"] for r in rows}

    def encode(self, task, indices, condition, level):
        """Tensors (stories, questions, answers) and ages, None for the normal ages."""
        questions = [self.questions[task][i] for i in indices]
        examples = [story(q, level if condition == "distractors" else 0) for q in questions]
        slots = max(len(e["context"]) for e in examples)
        ages = torch.stack([control_ages(q, level)[:slots] for q in questions]) if condition == "age_shift" else None
        return encode_examples(examples, self.word2id[task], slots).tensors, ages

    def encode_gap(self, task, indices, amount, where):
        """Tensors of the clean stories, with the ages of ``gap_ages``."""
        tensors, _ = self.encode(task, indices, "clean", 0)
        ages = torch.zeros(tensors[0].shape[:2], dtype=torch.long)
        for row, i in enumerate(indices):
            values = gap_ages(self.questions[task][i], amount, where)
            ages[row, :len(values)] = torch.tensor(values)
        return tensors, ages

    def predict(self, name, tensors, ages=None):
        """Probability of every word, and attention (questions, hops, sentences) or None."""
        stories, questions, _ = tensors
        with self.one_at_a_time, torch.inference_mode():
            logits, attention = self.networks[name](stories, questions, *(() if ages is None else (ages,)))
            return torch.softmax(logits, dim=-1), attention

    def outcomes(self, name, level):
        """Result of the saved answers of one model for each question, see ``schemas.Outcome``."""
        saved = self.saved[name]
        right = {c: saved[f"{saved_key(c, level)}_prediction"] == saved["answers"]
                 for c in CONDITIONS if f"{saved_key(c, level)}_prediction" in saved}
        nothing = np.zeros(len(saved["answers"]), dtype=bool)
        return np.select([~right["clean"], ~right.get("age_shift", ~nothing), ~right["distractors"]],
                         ["wrong_on_clean", "lost_with_ages", "lost_with_content"], "correct")
