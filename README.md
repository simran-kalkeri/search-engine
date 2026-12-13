# Kintsugi Search Engine

An e-commerce product search and recommendation engine that treats misspelled, partial or "broken" queries as useful signals instead of discarding them, plus a lightweight structured query parser.

Inspired by Kintsugi, the Japanese art of repairing pottery with gold, the engine repairs imperfect queries (`samsng galaxy` → `Samsung galaxy`), shows the repair instead of hiding it, and blends text relevance, semantic similarity, product-graph importance and user behaviour into one ranking. It was built during an internship on e-commerce product search and information retrieval, and the repository holds two Python projects:

- **`search_engine/`**: the Kintsugi search and recommendation engine with a CLI and a Flask web UI.
- **`mini-parser/`**: a compact query processor (`brand:samsung`, `price>1000`) with a CLI and a Streamlit app.

![Python](https://img.shields.io/badge/Python-3-3776AB?logo=python&logoColor=white)
![Flask](https://img.shields.io/badge/Flask-2.x-000000?logo=flask&logoColor=white)
![Streamlit](https://img.shields.io/badge/Streamlit-app-FF4B4B?logo=streamlit&logoColor=white)
![pandas](https://img.shields.io/badge/pandas-150458?logo=pandas&logoColor=white)
![scikit-learn](https://img.shields.io/badge/scikit--learn-F7931E?logo=scikitlearn&logoColor=white)
![Sentence Transformers](https://img.shields.io/badge/Sentence--Transformers-semantic%20search-FFD21E?logo=huggingface&logoColor=black)

## Table of Contents

- [Features](#features)
- [Demo / Screenshots](#demo--screenshots)
- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [Installation & Setup](#installation--setup)
- [Usage](#usage)
- [API Documentation](#api-documentation)
- [Testing](#testing)
- [Deployment](#deployment)
- [Contributing](#contributing)
- [Roadmap / Future Improvements](#roadmap--future-improvements)
- [License](#license)
- [Contact / Author](#contact--author)

## Features

### Kintsugi search engine (`search_engine/`)

- **Query repair**: fixes typos and incomplete queries with fuzzy matching (FuzzyWuzzy / Levenshtein), phonetic matching and abbreviation expansion, and records repair notes for each fix.
- **Inverted index with TF-IDF**: fast exact, fuzzy and combined search modes (`auto` picks the mode per query), plus field-specific suggestions (for example all brands or colours) and query completion.
- **Semantic vector search**: sentence embeddings with `all-MiniLM-L6-v2` (Sentence Transformers) for meaning-based matches.
- **PageRank-inspired ranking**: a NetworkX product graph (brand → model → features) scores product importance.
- **Behaviour-driven recommendations**:
  - *Polya urn model*: click-based boosting of popular products.
  - *Granovetter threshold cascade*: simulated viral adoption through a user network.
  - Content-based and simulated collaborative recommendations.
- **Unified scoring**: one blended relevance score with default weights of text 0.25, vector 0.20, PageRank 0.15, Polya urn 0.15, cascade 0.10, Kintsugi repair 0.10 and freshness 0.05 (normalised, overridable).
- **Kintsugi quality levels**: results are labelled Perfect, Excellent, Good, Fair or Poor depending on how much "repair" a match needed.
- **Interfaces**: an interactive CLI with JSON export, and a Flask web UI with pagination, suggestions, product details, click tracking and analytics.

### Mini parser (`mini-parser/`)

- Partial text match: `brand:samsung`
- Exact text match: `brand:"Samsung"`
- Numeric comparisons: `price>1000`, `rating>=4.5`
- Data exploration and cleaning from JSON to CSV (`preprocessed.py`)
- Streamlit app for interactive filtering, and a standalone `index.html` that filters `data-set.json` in the browser

### Recorded results

From [`search_engine/TEST_RESULTS.md`](search_engine/TEST_RESULTS.md): all six component checks passed (query repair, Polya urn, Granovetter cascade, unified scoring, advanced search engine, recommendation engine). The engine indexed a dataset of 21,000+ products in about 30 seconds with under one second per typical query. Example repairs:

| Query | Repaired | Quality |
| --- | --- | ---: |
| `samsng galaxy s23` | `Samsung galaxy s23` | 0.850 |
| `iphne 14 pro max` | `Iphone 14 pro max` | 0.980 |
| `wireles blutooth speaker` | `wireless bluetooth speaker` | 0.900 |
| `laptp gaming` | `laptop gaming` | 0.700 |

## Demo / Screenshots

There is no hosted demo. Run the Flask UI locally (see [Usage](#usage)) and open `http://localhost:5000`.

<!-- Add screenshots here, e.g. ![Flask search UI](docs/images/web-ui.png) and ![Streamlit parser](docs/images/streamlit.png) -->

## Tech Stack

| Layer | Technology |
| --- | --- |
| Frontend | Jinja HTML templates with JavaScript (Flask UI), Streamlit (mini parser), standalone HTML with Tailwind CSS via CDN |
| Backend | Python, Flask |
| Database | None. Products are loaded from a JSON file and indexed in memory |
| ML / IR | scikit-learn, Sentence Transformers + PyTorch, NetworkX, NLTK, FuzzyWuzzy + python-Levenshtein, phonetics, NumPy, SciPy, pandas |
| Tools & DevOps | pytest (listed in requirements), standalone test and validation scripts |

## Project Structure

```text
search-engine/
├── search_engine/
│   ├── main.py                     # CLI: interactive mode, single query, fuzzy flag, JSON output
│   ├── search_engine.py            # KintsugiSearchEngine: integrates all components
│   ├── advanced_search_engine.py   # Extended engine with vector search and recommendation models
│   ├── parser.py                   # Loads and validates the JSON product data
│   ├── preprocessor.py             # Normalisation, tokenisation, n-grams
│   ├── indexer.py                  # Inverted index and TF-IDF scoring
│   ├── fuzzy_matcher.py            # Fuzzy, phonetic and abbreviation matching
│   ├── kintsugi_repair_system.py   # Query repair with annotations
│   ├── kintsugi_data_enhancer.py   # Kintsugi-style data enhancement
│   ├── vector_search.py            # Sentence-embedding semantic search
│   ├── pagerank_ranker.py          # Product-graph PageRank ranking
│   ├── polya_urn_model.py          # Click-based popularity boosting
│   ├── granovetter_cascade.py      # Threshold cascade (viral) model
│   ├── recommendation_engine.py    # Blended recommendations
│   ├── unified_scoring_system.py   # Weighted score blending
│   ├── formatter.py                # Result formatting and repair highlighting
│   ├── web_app.py                  # Flask app and JSON endpoints
│   ├── start_web.py                # Helper that checks dependencies and starts the web app
│   ├── templates/                  # index.html (used by web_app.py) and enhanced_index.html
│   ├── simple_test.py, test_*.py, final_validation.py, demo_system.py   # Test and demo scripts
│   ├── requirements.txt
│   └── *.md                        # Usage guide, design report, workflow, test results
└── mini-parser/
    ├── query_processor.py          # Interactive CLI query processor
    ├── preprocessed.py             # Explore and clean data-set.json → cleaned_data.csv
    ├── app.py                      # Streamlit filtering app over cleaned_data.csv
    └── index.html                  # Browser-only filtering page
```

Further documentation in `search_engine/`: [USAGE.md](search_engine/USAGE.md), [SYSTEM_DESIGN_REPORT.md](search_engine/SYSTEM_DESIGN_REPORT.md), [KINTSUGI_README.md](search_engine/KINTSUGI_README.md), [KINTSUGI_ENGINE_WORKFLOW.md](search_engine/KINTSUGI_ENGINE_WORKFLOW.md) and [TEST_RESULTS.md](search_engine/TEST_RESULTS.md).

## Installation & Setup

### Prerequisites

- Python 3 with `pip` (no exact version is pinned)
- The product dataset, `data-set.json`: a JSON array of product objects (fields such as `Brand`, `Type`, `Model Number`, `Color`, `Price`). **The dataset is not committed** (`*.json` and `*.csv` are git-ignored), so supply your own file.
- Internet access on first run, so Sentence Transformers can download `all-MiniLM-L6-v2`

### Steps

```bash
git clone https://github.com/simran-kalkeri/search-engine.git
cd search-engine
python -m venv .venv
# Windows PowerShell: .\.venv\Scripts\Activate.ps1
# macOS/Linux:        source .venv/bin/activate
python -m pip install --upgrade pip
pip install -r search_engine/requirements.txt
```

Copy `data-set.json` into `search_engine/` (the Flask app loads it from its working directory) and into `mini-parser/` if you use the parser.

No environment variables are required.

## Usage

### Search engine CLI

Run from `search_engine/`:

```bash
python main.py --data data-set.json --interactive
python main.py --data data-set.json --query "wireless headphones"
python main.py --data data-set.json --query "samsng galaxy" --fuzzy
python main.py --data data-set.json --query "laptop" --max-results 20 --output results.json
```

### Flask web UI

```bash
cd search_engine
python web_app.py
```

Open `http://localhost:5000`. (`start_web.py` also starts the app, but it checks for `../data-set.json` in the parent folder while `web_app.py` loads `data-set.json` from the current folder, so keep a copy in both places if you use it.)

### Programmatic use

```python
from search_engine import KintsugiSearchEngine

engine = KintsugiSearchEngine("data-set.json")
results = engine.search("samsng galaxy", search_type="auto")  # "exact", "fuzzy" or "auto"
for r in results["results"]:
    print(r)

engine.get_search_suggestions("headph")
engine.get_field_suggestions("Brand")
```

### Mini parser

```bash
cd mini-parser
pip install streamlit pandas
python preprocessed.py          # data-set.json → cleaned_data.csv
streamlit run app.py            # interactive filtering
python query_processor.py       # CLI; type "exit" to quit
```

Example queries: `iphone 14`, `noise cancling headphones`, `laptop i7`, `brand:"Sony"`, `price<5000`, `rating>=4.5`.

## API Documentation

The Flask app (`search_engine/web_app.py`) serves these endpoints on port 5000. POST bodies are JSON.

| Method | Endpoint | Body / params | Returns |
| --- | --- | --- | --- |
| `GET` | `/` | | Search page |
| `POST` | `/search` | `query`, `search_type`, `page` (default 1), `per_page` (default 20), optional `user_id` | Paginated results |
| `POST` | `/suggestions` | `query` (at least 2 characters) | Up to 5 query suggestions |
| `POST` | `/field_suggestions` | `field` (for example `Brand`) | Up to 10 values for that field |
| `POST` | `/recommendations` | optional `user_id`, `top_k` (default 10) | Personalised recommendations |
| `POST` | `/interaction` | `product_id`, `interaction_type` (default `click`), optional `user_id` | Confirmation |
| `GET` | `/product/<product_id>` | | Product details (records a view); `404` if not found |
| `GET` | `/analytics` | | Engine statistics with insights |
| `GET` | `/stats` | | Raw engine statistics |

Example:

```http
POST /search
Content-Type: application/json

{ "query": "samsng galaxy", "search_type": "auto", "page": 1, "per_page": 5 }
```

```json
{
  "query": "samsng galaxy",
  "search_type": "auto",
  "total_results": 42,
  "search_time": 0.183,
  "kintsugi_insights": ["..."],
  "results": [ { "...": "formatted product result" } ],
  "page": 1,
  "per_page": 5,
  "total_pages": 9,
  "has_next": true,
  "has_prev": false,
  "user_id": "user_1234"
}
```

The values above are illustrative; the shape matches the route code. Errors come back as `{ "error": "...", "results": [], "total_results": 0 }`.

## Testing

There is no automated test suite. The tests are standalone scripts that print their results; run them from `search_engine/` with `data-set.json` present:

```bash
python simple_test.py
python test_system.py          # query repair, Polya urn, cascade, unified scoring, engine, recommendations
python final_validation.py
python test_formatter.py
```

`test_web_app.py` and `test_click_functionality.py` call a running server on `http://localhost:5000`, so start `web_app.py` first (and `pip install requests` if needed). The test functions follow pytest naming, so `python -m pytest` can also collect them.

To verify manually, start the web UI and search for `samsng galaxy`: the results should show Samsung products along with the repair notes.

## Deployment

There is no deployment configuration in the repository. To host the Flask UI:

- Disable debug mode first (`web_app.py` runs with `debug=True` on `0.0.0.0`) and replace the hard-coded `app.secret_key` with a value read from an environment variable.
- Serve the app with a WSGI server such as Gunicorn or Waitress behind a reverse proxy, and ship `data-set.json` with it.
- Expect high memory use and a slow first start, because the index and sentence embeddings are built in memory at startup.
- The Streamlit parser can be hosted on any platform that runs `streamlit run app.py`.

## Contributing

Contributions and suggestions are welcome.

1. Fork the repository and create a branch (`git checkout -b feature/my-change`).
2. Keep changes focused, and update the relevant document in `search_engine/` if behaviour changes.
3. Run `python test_system.py` and `python simple_test.py` from `search_engine/` before submitting.
4. Open a pull request that explains the change and how you tested it.

## Roadmap / Future Improvements

- Add a root `requirements.txt` or `pyproject.toml` that covers both projects, and trim the unused optional dependencies.
- Provide a small sample dataset, or document where to get the data, so the project runs from a fresh clone.
- Convert the test scripts to pytest assertions and add GitHub Actions to run them.
- Make the data path configurable (CLI flag or environment variable) and align `start_web.py` with `web_app.py`.
- Add screenshots of the Flask and Streamlit interfaces.

## License

No license has been chosen for this project yet, so all rights are reserved by the author. Open an issue if you'd like to use it.

## Contact / Author

**Simran Kalkeri** — GitHub [@simran-kalkeri](https://github.com/simran-kalkeri) · [LinkedIn](https://www.linkedin.com/in/simran-kalkeri/)
