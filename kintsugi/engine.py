"""Repair, filter, rank, and learn from clicks."""

from __future__ import annotations

import math
from collections import Counter, defaultdict
from dataclasses import dataclass
from pathlib import Path
from typing import Any

from . import catalog
from .clicks import Clicks
from .filters import Filter, split, to_number
from .repair import Mended, Repairer
from .text import STOP, stem, words

K1, B = 1.2, 0.5


@dataclass(frozen=True)
class Hit:
    product: dict[str, Any]
    score: float
    matched: tuple[str, ...]
    clicks: int = 0


@dataclass(frozen=True)
class Answer:
    mended: Mended
    filters: list[Filter]
    hits: list[Hit]
    total: int


class Engine:
    def __init__(self, products: list[dict[str, Any]] | str | Path = catalog.SAMPLE, clicks: Clicks | None = None) -> None:
        self.products = products if isinstance(products, list) else catalog.load(products)
        self.by_id = {p["id"]: n for n, p in enumerate(self.products)}
        self.fields = {k for p in self.products for k in p}
        self.clicks = clicks or Clicks()
        self.repairer = Repairer(catalog.text(p) for p in self.products)
        self.index: dict[str, dict[int, float]] = defaultdict(dict)
        lengths = []
        for n, product in enumerate(self.products):
            weights: Counter[str] = Counter()
            for key, value in product.items():
                if key not in {"id", "price", "rating", "url", "image"}:
                    for word in words(catalog.as_text(value)):
                        if word not in STOP:
                            weights[stem(word)] += catalog.WEIGHTS.get(key, 1.0)
            lengths.append(sum(weights.values()))
            for word, weight in weights.items():
                self.index[word][n] = weight
        self.lengths = lengths
        self.average = sum(lengths) / len(lengths) if lengths else 1.0

    def _score(self, terms: list[str], keep: set[int] | None) -> tuple[dict[int, float], dict[int, set[str]]]:
        """BM25 over weighted fields. Missing one of the words costs a product dearly."""
        scores: dict[int, float] = defaultdict(float)
        matched: dict[int, set[str]] = defaultdict(set)
        for term in terms:
            places = self.index.get(term, {})
            rarity = math.log(1 + (len(self.products) - len(places) + 0.5) / (len(places) + 0.5))
            for n, weight in places.items():
                if keep is None or n in keep:
                    size = K1 * (1 - B + B * self.lengths[n] / self.average)
                    scores[n] += rarity * weight * (K1 + 1) / (weight + size)
                    matched[n].add(term)
        for n in scores:
            scores[n] *= (len(matched[n]) / len(terms)) ** 2
        return scores, matched

    def search(self, query: str, limit: int = 20, repair: bool = True, offset: int = 0) -> Answer:
        rest, filters = split(query, self.fields)
        mended = self.repairer.mend(rest) if repair else Mended(rest, " ".join(words(rest)))
        terms = list(dict.fromkeys(stem(w) for w in words(mended.query) if w not in STOP))
        keep = {n for n, p in enumerate(self.products) if all(f.keeps(p) for f in filters)} if filters else None
        if terms:
            scores, matched = self._score(terms, keep)
        else:
            scores, matched = dict.fromkeys(keep or (), 0.0), {}
        clicked = self.clicks.counts(" ".join(terms))
        everyone = sum(clicked.values())
        for product_id, count in clicked.items():
            if (n := self.by_id.get(product_id)) in scores:
                scores[n] *= 1 + 0.5 * count / (everyone + 5)  # Polya's urn: every click adds a ball, five plain ones start it off
        order = sorted(scores, key=lambda n: (-round(scores[n], 9), -(to_number(self.products[n].get("rating")) or 0), n))
        hits = [Hit(self.products[n], round(scores[n], 4), tuple(sorted(matched.get(n, ()))), clicked.get(self.products[n]["id"], 0)) for n in order[offset : offset + limit]]
        return Answer(mended, filters, hits, len(order))

    def click(self, query: str, product_id: str, session: str) -> None:
        if product_id not in self.by_id:
            raise KeyError(product_id)
        rest, _ = split(query, self.fields)
        terms = dict.fromkeys(stem(w) for w in words(self.repairer.mend(rest).query) if w not in STOP)
        self.clicks.add(" ".join(terms), product_id, session)

    def similar(self, product_id: str, limit: int = 4) -> list[dict[str, Any]]:
        """Products that share the rarest words with this one."""
        here = self.by_id[product_id]
        terms = [t for t, places in self.index.items() if here in places]
        scores: dict[int, float] = defaultdict(float)
        for term in terms:
            places = self.index[term]
            for n in places:
                scores[n] += math.log(1 + len(self.products) / len(places)) * min(places[here], places[n])
        scores.pop(here, None)
        return [self.products[n] for n in sorted(scores, key=lambda n: (-round(scores[n], 9), n))[:limit]]

    def also_opened(self, product_id: str, limit: int = 4) -> list[dict[str, Any]]:
        """What people who opened this also opened. Empty until there are real visits."""
        return [self.products[self.by_id[i]] for i in self.clicks.together(product_id, limit) if i in self.by_id]

    def suggest(self, start: str, limit: int = 6) -> list[str]:
        *done, last = words(start) or [""]
        if len(last) < 2:
            return []
        count = self.repairer.count
        others = [w for w in done if w not in STOP]
        fits = [w for w in count if w.startswith(last) and w not in done]
        fits.sort(key=lambda w: (-self.repairer._together(w, others), -count[w], w))
        return [" ".join([*done, w]) for w in fits[:limit]]
