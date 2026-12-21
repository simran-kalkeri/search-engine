"""The shop search page. Run: python app.py"""

from __future__ import annotations

import os
import uuid
from dataclasses import asdict
from typing import Any

from flask import Flask, Response, jsonify, make_response, render_template, request

from .catalog import SAMPLE
from .clicks import Clicks
from .engine import Engine

PAGE = 12


def create_app(engine: Engine | None = None) -> Flask:
    app = Flask(__name__)
    shop = engine or Engine(os.getenv("KINTSUGI_DATA", str(SAMPLE)), Clicks(os.getenv("KINTSUGI_CLICKS", "clicks.db")))

    @app.get("/")
    def home() -> Response:
        page = make_response(render_template("index.html", count=len(shop.products)))
        if "visitor" not in request.cookies:
            page.set_cookie("visitor", uuid.uuid4().hex, httponly=True, samesite="Lax", max_age=60 * 60 * 24 * 30)
        return page

    @app.get("/api/search")
    def search() -> Any:
        page = max(1, request.args.get("page", 1, type=int))
        answer = shop.search(request.args.get("q", "")[:200], PAGE, request.args.get("repair") != "0", (page - 1) * PAGE)
        return jsonify(
            {
                "query": answer.mended.query,
                "seams": [asdict(s) for s in answer.mended.seams],
                "unknown": answer.mended.unknown,
                "filters": [str(f) for f in answer.filters],
                "total": answer.total,
                "page": page,
                "pages": -(-answer.total // PAGE),
                "hits": [{"product": h.product, "matched": h.matched, "clicks": h.clicks} for h in answer.hits],
            }
        )

    @app.get("/api/suggest")
    def suggest() -> Any:
        return jsonify(shop.suggest(request.args.get("q", "")[:200]))

    @app.get("/api/product/<product_id>")
    def product(product_id: str) -> Any:
        if product_id not in shop.by_id:
            return jsonify({"error": "No such product."}), 404
        return jsonify({"product": shop.products[shop.by_id[product_id]], "similar": shop.similar(product_id), "also_opened": shop.also_opened(product_id)})

    @app.post("/api/click")
    def click() -> Any:
        body = request.get_json(silent=True)
        body = body if isinstance(body, dict) else {}
        visitor = request.cookies.get("visitor")
        if not visitor or str(body.get("product")) not in shop.by_id:
            return jsonify({"error": "A visitor and a known product are needed."}), 400
        shop.click(str(body.get("query", ""))[:200], str(body["product"]), visitor)
        return "", 204

    return app
