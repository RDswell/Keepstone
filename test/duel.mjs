// Scripted players fight each other, to see that versus is fair, ends, and is not decided by a rush.
//   node test/duel.mjs [maps]
import assert from 'node:assert';
import { Match, Mirror, pack, obey, world } from '../src/versus.js';
import { BUILD, UNIT, W, H, mid, id } from '../src/sim.js';
const spot = (g, k, near = null) => { const c = near || mid(g.castle); for (let r = near ? 0 : 4; r < 15; r++) for (let i = 0; i < 36; i++) { const a = i / 36 * 6.283, x = Math.round(c.x + Math.cos(a) * r), y = Math.round(c.y + Math.sin(a) * r); let ok = true; for (let q = -1; q <= BUILD[k].s && ok; q++) for (let p = -1; p <= BUILD[k].s; p++) if (g.occ[id(x + p, y + q)]) ok = false; if (ok && g.fits(k, x, y)) return [x, y]; } };
// when: seconds before the first attack; size: soldiers needed to march; towers; rams
const STYLES = { rush: { at: 150, size: 5, towers: 0, rams: 0, vils: 11, stage: 0 }, balanced: { at: 420, size: 12, towers: 2, rams: 2, vils: 20, stage: 2 }, turtle: { at: 700, size: 18, towers: 7, rams: 3, vils: 22, stage: 3 }, slow: { at: 540, size: 12, towers: 2, rams: 2, vils: 14, stage: 1 } };
function think(g, st) {
  const s = g.s, n = k => s.blds.filter(b => b.k === k).length, v = s.units.filter(u => u.k === 'villager'), army = s.units.filter(u => u.k === 'spearman' || u.k === 'archer'), rams = s.units.filter(u => u.k === 'engine'), sites = s.blds.filter(b => b.done < 1).length, c = mid(g.castle), r = mid(g.rival.castle);
  const put = (k, near) => { if (sites < 2 && g.can(BUILD[k].cost)) { const p = spot(g, k, near); if (p) return g.place(k, ...p); } };
  g.idle.forEach(u => g.pickJob(u)); if (s.t % 30 < 1) g.balance(); if (v.length < st.vils && !g.castle.q.length) g.train(g.castle, 'villager'); if (g.room - g.people.length - g.queued < 3 && !s.blds.some(b => b.k === 'house' && b.done < 1)) put('house');
  if (n('farm') < Math.min(7, v.length / 3)) put('farm'); const bar = s.blds.find(b => b.k === 'barracks' && b.done >= 1); if (!n('barracks') && (st.at < 200 || v.length > 9)) put('barracks');
  if (s.stage < st.stage && !s.up) g.raise(); if (s.stage) for (const k of ['steel', 'tools', 'arrows']) if (g.study(k) === '') break; if (n('tower') < st.towers) put('tower', { x: c.x + (r.x - c.x) * .13, y: c.y + (r.y - c.y) * .13 });
  if (bar && bar.q.length < 2) { if (rams.length < st.rams && army.length > st.size * .6 && s.res.gold >= 25) g.train(bar, 'engine'); else if (army.length < 30 && (s.stage >= st.stage || army.length < 6 || s.res.food > 250)) g.train(bar, s.res.gold > 60 && army.length % 3 === 2 ? 'archer' : 'spearman'); }
  const foe = g.foes.sort((a, b) => Math.hypot(a.x - c.x, a.y - c.y) - Math.hypot(b.x - c.x, b.y - c.y))[0]; if (foe) army.filter(u => u.do === 'idle').forEach(u => g.attack([u], foe));
  if (!foe && s.t > st.at && army.length >= st.size && rams.length >= st.rams) { const target = g.rivalTown.find(b => b.k === 'castle'); [...army, ...rams].filter(u => u.do === 'idle').forEach(u => target ? g.attack([u], target) : g.move([u], r.x, r.y + (g.no ? 4 : 4))); }
}
export function duel(seed, a, b, limit = 45 * 60) {
  const m = new Match(seed), [x, y] = m.sides, st = [STYLES[a], STYLES[b]]; let i = 0, first = 0, slowest = 0; for (; !m.over && x.s.t < limit; i++) { if (i % 20 === 0) { think(x, st[0]); think(y, st[1]); } const t = performance.now(); m.step(.05); slowest = Math.max(slowest, performance.now() - t); if (!first && (x.s.killed || y.s.killed)) first = x.s.t; for (const s of [x, y]) for (const k in s.s.res) assert(s.s.res[k] >= 0, k + ' went negative'); x.events.length = y.events.length = 0; x.heard = y.heard = 0; }
  return { win: m.over ? m.over.winner : -1, min: x.s.t / 60, first: first / 60, people: [x.people.length, y.people.length], stage: [x.s.stage, y.s.stage], slowest };
}
if (process.argv[1].endsWith('duel.mjs')) {
  const maps = +process.argv[2] || 6, seeds = Array.from({ length: maps }, (_, i) => 100 + i * 7919), rows = {}; let wins = [0, 0], over = 0, games = 0, worst = 0;
  for (const s of [...seeds, 5, 77, 1234, 99999]) { const m = new Match(s); for (const k in m.nodes) assert.equal(m.nodes[k].k, m.nodes[W * H - 1 - k]?.k, 'the map must be the same from both sides'); const [a, b] = m.sides; assert(a.route({ x: 11, y: 42 }, { x: 39, y: 11, s: 4 }, true).ok, 'no way across'); assert.equal(a.s.sites.length, 6); for (const k of ['berry', 'rock', 'ore', 'tree']) assert(Object.entries(m.nodes).filter(([q, n]) => n.k === k && Math.hypot(q % W - 11, Math.floor(q / W) - 39) < 14).length >= 3, k + ' is short near home'); }
  for (const a in STYLES) { rows[a] = {}; for (const b in STYLES) { const r = seeds.map((s, i) => i % 2 ? (q => ({ ...q, win: q.win < 0 ? -1 : 1 - q.win, raw: q.win }))(duel(s, b, a)) : (q => ({ ...q, raw: q.win }))(duel(s, a, b))); for (const q of r) { games++; if (q.raw < 0) over++; else if (a === b) wins[q.raw]++; worst = Math.max(worst, q.slowest); } rows[a][b] = `${r.filter(q => q.win === 0).length}/${maps} in ${(r.reduce((n, q) => n + q.min, 0) / maps).toFixed(1)}m`; } }
  console.log('Row beats column:'); console.table(rows); console.log('Mirror games won by the first and second side:', wins.join(' : '), '| no result:', over, 'of', games, '| slowest step', worst.toFixed(1), 'ms');
}

if (process.argv[1].endsWith('duel.mjs')) { // the guest's copy follows the host exactly, sees only what it may, and cannot cheat
  const m = new Match(1234), [a, b] = m.sides, sent = [], wire = x => JSON.parse(JSON.stringify(x)), g = new Mirror(wire(world(m)), 1, o => sent.push(wire(o))), memo = {}; let bytes = 0, n = 0, saw = 0;
  for (let i = 0; i < 20 * 60 * 9 && !m.over; i++) {
    if (i % 20 === 0) { think(a, STYLES.balanced); think(b, STYLES.balanced); } m.step(.05); g.step(.05); a.events.length = 0;
    if (i % 3 === 0) { const p = wire(pack(m, 1, memo)); bytes += JSON.stringify(p).length; n++; g.take(p); g.events.length = 0; saw = Math.max(saw, p.r.length); for (const u of p.r) assert(b.sees(u[2] / 100, u[3] / 100), 'told about someone out of sight'); }
    if (i % 600 === 599) { const q = wire(pack(m, 1, memo)); g.take(q); assert.deepEqual(g.s.res, wire(b.s.res)); assert.deepEqual(g.s.units.map(u => [u.id, u.k, u.do, u.in || 0]), b.s.units.map(u => [u.id, u.k, u.do, u.in || 0])); assert.deepEqual(g.s.blds.map(u => [u.id, u.k, u.x, u.y]), b.s.blds.map(u => [u.id, u.k, u.x, u.y])); assert.deepEqual(Object.keys(g.match.nodes), Object.keys(m.nodes)); assert.equal(g.room, b.room); }
  }
  assert(saw > 0, 'the armies should have met'); console.log(`Guest copy: ok, ${(bytes / n / 1024).toFixed(1)} KB per update, ${n} updates`);
  const k = new Match(77), [x, y] = k.sides, out = [], c = new Mirror(wire(world(k)), 1, o => out.push(wire(o))), me = {}; c.take(wire(pack(k, 1, me))); const v = c.idle; c.balance(); assert.equal(out.length, 1, 'one tap, one message'); assert(obey(y, out.pop())); assert(y.idle.length < 4);
  const p = spot(y, 'house'); assert(c.place('house', ...p, [])); assert(obey(y, out.pop())); assert.equal(y.s.blds.length, 2); assert.equal(c.train(c.castle, 'villager'), ''); assert(obey(y, out.pop())); assert.equal(y.castle.q.length, 1);
  const bad = [['finish', 1], ['constructor'], ['__proto__'], ['addUnit', 'warlord', 5, 5], ['move', [x.s.units[0].id], 9, 9], ['demolish', x.castle.id], ['demolish', y.castle.id], ['train', y.castle.id, 'warlord'], ['train', y.castle.id, 'engine'], ['place', 'castle', 20, 20, []], ['place', 'house', NaN, 2, []], ['move', y.s.units.map(u => u.id), 1e9, 0], ['attack', [y.s.units[0].id], x.s.units[0].id], ['trade', 'wood', 1], ['study', 'toString'], null, 'x', {}, ['shift', 'gold2', 1], ['pickJob', 99999]];
  const before = JSON.stringify([x.s, y.s.blds, y.s.res]); for (const q of bad) obey(y, q); assert.equal(JSON.stringify([x.s, y.s.blds, y.s.res]), before, 'bad orders must change nothing'); k.step(.05); console.log('Orders: ok');
}
