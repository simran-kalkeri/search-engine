import { Engine } from "./engine.js?v=9";

const $ = (s) => document.querySelector(s);
const make = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const COLORS = { black: "#2b2422", white: "#fffdf7", blue: "#2f62c4", green: "#3f9b57", red: "#d5342a", grey: "#8d8984", silver: "#c6c8cc", brown: "#7c4a2b", yellow: "#f3cf2e", pink: "#f08fb0", orange: "#f0782a", purple: "#8450b8", beige: "#dcc8a2", navy: "#22315f" };
const still = matchMedia("(prefers-reduced-motion: reduce)").matches, small = () => innerWidth <= 820, dark = () => document.documentElement.dataset.theme === "dark";
const rupees = (n) => `₹${n.toLocaleString("en-IN")}`;
const shop = await (await fetch("assets/shop.json?v=3")).json(), engine = new Engine(shop);

// a query as words of [letter, is it gold]
const plain = (text) => text.toLowerCase().split(/\s+/).filter(Boolean).map((w) => [...w].map((c) => [c, 0]));
function letters(mended) {
  const out = []; let left = mended.query;
  for (const s of mended.seams) {
    const at = ` ${left} `.indexOf(` ${s.new} `); if (at < 0) continue;
    out.push(...plain(left.slice(0, at))); let n = 0;
    for (const w of s.new.split(" ")) { out.push([...w].map((c, k) => [c, s.gold.includes(n + k) ? 1 : 0])); n += w.length + 1; }
    left = left.slice(at + s.new.length).trim();
  }
  return [...out, ...plain(left)];
}

// ---- the bowl
const PICKS = ["headfones", "wirelessmouse", "lether jaket", "pink mugg under 900", "sofa"];
const row = $("#hits");
let goal = 0, pot = null, latest = null, pressed = false;
const lookAtPot = () => { if (small()) $("#pot").scrollIntoView({ block: "center", behavior: still ? "auto" : "smooth" }); };
function search(text) {
  const query = text.trim(); if (!query) { $("#q").focus(); return; }
  $("#q").value = query; const a = engine.search(query, 9999), m = a.mended, after = letters(m);
  latest = { before: plain(m.typed || query), after: after.length ? after : plain(query), broken: m.seams.length > 0, lost: m.unknown.length > 0 };
  const said = [...m.seams.map((s) => `“${s.old}” became “${s.new}”.`), ...m.unknown.map((w) => `Nothing in this shop is called “${w}”, so that piece stays missing.`)];
  if (!said.length) said.push("Nothing to mend.");
  for (const f of a.filters) said.push(`${f.field[0].toUpperCase()}${f.field.slice(1)} ${{ "<": "under", "<=": "up to", ">": "over", ">=": "from" }[f.op] || "is"} ${f.field === "price" ? rupees(f.value) : f.value}.`);
  said.push(`${a.total} found.`); $("#note").textContent = said.join(" ");
  $("#hits").replaceChildren(...a.hits.map(({ product: p }, i) => {
    const li = make("li"), box = make("div"); li.style.setProperty("--c", COLORS[p.color]); li.style.animationDelay = `${(m.seams.length ? 1.9 : 0.1) + Math.min(i, 5) * 0.09}s`;
    box.append(make("b", "", p.name), make("span", "", `${p.color}, ${p.material}, ${rupees(p.price)}`)); li.append(box); return li;
  }));
  row.scrollTo({ left: 0, behavior: "instant" }); goal = 0; arrows(); pressed = true; pot?.show(latest);
}
// all the results sit in one row; the buttons move it by a screenful
function arrows() { $("#left").hidden = $("#right").hidden = row.children.length <= parseFloat(getComputedStyle(row).getPropertyValue("--show")); const end = row.scrollWidth - row.clientWidth; $("#left").disabled = row.scrollLeft < 2; $("#right").disabled = row.scrollLeft > end - 2; }
const slide = (way) => { const step = row.children[1].offsetLeft - row.children[0].offsetLeft; goal = Math.min(row.scrollWidth - row.clientWidth, Math.max(0, goal + way * step * Math.max(1, Math.floor((row.clientWidth + 14) / step)))); row.scrollTo({ left: goal, behavior: still ? "auto" : "smooth" }); };
$("#left").onclick = () => slide(-1); $("#right").onclick = () => slide(1); row.addEventListener("scroll", arrows, { passive: true }); row.addEventListener("scrollend", () => { goal = row.scrollLeft; }); addEventListener("resize", arrows);
$("#ask").onsubmit = (e) => { e.preventDefault(); search($("#q").value); if (small()) { $("#q").blur(); lookAtPot(); } };
$("#picks").append(...PICKS.map((p) => { const b = make("button", "", p); b.type = "button"; b.onclick = () => { search(p); lookAtPot(); }; return b; }));
{ // at first the bowl is spotless and nothing has been mended
  const typed = $("#q").value, plainly = engine.search(typed, 0, false).total;
  latest = { before: plain(typed), after: plain(typed), broken: true, lost: false, rest: true }; $("#note").textContent = `As typed, “${typed}” finds ${plainly || "nothing"}. Press the bowl to break it.`;
}

// ---- plates
{
  const BROKEN = [["headfones", "Spelled by ear"], ["sunglases", "A letter dropped"], ["key bord", "One word typed as two"], ["umbrlela", "Fingers in the wrong order"], ["wirelessmouse", "Two words run together"], ["guitar", "Not sold here"]];
  let seed = 5; const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const svg = (tag, at = {}) => { const e = document.createElementNS("http://www.w3.org/2000/svg", tag); for (const k in at) e.setAttribute(k, at[k]); return e; };
  const points = (list) => list.map((p) => p.map((x) => x.toFixed(1)).join()).join(" ");
  const writing = (words) => {
    const text = svg("text"), size = Math.min(72, 465 / Math.max(...words.map((w) => w.length))); text.style.fontSize = `${size}px`;
    words.forEach((w, n) => { const line = svg("tspan", { x: 200, y: 200 + size * 0.34 + (n - (words.length - 1) / 2) * size * 1.05 }); for (const [c, g] of w) { const t = svg("tspan", g ? { class: "g" } : {}); t.textContent = c; line.append(t); } text.append(line); });
    return text;
  };
  BROKEN.forEach(([typed, why], n) => {
    const li = make("li"), button = make("button"), art = svg("svg", { viewBox: "0 0 400 400", "aria-hidden": "true" }), defs = svg("defs"), say = make("p"), PIECES = 5;
    const cx = 200 + (rand() - 0.5) * 90, cy = 200 + (n % 2 ? 1 : -1) * (62 + rand() * 18), start = rand() * 6, mended = engine.repairer.mend(typed), pieces = [];
    const cracks = Array.from({ length: PIECES }, (_, i) => {
      const a = start + ((i + (rand() - 0.5) * 0.4) / PIECES) * Math.PI * 2, line = [[cx, cy]];
      for (let k = 1; k <= 6; k++) { const r = k * 62, bend = k < 6 ? (rand() - 0.5) * 34 : 0; line.push([cx + Math.cos(a) * r - Math.sin(a) * bend, cy + Math.sin(a) * r + Math.cos(a) * bend]); }
      return { a, line };
    });
    cracks.forEach((c, i) => {
      const next = cracks[(i + 1) % PIECES], to = next.a + (i === PIECES - 1 ? Math.PI * 2 : 0), rim = [0.33, 0.66].map((t) => { const a = c.a + (to - c.a) * t; return [cx + Math.cos(a) * 480, cy + Math.sin(a) * 480]; });
      const clip = svg("clipPath", { id: `c${n}-${i}` }), g = svg("g", { class: "piece" }), cut = svg("g", { "clip-path": `url(#c${n}-${i})` }), middle = (c.a + to) / 2, away = 10 + rand() * 12;
      clip.append(svg("polygon", { points: points([...c.line, ...rim, ...next.line.slice().reverse()]) })); defs.append(clip);
      g.style.setProperty("--x", `${Math.cos(middle) * away}px`); g.style.setProperty("--y", `${Math.sin(middle) * away}px`); g.style.setProperty("--r", `${(rand() - 0.5) * 9}deg`);
      cut.append(svg("circle", { cx: 200, cy: 200, r: 172, fill: "#fdf9f0" }), svg("circle", { cx: 200, cy: 200, r: 158, fill: "none", stroke: ["#c8321d", "#2f7d63", "#2a120d"][n % 3], "stroke-width": 7 }), writing(plain(typed)));
      g.append(cut); art.append(g); pieces.push(cut);
    });
    const whole = svg("clipPath", { id: `p${n}` }), seams = svg("g", { "clip-path": `url(#p${n})` }); whole.append(svg("circle", { cx: 200, cy: 200, r: 173 })); defs.append(whole);
    cracks.forEach((c) => seams.append(svg("polyline", { class: "seam", pathLength: 1, points: points(c.line) }))); art.append(defs, seams);
    const tell = (bold, text) => say.replaceChildren(make("b", "", bold), document.createTextNode(text)); tell(why, `“${typed}”`);
    button.append(art); button.setAttribute("aria-label", `Mend “${typed}”`);
    button.onclick = () => {
      if (!mended.seams.length) { tell("Left alone", "It would rather say no than guess"); if (!still) art.animate([0, -3, 3, -2, 0].map((d) => ({ transform: `rotate(${d}deg)` })), 360); return; }
      const done = button.classList.toggle("done"), words = done ? letters(mended) : plain(typed);
      setTimeout(() => pieces.forEach((g) => g.lastChild.replaceWith(writing(words))), done && !still ? 380 : 0);
      tell(done ? mended.query : why, done ? `from “${typed}”` : `“${typed}”`); button.setAttribute("aria-label", done ? `Break “${mended.query}” again` : `Mend “${typed}”`);
    };
    li.append(button, say); $("#rack").append(li);
  });
}

// ---- urn: the engine's own click boost, on five of the shop's mugs
{
  const five = engine.search("mug", 5).hits.map((h) => h.n), list = $("#mugs"), rows = new Map(), pen = $("#balls"), draw = pen.getContext("2d"), balls = [];
  const half = (y) => 118 + 122 * Math.sin(Math.PI * (Math.min(1, Math.max(0, (y - 130) / 420)) * 0.86 + 0.1)) ** 0.9; // half the urn's width at each height
  const radius = () => Math.min(30, 300 / Math.sqrt(balls.length + 60));
  let running = false, seen = false, quiet = 0;
  function step() {
    const R = radius();
    for (const b of balls) { b.vy += 0.06; b.vx *= 0.998; b.x += b.vx; b.y += b.vy; }
    for (let i = 0; i < balls.length; i++) {
      const a = balls[i];
      for (let j = i + 1; j < balls.length; j++) {
        const b = balls[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, over = 2 * R - d; if (over <= 0) continue;
        const nx = dx / d, ny = dy / d, rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny; a.x -= (nx * over) / 2; a.y -= (ny * over) / 2; b.x += (nx * over) / 2; b.y += (ny * over) / 2;
        if (rel < 0) { a.vx += nx * rel * 0.6; a.vy += ny * rel * 0.6; b.vx -= nx * rel * 0.6; b.vy -= ny * rel * 0.6; }
      }
      if (a.y > 100) { const room = half(a.y) - R - 9; if (Math.abs(a.x - 300) > room) { a.x = 300 + Math.sign(a.x - 300) * room; a.vx *= -0.35; a.vy *= 0.97; } }
      if (a.y > 550 - R) { a.y = 550 - R; a.vy *= -0.3; a.vx *= 0.92; }
    }
  }
  function outline() { draw.beginPath(); draw.moveTo(300 - half(130) - 22, 112); for (let y = 130; y <= 556; y += 6) draw.lineTo(300 - half(y), y); for (let y = 556; y >= 130; y -= 6) draw.lineTo(300 + half(y), y); draw.lineTo(300 + half(130) + 22, 112); }
  function render() {
    const wide = Math.round((pen.clientWidth || 400) * Math.min(devicePixelRatio, 2)), R = radius(), line = dark() ? "#fdeedd" : "#2a120d"; if (pen.width !== wide) pen.width = pen.height = wide;
    draw.setTransform(wide / 600, 0, 0, wide / 600, 0, 0); draw.clearRect(0, 0, 600, 600); draw.lineJoin = draw.lineCap = "round";
    outline(); draw.closePath(); draw.fillStyle = dark() ? "#3a2200" : "#ffd98a"; draw.fill();
    for (const b of balls) { draw.beginPath(); draw.arc(b.x, b.y, R, 0, 7); draw.fillStyle = b.color; draw.fill(); draw.lineWidth = 3; draw.strokeStyle = "#2a120d"; draw.stroke(); draw.beginPath(); draw.arc(b.x - R * 0.35, b.y - R * 0.38, R * 0.2, 0, 7); draw.fillStyle = "#ffffffaa"; draw.fill(); }
    outline(); draw.lineWidth = 16; draw.strokeStyle = draw.fillStyle = line; draw.stroke(); draw.beginPath(); draw.roundRect(165, 556, 270, 26, 8); draw.fill();
  }
  function loop() {
    for (let k = 0; k < 5; k++) step();
    render(); quiet = balls.some((b) => Math.hypot(b.vx, b.vy) > 0.25 || b.y < 100) ? 0 : quiet + 1;
    if (quiet < 40 && seen) requestAnimationFrame(loop); else running = false;
  }
  function wake() { quiet = 0; if (still) { for (let i = 0; i < 900; i++) step(); render(); } else if (!running && seen) { running = true; requestAnimationFrame(loop); } }
  const drop = (color) => { balls.push({ x: 300 + (Math.random() - 0.5) * 70, y: -30, vx: Math.random() - 0.5, vy: 0, color }); wake(); };
  const mug = (c) => `<svg viewBox="0 0 74 58" aria-hidden="true"><path d="M50 18c20-6 20 26-2 24" fill="none" stroke="#2a120d" stroke-width="11"/><path d="M50 18c20-6 20 26-2 24" fill="none" stroke="${c}" stroke-width="4.5"/><path d="M8 6h44v34c0 10-5 16-13 16H21C13 56 8 50 8 40z" fill="${c}" stroke="#2a120d" stroke-width="3.5"/><path d="M16 15v22" stroke="#fff" stroke-opacity=".5" stroke-width="4" stroke-linecap="round"/></svg>`;
  function order() {
    const was = new Map([...rows].map(([n, li]) => [n, li.getBoundingClientRect().top])), hits = engine.search("mug", 99).hits.filter((h) => five.includes(h.n));
    for (const h of hits) {
      if (!rows.has(h.n)) {
        const li = make("li"), b = make("button"), color = COLORS[h.product.color]; b.innerHTML = mug(color); b.append(make("b", "", h.product.name), make("em"));
        b.onclick = () => { engine.click("mug", h.n); drop(color); order(); b.focus({ preventScroll: true }); }; li.append(b); rows.set(h.n, li);
      }
      const li = rows.get(h.n); li.querySelector("em").textContent = h.clicks || ""; li.firstChild.setAttribute("aria-label", `Pick ${h.product.name}. Picks so far: ${h.clicks}.`); list.append(li);
    }
    if (was.size && !still) for (const [n, li] of rows) { const by = was.get(n) - li.getBoundingClientRect().top; if (by) li.animate([{ transform: `translateY(${by}px)` }, { transform: "none" }], { duration: 450, easing: "cubic-bezier(.3,1.3,.5,1)" }); }
    const all = hits.reduce((s, h) => s + h.clicks, 0), top = hits[0];
    if (all) $("#lift").textContent = `${top.product.name} is on top${top.clicks ? `, its score up ${Math.round((50 * top.clicks) / (all + 5))}%` : ""}. Picks never add more than half.`;
  }
  order(); render();
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (!seen) return; if (balls.length) wake(); else for (let i = 0; i < 5; i++) setTimeout(() => drop("#f7f1e6"), still ? 0 : i * 130); }, { threshold: 0.25 }).observe(pen);
  addEventListener("resize", render); document.addEventListener("theme", render);
}

// ---- kiln: the saved results of bench.py
{
  const box = $("#bowls"), rows = shop.bench, bowls = [], on = () => $("#fire").getAttribute("aria-checked") === "true"; let at = 0;
  const look = (i) => {
    at = (i + rows.length) % rows.length; bowls.forEach((b, k) => b.classList.toggle("on", k === at));
    const [typed, mended, first, right, bare, bareRight] = rows[at], name = on() ? first : bare, ok = on() ? right : bareRight, say = $("#k-say"); say.replaceChildren(make("b", "", `“${typed}”`));
    if (on()) say.append(` became “${mended}”.`); say.append(name ? ` First shown: ${name}. ${ok ? "" : "Not what was meant."}` : " Nothing found.");
  };
  rows.forEach((_, i) => {
    const s = document.createElementNS("http://www.w3.org/2000/svg", "svg"); s.setAttribute("viewBox", "0 0 48 40"); s.style.setProperty("--n", i);
    s.innerHTML = '<path class="l" d="M3 8h20l-3 8 5 8-4 12h-4C8 34 3 22 3 8z"/><path class="r" d="M23 8h22c0 14-5 26-14 28H21l4-12-5-8z"/><path class="s" d="m23 8-3 8 5 8-4 12"/>';
    s.onclick = () => look(i); s.onpointerenter = (e) => { if (e.pointerType === "mouse") look(i); }; bowls.push(s);
  });
  box.append(...bowls);
  function fire(yes) {
    const n = rows.filter((r) => r[yes ? 3 : 5]).length; $("#fire").setAttribute("aria-checked", yes); $("#fire span").textContent = yes ? "Repair on" : "Repair off";
    $("#k-title").textContent = yes ? `${rows.length} broken searches, ${n} right` : `Without the repair, ${n} right`; bowls.forEach((b, i) => b.classList.toggle("ok", Boolean(rows[i][yes ? 3 : 5]))); look(at);
  }
  $("#fire").onclick = () => fire(!on());
  box.onkeydown = (e) => { const across = getComputedStyle(box).gridTemplateColumns.split(" ").length, by = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: across, ArrowUp: -across }[e.key]; if (by) { e.preventDefault(); look(at + by); } };
  fire(true);
}

// ---- the rest
$("#theme").onclick = () => { const next = dark() ? "light" : "dark"; document.documentElement.dataset.theme = next; localStorage.setItem("kintsugi-theme", next); pot?.night(next === "dark"); document.dispatchEvent(new Event("theme")); };
$("#copy").onclick = async () => { try { await navigator.clipboard.writeText($(".code code").textContent); $("#copy").textContent = "Copied"; } catch { $("#copy").textContent = "Select and copy"; } setTimeout(() => { $("#copy").textContent = "Copy"; }, 1600); };
try {
  const { startPot } = await import("./pot.js?v=8"), tries = ["blak bootz", ...PICKS]; let next = 0;
  pot = await startPot($("#pot"), () => { if (!pot?.busy()) search(pressed ? tries[++next % tries.length] : $("#q").value || tries[0]); });
  pot.night(dark()); pot.show(latest);
} catch (e) { console.warn("The 3D bowl could not start.", e); }
