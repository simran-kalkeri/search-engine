# Kintsugi: a shop search that mends what you typed

Type `blak bootz` and most shop searches come back empty. This one repairs the query with words the shop really uses, shows you the repair, and finds the black boots. It is named after kintsugi, the Japanese craft of joining broken pottery with gold instead of hiding the cracks.

![Python](https://img.shields.io/badge/Python-3.11%2B-3776AB?logo=python&logoColor=white)
![Flask](https://img.shields.io/badge/Flask-3-000000?logo=flask&logoColor=white)
![SQLite](https://img.shields.io/badge/Clicks-SQLite-003B57?logo=sqlite&logoColor=white)
[![Tests](https://github.com/simran-kalkeri/search-engine/actions/workflows/tests.yml/badge.svg)](https://github.com/simran-kalkeri/search-engine/actions/workflows/tests.yml)

**[See the project site](https://simran-kalkeri.github.io/search-engine/)**: spell something badly and watch the bowl break and mend.

It began as an internship project on e-commerce product search. Flask is the only thing it needs.

## Run it

```bash
git clone https://github.com/simran-kalkeri/search-engine
cd search-engine
pip install -r requirements.txt
python app.py                      # http://127.0.0.1:5000, with the sample shop
python app.py my-products.csv      # or with your own
```

Or without the web page:

```console
$ python -m kintsugi "blak bootz under 9000" --limit 2
  mended: blak -> black
  mended: bootz -> boots
  only: price < 9000
44 found
  Kestrelle Willow 24 boots  black  7549
  Kestrelle Dune 17 boots  silver  2999
```

Products can be JSON (a list of objects) or CSV. Column names such as `Title`, `Colour` and `Product Type` are understood, and any other column can be searched and filtered too. The sample shop (`samples/products.json`, 450 products) is made up: brands, prices and ratings are invented by `scripts/make_catalog.py`.

## How it works

```mermaid
flowchart LR
    Q[blak bootz under 9000] --> F[Filters<br/>price under 9000]
    F --> R[Repair<br/>black boots]
    R --> B[BM25 ranking]
    C[(Clicks)] --> B
    B --> P[Products]
    P -. someone opens one .-> C
```

- **Repair.** Every word the shop does not know is compared with the words it does. The comparison is an edit distance where the slips people really make are cheap: a doubled letter, two letters swapped, the key next door, one vowel for another, spelling by ear (`headfones`). Ties go to the word that is used more and that appears with the rest of the query. Words typed apart are joined (`key bord`) and words run together are split (`wirelessmouse`). There is no list of typos to keep up.
- **Honest about it.** Each repair comes back as a seam: what was typed, what it became, and which letters are new. One click searches for exactly what was typed. Everyday things the shop does not sell (`sofa`, `guitar`) are left alone and named as not sold here.
- **Filters.** `brand:norvik`, `color:"navy"`, `price<5000`, `rating>=4.5`, `under 900`, `between 1k and 2,500`.
- **Ranking.** BM25 over weighted fields, so a word in the name counts for more than one in the features. A product that misses one of the words drops a long way.
- **Learning from clicks.** Based on Pólya's urn. Five plain balls start each query off and every click adds one, which can raise a product's score by at most half. A visitor counts once per query and product. Opening a product also shows similar ones, and what the same visitors opened, once there are any.

## Does it work?

`python bench.py` breaks 200 searches with a random typing mistake in every longer word and looks at what comes back. The random seed was not used while the engine was being built.

| | First product is a right one | Right ones found in the top 5 |
|---|---|---|
| Typed correctly | 200 of 200 | 100% |
| Broken | **199 of 200** | **99.3%** |
| Broken, with the repair turned off | 3 of 200 | 2.6% |

- **Written by hand after the engine was finished:** 44 of 50 misspellings mended exactly as meant. It missed `jackit wolen`, `sandles`, `stainles watch`, `sospan`, `cheff knif` and `ofice chare`.
- **Correct searches:** none of the 200 was changed.
- **Things the shop does not sell:** 38 of 40 left alone. `crayon` became carbon and `spanner` became spinner.
- **Speed:** about 30 ms for a broken search on a laptop, and about 80 ms in a trial with 21,000 made-up products.

The full numbers are in [`results/bench.json`](results/bench.json). They come from a made-up shop, so try it on your own products before relying on them.

## What's inside

| | |
|---|---|
| `kintsugi/repair.py` | mends queries |
| `kintsugi/engine.py` | ranking, suggestions, similar products |
| `kintsugi/filters.py` | `price<5000` and friends |
| `kintsugi/clicks.py` | clicks, in SQLite |
| `kintsugi/web.py` | the web page and its JSON API |
| `bench.py` | the measurements above |
| `site/` | the project site, which runs a JavaScript copy of the engine |

| Web API | |
|---|---|
| `GET /api/search?q=&page=&repair=0` | products, seams, filters |
| `GET /api/suggest?q=` | ways to finish the word |
| `GET /api/product/<id>` | one product, similar ones, also opened |
| `POST /api/click` | `{"query": "...", "product": "..."}` |

Settings: `KINTSUGI_DATA` (product file), `KINTSUGI_CLICKS` (where clicks are kept, `clicks.db` by default), `PORT`.

## Tests

```bash
pip install pytest ruff
ruff check . && pytest
```

One test gives more than 350 queries to both the Python engine and the site's JavaScript copy, and fails if a single answer differs (it needs Node.js). To put the site into step after changing the engine or the sample shop, run `python bench.py --save`.
