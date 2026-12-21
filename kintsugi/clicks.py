"""Real clicks, kept in SQLite. One click per visitor, query and product, so nobody can push a product up alone."""

from __future__ import annotations

import sqlite3
import threading
from pathlib import Path


class Clicks:
    def __init__(self, path: str | Path = ":memory:") -> None:
        self.lock = threading.Lock()
        self.db = sqlite3.connect(path, check_same_thread=False)
        self.db.execute("CREATE TABLE IF NOT EXISTS clicks (query TEXT, product TEXT, session TEXT, UNIQUE(query, product, session))")
        self.db.execute("CREATE INDEX IF NOT EXISTS by_session ON clicks(session)")

    def add(self, query: str, product: str, session: str) -> None:
        with self.lock, self.db:
            self.db.execute("INSERT OR IGNORE INTO clicks VALUES (?, ?, ?)", (query, product, session))

    def counts(self, query: str) -> dict[str, int]:
        with self.lock:
            return dict(self.db.execute("SELECT product, COUNT(*) FROM clicks WHERE query = ? GROUP BY product", (query,)))

    def together(self, product: str, limit: int) -> list[str]:
        sql = """SELECT b.product FROM clicks a JOIN clicks b ON a.session = b.session AND a.product <> b.product
                 WHERE a.product = ? GROUP BY b.product ORDER BY COUNT(DISTINCT b.session) DESC, b.product LIMIT ?"""
        with self.lock:
            return [row[0] for row in self.db.execute(sql, (product, limit))]
