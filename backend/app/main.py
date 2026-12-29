"""Neural Memory Research Explorer: API. Start it from backend/: uvicorn app.main:app"""
import os
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Annotated

import torch
from fastapi import FastAPI, HTTPException, Query
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from . import schemas as s
from .store import CONDITIONS, DATA, GAPS, LEVELS, Store, anchor_id, control_ages, gap_ages, run_name, saved_key, story

TOLERANCE = 1e-4
LABELS = {
    "standard": "No noise", "original_rn": "Original noise", "random_age": "Extended noise",
    "clean": "Clean story", "age_shift": "Age-only control", "distractors": "With distractors",
    "BoW": "Bag of words", "1-hop": "1 hop", "2-hop": "2 hops", "3-hop": "3 hops",
    "correct": "Correct in every condition", "lost_with_ages": "Lost when only the ages change",
    "lost_with_content": "Lost only when the distractors are added", "wrong_on_clean": "Already wrong on the clean story",
}


@asynccontextmanager
async def lifespan(app):
    torch.set_num_threads(1)
    app.state.store = Store()
    yield


app = FastAPI(title="Neural Memory Research Explorer", version="1.0.0", lifespan=lifespan,
              docs_url=None, redoc_url=None, openapi_url="/api/openapi.json")

# Everything comes from this server: no other site is contacted, and no other site can show the pages in a frame
SECURITY = {
    "Content-Security-Policy": "default-src 'self'; img-src 'self' data:; font-src 'self' data:; object-src 'none'; base-uri 'none'; "
                               "form-action 'none'; frame-ancestors 'self'",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
}


@app.middleware("http")
async def add_headers(request, call_next):
    answer = await call_next(request)
    answer.headers.update(SECURITY)
    path = request.url.path
    if path.startswith("/assets/") and answer.status_code == 200:
        answer.headers["Cache-Control"] = "public, max-age=31536000, immutable"  # the name changes with the content
    else:
        answer.headers["Cache-Control"] = "no-store" if path.startswith("/api/") else "no-cache"
    return answer


def find_model(task, model, training, seed):
    name = run_name(task, model, training, seed)
    if name not in app.state.store.networks:
        raise HTTPException(422, f"This experiment does not exist: {task}, {LABELS[model]}, {LABELS[training].lower()}, seed {seed}. "
                                 "See /api/models.")
    return name


def find_question(task, index):
    questions = app.state.store.questions[task]
    if index >= len(questions):
        raise HTTPException(404, f"{task} has the questions 0 to {len(questions) - 1}")
    return questions[index]


def sentences(question, condition, level):
    """Sentences in story order, with the ages that the model receives."""
    shown = story(question, level if condition == "distractors" else 0)
    count, anchor = len(shown["context"]), anchor_id(question)
    ages = control_ages(question, level).tolist() if condition == "age_shift" else range(count - 1, -1, -1)
    return [s.Sentence(id=i, text=text, age=age, supporting=i in question["supporting_ids"], anchor=i == anchor, distractor=i.startswith("d"))
            for i, text, age in zip(shown["context_ids"], shown["context"], ages)]


@app.get("/api/health")
def health() -> s.Health:
    store = app.state.store
    return s.Health(status="ok", models=len(store.networks), questions={t: len(q) for t, q in store.questions.items()},
                    package_doi=store.info["doi"], article_doi=store.info["article_doi"], commit=store.info["commit"])


@app.get("/api/models")
def models() -> s.Models:
    """The experiments that exist. The interface must offer only these."""
    store, groups = app.state.store, {}
    for run in store.runs:
        groups.setdefault((run["task"], run["model"], run["training"]), []).append(run["seed"])
    configurations = [
        s.Configuration(task=task, model=model, training=training, seeds=sorted(seeds),
                        conditions=[c for c in CONDITIONS if model != "BoW" or c != "age_shift"], attention=model != "BoW",
                        learned={seed: store.learned[run_name(task, model, training, seed)] for seed in sorted(seeds)})
        for (task, model, training), seeds in groups.items()]
    return s.Models(configurations=configurations, levels=LEVELS, labels=LABELS, example=store.info["example"])


@app.get("/api/questions")
def questions(task: s.Task, model: s.Model, training: s.Training, seed: int, level: s.AddedLevel = s.AddedLevel.twenty,
              outcome: s.Outcome | None = None, offset: Annotated[int, Query(ge=0)] = 0,
              limit: Annotated[int, Query(ge=1, le=100)] = 20) -> s.Questions:
    """Test questions with the saved result of one model: right, or lost in which condition."""
    name = find_model(task, model, training, seed)
    if model == "BoW" and outcome == "lost_with_ages":
        raise HTTPException(422, "Bag of words has no ages, so it has no age-only control")
    store = app.state.store
    results = store.outcomes(name, level).tolist()
    chosen = [i for i, result in enumerate(results) if outcome in (None, result)]
    items = []
    for i in chosen[offset:offset + limit]:
        question = store.questions[task][i]
        clean = sum(not k.startswith("d") for k in question["context_ids"])
        items.append(s.QuestionItem(index=i, question=question["question"], answer=question["answer"], sentences=clean, outcome=results[i]))
    names = [o for o in ("correct", "lost_with_ages", "lost_with_content", "wrong_on_clean") if model != "BoW" or o != "lost_with_ages"]
    return s.Questions(total=len(chosen), counts={o: results.count(o) for o in names}, indices=chosen, items=items)


@app.get("/api/questions/{task}/{index}")
def question_detail(task: s.Task, index: int, level: s.AddedLevel = s.AddedLevel.twenty) -> s.QuestionDetail:
    """One test question, with its story and ages in the three conditions."""
    if index < 0:
        raise HTTPException(404, "Question numbers start at 0")
    question = find_question(task, index)
    fields = ("source_story", "question_id", "question", "answer", "sentences_removed")
    return s.QuestionDetail(task=task, index=index, level=level, stories={c: sentences(question, c, level) for c in CONDITIONS},
                            **{f: question[f] for f in fields})


@app.post("/api/trace")
def trace(request: s.TraceRequest) -> s.Trace:
    """Run one model on one question now, and compare with its saved answer."""
    task, index, condition, level = request.task, request.index, request.condition, int(request.level)
    name = find_model(task, request.model, request.training, request.seed)
    question = find_question(task, index)
    if (condition == "clean") != (level == 0):
        raise HTTPException(422, "The clean story has level 0; the other conditions have level 5, 10 or 20")
    if request.model == "BoW" and condition == "age_shift":
        raise HTTPException(422, "Bag of words has no ages, so it has no age-only control")

    store = app.state.store
    tensors, ages = store.encode(task, [index], condition, level)
    probabilities, attention = store.predict(name, tensors, ages)
    probabilities, words, answer = probabilities[0], store.words[task], int(tensors[2][0])
    best = probabilities.topk(5)
    saved, key = store.saved[name], saved_key(condition, level)
    prediction, probability = int(probabilities.argmax()), float(probabilities[answer])
    old_prediction, old_probability = int(saved[f"{key}_prediction"][index]), float(saved[f"{key}_probability"][index])
    return s.Trace(
        prediction=words[prediction], correct=prediction == answer, answer=words[answer], probability_of_correct=probability,
        top_words=[s.Word(word=words[int(i)], probability=float(p)) for p, i in zip(best.values, best.indices)],
        sentences=sentences(question, condition, level),
        attention=None if attention is None else attention[0].tolist(),
        published=s.SavedAnswer(prediction=words[old_prediction], probability_of_correct=old_probability),
        matches_published=prediction == old_prediction and abs(probability - old_probability) <= TOLERANCE,
    )


@app.post("/api/gap")
def gap(request: s.GapRequest) -> s.Gaps:
    """Run the 3-hop model on one clean story, with normal ages and with every published gap before and after the anchor."""
    task, index = request.task, request.index
    name = find_model(task, "3-hop", request.training, request.seed)
    question = find_question(task, index)
    store, words, clean = app.state.store, app.state.store.words[task], sentences(question, "clean", 0)
    cases = [("none", 0)] + [(where, amount) for where in ("before", "after") for amount in GAPS]
    all_ages = [gap_ages(question, amount, where) for where, amount in cases]
    tensors, _ = store.encode(task, [index] * len(cases), "clean", 0)
    probabilities, attention = store.predict(name, tensors, torch.tensor(all_ages))
    answer, answers = int(tensors[2][0]), []
    for (where, amount), ages, p, weights in zip(cases, all_ages, probabilities, attention):
        best, prediction = p.topk(5), int(p.argmax())
        answers.append(s.GapAnswer(
            where=where, amount=amount, prediction=words[prediction], correct=prediction == answer, probability_of_correct=float(p[answer]),
            top_words=[s.Word(word=words[int(i)], probability=float(v)) for v, i in zip(best.values, best.indices)],
            sentences=[sentence.model_copy(update={"age": age}) for sentence, age in zip(clean, ages)], attention=weights.tolist()))
    saved = store.saved[name]
    same = (words[int(saved["distractors_0_prediction"][index])] == answers[0].prediction
            and abs(float(saved["distractors_0_probability"][index]) - answers[0].probability_of_correct) <= TOLERANCE)
    return s.Gaps(question=question["question"], answer=question["answer"], sentences_removed=question["sentences_removed"],
                  answers=answers, matches_published=same)


# Published tables, made by data/build_data.py: /data/results/index.json, /data/results/<name>.json
app.mount("/data/results", StaticFiles(directory=DATA / "results", check_dir=False), name="results")

# The interface, when it is built (npm run build in frontend/)
PAGES = Path(os.environ.get("EXPLORER_PAGES") or Path(__file__).resolve().parents[2] / "frontend/dist")
if PAGES.exists():
    for name in ("results", "ages", "about"):  # the interface chooses the page from the address
        app.api_route(f"/{name}", methods=["GET", "HEAD"], include_in_schema=False)(lambda: FileResponse(PAGES / "index.html"))
    app.mount("/", StaticFiles(directory=PAGES, html=True), name="pages")
