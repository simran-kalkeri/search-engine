// The same repair, filters and ranking as the Python package. tests/test_site.py checks that both give the same answers.
export const STOP = new Set("a an and are at by for from i in is it me my of on or some something that the this to want with".split(" "));
let EVERYDAY = new Set();
const isAlpha = (w) => /^[a-z]+$/.test(w), cmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0), round = (x, n) => Math.round(x * 10 ** n) / 10 ** n;

export function words(text) {
  let flat = String(text).normalize("NFKD").replace(/[^\x00-\x7f]/g, "").toLowerCase().replaceAll("'", "");
  flat = flat.replace(/(\d)[ -](gb|tb|mb|mm|cm|inch|mah|kg|ml|hz|w|g|l)\b/g, "$1$2");
  return flat.match(/\d+\.\d+[a-z]*|[a-z0-9]+/g) || [];
}
export function stem(w) {
  if (w.length < 4 || !isAlpha(w) || /(ss|us|is)$/.test(w)) return w;
  if (w.endsWith("ies") && w.length > 4) return w.slice(0, -3) + "y";
  if (/(ches|shes|sses|xes)$/.test(w)) return w.slice(0, -2);
  return w.endsWith("s") ? w.slice(0, -1) : w;
}

const ROWS = ["qwertyuiop", "asdfghjkl", "zxcvbnm"], NEAR = new Set(), near = (a, b) => { NEAR.add(a + b); NEAR.add(b + a); };
ROWS.forEach((row, r) => { for (let i = 1; i < row.length; i++) near(row[i - 1], row[i]); if (r) [...row].forEach((b, i) => { for (const a of ROWS[r - 1].slice(i, i + 2)) near(a, b); }); });
const VOWELS = new Set("aeiouy"), ENDINGS = {};
for (const [a, b] of [["f", "ph"], ["k", "ck"], ["k", "c"], ["s", "c"], ["z", "s"], ["x", "cks"], ["ie", "ei"], ["shun", "tion"], ["ee", "ea"], ["u", "oo"], ["or", "er"], ["kw", "qu"]])
  for (const [x, y] of [[a, b], [b, a]]) (ENDINGS[x.at(-1) + y.at(-1)] ??= []).push([x, y]);

function ways(old, neu, i, j) {
  const out = [], a = old[i - 1], b = neu[j - 1];
  if (i && j) {
    if (a === b) out.push([0, 1, 1]);
    else {
      out.push([(VOWELS.has(a) && VOWELS.has(b)) || NEAR.has(a + b) ? 0.7 : 1, 1, 1]);
      if (i > 1 && j > 1 && old[i - 2] === b && neu[j - 2] === a) out.push([0.6, 2, 2]);
    }
    for (const [heard, meant] of ENDINGS[a + b] || []) if (old.endsWith(heard, i) && neu.endsWith(meant, j)) out.push([0.5, heard.length, meant.length]);
  }
  if (i) out.push([i > 1 && old[i - 2] === a ? 0.5 : 0.9, 1, 0]);
  if (j) out.push([j > 1 && neu[j - 2] === b ? 0.5 : 0.8, 0, 1]);
  return out;
}
function tableOf(old, neu, limit) {
  const t = Array.from({ length: old.length + 1 }, () => new Array(neu.length + 1).fill(0)), low = [];
  for (let i = 0; i <= old.length; i++) {
    for (let j = 0; j <= neu.length; j++) if (i || j) { let best = Infinity; for (const [c, di, dj] of ways(old, neu, i, j)) best = Math.min(best, t[i - di][j - dj] + c); t[i][j] = best; }
    low.push(Math.min(...t[i]));
    if (i > 3 && Math.min(...low.slice(i - 3)) > limit) return null;
  }
  return t;
}
export function mendCost(old, neu, limit = Infinity) {
  const t = tableOf(old, neu, limit);
  return t ? round(t[old.length][neu.length] + (old[0] !== neu[0] ? 0.3 : 0), 4) : Infinity;
}
export function gold(old, neu) {
  const t = tableOf(old, neu, Infinity), marks = [];
  let i = old.length, j = neu.length;
  while (i || j) for (const [c, di, dj] of ways(old, neu, i, j)) if (Math.abs(t[i - di][j - dj] + c - t[i][j]) < 1e-9) { if (c) for (let k = j - dj; k < j; k++) marks.push(k); i -= di; j -= dj; break; }
  return marks.sort((a, b) => a - b);
}
const allowed = (w) => (w.length < 3 ? 0 : w.length === 3 ? 0.8 : w.length === 4 ? 1.1 : w.length < 8 ? 1.7 : 2.4);
const pairs = (w) => { const e = `^${w}$`, s = new Set(); for (let i = 0; i < e.length - 1; i++) s.add(e.slice(i, i + 2)); return s; };

class Repairer {
  constructor(texts) {
    this.count = new Map(); this.places = new Map(); this.spellings = new Map();
    texts.forEach((text, n) => { for (const w of new Set(words(text))) if (!STOP.has(w)) { this.count.set(w, (this.count.get(w) || 0) + 1); const s = stem(w); if (!this.places.has(s)) this.places.set(s, new Set()); this.places.get(s).add(n); } });
    for (const w of this.count.keys()) if (isAlpha(w) && w.length > 2) for (const p of pairs(w)) { if (!this.spellings.has(p)) this.spellings.set(p, []); this.spellings.get(p).push(w); }
  }
  at(w) { return this.places.get(stem(w)) || new Set(); }
  knows(w) { return this.places.has(stem(w)); }
  meet(a, b) { let n = 0; const x = this.at(a), y = this.at(b); for (const p of x) if (y.has(p)) n++; return n; }
  joins(a, b) { return this.at(a + b).size > this.meet(a, b); }
  together(w, others) {
    const known = others.filter((o) => this.knows(o)), mine = this.at(w).size;
    return mine && known.length ? known.reduce((s, o) => s + this.meet(w, o) / Math.min(mine, this.at(o).size), 0) / known.length : 0;
  }
  best(w, others) { const f = [...new Set([w, stem(w)])].map((x) => this.nearest(x, others)).filter(Boolean).sort((a, b) => a[0] - b[0] || cmp(a[1], b[1])); return f.length ? f[0][1] : null; }
  nearest(w, others) {
    const limit = allowed(w);
    if (!limit || !isAlpha(w)) return null;
    const shared = new Map();
    for (const p of pairs(w)) for (const c of this.spellings.get(p) || []) if (Math.abs(c.length - w.length) <= 3) shared.set(c, (shared.get(c) || 0) + 1);
    const like = (c) => (-2 * shared.get(c)) / (c.length + w.length + 2);
    let best = null;
    for (const c of [...shared.keys()].sort((a, b) => like(a) - like(b) || cmp(a, b)).slice(0, 60)) {
      const cost = mendCost(w, c, limit);
      if (cost > limit) continue;
      const score = round(cost - 0.06 * Math.log(1 + this.count.get(c)) - 0.5 * this.together(c, others), 6);
      if (!best || score < best[0] || (score === best[0] && c < best[1])) best = [score, c];
    }
    return best;
  }
  split(w) {
    let best = null;
    for (let i = 3; i < w.length - 2; i++) {
      const a = w.slice(0, i), b = w.slice(i);
      if (!this.knows(a) || !this.knows(b)) continue;
      const t = this.together(a, [b]);
      if (t && (!best || t > best[0] || (t === best[0] && a > best[1]))) best = [t, a, b];
    }
    return best && best.slice(1);
  }
  mend(query) {
    const typed = words(query), out = [], seams = [], unknown = [];
    for (let i = 0; i < typed.length; ) {
      const w = typed[i], after = typed[i + 1] || "", whole = w + after, pair = after && !STOP.has(w) && !STOP.has(after) && isAlpha(whole);
      if (pair && this.joins(w, after)) { seams.push({ old: `${w} ${after}`, new: whole, gold: [w.length - 1, w.length], kind: "joined" }); out.push(whole); i += 2; continue; }
      if (pair && [w, after].some((x) => !this.knows(x) && !EVERYDAY.has(stem(x)))) {
        const best = this.best(whole, []);
        if (best && mendCost(whole, best) <= 1.1) { seams.push({ old: `${w} ${after}`, new: best, gold: [...new Set([...gold(whole, best), Math.min(w.length, best.length - 1)])].sort((a, b) => a - b), kind: "joined" }); out.push(best); i += 2; continue; }
      }
      i++;
      if (STOP.has(w) || this.knows(w) || !isAlpha(w) || EVERYDAY.has(stem(w))) { out.push(w); if (!STOP.has(w) && !this.knows(w) && w.length > 1) unknown.push(w); continue; }
      const halves = this.split(w);
      if (halves) { seams.push({ old: w, new: halves.join(" "), gold: [halves[0].length], kind: "split" }); out.push(...halves); continue; }
      const best = this.best(w, typed.filter((o) => o !== w && !STOP.has(o)));
      if (best) { seams.push({ old: w, new: best, gold: gold(w, best), kind: "spelling" }); out.push(best); continue; }
      unknown.push(w); out.push(w);
    }
    return { typed: query, query: out.join(" "), seams, unknown };
  }
}

const NUMBER = String.raw`(?:rs\.? ?|₹ ?|inr ?)?(\d[\d,]*(?:\.\d+)?)(k)?(?: ?(?:rs|rupees|inr))?(?!\w|\.\d)`;
const FIELD = /(?<!\S)([a-z_]+)(<=|>=|<|>|=|:)(?:"([^"]*)"|(\S+))/gi, BETWEEN = new RegExp(String.raw`\bbetween ${NUMBER} (?:and|to) ${NUMBER}`, "gi"), LIMIT = new RegExp(String.raw`\b(under|below|less than|cheaper than|up to|over|above|more than|at least) ${NUMBER}`, "gi");
const WORDED = { under: "<", below: "<", "less than": "<", "cheaper than": "<", "up to": "<=", over: ">", above: ">", "more than": ">", "at least": ">=" };
const COMPARE = { "<": (a, b) => a < b, "<=": (a, b) => a <= b, ">": (a, b) => a > b, ">=": (a, b) => a >= b, "=": (a, b) => a === b };
const toNumber = (v) => { if (typeof v === "number") return v; const m = String(v).match(/-?\d[\d,]*(?:\.\d+)?/); return m ? Number(m[0].replaceAll(",", "")) : null; };
const amount = (d, k) => Number(d.replaceAll(",", "")) * (k ? 1000 : 1);
export function split(query, fields) {
  const filters = [], add = (field, op, value) => filters.push({ field, op, value, text: `${field} ${op === ":" || op === "is" ? "is" : op} ${value}` });
  let rest = query.replace(FIELD, (all, name, op, quoted, bare) => {
    name = name.toLowerCase(); if (name === "colour") name = "color";
    if (!fields.has(name)) return all;
    if (op === ":") add(name, quoted !== undefined ? "is" : ":", quoted ?? bare);
    else { const n = toNumber(quoted || bare); if (n === null) return all; add(name, op, n); }
    return " ";
  });
  rest = rest.replace(BETWEEN, (_, a, ak, b, bk) => { const [low, high] = [amount(a, ak), amount(b, bk)].sort((x, y) => x - y); add("price", ">=", low); add("price", "<=", high); return " "; });
  rest = rest.replace(LIMIT, (_, word, d, k) => { add("price", WORDED[word.toLowerCase()], amount(d, k)); return " "; });
  return [rest.split(/\s+/).filter(Boolean).join(" "), filters];
}
function keeps(f, p) {
  const have = p[f.field];
  if (have == null) return false;
  if (typeof f.value === "number") { const n = toNumber(have); return n !== null && COMPARE[f.op](n, f.value); }
  const texts = [have].flat().map((v) => String(v).toLowerCase()), want = f.value.toLowerCase();
  return f.op === "is" ? texts.includes(want) : texts.some((t) => t.includes(want));
}

const WEIGHTS = { name: 3, type: 3, brand: 2, color: 1.5, category: 1, material: 1.2 }, QUIET = new Set(["id", "price", "rating", "url", "image"]), K1 = 1.2, B = 0.5;
const asText = (v) => (Array.isArray(v) ? v.join(" ") : String(v));
export class Engine {
  constructor({ products, everyday }) {
    EVERYDAY = new Set(everyday);
    this.products = products; this.fields = new Set(products.flatMap(Object.keys)); this.clicks = new Map(); this.index = new Map();
    this.repairer = new Repairer(products.map((p) => Object.entries(p).filter(([k]) => !QUIET.has(k)).map(([, v]) => asText(v)).join(" ")));
    this.lengths = products.map((p, n) => {
      const w = new Map();
      for (const [k, v] of Object.entries(p)) if (!QUIET.has(k)) for (const x of words(asText(v))) if (!STOP.has(x)) w.set(stem(x), (w.get(stem(x)) || 0) + (WEIGHTS[k] || 1));
      let total = 0;
      for (const [x, weight] of w) { total += weight; if (!this.index.has(x)) this.index.set(x, new Map()); this.index.get(x).set(n, weight); }
      return total;
    });
    this.average = this.lengths.reduce((a, b) => a + b, 0) / this.lengths.length;
  }
  terms(query) { return [...new Set(words(query).filter((w) => !STOP.has(w)).map(stem))]; }
  search(query, limit = 20, repair = true) {
    const [rest, filters] = split(query, this.fields), mended = repair ? this.repairer.mend(rest) : { typed: rest, query: words(rest).join(" "), seams: [], unknown: [] };
    const terms = this.terms(mended.query), ok = (n) => filters.every((f) => keeps(f, this.products[n])), scores = new Map(), matched = new Map();
    if (terms.length) {
      for (const t of terms) {
        const places = this.index.get(t) || new Map(), rarity = Math.log(1 + (this.products.length - places.size + 0.5) / (places.size + 0.5));
        for (const [n, weight] of places) if (ok(n)) { scores.set(n, (scores.get(n) || 0) + (rarity * weight * (K1 + 1)) / (weight + K1 * (1 - B + (B * this.lengths[n]) / this.average))); matched.set(n, (matched.get(n) || 0) + 1); }
      }
      for (const [n, s] of scores) scores.set(n, s * (matched.get(n) / terms.length) ** 2);
    } else if (filters.length) this.products.forEach((_, n) => ok(n) && scores.set(n, 0));
    const clicked = this.clicks.get(terms.join(" ")) || new Map(), everyone = [...clicked.values()].reduce((a, b) => a + b, 0);
    for (const [n, c] of clicked) if (scores.has(n)) scores.set(n, scores.get(n) * (1 + (0.5 * c) / (everyone + 5)));
    const order = [...scores.keys()].sort((a, b) => round(scores.get(b), 9) - round(scores.get(a), 9) || (toNumber(this.products[b].rating) || 0) - (toNumber(this.products[a].rating) || 0) || a - b);
    return { mended, filters, total: order.length, hits: order.slice(0, limit).map((n) => ({ product: this.products[n], n, score: scores.get(n), clicks: clicked.get(n) || 0 })) };
  }
  click(query, n) {
    const key = this.terms(this.repairer.mend(split(query, this.fields)[0]).query).join(" ");
    if (!this.clicks.has(key)) this.clicks.set(key, new Map());
    this.clicks.get(key).set(n, (this.clicks.get(key).get(n) || 0) + 1);
  }
}
