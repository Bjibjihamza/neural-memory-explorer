"""Tests of the API on the published data. They need data/built/ (python data/build_data.py)."""
import csv
import io
import json
import zipfile
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.main import __file__ as app_file
from app.main import app
from app.store import DATA, anchor_id

EXAMPLE = {"task": "QA2", "model": "3-hop", "training": "standard", "seed": 42}


@pytest.fixture(scope="module")
def client():
    with TestClient(app) as client:
        yield client


def trace(client, **changes):
    return client.post("/api/trace", json={**EXAMPLE, "index": 3, "condition": "clean", "level": 0, **changes})


def test_health(client):
    answer = client.get("/api/health").json()
    assert answer["models"] == 100 and answer["questions"] == {"QA1": 1000, "QA2": 1000, "QA3": 959}


def test_only_the_experiments_of_the_article_exist(client):
    found = {(c["task"], c["model"], c["training"]) for c in client.get("/api/models").json()["configurations"]}
    expected = {(t, m, r) for t in ("QA1", "QA2", "QA3") for m in ("1-hop", "3-hop") for r in ("standard", "random_age")}
    expected |= {(t, "BoW", "standard") for t in ("QA1", "QA2", "QA3")} | {(t, "3-hop", "original_rn") for t in ("QA1", "QA2", "QA3")}
    expected |= {("QA2", "2-hop", "standard"), ("QA2", "2-hop", "random_age")}
    assert found == expected and len(found) * 5 == 100


def test_learned_tasks(client):
    learned = {(c["task"], c["model"]): set(c["learned"].values()) for c in client.get("/api/models").json()["configurations"]}
    assert learned["QA1", "1-hop"] == {True} and learned["QA2", "1-hop"] == {False} and learned["QA3", "1-hop"] == {False}


def test_default_example_follows_its_rule(client):
    example = client.get("/api/models").json()["example"]
    example.pop("rule")
    level = example.pop("level")
    clean = client.post("/api/trace", json={**example, "condition": "clean", "level": 0}).json()
    ages = client.post("/api/trace", json={**example, "condition": "age_shift", "level": level}).json()
    assert clean["correct"] and not ages["correct"] and len(clean["sentences"]) <= 10


@pytest.mark.parametrize("condition, level", [("clean", 0), ("age_shift", 20), ("distractors", 20)])
def test_trace(client, condition, level):
    answer = trace(client, condition=condition, level=level).json()
    assert answer["matches_published"] and len(answer["top_words"]) == 5
    assert answer["top_words"][0]["word"] == answer["prediction"]
    assert len(answer["attention"]) == 3
    for weights in answer["attention"]:
        assert len(weights) == len(answer["sentences"]) and sum(weights) == pytest.approx(1, abs=1e-5)


def test_a_different_saved_answer_is_reported(client):
    saved = app.state.store.saved["QA2_3-hop_standard_seed42"]
    original = saved["distractors_0_probability"]
    saved["distractors_0_probability"] = original + 0.01
    try:
        assert trace(client).json()["matches_published"] is False
    finally:
        saved["distractors_0_probability"] = original


def test_the_control_changes_only_the_ages(client):
    stories = client.get("/api/questions/QA2/3", params={"level": 20}).json()["stories"]
    clean, control, longer = (stories[c] for c in ("clean", "age_shift", "distractors"))
    assert [x["text"] for x in clean] == [x["text"] for x in control]
    assert [x["age"] for x in clean] == list(range(len(clean)))[::-1]
    assert {x["id"]: x["age"] for x in control} == {x["id"]: x["age"] for x in longer if not x["distractor"]}
    assert sum(x["distractor"] for x in longer) == 20 and any(x["supporting"] for x in clean)


def test_bag_of_words_has_no_attention_and_no_ages(client):
    assert trace(client, model="BoW").json()["attention"] is None
    assert trace(client, model="BoW", condition="age_shift", level=20).status_code == 422
    params = {**EXAMPLE, "model": "BoW"}
    assert "lost_with_ages" not in client.get("/api/questions", params=params).json()["counts"]
    assert client.get("/api/questions", params={**params, "outcome": "lost_with_ages"}).status_code == 422


@pytest.mark.parametrize("changes", [
    {"task": "QA1", "model": "2-hop"}, {"model": "1-hop", "training": "original_rn"}, {"seed": 7}, {"task": "QA4"},
    {"condition": "clean", "level": 20}, {"condition": "distractors", "level": 0}, {"condition": "distractors", "level": 7},
    {"index": -1}, {"story": "The cat is on the sofa."},
])
def test_invalid_requests(client, changes):
    assert trace(client, **changes).status_code == 422


def test_unknown_question(client):
    assert trace(client, index=1000).status_code == 404
    assert client.get("/api/questions/QA3/959").status_code == 404
    assert client.get("/api/questions/QA3/-1").status_code == 404


def test_every_question_has_one_anchor(client):
    store = app.state.store
    for task, questions in store.questions.items():
        for question in questions:
            assert anchor_id(question) in question["supporting_ids"]
    story = client.get("/api/questions/QA2/3").json()["stories"]["clean"]
    assert [x["text"] for x in story if x["anchor"]] == ["John put down the football."]


def test_question_filters(client):
    everything = client.get("/api/questions", params={**EXAMPLE, "level": 20, "limit": 5}).json()
    assert everything["total"] == sum(everything["counts"].values()) == len(everything["indices"]) == 1000 and len(everything["items"]) == 5
    lost = client.get("/api/questions", params={**EXAMPLE, "level": 20, "outcome": "lost_with_ages", "limit": 100}).json()
    assert lost["total"] == everything["counts"]["lost_with_ages"] and {i["outcome"] for i in lost["items"]} == {"lost_with_ages"}
    assert 3 in [i["index"] for i in lost["items"]]


def test_numbers_of_the_article(client):
    tables = {t["name"]: t for t in client.get("/data/results/index.json").json()}
    assert len(tables) == 14 and all(t["status"] and t["sources"] for t in tables.values())
    rows = client.get("/data/results/three_trainings.json").json()["rows"]
    at_20 = {(r["Task"], r["Training"]): r["With distractors"] for r in rows if r["N"] == 20}
    assert at_20 == {("QA1", "standard"): 67.1, ("QA2", "standard"): 71.2, ("QA3", "standard"): 80.0,
                     ("QA1", "original_rn"): 70.2, ("QA2", "original_rn"): 78.7, ("QA3", "original_rn"): 85.8,
                     ("QA1", "random_age"): 99.4, ("QA2", "random_age"): 96.4, ("QA3", "random_age"): 92.7}
    verdicts = {r["hypothesis"]: r["verdict"] for r in client.get("/data/results/hypotheses.json").json()["rows"]}
    assert verdicts["P"] == "supported" and verdicts["H3"] == "not supported" and verdicts["H5"] == "inconclusive"


def test_the_planned_rule_gives_the_published_verdicts(client):
    """The Results page shows each part of the rule, so the parts must lead to the published verdict."""
    for r in client.get("/data/results/hypotheses.json").json()["rows"]:
        minimum = r["predicted_minimum"]
        supported = (r["mean"] >= minimum and min(r["values"]) > 0 and r["seed_low"] > 0 and r["story_low"] > 0
                     and (r["hypothesis"] == "P" or r["p_holm"] < 0.05))
        expected = "not supported" if r["seed_high"] < minimum else "supported" if supported else "inconclusive"
        assert r["verdict"] == expected, r["hypothesis"]


def test_page_addresses(client):
    if (Path(app_file).resolve().parents[2] / "frontend/dist").exists():
        for page in ("/", "/results", "/ages", "/about"):
            assert client.head(page).status_code == 200
            assert "Neural Memory Research Explorer" in client.get(page).text
    assert client.get("/unknown").status_code == 404


def test_tables_are_the_published_ones():
    """Every number of data/built/results, read again from code.zip with another reader."""
    package = DATA.parent / "package/code.zip"
    if not package.exists():
        pytest.skip("data/package/code.zip is not here")
    with zipfile.ZipFile(package) as code:
        for path in (DATA / "results").glob("*.json"):
            table = json.loads(path.read_text(encoding="utf-8"))
            if path.stem == "index":
                continue
            published = [row for file in table["sources"]
                         for row in csv.reader(io.StringIO(code.read("neural-memory-reasoning/" + file).decode("utf-8-sig"))) if row]
            header, published = published[0], [r for r in published if r != published[0]]
            assert len(published) == len(table["rows"])
            for old, new in zip(published, table["rows"]):
                for column, text in zip(header, old):
                    value = new[column]
                    if isinstance(value, (int, float)) and not isinstance(value, bool):
                        assert float(text.replace("−", "-")) == value
                    elif isinstance(value, list):
                        assert [float(p) for p in text.replace("−", "-").replace(" / ", " ").split()] == value
                    elif value is None:
                        assert text in ("", "–")
                    elif column != "Training":
                        assert str(value) == text


def gap(client, **changes):
    return client.post("/api/gap", json={"task": "QA2", "training": "standard", "seed": 42, "index": 3, **changes})


@pytest.mark.parametrize("task, index", [("QA1", 0), ("QA2", 3), ("QA3", 958)])
def test_gaps_change_only_the_right_ages(client, task, index):
    result = gap(client, task=task, index=index).json()
    normal = result["answers"][0]
    assert result["matches_published"] and [(a["where"], a["amount"]) for a in result["answers"]] == \
        [("none", 0)] + [(w, n) for w in ("before", "after") for n in (1, 2, 3, 5, 10)]
    anchor = next(k for k, s in enumerate(normal["sentences"]) if s["anchor"])
    for answer in result["answers"][1:]:
        for k, (old, new) in enumerate(zip(normal["sentences"], answer["sentences"])):
            moves = k < anchor or (k == anchor and answer["where"] == "after")  # sentences are in story order
            assert new["text"] == old["text"] and new["age"] == old["age"] + answer["amount"] * moves
        assert all(sum(weights) == pytest.approx(1, abs=1e-5) for weights in answer["attention"])


@pytest.mark.parametrize("changes", [{"training": "original_rn"}, {"seed": 7}, {"model": "1-hop"}, {"amount": 4}, {"index": -1}])
def test_gaps_only_for_published_experiments(client, changes):
    assert gap(client, **changes).status_code == 422


def test_gap_of_an_unknown_question(client):
    assert gap(client, index=1000).status_code == 404


def test_headers(client):
    answer = client.get("/api/health")
    assert "default-src 'self'" in answer.headers["Content-Security-Policy"] and answer.headers["Cache-Control"] == "no-store"
    assert client.get("/data/results/index.json").headers["Cache-Control"] == "no-cache"
