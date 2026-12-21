"""python -m kintsugi "blak bootz under 5000" [--data products.json]"""

import argparse
import json
from dataclasses import asdict

from .catalog import SAMPLE
from .engine import Engine


def main() -> None:
    parser = argparse.ArgumentParser(prog="kintsugi", description="Search a shop. Broken queries welcome.")
    parser.add_argument("query", nargs="+")
    parser.add_argument("--data", default=str(SAMPLE), help="a JSON or CSV file of products")
    parser.add_argument("--limit", type=int, default=5)
    parser.add_argument("--as-typed", action="store_true", help="do not repair the query")
    parser.add_argument("--json", action="store_true")
    args = parser.parse_args()
    answer = Engine(args.data).search(" ".join(args.query), args.limit, not args.as_typed)
    if args.json:
        print(json.dumps({**asdict(answer), "filters": [str(f) for f in answer.filters]}, indent=2, ensure_ascii=False))
        return
    for seam in answer.mended.seams:
        print(f"  mended: {seam.old} -> {seam.new}")
    for word in answer.mended.unknown:
        print(f"  not in this shop: {word}")
    for rule in answer.filters:
        print(f"  only: {rule}")
    print(f"{answer.total} found")
    for hit in answer.hits:
        p = hit.product
        print(f"  {p['name']}  {p.get('color', '')}  {p.get('price', '')}")


if __name__ == "__main__":
    main()
