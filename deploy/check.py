"""Check a running Explorer from outside, only with requests that a reader could make.

python deploy/check.py https://neural-memory.bjibjihamza.tech
"""
import json
import re
import sys
import time
import urllib.error
import urllib.request

BASE = sys.argv[1].rstrip("/")
failures = 0


def get(path, body=None):
    data = None if body is None else json.dumps(body).encode()
    request = urllib.request.Request(BASE + path, data, {"Content-Type": "application/json"} if data else {})
    try:
        with urllib.request.urlopen(request, timeout=20) as answer:
            return answer.status, answer.headers, answer.read()
    except urllib.error.HTTPError as error:
        if error.code == 429:  # the limit of the web server
            time.sleep(2)
            return get(path, body)
        return error.code, error.headers, error.read()


def check(name, good):
    global failures
    failures += not good
    print("ok  " if good else "FAIL", name)


health = json.loads(get("/api/health")[2])
check("100 models and 2,959 questions", health["models"] == 100 and sum(health["questions"].values()) == 2959)
for page in ("/", "/results", "/ages", "/about"):
    status, headers, body = get(page)
    check(f"page {page}", status == 200 and b'id="root"' in body and "Content-Security-Policy" in headers and headers["Cache-Control"] == "no-cache")
for asset in re.findall(r'(?:src|href)="(/assets/[^"]+)"', body.decode()):
    status, headers, _ = get(asset)
    check(f"file {asset}", status == 200 and "immutable" in headers["Cache-Control"])
tables = json.loads(get("/data/results/index.json")[2])
check("14 published tables", len(tables) == 14 and all(get(f"/data/results/{t['name']}.json")[0] == 200 for t in tables))

same = []
for task in ("QA1", "QA2", "QA3"):
    for training in ("standard", "random_age"):
        for seed in (42, 46):
            run = {"task": task, "training": training, "seed": seed}
            for condition, level in (("clean", 0), ("age_shift", 20), ("distractors", 20)):
                same.append(json.loads(get("/api/trace", run | {"model": "3-hop", "index": 3, "condition": condition, "level": level})[2]).get("matches_published"))
            same.append(json.loads(get("/api/gap", run | {"index": 3})[2]).get("matches_published"))
check(f"{len(same)} live answers equal to the published ones", all(same))
check("a wrong request is refused", get("/api/gap", {"task": "QA9"})[0] == 422 and get("/nothing-here")[0] == 404)
if BASE.startswith("https://"):
    with urllib.request.urlopen(BASE.replace("https://", "http://"), timeout=20) as answer:
        check("HTTP goes to HTTPS", answer.url.startswith("https://"))
print("PASS" if not failures else f"{failures} checks failed")
sys.exit(bool(failures))
