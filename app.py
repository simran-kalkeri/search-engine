"""Start the shop search on this computer: python app.py [products.json or products.csv]"""

import os
import sys

from kintsugi.web import create_app

if __name__ == "__main__":
    if len(sys.argv) > 1:
        os.environ["KINTSUGI_DATA"] = sys.argv[1]
    create_app().run(host="127.0.0.1", port=int(os.getenv("PORT", "5000")))
