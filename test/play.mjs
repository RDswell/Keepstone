// A scripted player finishes whole games so we notice when a change breaks the balance.
//   node test/play.mjs [games]
import assert from 'node:assert';
import { Game, BUILD, UNIT, STAGES, W, size } from '../src/sim.js';

function spot(g, k, cx, cy, from = 4) {
  for (let r = from; r < 16; r++) for (let i = 0; i < 40; i++) { const a = i / 40 * 6.283, x = Math.round(cx + Math.cos(a) * r), y = Math.round(cy + Math.sin(a) * r);
    let ok = true; for (let q = -1; q <= BUILD[k].s && ok; q++) for (let p = -1; p <= BUILD[k].s; p++) if (g.occ[(y + q) * W + x + p]) ok = false;
    if (ok && g.fits(k, x, y)) return [x, y]; }
}
function think(g) {
  const s = g.s, n = k => s.blds.filter(b => b.k === k).length, v = s.units.filter(u => u.k === 'villager'), army = g.people.length - v.length;
  const sites = s.blds.filter(b => b.done < 1).length, c = W / 2;
  const put = k => { if (sites < 2 && g.can(BUILD[k].cost)) { const p = spot(g, k, c, c, k === 'tower' ? 4 : 5); if (p) return g.place(k, ...p); } };
  const jobs = { berry: 0, tree: 0, rock: 0, ore: 0, farm: 0 }; for (const u of v) if (u.do !== 'idle' && u.kind) jobs[u.kind]++;
  for (const u of g.idle) {
    const want = [['farm', .3], ['berry', .2], ['tree', .38], ['rock', s.stage ? .28 : .1], ['ore', s.stage > 1 ? .14 : 0]].sort((a, b) => jobs[a[0]] / (a[1] + .001) - jobs[b[0]] / (b[1] + .001));
    for (const [k] of want) {
      if (k === 'farm') { const f = s.blds.find(b => b.k === 'farm' && b.done >= 1 && !b.w); if (f) { g.farm(u, f); jobs.farm++; break; } continue; }
      const t = g.nearNode(k, c, c, u, null, 24); if (t) { u.kind = k; g.toNode(u, t.key); jobs[k]++; break; }
    }
  }
  if (v.length < 22 && g.castle.q.length < 1) g.train(g.castle, 'villager');
  if (g.room - g.people.length - g.queued < 3 && !s.blds.some(b => b.k === 'house' && b.done < 1)) put('house');
  if (n('farm') < Math.min(7, v.length / 3)) put('farm');
  if (s.stage < 3 && !s.up && (s.stage < 2 || army + n('tower') * 2 > 9)) g.raise();
  if (s.stage && !n('barracks')) put('barracks');
  if (s.stage && n('tower') < 1 + s.stage * 2) put('tower');
  const b = s.blds.find(b => b.k === 'barracks' && b.done >= 1);
  if (b && army < 5 + s.raids * 1.3 && b.q.length < 2) g.train(b, s.res.gold > 20 && army % 2 ? 'archer' : 'spearman');
  if (!g.foes.length) for (const b of s.blds) if (b.hp < b.max && b.done >= 1) g.work(v.filter(u => u.do !== 'build').slice(0, 2), b);
}
function play(seed, bot, limit = 45 * 60) {
  const g = new Game(seed), log = [];
  let ms = 0;
  for (let i = 0; g.s.t < limit && !g.s.over; i++) {
    if (bot && i % 20 === 0) think(g); const t0 = performance.now(); g.step(.05); ms = Math.max(ms, performance.now() - t0);
    for (const e of g.events) if (e.type === 'stage') log.push((g.s.t / 60).toFixed(1)); g.events.length = 0;
    for (const k in g.s.res) assert(g.s.res[k] >= 0, k + ' went negative');
  }
  return { seed, end: g.s.over || 'timeout', min: +(g.s.t / 60).toFixed(1), stages: log.join(' / '), raids: g.s.raids, killed: g.s.killed, people: g.people.length, slowest: +ms.toFixed(1) };
}
const games = +process.argv[2] || 6, runs = [];
for (let i = 1; i <= games; i++) runs.push(play(i * 11, true));
console.table(runs);
const passive = play(3, false); console.log('Doing nothing:', passive.end, 'at', passive.min, 'min');
assert(passive.end === 'lost', 'doing nothing should lose');
assert(runs.filter(r => r.end === 'won').length >= games * .6, 'a steady player should usually win');
// A saved game must carry on exactly like the original
const a = new Game(5); for (let i = 0; i < 4000; i++) { if (i % 20 === 0) think(a); a.step(.05); }
const b = new Game(0, JSON.parse(JSON.stringify(a.s))); for (let i = 0; i < 2000; i++) { a.step(.05); b.step(.05); }
assert.deepEqual(JSON.parse(JSON.stringify(b.s)), JSON.parse(JSON.stringify(a.s))); console.log('Save and load: ok');

// The bell: everyone gets inside, nobody is hurt there, and the same jobs carry on afterwards
{
  const g = new Game(22); for (let i = 0; i < 3600; i++) { if (i % 20 === 0) think(g); g.step(.05); }
  const vs = () => g.s.units.filter(u => u.k === 'villager'), before = vs().filter(u => u.do !== 'idle').length, n = vs().length;
  g.ring(true); for (let i = 0; i < 500; i++) g.step(.05);
  const old = vs().slice(0, n); assert(old.every(u => u.in), 'every villager should be inside'); assert.equal(g.nearPerson({ x: 26, y: 26 }, .01), null);
  g.addUnit('raider', 26, 33); for (let i = 0; i < 1200 && g.s.bell; i++) g.step(.05);
  assert(!g.s.bell, 'the bell should stop by itself once raiders are gone'); assert(vs().length >= n, 'nobody should die in shelter');
  for (let i = 0; i < 40; i++) g.step(.05); assert(vs().every(u => !u.in), 'everyone comes out'); assert(vs().filter(u => u.do !== 'idle').length >= before - 2, 'work carries on');
  console.log('Bell: ok,', n, 'villagers');
}
{ // New soldiers walk to the flag
  const g = new Game(3); g.s.res = { food: 900, wood: 900, stone: 900, gold: 900 }; const b = g.place('barracks', ...spot(g, 'barracks', 26, 26, 5), []); b.done = 1; b.hp = b.max; b.post = { x: 26, y: 31 };
  g.train(b, 'spearman'); for (let i = 0; i < 700; i++) g.step(.05); const u = g.s.units.find(u => u.k === 'spearman'); assert(Math.hypot(u.x - 26, u.y - 31) < 2.5, 'soldier should reach the flag'); console.log('Flag: ok');
}
