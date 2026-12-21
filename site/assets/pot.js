// A tea bowl that carries the search on its side. A broken search breaks the bowl; the repair joins it in gold.
import * as THREE from "three";

const TAU = Math.PI * 2, still = matchMedia("(prefers-reduced-motion: reduce)").matches;
let seed = 11;
const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const mix = (a, b, t) => a + (b - a) * t, clamp = (x) => Math.min(1, Math.max(0, x)), smooth = (t) => t * t * (3 - 2 * t);
const round = (u) => ((u % 1) + 1) % 1, apart = (a, b) => { const d = Math.abs(round(a) - round(b)); return Math.min(d, 1 - d); };

// ---- shape: u runs round the bowl, v from the foot to the rim
const side = new THREE.SplineCurve([[0.72, 0], [1.2, 0.1], [1.52, 0.5], [1.62, 1.05], [1.6, 1.55], [1.56, 1.98]].map(([r, y]) => new THREE.Vector2(r, y)));
const WALL = 0.1, WIDE = 4.6; // the unrolled side is this many times wider than tall
const wobble = (u) => Math.sin(u * TAU * 2 + 0.6) * 0.025 + Math.sin(u * TAU * 5) * 0.012; // thrown by hand
function onWall(u, v, inside = 0) {
  const t = clamp(v), p = side.getPoint(t), d = side.getTangent(t), a = u * TAU, r = p.x - d.y * inside * WALL, y = p.y + d.x * inside * WALL + wobble(u) * t * t;
  return new THREE.Vector3(Math.sin(a) * r, y, Math.cos(a) * r);
}
function facing(u, v, inside) { // which way the wall faces, the same for every piece, so mended pieces leave no crease
  const e = 0.004, a = clamp(v - e), b = clamp(v + e), n = onWall(u + e, v, inside).sub(onWall(u - e, v, inside)).cross(onWall(u, b, inside).sub(onWall(u, a, inside))).normalize();
  return inside ? n.negate() : n;
}
function warp([u, v]) { // turns straight cuts into cracks, the same way for both neighbours
  const e = Math.min(1, v * 6, (1 - v) * 6);
  return [u + (e * (Math.sin(v * 23 + Math.sin(u * TAU * 3) * 2) * 0.03 + Math.sin(u * TAU * 11) * 0.016)) / WIDE, v + e * (Math.sin(u * TAU * 8 + v * 6) * 0.022 + Math.sin(u * TAU * 17) * 0.012)];
}

// ---- breaking it: every piece is the area nearest to one point
function clip(poly, nx, ny, c) {
  const out = [];
  poly.forEach((p, i) => {
    const q = poly[(i + 1) % poly.length], a = nx * p[0] + ny * p[1] - c, b = nx * q[0] + ny * q[1] - c;
    if (a <= 0) out.push(p);
    if (a * b < 0) { const t = a / (a - b); out.push([mix(p[0], q[0], t), mix(p[1], q[1], t)]); }
  });
  return out;
}
function cells() {
  const pts = [];
  [[3, 0.2], [4, 0.52], [4, 0.86]].forEach(([n, v], row) => { for (let i = 0; i < n; i++) pts.push([((i + 0.35 * row + 0.25 + (rand() - 0.5) * 0.55) / n) * WIDE, v + (rand() - 0.5) * 0.18]); });
  return pts.map((p, i) => {
    let poly = [[p[0] - WIDE / 2, 0], [p[0] + WIDE / 2, 0], [p[0] + WIDE / 2, 1], [p[0] - WIDE / 2, 1]];
    pts.forEach((o, j) => {
      for (const s of [-WIDE, 0, WIDE]) if (i !== j || s) poly = clip(poly, o[0] + s - p[0], o[1] - p[1], ((o[0] + s) ** 2 + o[1] ** 2 - p[0] ** 2 - p[1] ** 2) / 2);
    });
    return poly.map(([x, y]) => [x / WIDE, y]);
  });
}
function mesh(pos, uv, idx, normal) {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  if (normal) g.setAttribute("normal", new THREE.Float32BufferAttribute(normal, 3)); else g.computeVertexNormals();
  return g;
}
function wholeSide(inside) { // the bowl in one piece
  const pos = [], uv = [], idx = [], normal = [], U = 160, V = 40;
  for (let j = 0; j <= V; j++) for (let i = 0; i <= U; i++) { const u = i / U, v = j / V; pos.push(...onWall(u, v, inside)); normal.push(...facing(u, v, inside)); uv.push(u, v); }
  for (let j = 0; j < V; j++) for (let i = 0; i < U; i++) { const a = j * (U + 1) + i, b = a + 1, c = a + U + 1, d = c + 1; if (inside) idx.push(a, d, b, a, c, d); else idx.push(a, b, d, a, d, c); }
  return mesh(pos, uv, idx, normal);
}
function wholeRim() {
  const pos = [], uv = [], idx = [];
  for (let i = 0; i <= 160; i++) for (const s of [0, 1]) { pos.push(...onWall(i / 160, 1, s)); uv.push(0, 0); }
  for (let k = 0; k < 160; k++) idx.push(k * 2, k * 2 + 1, k * 2 + 2, k * 2 + 1, k * 2 + 3, k * 2 + 2);
  return mesh(pos, uv, idx);
}
const STEP = 0.045, RINGS = 6;
function shardOf(poly) {
  const edge = [], cracks = [];
  poly.forEach((p, i) => {
    const q = poly[(i + 1) % poly.length], n = Math.max(2, Math.ceil(Math.hypot((q[0] - p[0]) * WIDE, q[1] - p[1]) / STEP)), line = [];
    const outer = (p[1] < 1e-6 && q[1] < 1e-6) || (p[1] > 1 - 1e-6 && q[1] > 1 - 1e-6);
    for (let k = 0; k <= n; k++) { const w = warp([mix(p[0], q[0], k / n), mix(p[1], q[1], k / n)]); line.push(w); if (k < n) edge.push(w); }
    if (!outer && Math.hypot((q[0] - p[0]) * WIDE, q[1] - p[1]) > 1e-4) cracks.push({ line, mid: [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2] });
  });
  const c = poly.reduce((s, p) => [s[0] + p[0] / poly.length, s[1] + p[1] / poly.length], [0, 0]), home = onWall(c[0], c[1], 0.5), n = edge.length;
  const skin = (inside) => {
    const pos = [], uv = [], idx = [], normal = [], put = (u, v) => { pos.push(...onWall(u, v, inside).sub(home)); normal.push(...facing(u, v, inside)); uv.push(u, v); };
    put(...c);
    for (let r = 1; r <= RINGS; r++) for (const e of edge) put(mix(c[0], e[0], r / RINGS), mix(c[1], e[1], r / RINGS));
    const at = (r, k) => (r ? 1 + (r - 1) * n + (k % n) : 0), tri = (a, b, d) => (inside ? idx.push(a, d, b) : idx.push(a, b, d));
    for (let r = 0; r < RINGS; r++) for (let k = 0; k < n; k++) { tri(at(r, k), at(r + 1, k), at(r + 1, k + 1)); if (r) tri(at(r, k), at(r + 1, k + 1), at(r, k + 1)); }
    return mesh(pos, uv, idx, normal);
  };
  const pos = [], uv = [], idx = [];
  for (let k = 0; k <= n; k++) for (const s of [0, 1]) { pos.push(...onWall(...edge[k % n], s).sub(home)); uv.push(0, 0); }
  for (let k = 0; k < n; k++) idx.push(k * 2, k * 2 + 1, k * 2 + 2, k * 2 + 1, k * 2 + 3, k * 2 + 2);
  return { home, c, cracks, outer: skin(0), inner: skin(1), rim: mesh(pos, uv, idx) };
}

export async function startPot(canvas, onPoke) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(27, 1, 0.1, 60);

  // a small bright room for the gold to reflect
  const room = new THREE.Scene(); room.background = new THREE.Color("#6b4a3c");
  for (const [x, y, z, w, h, l] of [[0, 7, 1, 7, 4, 9], [-7, 3, 3, 1.4, 6, 7], [7, 2, 4, 1.2, 5, 5], [0, 1, 8, 5, 1.2, 3], [2, 4, -7, 6, 2, 3]]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color("#fff1dc").multiplyScalar(l), side: THREE.DoubleSide }));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); room.add(m);
  }
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(room, 0.03).texture;
  const sun = new THREE.DirectionalLight("#fff0dc", 2.1); sun.position.set(-3.6, 7, 4.6); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -4.5, right: 4.5, top: 4.5, bottom: -4.5, near: 1, far: 18 }); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03; sun.shadow.radius = 5; scene.add(sun);
  const table = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.ShadowMaterial({ color: "#3a0703" })); table.rotation.x = -Math.PI / 2; table.receiveShadow = true; scene.add(table);

  const paper = document.createElement("canvas"); paper.width = 4096; paper.height = 890; const ink = paper.getContext("2d");
  const label = new THREE.CanvasTexture(paper); label.colorSpace = THREE.SRGBColorSpace; label.wrapS = THREE.RepeatWrapping; label.anisotropy = 8;
  const glaze = new THREE.MeshPhysicalMaterial({ map: label, roughness: 0.42, clearcoat: 0.7, clearcoatRoughness: 0.22, envMapIntensity: 0.42 });
  const inside = new THREE.MeshPhysicalMaterial({ color: "#5fa98a", roughness: 0.35, clearcoat: 0.8, clearcoatRoughness: 0.2, envMapIntensity: 0.42 });
  const clay = new THREE.MeshStandardMaterial({ color: "#c79a72", roughness: 0.95, side: THREE.DoubleSide, envMapIntensity: 0.4 });
  const leaf = new THREE.MeshStandardMaterial({ color: "#ffb521", metalness: 1, roughness: 0.24, envMapIntensity: 0.95 });
  const gap = new THREE.MeshBasicMaterial({ color: "#1c0b07" });
  const solid = (geo, mat, parent) => { const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; parent.add(m); return m; };

  const bowl = new THREE.Group(); bowl.position.y = 0.14; scene.add(bowl);
  const UP = new THREE.Vector3(0, 1, 0), LOW = 0.16;
  const shards = cells().map((poly) => {
    const s = shardOf(poly), out = s.home.clone().setY(0).normalize(), far = 0.5 + rand() * 0.75;
    s.g = new THREE.Group(); solid(s.outer, glaze, s.g); solid(s.inner, inside, s.g); solid(s.rim, clay, s.g); s.g.position.copy(s.home); bowl.add(s.g);
    s.out = out; s.speed = out.clone().multiplyScalar(far).add(new THREE.Vector3((rand() - 0.5) * 0.5, 2.2 + s.c[1] * 1.8 + rand(), (rand() - 0.5) * 0.5));
    if (s.speed.x < 0 && innerWidth > 820) s.speed.x *= 0.35; // keep off the writing
    s.spin = new THREE.Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5).multiplyScalar(5);
    s.flat = new THREE.Quaternion().setFromUnitVectors(out, UP).premultiply(new THREE.Quaternion().setFromAxisAngle(UP, rand() * TAU));
    return s;
  });
  solid(new THREE.CylinderGeometry(0.76, 0.72, 0.11, 48), inside, bowl).position.y = 0.05;
  solid(new THREE.CylinderGeometry(0.72, 0.66, 0.16, 48, 1, true), clay, bowl).position.y = -0.06;

  const spotless = new THREE.Group(); bowl.add(spotless); solid(wholeSide(0), glaze, spotless); solid(wholeSide(1), inside, spotless); solid(wholeRim(), clay, spotless);
  const split = (yes) => { spotless.visible = !yes; for (const s of shards) s.g.visible = yes; };

  // gold: every crack once, along the outside and the inside
  const seams = [];
  shards.forEach((s, i) => s.cracks.forEach(({ line, mid }) => {
    const twin = seams.find((x) => apart(x.mid[0], mid[0]) < 0.002 && Math.abs(x.mid[1] - mid[1]) < 0.006);
    if (twin) { twin.of.push(i); return; }
    const meshes = [0, 1].map((inner) => {
      const long = line.length * 2, curve = new THREE.CatmullRomCurve3(line.map(([u, v]) => onWall(u, v, inner))), geo = new THREE.TubeGeometry(curve, long, 0.034, 7), p = geo.attributes.position, c = new THREE.Vector3(), v = new THREE.Vector3();
      for (let k = 0; k < p.count; k++) { // uneven, as if laid with a brush
        const at = Math.floor(k / 8); curve.getPointAt(at / long, c);
        v.fromBufferAttribute(p, k).sub(c).multiplyScalar(0.85 + 0.42 * Math.sin(at * 1.7 + i) * Math.sin(at * 0.6 + 2)); p.setXYZ(k, c.x + v.x, c.y + v.y, c.z + v.z);
      }
      geo.computeVertexNormals(); const m = new THREE.Mesh(geo, leaf); m.castShadow = true; m.visible = false; bowl.add(m); return m;
    });
    const cracks = [0, 1].map((inner) => { // the open crack, thinner than the gold that will cover it
      const curve = new THREE.CatmullRomCurve3(line.map(([u, v]) => onWall(u, v, inner))), m = new THREE.Mesh(new THREE.TubeGeometry(curve, line.length * 2, 0.017, 5), gap); m.visible = false; bowl.add(m); return m;
    });
    seams.push({ mid, of: [i], meshes, cracks });
  }));

  // ---- the word on its side. words: each a list of [letter, is it gold]
  function paint(words) {
    ink.fillStyle = "#f6efe2"; ink.fillRect(0, 0, 4096, 890);
    for (let i = 0; i < 1500; i++) { ink.fillStyle = `rgba(${i % 3 ? "150,120,90" : "90,60,45"},${0.05 + ((i * 37) % 10) / 60})`; ink.beginPath(); ink.arc((i * 733.7) % 4096, (i * 311.3) % 890, 1 + ((i * 7) % 5) / 2, 0, TAU); ink.fill(); }
    ink.textBaseline = "middle"; ink.textAlign = "left";
    const join = (list) => list.flatMap((w, i) => (i ? [[" ", 0], ...w] : w)), half = Math.ceil(words.length / 2);
    const lines = words.length > 3 ? [join(words.slice(0, half)), join(words.slice(half))] : words, long = (l) => ink.measureText(l.map(([c]) => c).join("")).width, font = (n) => { ink.font = `400 ${n}px "Potta One", sans-serif`; };
    font(100); const size = Math.min(390, 590 / Math.max(1, lines.length), (100 * 1060) / Math.max(1, ...lines.map(long))); font(size);
    for (const middle of [0, 2048, 4096]) lines.forEach((line, n) => {
      let x = middle - long(line) / 2; const y = 335 + (n - (lines.length - 1) / 2) * size * 1.08;
      for (const [c, gold] of line) { ink.fillStyle = gold ? "#d08a00" : "#2a120d"; ink.fillText(c, x, y); x += ink.measureText(c).width; }
    });
    label.needsUpdate = true;
  }

  // ---- falling apart and coming back
  const FRONT = shards.reduce((best, s, i) => { const d = apart(s.c[0], 0.04) * 3 + Math.abs(s.c[1] - 0.8); return d < best[0] ? [d, i] : best; }, [9, 0])[1];
  const q0 = new THREE.Quaternion(), e0 = new THREE.Euler(), from = new THREE.Vector3(), G = 11, REST = 1.35, BACK = 0.95, HOLD = 0.75, POUR = 1, LATE = 0.025;
  const grow = (m, k) => { m.visible = k > 0; m.geometry.setDrawRange(0, Math.ceil((m.geometry.index.count * k) / 6) * 6); };
  let job = null, shown = "", turn = 0, spin = 0, drag = null, missing = -1, visible = true, slow = 0, ratio = Math.min(devicePixelRatio, 2);
  function fallen(s, t) { // where a piece is, t seconds after the break
    const land = (s.speed.y + Math.sqrt(s.speed.y ** 2 + 2 * G * (s.home.y + 0.14 - LOW))) / G, k = Math.min(t, land), bounce = Math.sin(clamp((t - land) / 0.25) * Math.PI) * 0.12;
    s.g.position.set(s.home.x + s.speed.x * k, s.home.y + s.speed.y * k - (G * k * k) / 2 + bounce, s.home.z + s.speed.z * k);
    s.g.quaternion.setFromEuler(e0.set(s.spin.x * k, s.spin.y * k, s.spin.z * k)).slerp(s.flat, smooth(clamp(t / (land + 0.12))));
  }
  function pose(t) {
    split(job.broken && t > job.wait);
    if (!job.broken) { // nothing to mend: a small happy hop
      bowl.position.y = 0.14 + Math.sin(clamp(t / 0.5) * Math.PI) * 0.28; return t > 0.5;
    }
    bowl.position.y = 0.14;
    t = Math.max(0, t - job.wait); const whole = t - REST - BACK - shards.length * LATE; // time since the last piece came home
    for (const s of seams) for (const m of s.cracks) grow(m, whole >= 0 && !s.of.includes(missing) ? 1 : 0);
    shards.forEach((s, i) => {
      fallen(s, Math.min(t, REST)); if (t < REST) return;
      from.copy(s.g.position); const k = smooth(clamp((t - REST - i * LATE) / BACK));
      if (i === missing) { s.g.position.set(mix(from.x, 0.7, k), mix(from.y, LOW - 0.14, k), mix(from.z, 2.05, k)); return; } // nobody has this word, so its piece stays on the table
      s.g.position.lerpVectors(from, s.home, k).addScaledVector(s.out, Math.sin(k * Math.PI) * 0.35); s.g.position.y += Math.sin(k * Math.PI) * 0.5; s.g.quaternion.slerp(q0.identity(), k);
    });
    const pour = clamp((whole - HOLD) / POUR);
    if (pour > 0.45 && !job.swapped) { job.swapped = true; paint(job.after); } // the word mends as the gold runs past it
    for (const s of seams) { const k = s.of.includes(missing) ? 0 : clamp(pour * 1.7 - s.mid[1] * 0.7); for (const m of s.meshes) grow(m, k); }
    return pour >= 1;
  }

  function size() {
    const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
    renderer.setPixelRatio(ratio); renderer.setSize(w, h, false);
    const narrow = innerWidth <= 820, reach = Math.max(narrow ? 8 : 10.6, narrow ? 8.8 / Math.min(1.25, w / h) : 18 / (w / h));
    if (narrow) camera.clearViewOffset(); else camera.setViewOffset(w, h, -w * 0.2, 0, w, h);
    camera.aspect = w / h; camera.position.set(0, reach * 0.37 + 0.6, reach); camera.lookAt(narrow ? 0 : 0.1, narrow ? 0.9 : 0.62, 0); camera.updateProjectionMatrix();
  }
  new ResizeObserver(size).observe(canvas); size();
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(canvas);

  const ray = new THREE.Raycaster(), hits = (e) => { const r = canvas.getBoundingClientRect(); ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), camera); return ray.intersectObject(bowl, true).length > 0; };
  canvas.addEventListener("pointerdown", (e) => { if (hits(e)) drag = { x: e.clientX, at: turn, moved: 0 }; });
  addEventListener("pointermove", (e) => { if (!drag) return; const d = e.clientX - drag.x, next = drag.at + d * 0.009; drag.moved = Math.max(drag.moved, Math.abs(d)); spin = (next - turn) * 0.4; turn = next; });
  addEventListener("pointerup", () => { if (drag && drag.moved < 6) onPoke(); drag = null; });
  addEventListener("pointercancel", () => { drag = null; });

  await document.fonts.load('400 200px "Potta One"', "abc"); paint([[["", 0]]]); await renderer.compileAsync(scene, camera);
  let last = performance.now();
  requestAnimationFrame(function frame(now) {
    requestAnimationFrame(frame); const dt = Math.min(0.4, (now - last) / 1000); last = now; if (!visible || document.hidden) return;
    if (job && !job.done) { job.t += dt; job.done = pose(job.t); }
    if (!drag) { turn += spin; spin *= 0.94; if (Math.abs(spin) < 0.004) turn += (Math.round(turn / Math.PI) * Math.PI - turn) * Math.min(1, dt * 1.6); }
    bowl.rotation.y = turn + (still ? 0 : Math.sin(now / 2600) * 0.1);
    renderer.render(scene, camera);
    if (dt > 0.034 && dt < 0.3 && ++slow > 25 && ratio > 1) { ratio = Math.max(1, ratio - 0.35); slow = 0; size(); }
  });

  return {
    // before and after: words as [letter, gold]. lost: there is a word the shop does not have
    // rest: just stand there, spotless, until someone presses
    show({ before, after, broken, lost, rest = false }) {
      missing = lost ? FRONT : -1; for (const s of seams) for (const m of [...s.meshes, ...s.cracks]) m.visible = false;
      const word = JSON.stringify(before), wait = word === shown ? 0 : 0.45; shown = broken || lost ? word : ""; // let a new word be seen whole before it breaks
      job = { after, wait, broken: !rest && (broken || lost), t: 0, done: false, swapped: false }; paint(broken || lost ? before : after); turn = Math.round(turn / Math.PI) * Math.PI; spin = 0;
      if (still) { job.t = 9; job.done = pose(9); }
    },
    night(on) { table.material.opacity = on ? 0.6 : 0.42; sun.intensity = on ? 1.5 : 2.1; renderer.toneMappingExposure = on ? 0.95 : 1.12; },
    busy: () => Boolean(job && job.broken && !job.done),
  };
}
