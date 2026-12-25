// Paints a game state on a canvas. World units are tiles; one tile is T pixels before zoom.
// The pictures come from art/, which tools/bake.py renders from 3D models. Everything that moves is done here.
import { W, H, BUILD, UNIT, DUSK, DAY, size, mid } from './sim.js';
import { ATLAS } from './atlas.js';
export const T = 32;
const TAU = Math.PI * 2, C = { dark: '#2a2630', flag: '#c9342a', gold: '#ffd23f' };
const rnd = n => { const v = Math.sin(n * 127.1) * 43758.5453; return v - Math.floor(v); };
const clamp = (x, a, b) => x < a ? a : x > b ? b : x, mix = (a, b, f) => a + (b - a) * f;
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

// ---- pictures
const pic = {}, SHEETS = ['buildings', 'nature', 'units', 'shadows', 'glow', 'grass', 'cloud', 'ripple', 'puff'];
export async function loadArt(progress) {
  let n = 0;
  await Promise.all(SHEETS.map(async k => {
    const im = new Image(); im.src = new URL(`../art/${k}.webp`, import.meta.url).href; await im.decode();
    pic[k] = globalThis.createImageBitmap ? await createImageBitmap(im) : im; progress?.(++n / SHEETS.length);
  }));
}
let rival = false; // while true, buildings and people are painted in the other player's colours
const sheetPic = k => rival && pic['rival-' + k] || pic[k];
// Draws a sheet entry with its tile corner at x, y (in tiles)
function put(g, sheet, name, x, y, a = 1, s = 1) {
  const e = ATLAS[sheet][name]; if (!e) return; const k = T / e[6] * s; if (a !== 1) g.globalAlpha = a;
  g.drawImage(sheetPic(sheet), e[0], e[1], e[2], e[3], (x + e[4] * s) * T, (y + e[5] * s) * T, e[2] * k, e[3] * k); if (a !== 1) g.globalAlpha = 1;
}
// Only the lowest part of a building, for one that is going up or coming down
function putPart(g, name, x, y, f, s) {
  const e = ATLAS.buildings[name], foot = (s - e[5]) * e[6], show = Math.min(e[3], e[3] - foot + foot * f), k = T / e[6]; if (show < 1) return;
  g.drawImage(sheetPic('buildings'), e[0], e[1] + e[3] - show, e[2], show, (x + e[4]) * T, (y + e[5]) * T + (e[3] - show) * k, e[2] * k, show * k);
}
// Castle styles: repaints the blue roofs, red cloth and, for some, the stone of everything the crown builds
let rawBuildings = null, flagColor = null;
function paint(st) {
  const c = canvas(rawBuildings.width, rawBuildings.height), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(rawBuildings, 0, 0); const fl = [1, 3, 5].map(i => parseInt(st.flag.slice(i, i + 2), 16));
  for (const n in ATLAS.buildings) {
    if (!/^(castle|tower|barracks|store|wall)/.test(n)) continue; const [x, y, w, h] = ATLAS.buildings[n], im = g.getImageData(x, y, w, h), d = im.data;
    for (let i = 0; i < d.length; i += 4) {
      if (!d[i + 3]) continue; const r = d[i], q = d[i + 1], b = d[i + 2], l = r * .3 + q * .59 + b * .11, blue = clamp((b - Math.max(r * 1.18, q * 1.04)) / 22, 0, 1), red = n === 'store' ? 0 : clamp((r - Math.max(q, b) * 1.95) / 24, 0, 1), hi = Math.max(r, q, b), grey = st.stone ? clamp((.36 - (hi - Math.min(r, q, b)) / (hi || 1)) * 9, 0, 1) * (1 - blue) : 0;
      for (let k = 0; k < 3; k++) { let v = d[i + k]; if (grey) v *= mix(1, st.stone[k], grey); if (blue && st.roof) v = mix(v, st.roof[k] * l / 98, blue); if (red) v = mix(v, fl[k] * l / 74, red * .92); d[i + k] = v; }
    }
    g.putImageData(im, x, y);
  }
  return c;
}
export function setStyle(st) { rawBuildings ??= pic.buildings; flagColor = st.flag; pic.buildings = st.roof || st.stone || st.cloth ? paint(st) : rawBuildings; }
let rivalFlag = null;
export function setRival(st) { // the other player's castle, and soldiers in red instead of blue and green
  rawBuildings ??= pic.buildings; rivalFlag = st.flag; pic['rival-buildings'] = paint(st); if (pic['rival-units']) return;
  const c = canvas(pic.units.width, pic.units.height), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(pic.units, 0, 0);
  for (const n in ATLAS.units) { if (!/^u_(spearman|archer)/.test(n)) continue; const [x, y, w, h] = ATLAS.units[n], im = g.getImageData(x, y, w, h), d = im.data; for (let i = 0; i < d.length; i += 4) { const cool = clamp((Math.max(d[i + 1], d[i + 2]) - d[i] * 1.25) / 26, 0, 1); if (!d[i + 3] || !cool) continue; const l = d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11; d[i] = mix(d[i], l * 1.95, cool); d[i + 1] = mix(d[i + 1], l * .42, cool); d[i + 2] = mix(d[i + 2], l * .4, cool); } g.putImageData(im, x, y); }
  pic['rival-units'] = c;
}
const picture = (b, stage) => b.k === 'castle' ? 'castle' + stage : b.k === 'house' ? 'house' + Math.abs(b.id || 0) % 2 : b.k;
// Fits a building into a small canvas, for the build menu
export function icon(cv, k, stage = 0) {
  const g = cv.getContext('2d'), n = k === 'wall' ? 'wall3' : picture({ k }, stage), e = ATLAS.buildings[n], s = Math.min((cv.width - 6) / e[2], (cv.height - 6) / e[3], 1.1); g.imageSmoothingQuality = 'high'; g.clearRect(0, 0, cv.width, cv.height);
  g.drawImage(pic.buildings, e[0], e[1], e[2], e[3], (cv.width - e[2] * s) / 2, cv.height - 3 - e[3] * s, e[2] * s, e[3] * s);
}

// ---- small drawing helpers
const oval = (g, f, x, y, a, b) => { g.fillStyle = f; g.beginPath(); g.ellipse(x, y, a, b, 0, 0, TAU); g.fill(); };
const box = (g, x, y, w, h, f) => { g.fillStyle = f; g.fillRect(x, y, w, h); };
const ringAt = (g, c, x, y, r, w = 2) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.ellipse(x, y, r, r * .55, 0, 0, TAU); g.stroke(); };
function bar(g, x, y, w, f, c) { g.fillStyle = 'rgba(16,18,30,.82)'; g.beginPath(); g.roundRect(x - w / 2 - 1.2, y - 1.2, w + 2.4, 6, 3); g.fill(); if (f <= 0) return; g.fillStyle = c || (f > .6 ? '#8fd35a' : f > .3 ? '#ffc53d' : '#ff5d47'); g.beginPath(); g.roundRect(x - w / 2, y, Math.max(3, w * Math.min(1, f)), 3.6, 1.8); g.fill(); }
const label = (g, s, x, y, px, c, w = 3.5) => { g.font = `800 ${px}px "Alegreya Sans",sans-serif`; g.textAlign = 'center'; g.lineJoin = 'round'; g.lineWidth = w; g.strokeStyle = 'rgba(20,24,40,.85)'; g.strokeText(s, x, y); g.fillStyle = c; g.fillText(s, x, y); };
const tints = new Map(); // soft smoke and dust, coloured once per colour
function puff(g, c, x, y, r, a) {
  let p = tints.get(c); if (!p) { p = canvas(64, 64); const q = p.getContext('2d'); q.drawImage(pic.puff, 0, 0, 64, 64); q.globalCompositeOperation = 'multiply'; q.fillStyle = c; q.fillRect(0, 0, 64, 64); q.globalCompositeOperation = 'destination-in'; q.drawImage(pic.puff, 0, 0, 64, 64); tints.set(c, p); }
  if (a <= .01) return; g.globalAlpha = Math.min(1, a); g.drawImage(p, x - r, y - r, r * 2, r * 2); g.globalAlpha = 1;
}
function flag(g, x, y, t, s = 1, c = C.flag, h = 0) { // cloth waving to the right of a pole top, in tiles
  x *= T; y *= T; if (h) { g.strokeStyle = '#57412f'; g.lineWidth = 1.7; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + h * T); g.stroke(); oval(g, C.gold, x, y, 1.7, 1.7); }
  const L = 15 * s, B = 8.5 * s, n = 6, at = i => Math.sin(t * 5.2 - i * 1.05 + x) * 1.7 * s * (i / n);
  for (let i = 0; i < n; i++) { const a = at(i), b = at(i + 1), f = i / n, q = (i + 1) / n, cut = i === n - 1 ? B * .28 : 0; g.fillStyle = c; g.beginPath(); g.moveTo(x + L * f - .2, y + a + 1); g.lineTo(x + L * q, y + b + 1 + cut); g.lineTo(x + L * q, y + b + 1 + B - cut); g.lineTo(x + L * f - .2, y + a + 1 + B); g.fill(); const k = (b - a) * .22 / s; g.fillStyle = k > 0 ? `rgba(0,0,0,${Math.min(.35, k)})` : `rgba(255,255,255,${Math.min(.3, -k)})`; g.fill(); }
}
function flame(g, x, y, t, s = 1) { x *= T; y *= T; g.globalCompositeOperation = 'lighter'; for (let i = 0; i < 7; i++) { const f = (t * 1.5 + i / 7) % 1, r = (1 - f) * 5.4 * s + .8; oval(g, f < .35 ? 'rgba(255,190,80,.5)' : f < .7 ? 'rgba(255,120,30,.42)' : 'rgba(210,50,20,.3)', x + Math.sin(t * 7 + i * 2.1) * 2 * f * s, y - f * 15 * s, r * .72, r); } g.globalCompositeOperation = 'source-over'; }

// Where things are on each building: flags and chimneys, in tiles from its corner
const FLAGS = { castle0: [[2.62, .1, 1, .2]], castle1: [[3.4, -.16, 1]], castle2: [[2.79, -.48, 1.1], [1.21, -1.68, 1.1], [.42, 2.1, .9], [3.58, 2.1, .9]], castle3: [[2, -3.15, 1.5, .4], [.4, -2.05, 1, .25], [3.6, -2.05, 1, .25], [.4, 1.12, 1, .25], [3.6, 1.12, 1, .25]], barracks: [[1.5, -.17, 1]], market: [[1, -.66, .8, 0, '#e0a100']], tower: [[.5, -2.14, .75]] };
const SMOKE = { castle1: [.875, -.42], house0: [.63, -.6], house1: [1.45, -.7], barracks: [2.31, -.76] };

// ---- the ground: colour, water, paths and scattered plants, prepared once per map
let land = null;
const LANDC = [[[122, 158, 70], [150, 180, 84], [100, 138, 62]], [[116, 158, 76], [144, 178, 92], [94, 136, 68]], [[94, 132, 62], [118, 150, 70], [74, 112, 58]], [[150, 152, 82], [172, 166, 100], [128, 134, 76]]];
function prepare(s) {
  const key = s.seed + ':' + Object.keys(s.water).length + ':' + !!s.versus; if (land?.key === key) return;
  const lat = new Float32Array(4096); for (let i = 0; i < 4096; i++) lat[i] = rnd(i * 1.37 + s.seed % 977);
  const vn = (x, y) => { const a = Math.floor(x), b = Math.floor(y), u = x - a, v = y - b, p = u * u * (3 - 2 * u), q = v * v * (3 - 2 * v), h = (i, j) => lat[((b + j) & 63) * 64 + ((a + i) & 63)]; return mix(mix(h(0, 0), h(1, 0), p), mix(h(0, 1), h(1, 1), p), q); };
  const fbm = (x, y) => vn(x, y) * .55 + vn(x * 2.1 + 9, y * 2.1) * .28 + vn(x * 4.3, y * 4.3 + 5) * .17;
  // colour of the meadow, with a worn clearing where the camp stands
  const R = 12, base = canvas(W * R, H * R), bg = base.getContext('2d'), bd = bg.createImageData(W * R, H * R), P = LANDC[s.land || 0], dirt = [176, 146, 98];
  for (let y = 0, i = 0; y < H * R; y++) for (let x = 0; x < W * R; x++, i += 4) {
    const u = x / R, v = y / R, n = fbm(u * .22, v * .22), m = fbm(u * .7 + 20, v * .7), a = clamp((n - .36) * 3.2, 0, 1), b = clamp((m - .5) * 3, 0, 1), d = s.versus ? Math.min(Math.hypot(u - 11, (v - 39.4) * 1.08), Math.hypot(u - 41, (v - 13.4) * 1.08)) : Math.hypot(u - W / 2, (v - H / 2 - .4) * 1.08), k = clamp((4.9 - d + (m - .5) * 5) / 1.7, 0, 1) * .62, sh = .94 + .12 * vn(u * 3, v * 3);
    for (let c = 0; c < 3; c++) bd.data[i + c] = mix(mix(mix(P[2][c], P[0][c], a), P[1][c], b), dirt[c], k) * sh; bd.data[i + 3] = 255;
  }
  bg.putImageData(bd, 0, 0);
  // water: tiles become a smooth field, so banks curve instead of following the grid
  const wet = new Float32Array(W * H), shoal = new Float32Array(W * H); for (const k in s.water) wet[k] = 1; for (const k in s.ford) { wet[k] = 1; shoal[k] = 1; }
  let water = null, mask = null;
  if (wet.some(Boolean)) {
    const Z = 28, w = W * Z, h = H * Z; water = canvas(w, h); mask = canvas(w / 2, h / 2); const g = water.getContext('2d'), d = g.createImageData(w, h), mg = mask.getContext('2d'), md = mg.createImageData(w / 2, h / 2);
    const B = f => [(1 - f) ** 3 / 6, (3 * f ** 3 - 6 * f * f + 4) / 6, (-3 * f ** 3 + 3 * f * f + 3 * f + 1) / 6, f ** 3 / 6], L = Array.from({ length: Z }, (_, i) => B(i / Z)), get = (m, x, y) => m[clamp(y, 0, H - 1) * W + clamp(x, 0, W - 1)];
    const near = new Uint8Array(W * H); for (let i = 0; i < W * H; i++) if (wet[i]) for (let q = -2; q < 3; q++) for (let p = -2; p < 3; p++) { const x = i % W + p, y = Math.floor(i / W) + q; if (x >= 0 && y >= 0 && x < W && y < H) near[y * W + x] = 1; }
    for (let ty = 0; ty < H; ty++) for (let tx = 0; tx < W; tx++) if (near[ty * W + tx]) for (let j = 0; j < Z; j++) for (let i = 0; i < Z; i++) {
      const px = tx * Z + i, py = ty * Z + j, fx = tx + i / Z - .5, fy = ty + j / Z - .5, ax = Math.floor(fx), ay = Math.floor(fy), bx = L[Math.round((fx - ax) * Z) % Z], by = L[Math.round((fy - ay) * Z) % Z]; let f = 0, sh = 0;
      for (let q = 0; q < 4; q++) for (let p = 0; p < 4; p++) { const k = bx[p] * by[q]; f += k * get(wet, ax + p - 1, ay + q - 1); sh += k * get(shoal, ax + p - 1, ay + q - 1); }
      f += (fbm(fx * 1.3, fy * 1.3) - .5) * .2; if (f < .2) continue; const o = (py * w + px) * 4, n = vn(fx * 2.2, fy * 2.2); let c, a = 255;
      const st = (a, b) => { const q = clamp((f - a) / (b - a), 0, 1); return q * q * (3 - 2 * q); }, k = clamp(sh / Math.max(f, .3) * 1.25, 0, 1), dp = st(.45, .9), bed = [150 - 30 * n, 178 - 24 * n, 150 - 20 * n], w1 = st(.4, .47), foam = Math.max(0, 1 - Math.abs(f - .455) / .045) * (.45 + .4 * n);
      a = st(.2, .31) * 255; c = [206 - 26 * n, 186 - 28 * n, 134 - 24 * n]; const damp = 1 - .2 * st(.33, .4), sea = [mix(96, 32, dp), mix(172, 98, dp), mix(172, 138, dp)];
      c = c.map((q, i) => mix(mix(q * damp, mix(sea[i], bed[i], k * .72), w1), 236, foam));
      d.data[o] = c[0]; d.data[o + 1] = c[1]; d.data[o + 2] = c[2]; d.data[o + 3] = a;
      if (!(px & 1) && !(py & 1)) { const q = (py / 2 * w / 2 + px / 2) * 4; md.data[q] = md.data[q + 1] = md.data[q + 2] = 255; md.data[q + 3] = clamp((f - .44) * 5, 0, 1) * 255; }
    }
    g.putImageData(d, 0, 0); mg.putImageData(md, 0, 0);
  }
  // flowers, tufts, pebbles
  const deco = []; for (let i = 0; i < W * H; i++) { const x = i % W, y = Math.floor(i / W), q = rnd(i * 3.3 + s.seed % 97), wetland = wet[i]; if (wetland) { if (shoal[i] && q < .75) deco.push([i, 'deco7', x + rnd(i) * .5 - .2, y + rnd(i + 5) * .5 - .1]); continue; }
    const lush = vn(x * .35 + 3, y * .35); let k = q < .13 + lush * .22 ? 'deco' + Math.floor(rnd(i + 2) * 3) : q > .985 - lush * .05 ? 'deco' + (3 + Math.floor(vn(x * .2, y * .2 + 30) * 3.99)) : q > .9 && q < .912 + (s.land === 3 ? .04 : 0) ? 'deco7' : q > .88 && q < .884 + (s.land === 2 ? .012 : 0) ? 'deco8' : q > .87 && q < .871 + (s.land === 2 ? .006 : 0) ? 'deco9' : null; if (k) deco.push([i, k, x + rnd(i) * .6 - .3, y + rnd(i + 5) * .6 - .2]); }
  land = { key, base, water, mask, deco };
}

// ---- light through the day
const HOURS = [[0, [255, 214, 190]], [10, [255, 246, 232]], [22, [255, 255, 255]], [58, [255, 255, 255]], [70, [255, 224, 176]], [78, [214, 152, 142]], [86, [92, 104, 168]], [112, [84, 98, 164]], [120, [255, 214, 190]]];
function daylight(g) { const c = g.clock; if (g.day === 1 && c < 22) return [255, 255, 255]; let i = 1; while (HOURS[i][0] < c) i++; const [a, p] = HOURS[i - 1], [b, q] = HOURS[i], f = (c - a) / (b - a || 1); return p.map((v, k) => mix(v, q[k], f)); }
export function darkness(g) { const c = g.clock; return c < DUSK - 6 ? (g.day > 1 && c < 5 ? 1 - c / 5 : 0) : Math.min(1, (c - DUSK + 6) / 10); }
let lamp, lampPic;
function lampAt(g, x, y, r, a) { g.globalAlpha = a; g.drawImage(lampPic, x - r, y - r, r * 2, r * 2); }

// ---- people
const face = new Map(), KIND = { berry: 'berry', farm: 'farm', tree: 'tree', rock: 'rock', ore: 'ore' }, SCALE = { engine: 1, brute: 1.72, warlord: 2.2 }, MAN = 1.3, LOAD = { wood: 0, food: 1, stone: 2, gold: 3 };
function person(g, u, t, fall = 0) {
  const x = u.x, y = u.y, z = SCALE[u.k] || MAN, id = u.id || 0, moving = u.path.length > 0 && !u.busy;
  if (u.k === 'ram' || u.k === 'engine') {
    const dir = u.dir, f = u.busy ? 4 + [0, 0, 1, 2][Math.floor(t * 4) % 4] : moving ? Math.floor(t * 6) % 4 : 0; g.save(); g.translate(x * T, y * T); g.scale(dir, 1 - fall * .5); g.globalAlpha *= .8; oval(g, 'rgba(14,20,32,.5)', 2, 0, 34, 9); g.globalAlpha /= .8; g.translate(-1.02 * T, -.62 * T); put(g, 'units', 'u_ram_' + f, 0, 0); g.restore(); return;
  }
  let w = face.get(id); if (!w) { face.set(id, w = { back: false, dir: u.dir }); if (face.size > 900) face.clear(); }
  let tx = null, ty = null; if (moving) [tx, ty] = u.path[0]; else if (u.busy && u.do === 'gather' && u.at != null) { tx = u.at % W + .5; ty = Math.floor(u.at / W) + .5; }
  if (tx != null) { const dx = tx - x, dy = ty - y; if (Math.abs(dy) > .12) w.back = dy < 0; if (Math.abs(dx) > .08) w.dir = dx > 0 ? 1 : -1; } else if (u.busy) { w.dir = u.dir; w.back = false; }
  const name = u.k === 'villager' ? KIND[u.kind] || 'villager' : u.k, fr = u.busy ? 7 + [0, 0, 1, 2, 2, 3][Math.floor(t * 7.5 + id * 1.7) % 6] : moving ? 1 + Math.floor(t * UNIT[u.k].speed * 4.6 + id) % 6 : 0, a = g.globalAlpha;
  g.globalAlpha = a * .36; oval(g, '#0e1420', x * T + 3 * z, y * T - .5, 10.5 * z, 4.6 * z); g.globalAlpha = a;
  g.save(); g.translate(x * T, y * T); g.scale(w.dir * z, z * (fall || moving || u.busy ? 1 : 1 + Math.sin(t * 2.2 + id) * .012)); if (fall) g.rotate(-1.5 * Math.min(1, fall * 3));
  const carry = u.n > 0 && !u.busy && u.k === 'villager', l = 'load' + LOAD[u.load]; if (carry && !w.back) put(g, 'units', l, -.22, -.34);
  put(g, 'units', `u_${name}_${fr + (w.back ? 11 : 0)}`, 0, 0); if (carry && w.back) put(g, 'units', l, -.06, -.36); g.restore();
}

// ---- fog: one pixel per tile, eased over time, with drifting cloud on top
let mist, mistG, mistD, mistA, fogFor, veil;
function fogImage(game, first) {
  if (!mist) { mist = canvas(W, H); mistG = mist.getContext('2d'); mistD = mistG.createImageData(W, H); mistA = new Float32Array(W * H).fill(255); for (let i = 0; i < W * H; i++) { mistD.data[i * 4] = 26; mistD.data[i * 4 + 1] = 36; mistD.data[i * 4 + 2] = 60; } }
  for (let i = 0; i < W * H; i++) { const to = game.vis[i] ? 0 : game.s.fog[i] ? 88 : 255; mistA[i] = first ? to : mistA[i] + (to - mistA[i]) * .1; mistD.data[i * 4 + 3] = mistA[i]; }
  mistG.putImageData(mistD, 0, 0);
}
const patterns = new Map(); const pattern = (g, k) => { let p = patterns.get(k); if (!p) patterns.set(k, p = g.createPattern(pic[k], 'repeat')); return p; };
// 0: everything. 1: no drifting clouds or swaying. 2: no moving water either. main.js raises it when frames are slow
let thrift = 0; export const setThrift = n => { thrift = n; };
const calm = globalThis.matchMedia?.('(prefers-reduced-motion:reduce)').matches;

// view: {x,y,z} centre in tiles and zoom. ui: selection, ghost, effects
export function draw(ctx, w, h, dpr, game, view, ui, t) {
  const s = game.s, g = ctx, z = view.z * dpr, cw = w * dpr, ch = h * dpr, ox = cw / 2 - view.x * T * z, oy = ch / 2 - view.y * T * z; prepare(s);
  const world = () => g.setTransform(z, 0, 0, z, ox, oy), flat = () => g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'medium';
  flat(); box(g, 0, 0, cw, ch, s.fog ? '#1a243c' : '#5d7a3a'); world();
  const vx = w / view.z / 2 / T, vy = h / view.z / 2 / T, x0 = Math.max(0, view.x - vx), x1 = Math.min(W, view.x + vx), y0 = Math.max(0, view.y - vy), y1 = Math.min(H, view.y + vy), seen = (x, y, r = 2) => Math.abs(x - view.x) < vx + r && y > view.y - vy - r && y < view.y + vy + r + 3;
  // ground
  g.drawImage(land.base, 0, 0, W * T, H * T);
  if (x1 > x0 && y1 > y0) { g.save(); g.scale(1 / 3, 1 / 3); g.fillStyle = pattern(g, 'grass'); g.globalAlpha = view.z < .8 ? .7 : 1; g.fillRect(x0 * T * 3, y0 * T * 3, (x1 - x0) * T * 3, (y1 - y0) * T * 3); g.restore(); g.globalAlpha = 1; }
  if (land.water) {
    g.drawImage(land.water, 0, 0, W * T, H * T);
    if (thrift < 2) { veil ??= canvas(8, 8); const vw = Math.ceil(w / 2), vh = Math.ceil(h / 2); if (veil.width !== vw || veil.height !== vh) { veil.width = vw; veil.height = vh; } const q = veil.getContext('2d'), k = view.z / 2, qx = vw / 2 - view.x * T * k, qy = vh / 2 - view.y * T * k; q.setTransform(1, 0, 0, 1, 0, 0); q.clearRect(0, 0, vw, vh); const tm = calm ? 0 : t;
    for (const [dx, dy, a, sc] of [[7, 4, .5, .5], [-5, 6, .4, .72]]) { q.setTransform(k * sc, 0, 0, k * sc, qx + dx * tm * k, qy + dy * tm * k); q.globalAlpha = a; q.fillStyle = pattern(q, 'ripple'); q.fillRect(-qx / k / sc - 400, -qy / k / sc - 400 - Math.abs(dy * tm) / sc, vw / k / sc + 800 + Math.abs(dx * tm) * 2 / sc, vh / k / sc + 800 + Math.abs(dy * tm) * 2 / sc); }
    q.globalAlpha = 1; q.globalCompositeOperation = 'destination-in'; q.setTransform(k, 0, 0, k, qx, qy); q.drawImage(land.mask, 0, 0, W * T, H * T); q.globalCompositeOperation = 'source-over'; flat(); g.globalAlpha = .34; g.drawImage(veil, 0, 0, cw, ch); g.globalAlpha = 1; world(); }
  }
  const free = i => !game.occ[i] && !s.nodes[i] && game.known(i);
  if (view.z > .6) for (const [i, k, x, y] of land.deco) if (seen(x, y, 1) && free(i)) put(g, 'nature', k, x, y);
  // what stands on it
  const list = [], glows = [], tall = [];
  for (const o of s.sites) if (seen(o.x + 1, o.y + 2)) {
    const n = o.k === 'camp' ? (o.done ? 'campx' : 'camp_') : 'ruin'; put(g, 'shadows', n, o.x, o.y); put(g, 'buildings', n, o.x, o.y);
    if (o.k === 'ruin' && !o.done) { put(g, 'shadows', 'chest', o.x, o.y); put(g, 'buildings', 'chest', o.x, o.y); const f = (t * .6) % 1; g.globalAlpha = 1 - f; ringAt(g, '#ffe58a', (o.x + 1) * T, (o.y + 1.2) * T, 12 + 24 * f); g.globalAlpha = 1; for (let i = 0; i < 4; i++) { const q = (t * .8 + i / 4) % 1; oval(g, `rgba(255,232,150,${1 - q})`, (o.x + .7 + i * .2) * T, (o.y + 1.1 - q * .8) * T, 1.3, 1.3); } }
    if (o.k === 'camp' && !o.done) { tall.push(() => { flame(g, o.x + 1, o.y + 1.58, t, 1.1); flag(g, o.x + 1.02, o.y - 1.3, t, 1.1, '#2d1b26'); }); glows.push([o.x + 1, o.y + 1.6, 100, .8]); }
    if (ui.site === o.id) frame(g, o.x, o.y, 2);
  }
  for (const k in s.nodes) { const x = k % W, y = Math.floor(k / W); if (seen(x, y) && game.known(k)) list.push([y + .82, 0, s.nodes[k], x, y, +k]); }
  for (const b of game.town) if (seen(b.x + size(b) / 2, b.y + size(b) / 2, size(b) / 2 + 2)) list.push([b.k === 'farm' ? b.y : b.y + size(b) - .12, 1, b]);
  for (const u of game.everyone) if (!u.in && seen(u.x, u.y) && (!game.hostile(u) || game.sees(u.x, u.y))) list.push([u.y, 2, u]);
  list.sort((a, b) => a[0] - b[0]);
  const nodePic = (o, k) => o.k === 'tree' ? 'tree' + (o.v < 2 ? (o.v === 0 ? k % 2 : 2 + k % 2) : rnd(k) < (s.land === 2 ? .35 : .6) ? 4 : k % 7 ? 2 : 5) : o.k + (k % 2), nx = (o, x, k) => x + (o.k === 'tree' ? (rnd(k) - .5) * .34 : (rnd(k) - .5) * .16), ny = (y, k) => y + .32 + (rnd(k + 9) - .5) * .16;
  const walls = o => { const a = (dx, dy) => { const q = game.occ[(o.y + dy) * W + o.x + dx]; return q && ['wall', 'tower'].includes(game.byId.get(q)?.k) ? 1 : 0; }; return 'wall' + (a(-1, 0) + 2 * a(1, 0) + 4 * a(0, -1) + 8 * a(0, 1)); }, picOf = o => o.k === 'wall' ? walls(o) : picture(o, o.k === 'castle' ? game.stageOf(o) : 0);
  const aimed = new Set(); for (const i of ui.sel) { const u = game.byId.get(i); if (u?.do === 'attack') aimed.add(u.at); }
  for (const [, kind, o, x, y, k] of list) { // shadows and rings lie flat, under everything
    if (kind === 0) { put(g, 'shadows', nodePic(o, k), nx(o, x, k), ny(y, k)); if (ui.node == k) ringAt(g, '#fff', (x + .5) * T, (y + .72) * T, 18, 2.4); }
    else if (kind === 1) { if (o.done >= 1) put(g, 'shadows', picOf(o), o.x, o.y); else { put(g, 'shadows', 'scaffold' + size(o), o.x, o.y, .7); } if (ui.bld === o.id) frame(g, o.x, o.y, size(o)); }
    else { const r = 9.5 * (o.k === 'ram' || o.k === 'engine' ? 3.2 : SCALE[o.k] || MAN); if (aimed.has(o.id)) { const q = (t * 1.5) % 1; g.globalAlpha = 1 - q; ringAt(g, '#fff', o.x * T, o.y * T, r + 9 * q, 2.6); g.globalAlpha = 1; } if (game.hostile(o)) { oval(g, 'rgba(255,60,40,.2)', o.x * T, o.y * T, r, r * .55); ringAt(g, 'rgba(255,74,53,.9)', o.x * T, o.y * T, r, 1.6); } if (ui.sel.has(o.id)) { oval(g, 'rgba(255,255,255,.22)', o.x * T, o.y * T, 13.5, 7.4); ringAt(g, '#fff', o.x * T, o.y * T, 13.5, 2.4); } }
  }
  for (const [, kind, o, x, y, k] of list) {
    rival = !!s.versus && kind > 0 && game.hostile(o) && !UNIT[o.k]?.foe;
    if (kind === 0) {
      const n = nodePic(o, k), px = nx(o, x, k), py = ny(y, k);
      if (o.k === 'tree' && !calm && !thrift) { const by = (py + .35) * T, sway = Math.sin(t * 1.3 + x * .6 + y * .35) * .022 + Math.sin(t * 2.9 + k) * .007; g.save(); g.transform(1, 0, -sway, 1, sway * by, 0); put(g, 'nature', n, px, py); g.restore(); } else put(g, 'nature', n, px, py);
    } else if (kind === 1) building(o);
    else { const hurt = t - (ui.hurt[o.id] ?? -9), kx = hurt < .15 ? (ui.push[o.id] || 0) * .09 : 0; if (s.ford[Math.floor(o.y) * W + Math.floor(o.x)] && o.path.length) { const f = (t * 1.6 + o.id * .3) % 1; g.globalAlpha = .7 * (1 - f); ringAt(g, '#fff', o.x * T, o.y * T, 6 + 9 * f, 1.4); g.globalAlpha = 1; } person(g, kx ? { ...o, x: o.x + kx } : o, t); }
  }
  rival = false;
  function building(o) {
    const n = size(o), px = o.x * T, py = (o.y + n) * T, name = picOf(o);
    if (o.done < 1) { put(g, 'buildings', 'scaffold' + n, o.x, o.y); putPart(g, name, o.x, o.y, Math.max(.02, o.done), n); tall.push(() => bar(g, px + n * T / 2, py + 4, n * T * .7, o.done, C.gold)); return; }
    const hurt = t - (ui.hurt[o.id] ?? -9), jx = hurt < .2 ? Math.sin(t * 70) * .05 : 0; put(g, 'buildings', name, o.x + jx, o.y);
    if (o.k === 'castle' && s.up && !rival) { put(g, 'buildings', 'scaffold4', o.x, o.y, .92); for (let i = 0; i < 3; i++) { const f = (t * .7 + i / 3) % 1; puff(g, '#d8c8a4', px + (.6 + i * 1.4) * T, py - f * 26, 6 + f * 12, .5 * (1 - f)); } }
    for (const f of FLAGS[name] || []) flag(g, o.x + f[0], o.y + f[1], t, f[2], f[4] || (rival ? rivalFlag : flagColor) || C.flag, f[3]);
    if (name === 'castle0') flame(g, o.x + 1.6, o.y + 2.7, t, 1.2);
    const c = SMOKE[name]; if (c) for (let i = 0; i < 4; i++) { const f = (t * .22 + i / 4 + o.id * .13) % 1; puff(g, '#e9e6e2', (o.x + c[0]) * T + f * f * 22 + Math.sin(t + i * 2) * 1.5, (o.y + c[1]) * T - f * 40, 3.5 + f * 10, .5 * (1 - f) * Math.min(1, f * 6)); }
    if (o.hp < o.max * .5) for (let i = 0; i < n * 2; i++) { const f = (t * .55 + i * .37) % 1; puff(g, '#4a4650', px + (i + .5) * T / 2 + Math.sin(t + i) * 4, py - 24 - f * 52, 6 + f * 14, .6 * (1 - f)); if (i % 2) flame(g, o.x + (i + .5) / 2, o.y + n - .7 - (i % 3) * .3, t + i, .7); }
    if (ATLAS.glow[name]) glows.push([o.x + n / 2, o.y + n * (o.k === 'tower' ? -.4 : .55), o.k === 'castle' ? 210 : o.k === 'tower' ? 120 : 95, o.k === 'castle' ? .95 : .72, name, o]); else if (o.k === 'castle') glows.push([o.x + 1.6, o.y + 2.6, 190, 1]);
    const hid = s.bell ? game.inside(o) : 0; if (hid) tall.push(() => { oval(g, C.gold, px + n * T / 2, o.y * T - 10, 10, 10); g.fillStyle = '#2a2100'; g.font = '800 13px "Alegreya Sans",sans-serif'; g.textAlign = 'center'; g.fillText(hid, px + n * T / 2, o.y * T - 5.5); });
    if (o.hp < o.max || ui.bld === o.id) tall.push(() => bar(g, px + n * T / 2, py + 4, n * T * .7, o.hp / o.max));
  }
  // light: a small picture of the light falling on the scene is multiplied over it, so lamps push the night back
  const L = daylight(game), dk = darkness(game);
  if (L.some(v => v < 252)) {
    if (!lampPic) { lampPic = canvas(128, 128); const q = lampPic.getContext('2d'), f = q.createRadialGradient(64, 64, 0, 64, 64, 64); f.addColorStop(0, 'rgba(255,196,120,1)'); f.addColorStop(.35, 'rgba(255,170,90,.55)'); f.addColorStop(1, 'rgba(255,140,60,0)'); q.fillStyle = f; q.fillRect(0, 0, 128, 128); }
    lamp ??= canvas(8, 8); const lw = Math.ceil(w / 5), lh = Math.ceil(h / 5); if (lamp.width !== lw || lamp.height !== lh) { lamp.width = lw; lamp.height = lh; } const q = lamp.getContext('2d'); q.globalAlpha = 1; q.globalCompositeOperation = 'source-over'; box(q, 0, 0, lw, lh, `rgb(${L.map(Math.round)})`); q.globalCompositeOperation = 'lighter';
    if (dk > 0) for (const [x, y, r, a, , o] of glows) lampAt(q, lw / 2 + (x - view.x) * T * view.z / 5, lh / 2 + (y - view.y) * T * view.z / 5, r * view.z / 5 * (1 + Math.sin(t * 6 + (o?.id || 3)) * .025), a * dk);
    if (dk > 0) for (const u of s.units) if (!u.in && !game.hostile(u) && u.k !== 'villager') lampAt(q, lw / 2 + (u.x - view.x) * T * view.z / 5, lh / 2 + (u.y - .3 - view.y) * T * view.z / 5, 46 * view.z / 5, .3 * dk);
    flat(); g.globalCompositeOperation = 'multiply'; g.drawImage(lamp, 0, 0, cw, ch); world();
    if (dk > 0) { g.globalCompositeOperation = 'lighter'; for (const [, , , , n, o] of glows) if (n) put(g, 'glow', n, o.x, o.y, dk * .8); for (let i = 0; i < 26; i++) { const bx = x0 + ((rnd(i) * 40 + Math.sin(t * .3 + i) * 1.2) % Math.max(1, x1 - x0)), by = y0 + ((rnd(i + 50) * 40 + Math.cos(t * .37 + i * 2) * .9) % Math.max(1, y1 - y0)), a = Math.max(0, Math.sin(t * 1.4 + i * 1.7)) * dk; if (game.sees(bx, by)) { oval(g, `rgba(190,255,110,${a * .25})`, bx * T, by * T, 4, 4); oval(g, `rgba(230,255,170,${a})`, bx * T, by * T, 1.1, 1.1); } } }
    g.globalCompositeOperation = 'source-over';
  }
  // cloud shadows by day, and a few birds
  if (dk < .5 && x1 > x0 && !thrift) {
    const tm = calm ? 0 : t, k = 5.2; g.save(); g.beginPath(); g.rect(0, 0, W * T, H * T); g.clip(); g.filter = 'none'; g.globalAlpha = .13 * (1 - dk * 2); g.globalCompositeOperation = 'multiply'; g.translate(tm * 9 % (256 * k), tm * 4 % (256 * k)); g.scale(k, k); g.fillStyle = cloudShade(g); g.fillRect(-256, -256, W * T / k + 512, H * T / k + 512); g.restore();
    if (!calm) for (let i = 0; i < 5; i++) { const q = (t * .028 + i * .017 + Math.floor(i / 3) * .4) % 1, bx = -4 + q * (W + 8), by = 14 + Math.floor(i / 3) * 18 + (i % 3) * .9 + Math.sin(q * 9) * 2, f = Math.sin(t * 9 + i) * 3.2; g.strokeStyle = 'rgba(20,28,30,.18)'; g.lineWidth = 2; bird(bx * T + 26, by * T + 52, f); g.strokeStyle = '#f4f2ea'; g.lineWidth = 2; bird(bx * T, by * T, f); }
  }
  function bird(x, y, f) { g.beginPath(); g.moveTo(x - 6, y - f); g.quadraticCurveTo(x - 2.5, y - 1.5 - f * .3, x, y); g.quadraticCurveTo(x + 2.5, y - 1.5 - f * .3, x + 6, y - f); g.stroke(); }
  if (s.fog) {
    const first = fogFor !== s; fogFor = s; fogImage(game, first); g.imageSmoothingQuality = 'high'; g.drawImage(mist, 0, 0, W * T, H * T);
    if (!thrift) mistTop(g, game, view, w, h, cw, ch, t, flat); world();
  }
  for (const f of tall) f();
  for (const [, kind, o] of list) if (kind === 2) { const m = o.max || UNIT[o.k].hp; if (o.hp < m) bar(g, o.x * T, o.y * T - ({ brute: 53, warlord: 70, ram: 53, engine: 53 }[o.k] || 39), o.k === 'warlord' ? 38 : 20, o.hp / m, game.hostile(o) ? '#ff5d47' : null); if (o.sq) label(g, o.sq, o.x * T + 14, o.y * T + 5, 13, C.gold, 3); }
  for (const e of ui.fx) { // short-lived effects
    const f = (t - e.t) / e.d; if (f < 0 || f > 1) continue;
    if (e.type === 'arrow') { const x = e.x + (e.tx - e.x) * f, y = e.y + (e.ty - e.y) * f - Math.sin(f * 3.14) * .5, a = Math.atan2(e.ty - e.y - Math.cos(f * 3.14) * 1.5, e.tx - e.x); g.save(); g.translate(x * T, y * T); g.rotate(a); const q = g.createLinearGradient(-20, 0, 6, 0); q.addColorStop(0, 'rgba(255,255,255,0)'); q.addColorStop(1, 'rgba(255,255,255,.5)'); box(g, -20, -.6, 26, 1.2, q); box(g, -6, -.7, 13, 1.4, '#8a5c36'); box(g, -8, -1.8, 4, 3.6, '#f6ead0'); g.fillStyle = '#e4e9f2'; g.beginPath(); g.moveTo(6, -2.2); g.lineTo(11, 0); g.lineTo(6, 2.2); g.fill(); g.restore(); }
    else if (e.type === 'text') { g.globalAlpha = 1 - f * f; label(g, e.text, e.x * T, e.y * T - 28 - f * 22, 14, e.c); g.globalAlpha = 1; }
    else if (e.type === 'puff') for (let i = 0; i < e.n; i++) { const a = i / e.n * TAU + e.t, r = e.r * Math.sqrt(f) * (.7 + .5 * rnd(i)); puff(g, e.c, (e.x + Math.cos(a) * r) * T, (e.y + Math.sin(a) * r * .55 - f * .5) * T, (6 + 9 * f) * Math.min(1.6, .7 + e.r * .3), .75 * (1 - f)); }
    else if (e.type === 'bits') for (let i = 0; i < e.n; i++) { const a = rnd(i + e.t) * TAU, v = .4 + rnd(i * 3 + e.t) * .7; g.save(); g.translate((e.x + Math.cos(a) * v * f) * T, (e.y - (.5 + rnd(i) * .6) * f * 1.5 + f * f * 1.4) * T); g.rotate(f * 9 + i); g.globalAlpha = 1 - f * f; box(g, -1.7, -1, 3.4, 2, e.c); g.restore(); }
    else if (e.type === 'fall') { g.globalAlpha = f < .5 ? 1 : 2 - 2 * f; person(g, e.u, 0, f); g.globalAlpha = 1; }
    else if (e.type === 'collapse') { const n = BUILD[e.k].s, k = e.k === 'wall' ? 'wall0' : picture({ k: e.k, id: 0 }, s.stage); putPart(g, k, e.bx + Math.sin(t * 60) * .05, e.by, 1 - f * f, n); }
    else if (e.type === 'ring') { g.globalAlpha = 1 - f; ringAt(g, e.c, e.x * T, e.y * T, 6 + 15 * f, 2.6); g.globalAlpha = 1; }
  }
  if (ui.order?.to) { // the arrow drawn while dragging an order
    const o = ui.order, c = { attack: '#ff5d47', work: C.gold, move: '#fff' }[o.kind], ax = o.x * T, ay = o.y * T, bx = o.to.x * T, by = o.to.y * T, a = Math.atan2(by - ay, bx - ax), L = Math.hypot(bx - ax, by - ay);
    if (L > 26) { g.lineCap = 'round'; for (const [col, lw] of [['rgba(16,20,36,.55)', 8], [c, 4.5]]) { g.strokeStyle = g.fillStyle = col; g.lineWidth = lw; g.setLineDash([10, 9]); g.lineDashOffset = -t * 40; g.beginPath(); g.moveTo(ax + Math.cos(a) * 14, ay + Math.sin(a) * 9); g.lineTo(bx - Math.cos(a) * 20, by - Math.sin(a) * 20); g.stroke(); g.setLineDash([]); } g.save(); g.translate(bx, by); g.rotate(a); g.beginPath(); g.moveTo(-4, 0); g.lineTo(-20, -9); g.lineTo(-15, 0); g.lineTo(-20, 9); g.closePath(); g.fill(); g.restore(); g.lineCap = 'butt'; }
    ringAt(g, c, bx, by, 15 + Math.sin(t * 8) * 2, 3); label(g, { attack: 'Attack', work: 'Work here', move: 'Move here' }[o.kind], bx, by - 34 / Math.max(.7, view.z) - 8, 15 / Math.max(.7, Math.min(1.4, view.z)), c);
  }
  const p = ui.ghost;
  if (p) {
    const n = BUILD[p.k].s, ok = game.fits(p.k, p.x, p.y), px = p.x * T, py = p.y * T; g.fillStyle = ok ? 'rgba(255,255,255,.3)' : 'rgba(226,50,40,.45)'; g.beginPath(); g.roundRect(px, py, n * T, n * T, 5); g.fill(); put(g, 'buildings', p.k === 'wall' ? 'wall0' : picture({ k: p.k, id: s.nid }, 0), p.x, p.y, ok ? .85 : .55); g.strokeStyle = ok ? '#fff' : '#ff5d47'; g.lineWidth = 2; g.stroke();
    if (p.k === 'tower') { g.setLineDash([6, 6]); g.lineDashOffset = -t * 10; g.beginPath(); g.arc((p.x + .5) * T, (p.y + .5) * T, 6.5 * T, 0, 7); g.stroke(); g.setLineDash([]); }
  }
  const r = ui.bld && game.byId.get(ui.bld); if (r?.rally != null) flag(g, r.rally % W + .5, Math.floor(r.rally / W) - .4, t, 1.4, C.flag, 1.2); if (r?.post) flag(g, r.post.x, r.post.y - 1.2, t, 1.4, C.flag, 1.2);
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (ui.box) { const b = ui.box; g.fillStyle = 'rgba(255,255,255,.16)'; g.strokeStyle = '#fff'; g.lineWidth = 2; g.fillRect(b.x, b.y, b.w, b.h); g.strokeRect(b.x, b.y, b.w, b.h); }
}
function frame(g, x, y, n) { g.strokeStyle = '#fff'; g.lineWidth = 2.4; const a = x * T - 4, b = y * T - 4, w = n * T + 8, c = Math.min(14, w * .28); g.fillStyle = 'rgba(255,255,255,.13)'; g.beginPath(); g.roundRect(a, b, w, w, 6); g.fill(); g.beginPath(); for (const [px, py, dx, dy] of [[a, b, 1, 1], [a + w, b, -1, 1], [a, b + w, 1, -1], [a + w, b + w, -1, -1]]) { g.moveTo(px + dx * c, py); g.lineTo(px, py); g.lineTo(px, py + dy * c); } g.stroke(); }
let shadeTile; function cloudShade(g) { if (!shadeTile) { shadeTile = canvas(256, 256); const q = shadeTile.getContext('2d'); q.drawImage(pic.cloud, 0, 0); q.globalCompositeOperation = 'source-in'; q.fillStyle = '#1c2a4a'; q.fillRect(0, 0, 256, 256); patterns.set('shade', g.createPattern(shadeTile, 'repeat')); } return patterns.get('shade'); }
let topC; function mistTop(g, game, view, w, h, cw, ch, t, flat) { // slow pale swirls inside the fog
  topC ??= canvas(8, 8); const S = 4, tw = Math.ceil(w / S), th = Math.ceil(h / S); if (topC.width !== tw || topC.height !== th) { topC.width = tw; topC.height = th; } const q = topC.getContext('2d'), k = view.z / S, qx = tw / 2 - view.x * T * k, qy = th / 2 - view.y * T * k, tm = calm ? 0 : t; q.setTransform(1, 0, 0, 1, 0, 0); q.globalCompositeOperation = 'source-over'; q.clearRect(0, 0, tw, th);
  for (const [v, sc] of [[6, 1.7], [-4, 2.6]]) { q.setTransform(k * sc, 0, 0, k * sc, qx + (v * tm * k) % (256 * k * sc), qy); q.globalAlpha = .55; q.fillStyle = pattern(q, 'cloud'); q.fillRect(-qx / k / sc - 512, -qy / k / sc - 512, tw / k / sc + 1024, th / k / sc + 1024); }
  q.globalAlpha = 1; q.globalCompositeOperation = 'destination-in'; q.setTransform(k, 0, 0, k, qx, qy); q.drawImage(mist, 0, 0, W * T, H * T); flat(); g.globalAlpha = .13; g.drawImage(topC, 0, 0, cw, ch); g.globalAlpha = 1;
}

export function minimap(g, n, game, view, vw, vh, ping) {
  const s = game.s, k = n / W, dot = (x, y, r, c) => { g.fillStyle = c; g.fillRect(x * k - (r - 1) * k / 2, y * k - (r - 1) * k / 2, r * k, r * k); }; prepare(s);
  g.drawImage(land.base, 0, 0, n, n); if (land.water) g.drawImage(land.water, 0, 0, n, n);
  for (const q in s.nodes) dot(q % W, Math.floor(q / W), 1.15, { tree: '#2f5f3c', rock: '#d3d4da', ore: '#ffd23f', berry: '#d6263f' }[s.nodes[q].k]);
  if (s.fog && mist) { g.imageSmoothingEnabled = true; g.drawImage(mist, 0, 0, n, n); }
  for (const o of s.sites) if (o.found && !o.done) { oval(g, '#fff', (o.x + 1) * k, (o.y + 1) * k, 7, 7); oval(g, o.k === 'camp' ? '#8a1f3a' : '#e0a100', (o.x + 1) * k, (o.y + 1) * k, 5, 5); }
  for (const b of game.town) { const bad = game.hostile(b); g.fillStyle = bad ? (b.k === 'castle' ? '#ff2d1a' : '#8a1f2a') : b.k === 'castle' ? '#fff' : '#2c4570'; g.fillRect(b.x * k, b.y * k, size(b) * k, size(b) * k); }
  for (const u of game.everyone) { const bad = game.hostile(u); if (!bad || game.sees(u.x, u.y)) dot(u.x, u.y, bad ? 2.6 : 1.4, bad ? '#ff2d1a' : '#fff'); }
  if (ping) { g.strokeStyle = '#ff2d1a'; g.lineWidth = n / 50; g.beginPath(); g.arc(ping.x * k, ping.y * k, n * .04 + n * .1 * ping.f, 0, 7); g.stroke(); }
  const ww = vw / view.z / T, wh = vh / view.z / T; g.strokeStyle = '#fff'; g.lineWidth = n / 80; g.strokeRect((view.x - ww / 2) * k, (view.y - wh / 2) * k, ww * k, wh * k);
}
