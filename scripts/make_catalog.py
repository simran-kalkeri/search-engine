"""Write samples/products.json: a made-up shop. Brands, prices and ratings are invented. Run: python -m scripts.make_catalog"""

import json
import random
from pathlib import Path

BRANDS = [
    "Norvik",
    "Aurelle",
    "Tamsin",
    "Kestrelle",
    "Bramblewick",
    "Zentho",
    "Lumora",
    "Pinecrest",
    "Ostara",
    "Veldt",
    "Marigold",
    "Quillon",
    "Hearthly",
    "Solvane",
    "Tidewell",
    "Corvane",
    "Fennick",
    "Jubilee",
    "Rookwood",
    "Wrenfield",
]
LINES = [
    "Atlas",
    "Breeze",
    "Cedar",
    "Dune",
    "Ember",
    "Fjord",
    "Grove",
    "Halo",
    "Iris",
    "Juniper",
    "Kite",
    "Lagoon",
    "Meadow",
    "Nimbus",
    "Opal",
    "Prairie",
    "Quartz",
    "Ripple",
    "Summit",
    "Thistle",
    "Umber",
    "Vista",
    "Willow",
    "Zephyr",
]
COLORS = ["black", "white", "blue", "green", "red", "grey", "silver", "brown", "yellow", "pink", "orange", "purple", "beige", "navy"]
# type: (category, low price, high price, material choices, feature choices)
TYPES = {
    "headphones": ("audio", 1500, 24000, "leather plastic", "wireless|bluetooth|noise cancelling|foldable|40 hour battery|microphone"),
    "earbuds": ("audio", 900, 15000, "silicone plastic", "wireless|bluetooth|waterproof|noise cancelling|charging case|microphone"),
    "speaker": ("audio", 1200, 30000, "fabric aluminium", "wireless|bluetooth|waterproof|portable|deep bass|voice control"),
    "microphone": ("audio", 1800, 16000, "steel aluminium", "usb|noise filter|desk stand|studio recording"),
    "laptop": ("computers", 32000, 180000, "aluminium plastic", "16gb memory|512gb storage|backlit keyboard|touchscreen|gaming graphics|14 inch display"),
    "monitor": ("computers", 8000, 62000, "plastic aluminium", "27 inch display|curved|gaming|4k resolution|height adjustable|usb"),
    "keyboard": ("computers", 700, 14000, "plastic aluminium", "mechanical|wireless|backlit|quiet keys|bluetooth|compact"),
    "mouse": ("computers", 400, 8000, "plastic", "wireless|ergonomic|quiet clicks|gaming|rechargeable|bluetooth"),
    "webcam": ("computers", 1500, 12000, "plastic", "1080p video|microphone|privacy cover|autofocus|usb"),
    "printer": ("computers", 5000, 38000, "plastic", "colour printing|wireless|scanner|double sided|refillable ink"),
    "smartphone": ("phones", 9000, 98000, "glass aluminium", "128gb storage|fast charging|5g|triple camera|6.5 inch display|waterproof"),
    "charger": ("phones", 500, 5000, "plastic", "fast charging|usb|wireless|travel friendly|65w output"),
    "smartwatch": ("phones", 2500, 45000, "steel silicone", "heart rate sensor|sleep tracking|waterproof|bluetooth|week long battery"),
    "tablet": ("phones", 11000, 85000, "aluminium", "10 inch display|128gb storage|stylus included|lightweight|kids mode"),
    "camera": ("cameras", 18000, 160000, "metal", "mirrorless|4k video|image stabilisation|weather sealed|flip screen"),
    "tripod": ("cameras", 900, 14000, "aluminium carbon", "lightweight|foldable|quick release|phone mount|ball head"),
    "backpack": ("bags", 900, 12000, "canvas nylon leather", "laptop sleeve|waterproof|lightweight|chest strap|hidden pocket"),
    "suitcase": ("bags", 2500, 26000, "polycarbonate nylon", "spinner wheels|number lock|expandable|lightweight|cabin size"),
    "wallet": ("bags", 400, 5000, "leather canvas", "slim|card holder|coin pocket|handmade"),
    "umbrella": ("bags", 350, 3000, "nylon", "windproof|foldable|automatic opening|compact"),
    "jacket": ("clothing", 1200, 15000, "cotton wool nylon leather", "waterproof|quilted|hooded|insulated|zip pockets"),
    "sweater": ("clothing", 800, 9000, "wool cotton cashmere", "crew neck|cable knit|oversized|soft lining"),
    "shirt": ("clothing", 500, 5000, "cotton linen", "long sleeve|slim fit|wrinkle free|button down"),
    "scarf": ("clothing", 300, 4000, "wool silk cotton", "handwoven|striped|fringed|lightweight"),
    "gloves": ("clothing", 300, 4500, "leather wool", "touchscreen fingertips|insulated|windproof|soft lining"),
    "sneakers": ("shoes", 1200, 14000, "leather mesh canvas", "running|cushioned sole|breathable|lightweight|slip resistant"),
    "boots": ("shoes", 2200, 18000, "leather suede", "hiking|waterproof|ankle height|slip resistant|insulated"),
    "sandals": ("shoes", 400, 5000, "leather rubber", "adjustable strap|cushioned sole|slip resistant|beach"),
    "sunglasses": ("accessories", 500, 11000, "acetate metal", "polarised|round frame|scratch resistant|travel case"),
    "watch": ("accessories", 1500, 40000, "steel leather", "automatic movement|date window|scratch resistant|water resistant"),
    "necklace": ("accessories", 600, 22000, "silver gold", "pendant|handmade|adjustable chain|gift box"),
    "kettle": ("kitchen", 900, 9000, "steel glass", "electric|temperature control|quiet boil|automatic shutoff"),
    "toaster": ("kitchen", 1100, 9500, "steel plastic", "wide slots|defrost setting|crumb tray|four slice"),
    "blender": ("kitchen", 1500, 18000, "glass steel", "smoothie|quiet motor|pulse setting|dishwasher safe"),
    "saucepan": ("kitchen", 700, 8000, "steel copper", "nonstick|glass lid|induction|dishwasher safe"),
    "mug": ("kitchen", 200, 1800, "ceramic glass", "handmade|microwave safe|insulated|speckled glaze"),
    "bowl": ("kitchen", 200, 2600, "ceramic bamboo", "handmade|speckled glaze|microwave safe|set of four"),
    "bottle": ("kitchen", 300, 3200, "steel glass", "insulated|leakproof|keeps drinks hot|wide mouth"),
    "knife": ("kitchen", 400, 9000, "steel ceramic", "chef|balanced handle|sharpener included|dishwasher safe"),
    "lamp": ("home", 800, 12000, "brass ceramic bamboo", "dimmable|bedside|reading|warm light|touch control"),
    "chair": ("home", 2500, 32000, "wood mesh leather", "ergonomic|office|lumbar support|adjustable armrests|stackable"),
    "desk": ("home", 5000, 48000, "wood steel", "standing|height adjustable|cable tray|two drawers"),
    "cushion": ("home", 300, 2800, "cotton velvet linen", "embroidered|washable cover|soft filling|set of two"),
    "blanket": ("home", 700, 7500, "wool cotton fleece", "weighted|handwoven|machine washable|soft"),
    "curtain": ("home", 600, 6500, "linen cotton velvet", "blackout|washable|thermal lining|set of two"),
    "candle": ("home", 200, 2200, "soy beeswax", "lavender scent|vanilla scent|slow burning|gift box"),
    "bicycle": ("sports", 9000, 95000, "steel carbon aluminium", "mountain|21 gears|disc brakes|folding frame"),
    "helmet": ("sports", 900, 9000, "polycarbonate foam", "cycling|ventilated|adjustable fit|rear light"),
    "tent": ("sports", 2500, 30000, "nylon polyester", "camping|two person|waterproof|quick setup"),
    "racket": ("sports", 900, 16000, "carbon aluminium", "badminton|tennis|lightweight|carry bag"),
}


def main() -> None:
    pick, products = random.Random(7), []
    for kind, (category, low, high, materials, features) in TYPES.items():
        for _ in range(9):
            brand = pick.choice(BRANDS)
            step = 10 if high < 5000 else 50
            products.append(
                {
                    "id": str(len(products) + 1),
                    "name": f"{brand} {pick.choice(LINES)} {pick.randint(2, 98)} {kind}",
                    "brand": brand,
                    "type": kind,
                    "category": category,
                    "color": pick.choice(COLORS),
                    "material": pick.choice(materials.split()),
                    "features": pick.sample(features.split("|"), 3),
                    "price": round(low * (high / low) ** pick.random() / step) * step - 1,
                    "rating": round(pick.uniform(3.1, 4.9), 1),
                }
            )
    out = Path("samples/products.json")
    out.write_text("[\n" + ",\n".join(json.dumps(p, ensure_ascii=False) for p in products) + "\n]\n", encoding="utf-8", newline="\n")
    print(f"{len(products)} products")


if __name__ == "__main__":
    main()
