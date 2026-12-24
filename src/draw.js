// Paints a game state on a canvas. World units are tiles; one tile is T pixels before zoom.
import { W, H, BUILD, UNIT, DUSK, DAY, size, mid } from './sim.js';
export const T = 32;
const C = { stone: '#d8d3c6', stoneD: '#a9a597', stoneDD: '#7f7d75', slate: '#3f5f93', slateD: '#2c4570', wood: '#9a6a3f', woodD: '#6d472a', plaster: '#efe3c4', thatch: '#dcae52', thatchD: '#b98a37', flag: '#e2402f', dark: '#2a2630' };
const rnd = n => { const v = Math.sin(n * 127.1) * 43758.5453; return v - Math.floor(v); };

// ---- sprites are drawn once and reused. Origin is the bottom left of the footprint, y goes down.
const cache = new Map(), Q = 3;
function sprite(key, w, up, down, fn) {
  let s = cache.get(key);
  if (!s) { const c = document.createElement('canvas'); c.width = (w + 24) * Q; c.height = (up + down) * Q; const g = c.getContext('2d'); g.scale(Q, Q); g.translate(12, up); g.lineJoin = 'round'; fn(g); s = { c, w: w + 24, h: up + down, up }; cache.set(key, s); }
  return s;
}
const box = (g, x, y, w, h, f) => { g.fillStyle = f; g.fillRect(x, y, w, h); };
const poly = (g, f, ...p) => { g.fillStyle = f; g.beginPath(); for (let i = 0; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.closePath(); g.fill(); };
const oval = (g, f, x, y, a, b) => { g.fillStyle = f; g.beginPath(); g.ellipse(x, y, a, b, 0, 0, 7); g.fill(); };
const shade = (g, x, y, a, b) => oval(g, 'rgba(24,34,22,.26)', x, y, a, b);
function flag(g, x, y, h = 16, s = 1) { box(g, x, y - h, 1.6, h, C.dark); poly(g, C.flag, x + 1.6, y - h, x + 1.6 + 13 * s, y - h + 3.5, x + 1.6, y - h + 8); }
function stones(g, x, y, w, h, seed = 1) { g.fillStyle = 'rgba(90,88,80,.28)'; for (let i = 0; i < w * h / 70; i++) g.fillRect(x + rnd(seed + i) * (w - 6), y + rnd(seed + i + 50) * (h - 3), 5, 2); }
function battlement(g, x, y, w, n) { const s = w / (2 * n - 1); for (let i = 0; i < n; i++) { box(g, x + i * 2 * s, y - 5, s, 5.5, C.stone); box(g, x + i * 2 * s, y - 5, s, 1.5, '#efebdf'); } }
function block(g, x, y, w, h, top, n) { // stone block seen from the front with a flat roof
  box(g, x, y - h - top, w, top, C.stoneDD); battlement(g, x, y - h - top + 1, w, n);
  box(g, x, y - h, w, h, C.stone); box(g, x + w * .72, y - h, w * .28, h, C.stoneD); stones(g, x, y - h + 3, w, h - 4, w + h); battlement(g, x, y - h, w, n);
}
function cone(g, x, y, w, h) { poly(g, C.slate, x - 3, y, x + w / 2, y - h, x + w + 3, y); poly(g, C.slateD, x + w * .62, y, x + w / 2, y - h, x + w + 3, y); g.fillStyle = C.slateD; g.beginPath(); g.ellipse(x + w / 2, y, w / 2 + 3, 3, 0, 0, Math.PI); g.fill(); }
function turret(g, x, y, w, h, roof) { box(g, x, y - h, w, h, C.stone); box(g, x + w * .65, y - h, w * .35, h, C.stoneD); stones(g, x, y - h, w, h, x + h); box(g, x - 2, y - h, w + 4, 5, C.stoneDD); box(g, x + w / 2 - 1.5, y - h * .6, 3, 8, C.dark); if (roof) cone(g, x, y - h, w, roof); else battlement(g, x - 2, y - h, w + 4, 3); }
function gable(g, x, y, w, h, roof, a, b) { // a house with its long side to us
  box(g, x, y - h, w, h, C.plaster); box(g, x, y - 3, w, 3, C.stoneD);
  g.fillStyle = C.wood; for (const p of [0, .33, .66]) g.fillRect(x + w * p, y - h, 2.5, h); g.fillRect(x + w - 2.5, y - h, 2.5, h); g.fillRect(x, y - h, w, 2.5);
  poly(g, a, x - 5, y - h + 3, x + 5, y - h - roof, x + w - 5, y - h - roof, x + w + 5, y - h + 3); g.strokeStyle = b; g.lineWidth = 1.2;
  for (let i = 1; i < 5; i++) { g.beginPath(); g.moveTo(x - 5 + i * 2, y - h + 3 - i * (roof + 3) / 5); g.lineTo(x + w + 5 - i * 2, y - h + 3 - i * (roof + 3) / 5); g.stroke(); }
  box(g, x + 4, y - h - roof - 1.5, w - 8, 3, b);
}
const win = (g, x, y) => { box(g, x - 1, y - 1, 7, 8, C.woodD); box(g, x, y, 5, 6, '#ffd978'); };
const door = (g, x, y, w, h) => { g.fillStyle = C.woodD; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - h + w / 2); g.arc(x + w / 2, y - h + w / 2, w / 2, Math.PI, 0); g.lineTo(x + w, y); g.fill(); };
function tent(g, x, y, w, h, c, d) { shade(g, x + w / 2, y, w / 2 + 3, 5); poly(g, c, x, y, x + w / 2, y - h, x + w, y); poly(g, d, x + w / 2, y - h, x + w, y, x + w * .72, y); poly(g, C.dark, x + w * .4, y, x + w / 2, y - h * .6, x + w * .6, y); }

const ART = {
  castle0(g) {
    shade(g, 64, -52, 66, 56); oval(g, '#b79a68', 64, -54, 58, 46);
    for (let i = 0; i < 17; i++) { const a = 3.3 + i * .185; box(g, 62 + Math.cos(a) * 58, -56 + Math.sin(a) * 44 - 15, 5, 19, i % 2 ? C.wood : '#87592f'); }
    tent(g, 12, -46, 44, 34, C.plaster, '#cbbd97'); tent(g, 66, -56, 50, 42, C.flag, '#a92c20'); tent(g, 82, -14, 34, 25, C.plaster, '#cbbd97'); flag(g, 90, -96, 18);
    for (let i = 0; i < 7; i++) oval(g, C.stoneDD, 46 + Math.cos(i) * 10, -20 + Math.sin(i) * 5, 3, 2.4); box(g, 38, -22, 16, 3, C.woodD);
    poly(g, '#ff9b2f', 39, -21, 42, -32, 45, -27, 48, -37, 51, -27, 53, -21); poly(g, '#ffe07a', 43, -21, 47, -30, 50, -21);
  },
  castle1(g) {
    shade(g, 66, -8, 70, 14); oval(g, '#b79a68', 64, -20, 64, 26);
    gable(g, 26, -44, 92, 26, 34, C.thatchD, '#94692a');
    gable(g, 8, -10, 74, 30, 32, C.thatch, C.thatchD); door(g, 36, -10, 16, 22); win(g, 16, -30); win(g, 66, -30);
    box(g, 88, -58, 26, 50, C.wood); box(g, 106, -58, 8, 50, C.woodD); for (let i = 0; i < 6; i++) box(g, 88, -56 + i * 8, 26, 1.2, C.woodD); box(g, 84, -64, 34, 7, C.woodD); poly(g, C.thatch, 81, -64, 101, -88, 121, -64); poly(g, C.thatchD, 101, -88, 121, -64, 108, -64); flag(g, 100, -86, 20);
    for (let i = 0; i < 4; i++) { box(g, 2 + i * 7, -14, 5, 14, i % 2 ? C.wood : '#87592f'); }
  },
  castle2(g) {
    shade(g, 66, -8, 72, 14); block(g, 4, -46, 120, 26, 10, 12); block(g, 30, -30, 68, 74, 16, 6);
    win(g, 44, -84); win(g, 62, -84); win(g, 80, -84); win(g, 53, -62); win(g, 71, -62);
    turret(g, 0, -6, 24, 54, 0); turret(g, 104, -6, 24, 54, 0); block(g, 22, -4, 84, 26, 6, 9); door(g, 54, -4, 20, 24); flag(g, 63, -120, 24, 1.3); flag(g, 11, -64, 16); flag(g, 115, -64, 16);
    box(g, 36, -92, 0, 0, C.flag);
  },
  castle3(g) {
    shade(g, 66, -8, 76, 15); turret(g, 2, -62, 24, 62, 34); turret(g, 102, -62, 24, 62, 34); block(g, 20, -62, 88, 34, 8, 9);
    block(g, 34, -34, 60, 92, 14, 6); turret(g, 28, -34, 16, 112, 30); turret(g, 84, -34, 16, 112, 30); turret(g, 54, -110, 20, 36, 32);
    for (const y of [-112, -90, -68]) { win(g, 51, y); win(g, 72, y); } poly(g, C.flag, 60, -120, 69, -120, 69, -92, 64.5, -87, 60, -92); 
    block(g, 10, -4, 108, 32, 7, 11); turret(g, -6, -2, 30, 58, 38); turret(g, 104, -2, 30, 58, 38);
    box(g, 44, -48, 40, 46, C.stone); box(g, 74, -48, 10, 46, C.stoneD); battlement(g, 44, -48, 40, 5); door(g, 53, -2, 22, 30); g.strokeStyle = C.stoneD; g.lineWidth = 1; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(56 + i * 5, -3); g.lineTo(56 + i * 5, -26); g.stroke(); }
    flag(g, 8, -96, 16); flag(g, 118, -96, 16); flag(g, 63.5, -176, 20, 1.4); flag(g, 13, -156, 14); flag(g, 113, -156, 14);
  },
  house(g) { shade(g, 34, -5, 36, 9); gable(g, 6, -8, 52, 20, 24, '#c9573c', '#9b3d2a'); door(g, 27, -8, 11, 16); win(g, 12, -22); win(g, 46, -22); box(g, 44, -60, 8, 18, C.stoneD); },
  farm(g) { box(g, 1, -63, 62, 62, '#8b6a3e'); for (let i = 0; i < 6; i++) { box(g, 4, -58 + i * 10, 56, 4, '#76572f'); for (let j = 0; j < 11; j++) { const x = 5 + j * 5, y = -57 + i * 10; box(g, x, y - 5 - rnd(i * 11 + j) * 3, 2.4, 8, i % 2 ? '#e3c04b' : '#d2a93a'); box(g, x, y, 2.4, 3, '#7f9a3b'); } } g.strokeStyle = C.wood; g.lineWidth = 2; g.strokeRect(1, -63, 62, 62); for (const x of [0, 21, 42, 61]) { box(g, x, -68, 3, 8, C.woodD); box(g, x, -7, 3, 8, C.woodD); } },
  store(g) { shade(g, 34, -5, 36, 9); box(g, 5, -30, 54, 24, C.woodD); poly(g, C.slate, 0, -28, 12, -54, 52, -54, 64, -28); g.strokeStyle = C.slateD; g.lineWidth = 1.2; for (let i = 1; i < 4; i++) { g.beginPath(); g.moveTo(i * 3, -28 - i * 6.5); g.lineTo(64 - i * 3, -28 - i * 6.5); g.stroke(); } for (const x of [5, 31, 56]) box(g, x, -30, 3.5, 24, C.wood); for (let i = 0; i < 6; i++) { oval(g, '#c79257', 13 + (i % 3) * 7 + (i > 2 ? 3 : 0), -10 - (i > 2 ? 6 : 0), 3.6, 3.6); oval(g, C.wood, 13 + (i % 3) * 7 + (i > 2 ? 3 : 0), -10 - (i > 2 ? 6 : 0), 1.8, 1.8); } box(g, 38, -16, 14, 10, C.stone); box(g, 41, -22, 9, 7, C.stoneD); },
  market(g) { shade(g, 34, -5, 36, 9); box(g, 5, -34, 3.5, 30, C.woodD); box(g, 55, -34, 3.5, 30, C.woodD); box(g, 8, -30, 48, 14, '#7a5230'); box(g, 4, -18, 56, 13, C.wood); box(g, 4, -18, 56, 2.5, '#c08a54'); for (let i = 0; i < 5; i++) { oval(g, '#d6263f', 10 + i * 3.6, -20, 2.4, 2.4); oval(g, '#ffd23f', 46 + i * 2.4, -19.5, 2.2, 1.7); } box(g, 30, -25, 10, 7, C.stone); box(g, 30, -25, 10, 2, '#efebdf'); for (let i = 0; i < 8; i++) { const f = i % 2 ? '#f6efdc' : '#2b9c8c', x = i * 8; poly(g, f, 5 + i * 6.75, -52, 5 + (i + 1) * 6.75, -52, x + 8, -34, x, -34); g.fillStyle = f; g.beginPath(); g.arc(x + 4, -34, 4, 0, Math.PI); g.fill(); } flag(g, 31, -52, 14); },
  barracks(g) { shade(g, 50, -6, 54, 10); block(g, 6, -8, 84, 34, 14, 8); gable(g, 14, -38, 66, 10, 20, C.slate, C.slateD); door(g, 40, -8, 16, 22); for (const x of [16, 68]) { poly(g, C.flag, x, -36, x + 11, -36, x + 11, -19, x + 5.5, -14, x, -19); oval(g, '#ffd23f', x + 5.5, -27, 3, 3); } flag(g, 82, -54, 18); },
  tower(g) { shade(g, 18, -3, 19, 6); turret(g, 5, -2, 22, 48, 0); box(g, 6, -76, 2, 22, C.woodD); box(g, 24, -76, 2, 22, C.woodD); cone(g, 4, -70, 24, 20); flag(g, 15, -88, 9, .7); },
  tree0(g) { shade(g, 17, -4, 14, 5); box(g, 14, -14, 5, 11, C.woodD); for (const [y, w] of [[-10, 14], [-20, 12], [-30, 9]]) { poly(g, '#2c6650', 16.5 - w, y, 16.5, y - 19, 16.5 + w, y); poly(g, '#1f4f40', 16.5, y - 19, 16.5 + w, y, 20, y); } },
  tree1(g) { shade(g, 17, -4, 15, 5); box(g, 14, -16, 5, 13, C.woodD); oval(g, '#2f6b45', 16, -27, 14, 13); oval(g, '#3f8452', 13, -31, 9, 8); oval(g, '#54995c', 11, -34, 4, 3.4); },
  tree2(g) { shade(g, 17, -4, 14, 5); box(g, 14, -15, 5, 12, '#5d3f2a'); oval(g, '#35744a', 10, -22, 9, 8); oval(g, '#2a6044', 22, -23, 10, 9); oval(g, '#468b55', 16, -31, 10, 9); oval(g, '#5fa562', 14, -35, 4, 3); },
  rock(g) { shade(g, 17, -4, 16, 6); poly(g, '#9b9ca3', 2, -5, 6, -20, 15, -27, 25, -21, 30, -5); poly(g, '#c6c7cb', 6, -20, 15, -27, 18, -16, 9, -11); poly(g, '#7c7d88', 18, -16, 25, -21, 30, -5, 19, -5); },
  ore(g) { ART.rock(g); for (const [x, y, r] of [[10, -15, 3], [17, -21, 2.6], [22, -12, 3.2], [13, -8, 2.2]]) { oval(g, '#b97f10', x, y + .8, r, r); oval(g, '#ffd23f', x, y, r, r * .85); oval(g, '#fff2b0', x - .8, y - .8, r * .35, r * .3); } },
  berry(g) { shade(g, 17, -4, 15, 5); oval(g, '#3d7a3f', 16, -11, 14, 10); oval(g, '#549a4b', 13, -14, 9, 6); for (let i = 0; i < 9; i++) oval(g, i % 3 ? '#d6263f' : '#f05468', 6 + rnd(i) * 21, -5 - rnd(i + 9) * 13, 2, 2); },
};
export function art(k, stage = 0) {
  const key = k === 'castle' ? 'castle' + stage : k, n = (BUILD[k]?.s || 1) * T;
  if (k === 'wall') return sprite('wall', 32, 60, 8, g => wall(g, true, true, false));
  return sprite(key, n, k === 'castle' ? 215 : 100, 12, ART[key]);
}
function wall(g, w, e, s) { const x = w ? 0 : 5, x2 = e ? 32 : 27; if (!s) shade(g, 16, -1, 17, 4); box(g, x, -48, x2 - x, 32, '#c2bdae'); box(g, x, -48, x2 - x, 4, C.stoneD); if (!s) { box(g, x, -16, x2 - x, 16, C.stone); stones(g, x, -15, x2 - x, 14, 3); battlement(g, x, -16, x2 - x, 3); } else { box(g, x, -48, 4, 32, C.stone); box(g, x2 - 4, -48, 4, 32, C.stoneD); } }

function terrain(s) { // painted once per map
  const c = document.createElement('canvas'); c.width = W * T; c.height = H * T; const g = c.getContext('2d');
  box(g, 0, 0, c.width, c.height, ['#8fae55', '#8cb25c', '#769a50', '#a5a95f'][s.land || 0]);
  if (s.land === 3) for (let i = 0; i < 150; i++) oval(g, i % 2 ? 'rgba(150,146,132,.35)' : 'rgba(196,182,138,.35)', rnd(i + 40) * c.width, rnd(i + 340) * c.height, 8 + rnd(i) * 34, 5 + rnd(i) * 18);
  for (let i = 0; i < 420; i++) { const x = rnd(i + s.seed) * c.width, y = rnd(i + 999 + s.seed) * c.height, r = 20 + rnd(i + 5) * 70; oval(g, ['rgba(164,190,98,.25)', 'rgba(110,146,66,.24)', 'rgba(190,196,104,.18)'][i % 3], x, y, r, r * .7); }
  const m = W / 2 * T; for (let i = 0; i < 60; i++) oval(g, 'rgba(186,160,104,.1)', m + (rnd(i) - .5) * 190, m + (rnd(i + 60) - .5) * 180, 30 + rnd(i + 7) * 30, 24 + rnd(i + 8) * 22);
  for (let i = 0; i < 2600; i++) { const x = rnd(i * 3.1) * c.width, y = rnd(i * 7.7) * c.height; g.fillStyle = i % 9 ? 'rgba(84,118,50,.5)' : ['#f3efe0', '#f2d45c', '#e58fa0'][i % 3]; if (i % 9) { g.fillRect(x, y, 1.4, 4); g.fillRect(x + 2.5, y + 1, 1.4, 3); } else g.fillRect(x, y, 2.4, 2.4); }
  const deep = Object.keys(s.water).map(Number), shoal = Object.keys(s.ford).map(Number), w = [...deep, ...shoal];
  for (const [r, f] of [[31, '#d9c98d'], [27, '#4f9fb0'], [23, '#3b87a3']]) for (const k of w) oval(g, f, (k % W + .5) * T, (Math.floor(k / W) + .5) * T, r, r);
  for (const k of shoal) oval(g, '#8fc3b4', (k % W + .5) * T, (Math.floor(k / W) + .5) * T, 23, 23);
  for (const k of shoal) for (let i = 0; i < 3; i++) { const x = (k % W + rnd(k + i)) * T, y = (Math.floor(k / W) + rnd(k + i + 7)) * T; oval(g, 'rgba(40,80,80,.35)', x, y + 1.5, 5, 3.4); oval(g, i % 2 ? '#c9c5b4' : '#b2ad9c', x, y, 4.6, 3); }
  g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 1.5; for (const k of deep) if (k % 3 === 0) { const x = (k % W + .3) * T, y = (Math.floor(k / W) + .5) * T; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 5, y - 3, x + 10, y); g.stroke(); }
  return c;
}
const RELIC = {
  ruin(g) { shade(g, 34, -10, 38, 16); oval(g, '#b9b39f', 32, -26, 28, 20); for (let i = 0; i < 9; i++) box(g, 10 + rnd(i) * 40, -40 + rnd(i + 9) * 30, 8, 5, i % 2 ? '#a39d8b' : '#cfc9b6'); for (const [x, y, h] of [[6, -34, 34], [46, -36, 22], [8, -8, 16], [48, -8, 30]]) { box(g, x, y - h, 9, h, C.stone); box(g, x + 6, y - h, 3, h, C.stoneD); box(g, x - 1.5, y - 4, 12, 4, C.stoneDD); poly(g, '#efebdf', x, y - h, x + 3, y - h - 4, x + 6, y - h + 1, x + 9, y - h - 2, x + 9, y - h + 3, x, y - h + 3); oval(g, '#6f9a55', x + 2, y - 3, 3, 4); } },
  chest(g) { box(g, 22, -28, 20, 12, C.wood); poly(g, '#b27c49', 22, -28, 24, -34, 40, -34, 42, -28); box(g, 22, -28, 20, 2, C.dark); box(g, 30, -30, 4, 6, '#ffd23f'); },
  camp(g) { shade(g, 34, -12, 44, 22); oval(g, '#8d7350', 32, -28, 38, 27); for (let i = 0; i < 13; i++) { const a = 3.2 + i * .24; poly(g, C.woodD, 30 + Math.cos(a) * 38, -26 + Math.sin(a) * 27, 33 + Math.cos(a) * 38, -46 + Math.sin(a) * 27, 36 + Math.cos(a) * 38, -26 + Math.sin(a) * 27); } tent(g, 2, -30, 30, 28, '#5a3245', '#40202f'); tent(g, 34, -34, 32, 30, '#5a3245', '#40202f'); box(g, 31, -72, 2.5, 40, C.woodD); poly(g, '#2d1b26', 33, -72, 50, -66, 33, -58); oval(g, '#e9e2cf', 39, -66, 2.6, 2.6); for (let i = 0; i < 5; i++) oval(g, C.stoneDD, 32 + Math.cos(i * 1.3) * 8, -12 + Math.sin(i * 1.3) * 4, 2.6, 2); poly(g, '#ff9b2f', 26, -12, 29, -22, 32, -17, 35, -25, 38, -12); },
  camp0(g) { oval(g, '#8d7350', 32, -28, 36, 25); oval(g, '#4a4038', 32, -26, 15, 9); for (let i = 0; i < 6; i++) box(g, 14 + rnd(i) * 34, -44 + rnd(i + 4) * 32, 12, 3, C.woodD); },
};
const relic = k => sprite('r-' + k, 64, 110, 16, RELIC[k]);
let mist, mistG, mistD, mistA;
function fogImage(game, first) { // one pixel per tile, eased over time; the browser smooths it when it is blown up
  if (!mist) { mist = document.createElement('canvas'); mist.width = W; mist.height = H; mistG = mist.getContext('2d'); mistD = mistG.createImageData(W, H); mistA = new Float32Array(W * H).fill(255); for (let i = 0; i < W * H; i++) { mistD.data[i * 4] = 27; mistD.data[i * 4 + 1] = 39; mistD.data[i * 4 + 2] = 66; } }
  for (let i = 0; i < W * H; i++) { const to = game.vis[i] ? 0 : game.s.fog[i] ? 92 : 255; mistA[i] = first ? to : mistA[i] + (to - mistA[i]) * .12; mistD.data[i * 4 + 3] = mistA[i]; }
  mistG.putImageData(mistD, 0, 0); return mist;
}
let ground, groundFor, glow, fogFor;
function light(g, x, y, r, a) {
  if (!glow) { glow = document.createElement('canvas'); glow.width = glow.height = 128; const q = glow.getContext('2d'), f = q.createRadialGradient(64, 64, 0, 64, 64, 64); f.addColorStop(0, 'rgba(255,190,90,1)'); f.addColorStop(.4, 'rgba(255,150,60,.4)'); f.addColorStop(1, 'rgba(255,120,40,0)'); q.fillStyle = f; q.fillRect(0, 0, 128, 128); }
  g.globalAlpha = a; g.drawImage(glow, x - r, y - r, r * 2, r * 2); g.globalAlpha = 1;
}
const TUNIC = { berry: '#c65a86', farm: '#e0b13c', tree: '#4f8f5b', rock: '#8f95a8', ore: '#e39a2d' };
function ram(g, u, x, y, t, fall) {
  g.save(); g.translate(x, y); g.scale(u.dir, 1 - fall * .5); shade(g, 0, 0, 22, 7); const roll = u.path.length ? t * 4 : 0, jab = u.busy ? Math.max(0, Math.sin(t * 5)) * 8 : 0;
  box(g, -12 + jab, -13, 36, 6, C.wood); box(g, -12 + jab, -13, 36, 2, '#b98350'); poly(g, '#8b8f9c', 24 + jab, -15, 31 + jab, -10, 24 + jab, -5);
  poly(g, '#6e3b46', -20, -10, -14, -28, 13, -28, 18, -10); poly(g, '#8c4c58', -20, -10, -14, -28, -3, -28, -5, -10); g.strokeStyle = '#40202f'; g.lineWidth = 1.4; for (const q of [-9, 2, 11]) { g.beginPath(); g.moveTo(q, -28); g.lineTo(q + 1, -10); g.stroke(); }
  for (const w of [-12, 10]) { oval(g, C.dark, w, -4, 6, 6); oval(g, C.wood, w, -4, 4.2, 4.2); g.strokeStyle = C.dark; g.lineWidth = 1.3; for (let i = 0; i < 2; i++) { const a = roll + i * 1.57; g.beginPath(); g.moveTo(w - Math.cos(a) * 4, -4 - Math.sin(a) * 4); g.lineTo(w + Math.cos(a) * 4, -4 + Math.sin(a) * 4); g.stroke(); } }
  g.restore();
}
function person(g, u, t, sel, fall = 0) {
  const x = u.x * T, y = u.y * T, foe = UNIT[u.k].foe, z = { brute: 1.5, warlord: 2.1 }[u.k] || 1.05, moving = u.path.length > 0, ph = t * 11 + u.id;
  shade(g, x, y, 8 * z, 3.6 * z);
  if (foe && !fall) { g.strokeStyle = '#ff4a35'; g.lineWidth = 2; g.beginPath(); g.ellipse(x, y, 10 * z, 5 * z, 0, 0, 7); g.stroke(); }
  if (u.k === 'ram') return ram(g, u, x, y, t, fall);
  if (sel) { g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.ellipse(x, y, 11 * z, 5.6 * z, 0, 0, 7); g.stroke(); }
  g.save(); g.translate(x, y - (moving ? Math.abs(Math.sin(ph)) * 1.8 : 0)); g.scale(u.dir * z, z); if (fall) g.rotate(-1.5 * Math.min(1, fall * 3));
  const leg = moving ? Math.sin(ph) * 2.6 : 0; box(g, -3.4 + leg, -5, 2.8, 5, C.dark); box(g, .8 - leg, -5, 2.8, 5, C.dark);
  if (u.k === 'warlord') { poly(g, '#b5261b', -3, -14, -10, -2 + Math.sin(t * 5), -4, -3, 3, -14); }
  const coat = u.k === 'bowman' ? '#6b4a2c' : u.k === 'warlord' ? '#2b2433' : foe ? '#54303f' : u.k === 'spearman' ? '#2f5fb0' : u.k === 'archer' ? '#2b7f74' : TUNIC[u.kind] || '#b98d5b';
  poly(g, coat, -5.4, -4, -4, -14, 4, -14, 5.4, -4); box(g, -4.9, -8, 9.8, 1.6, 'rgba(0,0,0,.35)');
  oval(g, '#f0c49b', 0, -17, 3.9, 4);
  if (foe) { poly(g, '#2d1b26', -4.6, -16, -4, -22, 0, -23, 4, -22, 4.6, -16, 2, -18, -3, -18); poly(g, '#e9e2cf', -4, -20, -8, -24, -5, -22); poly(g, '#e9e2cf', 4, -20, 8, -24, 5, -22); }
  if (u.k === 'warlord') { poly(g, '#ffd23f', -4.6, -20, -4.600, -24, -2.3, -21.500, 0, -25, 2.3, -21.500, 4.6, -24, 4.6, -20); }
  if (foe) ; else if (u.k === 'spearman') { g.fillStyle = '#c7ccd8'; g.beginPath(); g.arc(0, -17.6, 4.7, Math.PI, 0); g.fill(); poly(g, C.flag, -1, -22, -7, -26, 1, -24); }
  else if (u.k === 'archer') poly(g, '#1f6057', -5, -16, -1, -23, 5, -17); else { g.fillStyle = '#e8c877'; g.beginPath(); g.ellipse(0, -19, 6.4, 1.8, 0, 0, 7); g.fill(); g.beginPath(); g.arc(0, -19, 3.6, Math.PI, 0); g.fill(); }
  g.save(); g.translate(4, -10); g.rotate(u.busy ? -.9 + Math.sin(t * 9 + u.id) * .8 : u.k === 'spearman' ? 0 : .25);
  if (u.k === 'bowman') { g.strokeStyle = '#3a2417'; g.lineWidth = 1.8; g.beginPath(); g.arc(-3, 0, 9, -1.2, 1.2); g.stroke(); }
  else if (foe) { box(g, -.9, -12, 1.9, 17, C.woodD); poly(g, '#c9ccd6', 0, -13, 7, -15, 8, -6, 0, -8); }
  else if (u.k === 'spearman') { box(g, -.8, -19, 1.6, 27, C.wood); poly(g, '#e7eaf2', -2.6, -18, 0, -26, 2.6, -18); }
  else if (u.k === 'archer') { g.strokeStyle = C.wood; g.lineWidth = 1.7; g.beginPath(); g.arc(-3, 0, 9, -1.2, 1.2); g.stroke(); }
  else if (u.busy) { box(g, -.8, -11, 1.6, 14, C.wood); if (u.kind !== 'berry') poly(g, '#c9ccd6', -4, -12, 4.5, -11, 4.5, -8, -2, -9.5); }
  g.restore();
  if (u.n > 0 && !u.busy && !foe) { const c = { wood: C.wood, stone: '#b5b6bd', gold: '#ffd23f', food: '#d6263f' }[u.load]; oval(g, C.woodD, -5, -12, 4.4, 4.2); oval(g, c, -5, -14, 3.6, 2.6); }
  g.restore();
}
function bar(g, x, y, w, f, c) { box(g, x - w / 2 - 1, y - 1, w + 2, 6, 'rgba(20,22,34,.8)'); box(g, x - w / 2, y, w * Math.max(0, f), 4, c || (f > .6 ? '#8fd35a' : f > .3 ? '#ffc53d' : '#ff5d47')); }

export function darkness(g) { const c = g.clock; return c < DUSK - 6 ? (g.day > 1 && c < 5 ? 1 - c / 5 : 0) : Math.min(1, (c - DUSK + 6) / 10); }

// view: {x,y,z} centre in tiles and zoom. ui: selection, ghost, effects
export function draw(ctx, w, h, dpr, game, view, ui, t) {
  const s = game.s, g = ctx, z = view.z * dpr;
  g.setTransform(1, 0, 0, 1, 0, 0); box(g, 0, 0, w * dpr, h * dpr, s.fog ? '#1b2742' : '#577338');
  if (groundFor !== s.seed + ':' + Object.keys(s.water).length) { ground = terrain(s); groundFor = s.seed + ':' + Object.keys(s.water).length; }
  g.setTransform(z, 0, 0, z, w * dpr / 2 - view.x * T * z, h * dpr / 2 - view.y * T * z);
  g.drawImage(ground, 0, 0);
  const vx = w / view.z / 2 / T + 2, vy = h / view.z / 2 / T, seen = (x, y) => Math.abs(x - view.x) < vx + 2 && y > view.y - vy - 2 && y < view.y + vy + 7;
  const put = (sp, x, y, a = 1) => { g.globalAlpha = a; g.drawImage(sp.c, x * T - 12, y * T - sp.up, sp.w, sp.h); g.globalAlpha = 1; };
  const list = [];
  for (const k in s.nodes) { const x = k % W, y = Math.floor(k / W); if (seen(x, y) && game.known(k)) list.push([y + 1, 0, s.nodes[k], x, y, k]); }
  for (const b of s.blds) if (seen(b.x + size(b) / 2, b.y + size(b))) list.push([b.k === 'farm' ? b.y : b.y + size(b) - .1, 1, b]);
  for (const u of s.units) if (!u.in && seen(u.x, u.y) && (!UNIT[u.k].foe || game.sees(u.x, u.y))) list.push([u.y, 2, u]);
  for (const o of s.sites) if (seen(o.x + 1, o.y + 2)) {
    put(relic(o.k === 'camp' ? (o.done ? 'camp0' : 'camp') : 'ruin'), o.x, o.y + 2);
    if (o.k === 'ruin' && !o.done) { put(relic('chest'), o.x, o.y + 2); const f = (t * .6) % 1; g.globalAlpha = 1 - f; g.strokeStyle = '#ffe58a'; g.lineWidth = 2; g.beginPath(); g.ellipse((o.x + 1) * T, (o.y + 1.3) * T, 12 + 22 * f, 6 + 11 * f, 0, 0, 7); g.stroke(); g.globalAlpha = 1; }
    if (ui.site === o.id) { g.strokeStyle = '#fff'; g.lineWidth = 2.5; g.strokeRect(o.x * T - 4, o.y * T - 4, 2 * T + 8, 2 * T + 8); }
  }
  list.sort((a, b) => a[0] - b[0]);
  for (const [, kind, o, x, y, k] of list) {
    if (kind === 0) {
      const sp = o.k === 'tree' ? sprite('tree' + o.v, 32, 60, 12, ART['tree' + o.v]) : art(o.k), jig = ui.hot?.[k] ? Math.sin(t * 40) * .02 : 0;
      if (ui.node == k) { g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.ellipse((x + .5) * T, (y + .9) * T, 18, 8, 0, 0, 7); g.stroke(); }
      put(sp, x + jig + (o.k === 'tree' ? (rnd(+k) - .5) * .25 : 0), y + 1);
    } else if (kind === 1) {
      const n = size(o), px = o.x * T, py = (o.y + n) * T;
      if (ui.bld === o.id) { g.strokeStyle = '#fff'; g.lineWidth = 2.5; g.strokeRect(px - 3, py - n * T - 3, n * T + 6, n * T + 6); }
      let sp;
      if (o.k === 'wall') { const a = (dx, dy) => { const q = game.occ[(o.y + dy) * W + o.x + dx]; return q && ['wall', 'tower'].includes(game.byId.get(q)?.k); }, e = [a(-1, 0), a(1, 0), a(0, 1)].map(Boolean); sp = sprite('wall' + e, 32, 60, 8, q => wall(q, ...e)); } else sp = art(o.k, s.stage);
      if (o.done < 1) {
        box(g, px + 2, py - n * T + 2, n * T - 4, n * T - 4, 'rgba(150,118,72,.75)'); const show = Math.max(0, sp.up * .85 * o.done), sh = (show + 12);
        g.drawImage(sp.c, 0, (sp.up - show) * Q, sp.w * Q, sh * Q, px - 12, py - show, sp.w, sh); scaffold(g, px, py, n * T, Math.min(60, n * 22)); bar(g, px + n * T / 2, py + 4, n * T * .7, o.done, '#ffd23f');
      } else {
        const hurt = t - (ui.hurt[o.id] ?? -9); put(sp, o.x + (hurt < .2 ? Math.sin(t * 70) * .05 : 0), o.y + n);
        const hid = s.bell ? game.inside(o) : 0; if (hid) { oval(g, '#ffd23f', px + n * T / 2, py - n * T - 14, 10, 10); g.fillStyle = '#2a2100'; g.font = '800 13px "Alegreya Sans",sans-serif'; g.textAlign = 'center'; g.fillText(hid, px + n * T / 2, py - n * T - 9.5); }
        if (o.k === 'castle' && s.up) { scaffold(g, px - 4, py, n * T + 8, 58 + s.stage * 10); }
        if (o.hp < o.max * .5) for (let i = 0; i < n; i++) { const f = (t * .7 + i * .37) % 1; g.globalAlpha = .5 * (1 - f); oval(g, '#3b3840', px + (i + .5) * T + Math.sin(t + i) * 4, py - 30 - f * 46, 5 + f * 9, 5 + f * 9); g.globalAlpha = 1; }
        if (o.hp < o.max || ui.bld === o.id) bar(g, px + n * T / 2, py + 4, n * T * .7, o.hp / o.max);
      }
    } else { const hurt = t - (ui.hurt[o.id] ?? -9), kx = hurt < .15 ? (ui.push[o.id] || 0) * .09 : 0; person(g, kx ? { ...o, x: o.x + kx } : o, t, ui.sel.has(o.id)); if (o.sq) { g.font = '800 11px "Alegreya Sans",sans-serif'; g.textAlign = 'center'; g.fillStyle = '#ffd23f'; g.strokeStyle = 'rgba(20,24,40,.85)'; g.lineWidth = 3; g.strokeText(o.sq, o.x * T + 10, o.y * T + 3); g.fillText(o.sq, o.x * T + 10, o.y * T + 3); } const m = o.max || UNIT[o.k].hp; if (o.hp < m) bar(g, o.x * T, o.y * T - ({ brute: 42, warlord: 58, ram: 38 }[o.k] || 32), o.k === 'warlord' ? 34 : 18, o.hp / m, UNIT[o.k].foe ? '#ff5d47' : null); }
  }
  const dk = darkness(game);
  if (dk > 0) {
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'multiply'; g.globalAlpha = dk; box(g, 0, 0, w * dpr, h * dpr, '#7f8cd2'); g.restore();
    g.globalCompositeOperation = 'lighter';
    for (const b of s.blds) if (b.done >= 1 && !['farm', 'wall', 'store'].includes(b.k)) { const c = mid(b), f = .9 + Math.sin(t * 7 + b.id) * .06; light(g, c.x * T, c.y * T - (b.k === 'tower' ? 40 : 14), (b.k === 'castle' ? 170 : b.k === 'tower' ? 90 : 62) * f, dk * (b.k === 'castle' ? .42 : .3)); }
    g.globalCompositeOperation = 'source-over';
  }
  if (s.fog) { const first = fogFor !== s; fogFor = s; g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(fogImage(game, first), 0, 0, W * T, H * T); }
  for (const e of ui.fx) { // short-lived effects
    const f = (t - e.t) / e.d; if (f < 0 || f > 1) continue;
    if (e.type === 'arrow') { const x = e.x + (e.tx - e.x) * f, y = e.y + (e.ty - e.y) * f - Math.sin(f * 3.14) * .5, a = Math.atan2(e.ty - e.y - Math.cos(f * 3.14) * 1.5, e.tx - e.x); g.save(); g.translate(x * T, y * T); g.rotate(a); box(g, -7, -.8, 14, 1.7, '#f6ead0'); poly(g, C.dark, 7, -2.4, 11, 0, 7, 2.4); g.restore(); }
    else if (e.type === 'text') { g.globalAlpha = 1 - f * f; g.font = '700 14px "Alegreya Sans",sans-serif'; g.textAlign = 'center'; g.lineWidth = 3.5; g.strokeStyle = 'rgba(20,24,40,.85)'; g.strokeText(e.text, e.x * T, e.y * T - 26 - f * 22); g.fillStyle = e.c; g.fillText(e.text, e.x * T, e.y * T - 26 - f * 22); g.globalAlpha = 1; }
    else if (e.type === 'puff') { g.globalAlpha = .7 * (1 - f); for (let i = 0; i < e.n; i++) { const a = i / e.n * 6.28 + e.t, r = e.r * f; oval(g, e.c, (e.x + Math.cos(a) * r) * T, (e.y + Math.sin(a) * r * .6 - f * .4) * T, 5 * (1 - f) + 2, 5 * (1 - f) + 2); } g.globalAlpha = 1; }
    else if (e.type === 'fall') { g.globalAlpha = f < .5 ? 1 : 2 - 2 * f; person(g, e.u, 0, false, f); g.globalAlpha = 1; }
    else if (e.type === 'collapse') { const sp = art(e.k), show = sp.up * .85 * (1 - f * f), n = BUILD[e.k].s; g.drawImage(sp.c, 0, (sp.up - show) * Q, sp.w * Q, (show + 4) * Q, e.bx * T - 12 + Math.sin(t * 60) * 2, (e.by + n) * T - show, sp.w, show + 4); }
    else if (e.type === 'ring') { g.globalAlpha = 1 - f; g.strokeStyle = e.c; g.lineWidth = 2.5; g.beginPath(); g.ellipse(e.x * T, e.y * T, 6 + 14 * f, 3 + 7 * f, 0, 0, 7); g.stroke(); g.globalAlpha = 1; }
  }
  const p = ui.ghost;
  if (p) {
    const n = BUILD[p.k].s, ok = game.fits(p.k, p.x, p.y);
    g.fillStyle = ok ? 'rgba(255,255,255,.35)' : 'rgba(226,50,40,.5)'; g.fillRect(p.x * T, p.y * T, n * T, n * T); put(art(p.k), p.x, p.y + n, .75);
    g.strokeStyle = ok ? '#fff' : '#ff5d47'; g.lineWidth = 2; g.strokeRect(p.x * T, p.y * T, n * T, n * T);
    if (p.k === 'tower') { g.setLineDash([6, 6]); g.beginPath(); g.arc((p.x + .5) * T, (p.y + .5) * T, 6.5 * T, 0, 7); g.stroke(); g.setLineDash([]); }
  }
  const r = ui.bld && game.byId.get(ui.bld); if (r?.rally != null) flag(g, (r.rally % W + .5) * T, (Math.floor(r.rally / W) + .8) * T, 30, 1.4);
  if (r?.post) flag(g, r.post.x * T, r.post.y * T, 30, 1.4);
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (ui.box) { const b = ui.box; g.fillStyle = 'rgba(255,255,255,.16)'; g.strokeStyle = '#fff'; g.lineWidth = 2; g.fillRect(b.x, b.y, b.w, b.h); g.strokeRect(b.x, b.y, b.w, b.h); }
}
function scaffold(g, x, y, w, h) { g.strokeStyle = '#8a5d34'; g.lineWidth = 2.4; g.beginPath(); for (let i = 0; i <= 3; i++) { g.moveTo(x + w * i / 3, y); g.lineTo(x + w * i / 3, y - h); } for (let j = 1; j <= 2; j++) { g.moveTo(x, y - h * j / 2); g.lineTo(x + w, y - h * j / 2); } g.moveTo(x, y); g.lineTo(x + w / 3, y - h / 2); g.moveTo(x + w, y); g.lineTo(x + w * 2 / 3, y - h / 2); g.stroke(); }

export function minimap(g, n, game, view, vw, vh, ping) {
  const s = game.s, k = n / W, dot = (x, y, r, c) => { g.fillStyle = c; g.fillRect(x * k - (r - 1) * k / 2, y * k - (r - 1) * k / 2, r * k, r * k); };
  box(g, 0, 0, n, n, '#8fae55');
  for (const q in s.ford) dot(q % W, Math.floor(q / W), 1.3, '#a5d3c4');
  for (const q in s.water) dot(q % W, Math.floor(q / W), 1.3, '#4f9fb0');
  for (const q in s.nodes) dot(q % W, Math.floor(q / W), 1.1, { tree: '#2c6650', rock: '#d3d4da', ore: '#ffd23f', berry: '#d6263f' }[s.nodes[q].k]);
  if (s.fog && mist) { g.imageSmoothingEnabled = true; g.drawImage(mist, 0, 0, n, n); }
  for (const o of s.sites) if (o.found && !o.done) { g.fillStyle = '#fff'; g.beginPath(); g.arc((o.x + 1) * k, (o.y + 1) * k, 7, 0, 7); g.fill(); g.fillStyle = o.k === 'camp' ? '#8a1f3a' : '#e0a100'; g.beginPath(); g.arc((o.x + 1) * k, (o.y + 1) * k, 5, 0, 7); g.fill(); }
  for (const b of s.blds) { g.fillStyle = b.k === 'castle' ? '#fff' : '#2c4570'; g.fillRect(b.x * k, b.y * k, size(b) * k, size(b) * k); }
  for (const u of s.units) if (!UNIT[u.k].foe || game.sees(u.x, u.y)) dot(u.x, u.y, UNIT[u.k].foe ? 2.6 : 1.4, UNIT[u.k].foe ? '#ff2d1a' : '#fff');
  if (ping) { g.strokeStyle = '#ff2d1a'; g.lineWidth = n / 50; g.beginPath(); g.arc(ping.x * k, ping.y * k, n * .04 + n * .1 * ping.f, 0, 7); g.stroke(); }
  const ww = vw / view.z / T, wh = vh / view.z / T; g.strokeStyle = '#fff'; g.lineWidth = n / 80; g.strokeRect((view.x - ww / 2) * k, (view.y - wh / 2) * k, ww * k, wh * k);
}
