"""Words: how text is cut up, and when two words count as the same one."""

from __future__ import annotations

import re
import unicodedata

STOP = frozenset(["a", "an", "and", "are", "at", "by", "for", "from", "i", "in", "is", "it", "me", "my", "of", "on", "or", "some", "something", "that", "the", "this", "to", "want", "with"])
_UNITS = r"(gb|tb|mb|mm|cm|inch|mah|kg|ml|hz|w|g|l)"


def words(text: str) -> list[str]:
    """Lower case, no accents, "16 GB" written as one word. Decimals stay whole."""
    flat = unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode().lower().replace("'", "")
    flat = re.sub(rf"(\d)[ -]{_UNITS}\b", r"\1\2", flat)
    return re.findall(r"\d+\.\d+[a-z]*|[a-z0-9]+", flat)


def stem(word: str) -> str:
    """Drop a plural ending, nothing cleverer."""
    if len(word) < 4 or not word.isalpha() or word.endswith(("ss", "us", "is")):
        return word
    if word.endswith("ies") and len(word) > 4:
        return word[:-3] + "y"
    if word.endswith(("ches", "shes", "sses", "xes")):
        return word[:-2]
    return word[:-1] if word.endswith("s") else word
