import json

import pytest

from kintsugi import Engine
from kintsugi.catalog import load
from kintsugi.clicks import Clicks
from kintsugi.filters import split
from kintsugi.repair import gold, mend_cost
from kintsugi.text import stem, words
from kintsugi.web import create_app


@pytest.fixture(scope="module")
def shop():
    return Engine()


@pytest.mark.parametrize(
    ("typed", "meant"),
    [
        ("headfones", "headphones"),
        ("blak bootz", "black boots"),
        ("key bord", "keyboard"),
        ("head phones", "headphones"),
        ("wirelessmouse", "wireless mouse"),
        ("sweter wool", "sweater wool"),
        ("curtens", "curtain"),
    ],
)
def test_broken_queries_are_mended(shop, typed, meant):
    assert shop.repairer.mend(typed).query == meant


@pytest.mark.parametrize("query", ["noise cancelling headphones", "sofa", "guitar", "red lamps", "4k 128gb", "x", "", "!!!"])
def test_sound_queries_are_left_alone(shop, query):
    assert not shop.repairer.mend(query).seams


def test_unknown_words_are_named(shop):
    assert shop.search("sofa").mended.unknown == ("sofa",) and shop.search("sofa").total == 0


def test_the_same_letters_are_not_the_same_word():
    assert mend_cost("lamp", "palm") > 1.5


def test_gold_marks_only_the_mended_letters():
    assert [c for i, c in enumerate("bluetooth") if i in gold("blutooth", "bluetooth")] == ["e"]
    assert gold("lamp", "lamp") == ()


def test_right_products_come_first(shop):
    top = shop.search("wool scarf", 3).hits[0].product
    assert top["type"] == "scarf" and top["material"] == "wool"


def test_repair_can_be_turned_off(shop):
    assert shop.search("headfones", repair=False).total == 0


def test_filters():
    fields = {"brand", "price", "color", "rating"}
    rest, rules = split('red mug brand:norvik price<=5,000 colour:"navy" rating>=4.5', fields)
    assert rest == "red mug" and [str(r) for r in rules] == ["brand is norvik", "price <= 5000", "color is navy", "rating >= 4.5"]
    assert [str(r) for r in split("mug between 2k and 1000", fields)[1]] == ["price >= 1000", "price <= 2000"]
    assert split("size:9 boots", fields) == ("size:9 boots", [])


def test_filters_hold(shop):
    answer = shop.search("lamp under 3000", 50)
    assert answer.hits and all(h.product["price"] < 3000 for h in answer.hits)
    assert shop.search("price<1000").total == sum(p["price"] < 1000 for p in shop.products)


def test_pages_do_not_repeat(shop):
    ids = [h.product["id"] for page in range(3) for h in shop.search("wireless", 5, offset=page * 5).hits]
    assert len(set(ids)) == 15


def test_clicks_lift_a_product_and_count_once_per_visitor():
    shop = Engine(clicks=Clicks())
    first, second = (h.product["id"] for h in shop.search("mug", 2).hits)
    for _ in range(50):
        shop.click("mug", second, "one eager visitor")
    assert first != second and shop.clicks.counts("mug") == {second: 1}
    for n in range(20):
        shop.click("mugg", second, f"visitor {n}")  # the mended query counts too
    assert shop.search("mug", 1).hits[0].product["id"] == second


def test_also_opened_needs_real_visits():
    shop = Engine(clicks=Clicks())
    assert shop.also_opened("1") == []
    shop.click("mug", "1", "a")
    shop.click("lamp", "2", "a")
    assert [p["id"] for p in shop.also_opened("1")] == ["2"]


def test_similar_is_the_same_kind_of_thing(shop):
    mug = next(p for p in shop.products if p["type"] == "mug")
    assert shop.similar(mug["id"], 1)[0]["type"] == "mug"


def test_other_column_names(tmp_path):
    (tmp_path / "shop.json").write_text(json.dumps([{"Brand": "Acme", "Type": "Quilted Jacket", "Model Number": "Q7", "Colour": "Blue", "Price": "1,499"}]), encoding="utf-8")
    (tmp_path / "shop.csv").write_text("Title,Price\nBlue café mug,250\n", encoding="utf-8")
    product = load(tmp_path / "shop.json")[0]
    assert product["name"] == "Acme Q7 Blue Quilted Jacket" and product["color"] == "Blue"
    assert Engine(tmp_path / "shop.json").search("quiltd jaket under 1500").total == 1
    assert Engine(tmp_path / "shop.csv").search("cafe").total == 1


def test_untidy_files(tmp_path):
    rows = [{"id": 2, "name": "mug x", "rating": "good"}, {"name": "mug b", "rating": "4.5/5"}, {"name": "mug c"}, {"colour": "red"}]
    (tmp_path / "shop.json").write_text(json.dumps(rows), encoding="utf-8")
    shop = Engine(tmp_path / "shop.json")
    assert [p["id"] for p in shop.products] == ["2", "1", "3", "4"]
    assert [h.product["name"] for h in shop.search("mug").hits] == ["mug b", "mug x", "mug c"]
    assert Engine([]).search("mug").total == 0
    (tmp_path / "twice.json").write_text('[{"id": 1}, {"id": 1}]', encoding="utf-8")
    with pytest.raises(ValueError, match="same id"):
        load(tmp_path / "twice.json")


def test_rupees_after_the_number():
    assert [(split(q, {"price"})[0], str(split(q, {"price"})[1][0])) for q in ("laptop under 40000 rs", "mug under 1.5k.", "mug below 900 rupees")] == [
        ("laptop", "price < 40000"),
        ("mug .", "price < 1500"),
        ("mug", "price < 900"),
    ]


def test_words():
    assert words("16 GB Café-au-lait 6.5 inch") == ["16gb", "cafe", "au", "lait", "6.5inch"]
    assert [stem(w) for w in ("glasses", "watches", "batteries", "glass", "mugs")] == ["glass", "watch", "battery", "glass", "mug"]


def test_web():
    web = create_app(Engine(clicks=Clicks())).test_client()
    assert web.post("/api/click", json={"query": "mug", "product": "1"}).status_code == 400  # no visitor yet
    assert web.get("/").status_code == 200
    found = web.get("/api/search?q=headfones").get_json()
    assert found["query"] == "headphones" and found["seams"][0]["gold"] == [4, 5] and found["total"] >= 9
    assert web.get("/api/search?q=mug&page=-3").get_json()["page"] == 1
    assert web.post("/api/click", json={"query": "mug", "product": found["hits"][0]["product"]["id"]}).status_code == 204
    assert web.post("/api/click", data="[]", content_type="application/json").status_code == 400
    assert web.get("/api/product/nope").status_code == 404
    assert web.get("/api/product/1").get_json()["product"]["id"] == "1"
    assert "headphones" in web.get("/api/suggest?q=headp").get_json()
