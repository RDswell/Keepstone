// A scripted player finishes whole games so we notice when a change breaks the balance.
//   node test/play.mjs [games]
import assert from 'node:assert';
import { CHALLENGES, STYLES as LOOKS, seedOf, judge, tidy, passed, daySeed } from '../src/meta.js';
import { Game, BUILD, LEVELS, LANDS, W, H, toCode, fromCode } from '../src/sim.js';

function spot(g, k, cx, cy, from = 4) {
  for (let r = from; r < 16; r++) for (let i = 0; i < 40; i++) { const a = i / 40 * 6.283, x = Math.round(cx + Math.cos(a) * r), y = Math.round(cy + Math.sin(a) * r);
    let ok = true; for (let q = -1; q <= BUILD[k].s && ok; q++) for (let p = -1; p <= BUILD[k].s; p++) if (g.occ[(y + q) * W + x + p]) ok = false;
    if (ok && g.fits(k, x, y)) return [x, y]; }
}
// Different ways to play. All of them should be able to win, or the choices are not real choices.
const STYLES = {
  steady: { towers: 7, army: 1.3, tech: ['tools', 'arrows', 'steel', 'masonry'] },
  builder: { towers: 13, army: 0, tech: ['arrows', 'masonry', 'tools'] },   // stone and arrows, no soldiers
  warlord: { towers: 1, army: 2.6, tech: ['steel', 'tools'] },              // almost no towers
  trader: { towers: 5, army: 1.3, trade: true, tech: ['tools', 'arrows'] }, // never mines gold
  hunter: { towers: 4, army: 1.7, hunt: true, tech: ['steel', 'tools', 'arrows'] }, // clears the raider camps
  slow: { towers: 6, army: 1.2, slow: true, tech: ['tools', 'arrows'] },    // looks at the game every 8 seconds, like a new player
};
function think(g, st = STYLES.steady) {
  const s = g.s, n = k => s.blds.filter(b => b.k === k).length, v = s.units.filter(u => u.k === 'villager'), army = g.people.length - v.length;
  const sites = s.blds.filter(b => b.done < 1).length, c = W / 2;
  const put = k => { if (sites < 2 && g.can(BUILD[k].cost)) { const p = spot(g, k, c, c, k === 'tower' ? 4 : 5); if (p) return g.place(k, ...p); } };
  const jobs = { berry: 0, tree: 0, rock: 0, ore: 0, farm: 0 }; for (const u of v) if (u.do !== 'idle' && u.kind) jobs[u.kind]++;
  for (const u of g.idle) if (u.id !== g.scout || g.leg >= 22) {
    const want = [['farm', .3], ['berry', .2], ['tree', .38], ['rock', s.stage ? .28 : .1], ['ore', s.stage > 1 && !st.trade ? .14 : 0]].sort((a, b) => jobs[a[0]] / (a[1] + .001) - jobs[b[0]] / (b[1] + .001));
    for (const [k] of want) {
      if (k === 'farm') { const f = s.blds.find(b => b.k === 'farm' && b.done >= 1 && !b.w); if (f) { g.farm(u, f); jobs.farm++; break; } continue; }
      const t = g.nearNode(k, c, c, u, null, 24); if (t) { u.kind = k; g.toNode(u, t.key); jobs[k]++; break; }
    }
  }
  // One villager walks two rings around the town, as a curious player would
  if (g.s.t > 50 && !g.scout) { g.scout = (v.find(u => u.do === 'idle') || v[0])?.id; g.leg = 0; }
  const sc = g.byId.get(g.scout); if (sc && sc.hp > 0 && g.leg < 22 && sc.do !== 'move') { const o = s.sites.find(o => o.k === 'ruin' && o.found && !o.done), a = g.leg * .628, d = g.leg < 10 ? 14 : 20; if (o && !o.tried) { o.tried = 1; g.move([sc], o.x + 1, o.y + 1.3); } else { g.leg++; g.move([sc], c + Math.cos(a) * d, c + Math.sin(a) * d); } }
  if (st.hunt && army >= 8 && !g.foes.length && g.clock < 45) { const o = s.sites.find(o => o.k === 'camp' && o.found && !o.done), gs = o && g.guards(o); if (gs?.length) s.units.filter(u => ['spearman', 'archer'].includes(u.k) && u.do === 'idle').forEach((u, i) => g.attack([u], gs[i % gs.length])); }
  if (g.foes.length) { // soldiers go to meet whoever is close to town
    const near = g.foes.map(f => [Math.hypot(f.x - c, f.y - c), f]).filter(f => f[0] < 15).sort((a, b) => a[0] - b[0]); if (near.length) s.units.filter(u => ['spearman', 'archer'].includes(u.k) && u.do === 'idle').forEach((u, i) => g.attack([u], near[i % Math.min(3, near.length)][1]));
  }
  if (v.length < Math.min(st.slow ? 15 : 22, (g.s.rules.cap || 99) * .55) && g.castle.q.length < 1) g.train(g.castle, 'villager');
  if (g.room !== g.s.rules.cap && g.room - g.people.length - g.queued < 3 && !s.blds.some(b => b.k === 'house' && b.done < 1)) put('house');
  if (n('farm') < Math.min(7, v.length / 3)) put('farm');
  if (s.stage < 3 && !s.up && (s.stage < 2 || army + n('tower') * 2 > 9 + 5 * g.level.size)) g.raise();
  if (s.stage && !s.study) for (const k of st.tech) if (g.study(k) === '') break;
  if (st.trade && s.stage) { if (!n('market')) put('market'); else if (s.res.gold < 260) for (const k of ['food', 'wood']) if (s.res[k] > 170 && g.sellFor(k) > 4) g.trade(k); }
  if (s.stage && st.army && !n('barracks')) put('barracks');
  if (s.stage && n('tower') < 1 + s.stage * (st.towers - 1) / 3) put('tower');
  const b = s.blds.find(b => b.k === 'barracks' && b.done >= 1);
  if (b && army < (5 + s.raids * 1.3) * st.army * (.6 + .4 * g.level.size) && b.q.length < 2) g.train(b, s.res.gold > 20 && army % 2 ? 'archer' : 'spearman');
  if (!g.foes.length) for (const b of s.blds) if (b.hp < b.max && b.done >= 1) g.work(v.filter(u => u.do !== 'build').slice(0, 2), b);
}
function play(seed, bot, lvl = 1, limit = 60 * 60, mode = {}) {
  const st = STYLES[bot], g = new Game(seed, null, lvl, mode), log = [];
  let ms = 0;
  for (let i = 0; g.s.t < limit && !g.s.over; i++) {
    if (bot && i % (st.slow ? 160 : 20) === 0) think(g, st); const t0 = performance.now(); g.step(.05); ms = Math.max(ms, performance.now() - t0);
    for (const e of g.events) if (e.type === 'stage') log.push((g.s.t / 60).toFixed(1)); g.events.length = 0;
    for (const k in g.s.res) assert(g.s.res[k] >= 0, k + ' went negative');
  }
  return { s: g.s, seed, land: g.s.land, quelled: g.s.quelled, ruins: g.s.sites.filter(o => o.k === 'ruin' && o.done).length, end: g.s.over || 'timeout', min: +(g.s.t / 60).toFixed(1), stages: log.join(' / '), raids: g.s.raids, killed: g.s.killed, people: g.people.length, slowest: +ms.toFixed(1) };
}
// The same number of maps from each kind of land
const pool = LANDS.map((_, l) => { const a = []; for (let n = 11; a.length < 20; n += 7919) if (new Game(n).s.land === l) a.push(n); return a; });
const games = +process.argv[2] || 4, table = {}, wins = {}, all = [];
for (const st in STYLES) { table[st] = {}; LEVELS.forEach((l, i) => {
  const r = Array.from({ length: games }, (_, k) => play(pool[k % 4][Math.floor(k / 4)], st, i)), w = r.filter(x => x.end === 'won'), _ = all.push(...r.map(x => ({ ...x, st, lvl: i }))), avg = f => (r.reduce((a, x) => a + f(x), 0) / games).toFixed(1);
  wins[st + i] = w.length / games; table[st][l.name] = `${w.length}/${games} won, ${avg(x => x.min)} min, ${avg(x => x.raids)} raids`;
}); }
console.table(table);
console.table(Object.fromEntries(LANDS.map((l, i) => { const r = all.filter(x => x.land === i && x.lvl === 1), a = f => r.length ? +(r.reduce((n, x) => n + f(x), 0) / r.length).toFixed(1) : 0; return [l.name, { games: r.length, won: r.filter(x => x.end === 'won').length, minutes: a(x => x.min), keepAt: a(x => +(x.stages.split(' / ')[1] || x.min)), ruins: a(x => x.ruins), camps: a(x => x.quelled) }]; })));
const passive = play(3, null, 0); console.log('Doing nothing on easy:', passive.end, 'at', passive.min, 'min');
assert(passive.end === 'lost', 'doing nothing should lose');
for (const st in STYLES) { assert(wins[st + 0] >= (st === 'builder' ? .5 : .8), st + ' should win on easy'); if (st !== 'builder') assert(wins[st + 1] >= .5, st + ' should usually win on normal'); }
assert(wins.builder1 <= .6 && wins.builder1 < wins.steady1, 'towers alone should not be enough on normal');
assert(all.every(r => r.end !== 'timeout'), 'no game may drag on for an hour: ' + JSON.stringify(all.find(r => r.end === 'timeout')));
assert(Object.keys(STYLES).some(st => wins[st + 2] > 0), 'hard must be possible'); assert(wins.slow2 < wins.slow0, 'hard should be harder than easy');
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
{ // Trading in circles must never make a profit, and a save from 0.2 must still load
  const g = new Game(1); g.s.res.gold = 100; for (let i = 0; i < 40; i++) { const w = g.s.res.wood; if (!g.trade('wood', true)) break; g.trade('wood'); assert.equal(g.s.res.wood, w); } assert(g.s.res.gold < 100); for (const k in g.s.res) assert(g.s.res[k] >= 0);
  const old = JSON.parse(JSON.stringify(new Game(1).s)); for (const k of ['lvl', 'tech', 'study', 'price']) delete old[k]; const o = new Game(0, old); for (let i = 0; i < 200; i++) o.step(.05); assert.equal(o.level.name, 'Normal'); console.log('Market and old saves: ok');
}
{ // Soldiers on the march fight what they meet and then carry on, but a retreat is a retreat
  const g = new Game(3); g.s.nodes = {}; g.s.water = {}; g.s.ford = {}; g.s.sites = []; g.s.units = []; g.index(); const us = [0, 1, 2, 3].map(i => g.addUnit('spearman', 20 + i, 33)), foe = g.addUnit('raider', 30, 37); g.look();
  g.move(us, 40, 36); for (let i = 0; i < 700; i++) g.step(.05); assert(foe.hp <= 0, 'they should fight on the way'); assert(us.every(u => u.x > 36), 'and still arrive');
  const f = g.addUnit('brute', 40, 37); f.hp = 9999; for (let i = 0; i < 20; i++) g.step(.05); g.move(us, 28, 36); for (let i = 0; i < 40; i++) g.step(.05); assert(us.every(u => u.do === 'move'), 'retreat should not turn back'); console.log('Marching: ok');
}
{ // Slow brutes in a crowd must still get across a ford
  let g, n = 1; do g = new Game(n++); while (!LANDS[g.s.land].river); const k = +Object.keys(g.s.ford)[8]; for (let i = 0; i < 6; i++) g.addUnit('brute', k % W + .5 + i * .05, Math.floor(k / W) + .5);
  const far = () => Math.max(...g.foes.map(f => Math.hypot(f.x - 26, f.y - 26))), d = far(); for (let i = 0; i < 400; i++) g.step(.05); assert(far() < d - 5, 'brutes jammed in the ford'); console.log('Fords: ok');
}
{ // Every map must be fair: resources near home, raiders can arrive, sites can be reached, codes round-trip
  const lands = [0, 0, 0, 0];
  for (let n = 0; n < 200; n++) {
    const seed = n * 15731 % 3200000, g = new Game(seed), c = W / 2; lands[g.s.land]++; assert.equal(fromCode(toCode(seed)), seed);
    const near = k => Object.entries(g.s.nodes).filter(([i, o]) => o.k === k && Math.hypot(i % W - c, Math.floor(i / W) - c) < 14).length;
    assert(near('berry') >= 4 && near('rock') >= 2 && near('ore') >= 2 && near('tree') >= 18, `map ${toCode(seed)} is short of something near home`);
    for (const p of [[26, 1.5], [50.5, 26], [26, 50.5], [1.5, 26], [10, 1.5], [50.5, 42]]) assert(g.route({ x: p[0], y: p[1] }, { x: c - 2, y: c - 2, s: 4 }, true).ok, `raiders are stuck on ${toCode(seed)}`);
    for (const o of g.s.sites) assert(g.route(g.s.units[0], { x: o.x, y: o.y, s: 2, on: true }).ok, `a ${o.k} is sealed off on ${toCode(seed)}`);
    assert(g.s.sites.length >= 4, 'too few sites'); assert(!g.foes.length, 'guards are not a raid');
  }
  assert.equal(JSON.stringify(new Game(77).s), JSON.stringify(new Game(77).s)); console.log('200 maps: ok, lands', lands.join(' '));
}
{ // Raiders pick the damaged wall, rams shrug off arrows, and the siege has exactly one leader
  const g = new Game(3); g.s.nodes = {}; g.s.water = {}; g.s.ford = {}; g.s.sites = []; g.s.units = []; g.s.fog.fill(1); g.s.res.stone = 9999; g.index();
  const wall = []; for (let i = 18; i < 34; i++) for (const [x, y] of [[i, 18], [i, 33], [18, i], [33, i]]) { const b = g.place('wall', x, y, []); if (b) { b.done = 1; b.hp = b.max; wall.push(b); } }
  const weak = wall.find(b => b.x === 22 && b.y === 33); weak.hp = 25; const path = g.route({ x: 26.5, y: 46.5 }, { x: 24, y: 24, s: 4 }, true); assert(path.some(([x, y]) => Math.floor(x) === 22 && Math.floor(y) === 33), 'raiders should find the weak wall');
  const ram = g.addUnit('ram', 26, 45), foe = g.addUnit('raider', 27, 45), [a, b] = [ram.hp, foe.hp]; g.strike(ram, 10, true); g.strike(foe, 10, true); assert(a - ram.hp < 3 && b - foe.hp === 10);
  g.siege(); assert.equal(g.foes.filter(f => f.k === 'warlord').length, 1); const boss = g.foes.find(f => f.k === 'warlord'), other = g.foes.find(f => f.k === 'brute'), hp = other.hp; boss.hp = 0; g.step(.05); assert(other.hp <= hp / 2 + 1, 'raiders lose heart'); console.log('Enemies: ok');
}
{ // Every challenge can be won by at least one of the scripted players
  const rows = {}; for (const c of CHALLENGES) { const won = []; for (const st in STYLES) { const r = play(seedOf(c), st, c.lvl, 40 * 60, { rules: c.rules, chal: c.id }); if (r.end === 'won' && passed(c, r.s)) won.push(`${st} ${r.min}`); if (c.rules?.cap) assert(r.people <= c.rules.cap); if (c.rules?.ban) assert(!r.s.blds.some(b => c.rules.ban.includes(b.k))); if (c.rules?.noGold) assert(!Object.values(r.s.nodes).some(n => n.k === 'ore')); } rows[c.name] = won.join(', '); }
  console.table(rows); for (const k in rows) assert(rows[k], k + ' looks impossible');
}
{ // Endless: no siege, it gets harder, and it does end
  const out = ['steady', 'hunter', 'warlord'].map(st => { const r = play(pool[0][1], st, 1, 90 * 60, { endless: true }); return `${st} ${r.s.held} raids, ${r.min} min, ${r.end}`; }); console.log('Endless:', out.join(' | ')); assert(out.every(o => o.endsWith('lost')), 'endless should end some day');
  // Records and styles
  const rec = tidy(null), win = { over: 'won', lvl: 1, t: 900, held: 4 }; assert(judge(rec, win).some(n => n.includes('Crimson'))); assert.equal(rec.best[1], 900); judge(rec, { ...win, t: 1000 }); assert.equal(rec.best[1], 900); assert.equal(rec.wins[1], 2);
  for (const c of CHALLENGES) judge(rec, { ...win, chal: c.id, quelled: 2 }); assert(LOOKS.find(l => l.id === 'gold').got(rec)); assert(!LOOKS.find(l => l.id === 'night').got(rec)); assert.equal(daySeed('2026-12-24'), daySeed('2026-12-24')); assert.notEqual(daySeed('2026-12-24'), daySeed('2026-12-25'));
  const slow = tidy(null); judge(slow, { ...win, chal: 'swift', t: 5000 }); assert(!slow.chal.swift, 'too slow does not count'); console.log('Records: ok');
}
{ // Jobs: villagers find work alone, + and - move people, and nobody is lost or doubled
  const g = new Game(3); g.s.auto = true; g.idle.forEach(u => g.pickJob(u)); assert.equal(g.idle.length, 0); g.s.res.food = 400; g.train(g.castle, 'villager'); for (let i = 0; i < 400; i++) g.step(.05); assert.equal(g.idle.length, 0, 'a new villager should start working'); const all = () => Object.values(g.jobs).reduce((a, b) => a + b, 0);
  const n = g.jobs.stone; assert.equal(g.shift('stone', 1), ''); assert.equal(g.jobs.stone, n + 1); assert.equal(all(), 5); g.shift('stone', -1); assert.equal(g.jobs.stone, n); assert.equal(g.idle.length, 1);
  // calling a raid early pays gold and really brings it
  const gold = g.s.res.gold, t = g.s.t, pay = g.callRaid(); assert(pay > 0 && g.s.res.gold === gold + pay && g.s.t > t); for (let i = 0; i < 30; i++) g.step(.05); assert(g.foes.length, 'the raid should come'); assert.equal(g.callRaid(), 0, 'only once');
  // villagers run from danger, and come back out
  const u = g.s.units.find(u => u.k === 'villager'), f = g.addUnit('raider', u.x + 1, u.y); for (let i = 0; i < 60; i++) g.step(.05); assert(g.s.units.some(u => u.scared), 'someone should run'); g.foes.forEach(f => { f.hp = 0; }); for (let i = 0; i < 400; i++) g.step(.05); assert(!g.s.units.some(u => u.do === 'hide'), 'and return'); console.log('Jobs and early raids: ok');
}
