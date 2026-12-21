// Reads queries on stdin, answers with what the browser engine does.
import { readFileSync } from "node:fs";
import { Engine } from "../site/assets/engine.js";
const engine = new Engine(JSON.parse(readFileSync(new URL("../site/assets/shop.json", import.meta.url), "utf8")));
const { queries, clicks } = JSON.parse(readFileSync(0, "utf8"));
for (const [query, n] of clicks) engine.click(query, n);
const say = (query) => { const a = engine.search(query, 10); return [a.mended.query, a.mended.seams.map((s) => [s.old, s.new, s.gold, s.kind]), a.mended.unknown, a.filters.map((f) => f.text), a.total, a.hits.map((h) => h.product.id)]; };
console.log(JSON.stringify(queries.map(say)));
