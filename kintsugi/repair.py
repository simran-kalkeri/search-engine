"""Mend a broken query with the shop's own words, and keep a record of every seam."""

from __future__ import annotations

import math
from collections import Counter, defaultdict
from collections.abc import Iterable
from dataclasses import dataclass

from .everyday import EVERYDAY
from .text import STOP, stem, words

_ROWS = ("qwertyuiop", "asdfghjkl", "zxcvbnm")
_NEAR = {frozenset((a, b)) for row in _ROWS for a, b in zip(row, row[1:], strict=False)}
_NEAR |= {frozenset((a, b)) for up, low in zip(_ROWS, _ROWS[1:], strict=False) for i, b in enumerate(low) for a in up[i : i + 2]}
_VOWELS = frozenset("aeiouy")
# spellings that sound alike
_SOUNDS = (("f", "ph"), ("k", "ck"), ("k", "c"), ("s", "c"), ("z", "s"), ("x", "cks"), ("ie", "ei"), ("shun", "tion"), ("ee", "ea"), ("u", "oo"), ("or", "er"), ("kw", "qu"))
SOUNDS = tuple(p for a, b in _SOUNDS for p in ((a, b), (b, a)))
CANDIDATES = 60
_ENDINGS: dict[tuple[str, str], list[tuple[str, str]]] = defaultdict(list)
for _a, _b in SOUNDS:
    _ENDINGS[_a[-1], _b[-1]].append((_a, _b))


@dataclass(frozen=True)
class Seam:
    """One repair. `gold` marks the letters of `new` that were put in or changed."""

    old: str
    new: str
    gold: tuple[int, ...]
    kind: str  # spelling, joined, split


@dataclass(frozen=True)
class Mended:
    typed: str
    query: str
    seams: tuple[Seam, ...] = ()
    unknown: tuple[str, ...] = ()  # words the shop does not have and nothing comes close to


def _ways(old: str, new: str, i: int, j: int) -> list[tuple[float, int, int]]:
    """The repairs that can end at old[:i] and new[:j]: what each costs and how many letters it uses."""
    ways = []
    a, b = old[i - 1 : i], new[j - 1 : j]
    if i and j:
        if a == b:
            ways.append((0.0, 1, 1))
        else:
            ways.append((0.7 if (a in _VOWELS and b in _VOWELS) or frozenset((a, b)) in _NEAR else 1.0, 1, 1))
            if i > 1 and j > 1 and old[i - 2] == b and new[j - 2] == a:
                ways.append((0.6, 2, 2))
        for heard, meant in _ENDINGS.get((a, b), ()):
            if old.endswith(heard, 0, i) and new.endswith(meant, 0, j):
                ways.append((0.5, len(heard), len(meant)))
    if i:
        ways.append((0.5 if i > 1 and old[i - 2] == a else 0.9, 1, 0))
    if j:
        ways.append((0.5 if j > 1 and new[j - 2] == b else 0.8, 0, 1))
    return ways


def _table(old: str, new: str, limit: float) -> list[list[float]] | None:
    """Edit distance where the slips people really make are cheap: doubled letters, swapped
    neighbours, the key next door, one vowel for another and spelling by ear."""
    table = [[0.0] * (len(new) + 1) for _ in range(len(old) + 1)]
    for i in range(len(old) + 1):
        for j in range(len(new) + 1):
            if i or j:
                table[i][j] = min(table[i - di][j - dj] + cost for cost, di, dj in _ways(old, new, i, j))
        if i > 3 and min(min(row) for row in table[i - 3 : i + 1]) > limit:
            return None  # no repair reaches back more than four letters, so this can only get worse
    return table


def mend_cost(old: str, new: str, limit: float = math.inf) -> float:
    """How much it takes to turn old into new."""
    table = _table(old, new, limit)
    if table is None:
        return math.inf
    return round(table[-1][-1] + (0.3 if old[:1] != new[:1] else 0.0), 4)  # people rarely get the first letter wrong


def gold(old: str, new: str) -> tuple[int, ...]:
    """Which letters of new were put in or changed."""
    table = _table(old, new, math.inf)
    assert table is not None
    marks: list[int] = []
    i, j = len(old), len(new)
    while i or j:
        for cost, di, dj in _ways(old, new, i, j):
            if abs(table[i - di][j - dj] + cost - table[i][j]) < 1e-9:
                if cost:
                    marks += range(j - dj, j)
                i, j = i - di, j - dj
                break
    return tuple(sorted(marks))


def allowed(word: str) -> float:
    """Short words are too easy to mistake for one another, so they get little slack."""
    return 0.0 if len(word) < 3 else 0.8 if len(word) == 3 else 1.1 if len(word) == 4 else 1.7 if len(word) < 8 else 2.4


def _pairs(word: str) -> set[str]:
    edged = f"^{word}$"
    return {edged[i : i + 2] for i in range(len(edged) - 1)}


class Repairer:
    def __init__(self, texts: Iterable[str]) -> None:
        """Learn the words from the shop's own product texts."""
        self.count: Counter[str] = Counter()
        self.places: dict[str, set[int]] = defaultdict(set)
        for n, text in enumerate(texts):
            for word in set(words(text)) - STOP:
                self.count[word] += 1
                self.places[stem(word)].add(n)
        self.spellings: dict[str, list[str]] = defaultdict(list)
        for word in sorted(self.count):
            if word.isalpha() and len(word) > 2:
                for pair in sorted(_pairs(word)):
                    self.spellings[pair].append(word)

    def _joins(self, a: str, b: str) -> bool:
        """ "head phones" is one word when the shop writes it that way more often than both halves meet."""
        whole = self.places.get(stem(a + b), set())
        return len(whole) > len(self.places.get(stem(a), set()) & self.places.get(stem(b), set()))

    def knows(self, word: str) -> bool:
        return stem(word) in self.places

    def _together(self, word: str, others: list[str]) -> float:
        """How often the word appears with the rest of the query, from 0 to 1."""
        mine = self.places.get(stem(word), set())
        known = [self.places[stem(o)] for o in others if stem(o) in self.places]
        if not mine or not known:
            return 0.0
        return sum(len(mine & theirs) / min(len(mine), len(theirs)) for theirs in known) / len(known)

    def _best(self, word: str, others: list[str]) -> str | None:
        """The closest word the shop uses. "curtens" is also tried as "curten", since it may only sell a curtain."""
        found = [f for w in dict.fromkeys((word, stem(word))) if (f := self._nearest(w, others))]
        return min(found)[1] if found else None

    def _nearest(self, word: str, others: list[str]) -> tuple[float, str] | None:
        limit = allowed(word)
        if not limit or not word.isalpha():
            return None
        shared: Counter[str] = Counter()
        for pair in _pairs(word):
            for candidate in self.spellings.get(pair, ()):
                if abs(len(candidate) - len(word)) <= 3:
                    shared[candidate] += 1
        nearest = sorted(shared, key=lambda c: (-2 * shared[c] / (len(c) + len(word) + 2), c))[:CANDIDATES]
        found = []
        for candidate in nearest:
            cost = mend_cost(word, candidate, limit)
            if cost <= limit:
                score = cost - 0.06 * math.log(1 + self.count[candidate]) - 0.5 * self._together(candidate, others)
                found.append((round(score, 6), candidate))
        return min(found) if found else None

    def _split(self, word: str) -> tuple[str, str] | None:
        cuts = [(word[:i], word[i:]) for i in range(3, len(word) - 2)]
        good = [(a, b) for a, b in cuts if self.knows(a) and self.knows(b) and self._together(a, [b])]
        return max(good, key=lambda ab: (self._together(ab[0], [ab[1]]), ab)) if good else None

    def mend(self, query: str) -> Mended:
        typed, out, seams, unknown = words(query), [], [], []
        i = 0
        while i < len(typed):
            word = typed[i]
            after = typed[i + 1] if i + 1 < len(typed) else ""
            whole = word + after
            if after and word not in STOP and after not in STOP and whole.isalpha() and self._joins(word, after):
                seams.append(Seam(f"{word} {after}", whole, (len(word) - 1, len(word)), "joined"))
                out.append(whole)
                i += 2
                continue
            broken = [w for w in (word, after) if not self.knows(w) and stem(w) not in EVERYDAY]
            if after and broken and whole.isalpha() and word not in STOP and after not in STOP and (best := self._best(whole, [])) and mend_cost(whole, best) <= 1.1:
                seam = min(len(word), len(best) - 1)
                seams.append(Seam(f"{word} {after}", best, tuple(sorted({*gold(whole, best), seam})), "joined"))
                out.append(best)
                i += 2
                continue
            i += 1
            if word in STOP or self.knows(word) or not word.isalpha() or stem(word) in EVERYDAY:
                out.append(word)
                if word not in STOP and not self.knows(word) and len(word) > 1:
                    unknown.append(word)
                continue
            if halves := self._split(word):
                seams.append(Seam(word, " ".join(halves), (len(halves[0]),), "split"))
                out += halves
                continue
            if best := self._best(word, [w for w in typed if w != word and w not in STOP]):
                seams.append(Seam(word, best, gold(word, best), "spelling"))
                out.append(best)
                continue
            unknown.append(word)
            out.append(word)
        return Mended(query, " ".join(out), tuple(seams), tuple(unknown))
