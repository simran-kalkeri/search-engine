"""The project site runs its own copy of the engine in the browser. It has to answer exactly like the Python one."""

import json
import shutil
import subprocess
from pathlib import Path

import pytest

import bench
from kintsugi import Engine, catalog
from kintsugi.everyday import EVERYDAY

ROOT = Path(__file__).resolve().parent.parent
SHOP = json.loads((ROOT / "site/assets/shop.json").read_text(encoding="utf-8"))


def test_the_site_shows_the_sample_shop():
    assert SHOP["products"] == catalog.load() and set(SHOP["everyday"]) == EVERYDAY


def test_the_site_shows_the_measured_results():
    report = json.loads((ROOT / "results/bench.json").read_text(encoding="utf-8"))
    assert len(SHOP["bench"]) == report["queries"]
    assert sum(row[3] for row in SHOP["bench"]) == report["broken"]["first_right"]
    assert sum(row[5] for row in SHOP["bench"]) == report["broken, repair off"]["first_right"]


@pytest.mark.skipif(not shutil.which("node"), reason="Node.js is not installed")
def test_browser_and_python_give_the_same_answers():
    queries = [q["broken"] for q in bench.queries(catalog.load(), 77)] + [a for a, _ in bench.SEEN + bench.UNSEEN] + bench.NOT_SOLD
    queries += [
        "red mug under 900",
        "brand:norvik price<5000",
        'colour:"navy" boots',
        "between 1k and 2,500 lamp",
        "rating>=4.7",
        "size:9 boots",
        "laptop under 40000 rs",
        "mug under 1.5k.",
        "",
        "!!!",
        "café mug",
        "16 GB laptop",
        "mug",
        "the",
        "x y z",
    ]
    clicks = [["mug", 0], ["mugg", 351], ["mug", 351], ["mug", 354]]
    done = subprocess.run(["node", "tests/parity.mjs"], input=json.dumps({"queries": queries, "clicks": clicks}), capture_output=True, text=True, encoding="utf-8", cwd=ROOT, check=True)
    engine = Engine()
    for n, (query, product) in enumerate(clicks):
        engine.click(query, engine.products[product]["id"], str(n))
    for query, there in zip(queries, json.loads(done.stdout), strict=True):
        a = engine.search(query, 10)
        here = [a.mended.query, [[s.old, s.new, list(s.gold), s.kind] for s in a.mended.seams], list(a.mended.unknown), [str(f) for f in a.filters], a.total, [h.product["id"] for h in a.hits]]
        assert here == there, query
