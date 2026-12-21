"""How well do broken queries get mended, and are the right products on top? Run: python bench.py [--save]

Every query is a product type from the sample shop plus one of its own words ("wool scarf").
The right answers are the products that really have both. The slips are made by the code
below with a seed that was not used while building the engine, and by hand in SEEN and UNSEEN.
"""

from __future__ import annotations

import argparse
import json
import random
import time
from pathlib import Path
from typing import Any

from kintsugi import Engine
from kintsugi.everyday import EVERYDAY
from kintsugi.text import stem, words

KEYS = {
    "q": "wa",
    "w": "qes",
    "e": "wrd",
    "r": "etf",
    "t": "ryg",
    "y": "tuh",
    "u": "yij",
    "i": "uok",
    "o": "ipl",
    "p": "ol",
    "a": "sqz",
    "s": "adwx",
    "d": "sfec",
    "f": "dgrv",
    "g": "fhtb",
    "h": "gjyn",
    "j": "hkum",
    "k": "jli",
    "l": "ko",
    "z": "xa",
    "x": "zcs",
    "c": "xvd",
    "v": "cbf",
    "b": "vng",
    "n": "bmh",
    "m": "nk",
}
# as typed > as meant. SEEN was looked at while the engine was being built. UNSEEN was written after it was finished.
SEEN = [
    tuple(" ".join(part.split()) for part in pair.split(">"))
    for pair in """
headfones > headphones | earbudz > earbuds | speekers > speaker | micraphone > microphone | labtop > laptop | moniter > monitor | key bord > keyboard
| mowse > mouse | webcamm > webcam | prynter > printer | smart fone > smartphone | chargr > charger | smart wach > smartwatch | tablit > tablet |
camra > camera | trypod > tripod | bakpack > backpack | sutecase > suitcase | walet > wallet | umberella > umbrella | jaket > jacket | swetter >
sweater | shrit > shirt | scarfe > scarf | glovs > gloves | sneekers > sneakers | bootes > boots | sandels > sandals | sunglases > sunglasses | wacth
> watch | neckless > necklace | kettel > kettle | toster > toaster | blendar > blender | sause pan > saucepan | mugg > mug | bowel > bowl | botle >
bottle | nife > knife | lampp > lamp | chiar > chair | desck > desk | cushon > cushion | blankit > blanket | curtens > curtain | candel > candle |
bycicle > bicycle | helmit > helmet | tennt > tent | rackit > racket
""".split("|")
]
UNSEEN = [
    tuple(" ".join(part.split()) for part in pair.split(">"))
    for pair in """
hedphones speker>headphones speaker | ear buds>earbuds | mikrophone>microphone | lap top>laptop | moniterr>monitor | keybored>keyboard | mous
wirelss>mouse wireless | web cam>webcam | printr>printer | smartfone>smartphone | fast chargin>fast charging | smart whatch>smartwatch | tabelt>tablet
| cammera>camera | tripodd>tripod | back pack>backpack | suit case>suitcase | wallit lethr>wallet leather | umbrela windprof>umbrella windproof |
jackit wolen>jacket wool | swaeter>sweater | cotten shirt>cotton shirt | silc scarf>silk scarf | glowes>gloves | sneakrs>sneakers | hikeing
boots>hiking boots | sandles>sandals | sun glasses>sunglasses | stainles watch>stainless watch | neclace gould>necklace gold | ketle>kettle |
towster>toaster | blendr>blender | sospan>saucepan | seramic mug>ceramic mug | bambo bowl>bamboo bowl | insulatd botel>insulated bottle | cheff
knif>chef knife | dimable lamp>dimmable lamp | ofice chare>office chair | standng dezk>standing desk | velvit cusion>velvet cushion | wieghted
blanket>weighted blanket | blakout curtin>blackout curtain | lavendar candle>lavender candle | foldng bicicle>folding bicycle | cycleing
helmat>cycling helmet | campng tent>camping tent | badmintin raket>badminton racket | purpel lampp>purple lamp
""".split("|")
]
NOT_SOLD = [
    "wallpaper",
    "trampoline",
    "toothpaste",
    "chandelier",
    "typewriter",
    "wheelbarrow",
    "binoculars",
    "telescope",
    "microscope",
    "calculator",
    "crayon",
    "sunflower",
    "doormat",
    "hairdryer",
    "dishwasher",
    "ukulele",
    "kayak",
    "snowboard",
    "hammock",
    "incense",
    "sculpture",
    "jukebox",
    "parasol",
    "lawnmower",
    "mop",
    "corkscrew",
    "spatula",
    "whisk",
    "ladle",
    "colander",
    "pram",
    "kennel",
    "anvil",
    "chisel",
    "spanner",
    "poncho",
    "tiara",
    "monocle",
    "cufflinks",
    "pocketknife",
]


def slip(word: str, pick: random.Random) -> str:
    """One ordinary typing mistake, never on the first letter."""
    at = pick.randrange(1, len(word))
    kind = pick.choice(["drop", "double", "swap", "near", "extra"])
    if kind == "drop":
        return word[:at] + word[at + 1 :]
    if kind == "double":
        return word[:at] + word[at] + word[at:]
    if kind == "swap" and at + 1 < len(word) and word[at] != word[at + 1]:
        return word[:at] + word[at + 1] + word[at] + word[at + 2 :]
    if kind == "extra":
        return word[:at] + pick.choice(KEYS[word[at]]) + word[at:]
    return word[:at] + pick.choice(KEYS[word[at]]) + word[at + 1 :]


def queries(products: list[dict[str, Any]], seed: int) -> list[dict[str, Any]]:
    pick, out = random.Random(seed), []
    for kind in dict.fromkeys(p["type"] for p in products):
        mine = [p for p in products if p["type"] == kind]
        for field in ("color", "material", "brand", "features"):
            product = pick.choice(mine)
            value = pick.choice(product["features"]) if field == "features" else product[field].lower()
            clean = f"{value} {kind}"
            right = [p["id"] for p in mine if value in (p["features"] if field == "features" else p[field].lower())]
            broken = " ".join(slip(w, pick) if w.isalpha() and len(w) > 3 else w for w in clean.split())
            out.append({"clean": clean, "broken": broken, "right": right})
    return out


def grade(found: list[str], right: list[str]) -> tuple[int, float]:
    """Is the first product right, and how many of the right ones are in the first five?"""
    return int(bool(found) and found[0] in right), len(set(found[:5]) & set(right)) / min(5, len(right))


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--seed", type=int, default=2026)
    parser.add_argument("--save", action="store_true")
    args = parser.parse_args()
    engine = Engine()
    asked = queries(engine.products, args.seed)
    same = lambda a, b: [stem(w) for w in words(a)] == [stem(w) for w in words(b)]  # noqa: E731
    report: dict[str, Any] = {"products": len(engine.products), "seed": args.seed, "queries": len(asked)}
    for kind, repair in (("clean", True), ("broken", True), ("broken", False)):
        grades = [grade([h.product["id"] for h in engine.search(q[kind], 5, repair).hits], q["right"]) for q in asked]
        report[f"{kind}{'' if repair else ', repair off'}"] = {"first_right": sum(g[0] for g in grades), "found_in_top_5": round(sum(g[1] for g in grades) / len(grades), 3)}
    report["mended_exactly"] = sum(same(engine.repairer.mend(q["broken"]).query, q["clean"]) for q in asked)
    report["clean_left_alone"] = sum(not engine.repairer.mend(q["clean"]).seams for q in asked)
    for name, slips in (("seen", SEEN), ("unseen", UNSEEN)):
        missed = [(a, engine.repairer.mend(a).query) for a, b in slips if not same(engine.repairer.mend(a).query, b)]
        report[f"by_hand_{name}"] = {"total": len(slips), "mended": len(slips) - len(missed), "missed": missed}
    strangers = [w for w in NOT_SOLD if stem(w) not in EVERYDAY]
    bent = [(w, engine.repairer.mend(w).query) for w in strangers if engine.repairer.mend(w).seams]
    report["things_not_sold"] = {"total": len(strangers), "left_alone": len(strangers) - len(bent), "bent": bent}
    times = []
    for q in asked:
        t = time.perf_counter()
        engine.search(q["broken"])
        times.append(time.perf_counter() - t)
    report["median_ms"] = round(sorted(times)[len(times) // 2] * 1000, 1)
    print(json.dumps(report, indent=2))
    if args.save:
        Path("results").mkdir(exist_ok=True)
        Path("results/bench.json").write_text(json.dumps(report, indent=1) + "\n", encoding="utf-8")
        rows = []
        for q in asked:
            row = [q["broken"], engine.repairer.mend(q["broken"]).query]
            for repair in (True, False):
                hits = engine.search(q["broken"], 1, repair).hits
                name = f"{hits[0].product['name']}, {hits[0].product['color']}" if hits else ""
                row += [name, int(bool(hits) and hits[0].product["id"] in q["right"])]
            rows.append(row)
        site = {"products": engine.products, "everyday": sorted(EVERYDAY), "bench": rows}
        Path("site/assets/shop.json").write_text(json.dumps(site, separators=(",", ":"), ensure_ascii=False) + "\n", encoding="utf-8", newline="\n")


if __name__ == "__main__":
    main()
