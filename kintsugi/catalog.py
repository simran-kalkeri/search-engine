"""Load products from JSON or CSV, whatever the columns are called."""

from __future__ import annotations

import csv
import json
import re
from itertools import count
from pathlib import Path
from typing import Any

SAMPLE = Path(__file__).resolve().parent.parent / "samples" / "products.json"
NAMES = {"title": "name", "product_name": "name", "product": "name", "colour": "color", "product_type": "type", "selling_price": "price", "cost": "price", "id": "id", "product_id": "id", "sku": "id"}
WEIGHTS = {"name": 3.0, "type": 3.0, "brand": 2.0, "color": 1.5, "category": 1.0, "material": 1.2}


def _clean(raw: dict[str, Any]) -> dict[str, Any]:
    product: dict[str, Any] = {}
    for key, value in raw.items():
        key = re.sub(r"\W+", "_", str(key).strip().lower()).strip("_")
        value = value.strip() if isinstance(value, str) else value
        if key and value not in (None, "", []):
            product.setdefault(NAMES.get(key, key), value)
    if "id" in product:
        product["id"] = str(product["id"])
    if "name" not in product:
        product["name"] = " ".join(str(product[k]) for k in ("brand", "model_number", "color", "type") if k in product) or "Unnamed product"
    return product


def load(path: str | Path = SAMPLE) -> list[dict[str, Any]]:
    path = Path(path)
    if path.suffix.lower() == ".csv":
        with path.open(encoding="utf-8-sig", newline="") as file:
            rows: Any = list(csv.DictReader(file))
    else:
        rows = json.loads(path.read_text(encoding="utf-8-sig"))
    if not isinstance(rows, list):
        raise ValueError(f"{path.name} should hold a list of products.")
    products = [_clean(row) for row in rows if isinstance(row, dict)]
    taken = {p["id"] for p in products if "id" in p}
    free = (str(n) for n in count(1) if str(n) not in taken)
    for product in products:
        product["id"] = product.get("id") or next(free)
    if len({p["id"] for p in products}) < len(products):
        raise ValueError(f"{path.name} has two products with the same id.")
    return products


def as_text(value: Any) -> str:
    return " ".join(map(str, value)) if isinstance(value, list) else str(value)


def text(product: dict[str, Any]) -> str:
    """Everything a customer could search for. Ids, prices and ratings are for filters."""
    return " ".join(as_text(v) for k, v in product.items() if k not in {"id", "price", "rating", "url", "image"})
