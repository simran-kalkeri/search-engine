"""Read the exact parts of a query: brand:norvik, color:"navy", price<5000, under 5000, between 1000 and 2000."""

from __future__ import annotations

import operator
import re
from collections.abc import Callable
from dataclasses import dataclass
from typing import Any

_COMPARE: dict[str, Callable[[float, float], bool]] = {"<": operator.lt, "<=": operator.le, ">": operator.gt, ">=": operator.ge, "=": operator.eq}
_NUMBER = r"(?:rs\.? ?|₹ ?|inr ?)?(\d[\d,]*(?:\.\d+)?)(k)?(?: ?(?:rs|rupees|inr))?(?!\w|\.\d)"
_FIELD = re.compile(r"""(?<!\S)([a-z_]+)(<=|>=|<|>|=|:)(?:"([^"]*)"|(\S+))""", re.I)
_BETWEEN = re.compile(rf"\bbetween {_NUMBER} (?:and|to) {_NUMBER}", re.I)
_LIMIT = re.compile(rf"\b(under|below|less than|cheaper than|up to|over|above|more than|at least) {_NUMBER}", re.I)
_WORDED = {"under": "<", "below": "<", "less than": "<", "cheaper than": "<", "up to": "<=", "over": ">", "above": ">", "more than": ">", "at least": ">="}


@dataclass(frozen=True)
class Filter:
    field: str
    op: str
    value: str | float

    def keeps(self, product: dict[str, Any]) -> bool:
        have = product.get(self.field)
        if have is None:
            return False
        if self.op in _COMPARE and isinstance(self.value, float):
            number = to_number(have)
            return number is not None and _COMPARE[self.op](number, self.value)
        texts = [str(v).lower() for v in (have if isinstance(have, list) else [have])]
        want = str(self.value).lower()
        return want in texts if self.op == "is" else any(want in t for t in texts)

    def __str__(self) -> str:
        value = f"{self.value:.10g}" if isinstance(self.value, float) else self.value
        return f"{self.field} {'is' if self.op in {':', 'is'} else self.op} {value}"


def to_number(value: Any) -> float | None:
    if isinstance(value, (int, float)):
        return float(value)
    found = re.search(r"-?\d[\d,]*(?:\.\d+)?", str(value))
    return float(found.group().replace(",", "")) if found else None


def _amount(digits: str, thousand: str | None) -> float:
    return float(digits.replace(",", "")) * (1000 if thousand else 1)


def split(query: str, fields: set[str]) -> tuple[str, list[Filter]]:
    """Take the filters out of a query and give back the words that are left."""
    filters: list[Filter] = []

    def field(m: re.Match[str]) -> str:
        name, op, quoted, bare = m[1].lower(), m[2], m[3], m[4]
        name = "color" if name == "colour" else name
        if name not in fields:
            return m[0]
        if op == ":":
            filters.append(Filter(name, "is" if quoted is not None else ":", quoted if quoted is not None else bare))
        elif (number := to_number(quoted or bare)) is not None:
            filters.append(Filter(name, op, number))
        else:
            return m[0]
        return " "

    def between(m: re.Match[str]) -> str:
        low, high = sorted((_amount(m[1], m[2]), _amount(m[3], m[4])))
        filters.extend([Filter("price", ">=", low), Filter("price", "<=", high)])
        return " "

    def limit(m: re.Match[str]) -> str:
        filters.append(Filter("price", _WORDED[m[1].lower()], _amount(m[2], m[3])))
        return " "

    rest = _FIELD.sub(field, query)
    if "price" in fields:
        rest = _LIMIT.sub(limit, _BETWEEN.sub(between, rest))
    return " ".join(rest.split()), filters
