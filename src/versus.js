// Two castles on one map. Each player is a Side: the ordinary rules with a town, stores and fog of their own.
// A Match owns what they share. No DOM and no network here, so it runs in Node.
import { Game, W, H, BUILD, UNIT, STAGES, PRICE, DAY, NODE, id, inMap, dist, gap, rect, size, mid, LANDS } from './sim.js';

const BASE = [[9, 37], [39, 11]]; // top left corner of each castle: the map is the same when turned half round
const turn = k => W * H - 1 - k;
export const HP = 1.6; // castles are tougher than against raiders, so a rush does not end the game in three minutes

export class Side extends Game {
  constructor(match, no) {
    super(0, { v: 1, lvl: 1, seed: match.seed, rng: match.seed + no * 977 | 0, t: 0, stage: 0, up: null, over: null, siege: null, raids: 0, side: 0, sites: [], quelled: 0, auto: true, versus: true, land: match.land, killed: 0, gathered: 0, held: 0, rules: {},
      fog: Array(W * H).fill(0), res: { food: 120, wood: 120, stone: 30, gold: 0 }, nodes: match.nodes, water: match.water, ford: match.ford, units: [], blds: [] });
    this.match = match; this.no = no;
  }
  // ---- who is who
  get others() { return this.match ? this.match.sides.filter(x => x !== this) : []; }
  get rival() { return this.match.sides[1 - this.no]; }
  mine(o) { return this.s.units.includes(o) || this.s.blds.includes(o); }
  hostile(u) { return !this.own.has(u.id); }
  get everyone() { return [...this.s.units, ...this.others.flatMap(o => o.s.units).filter(u => !u.in && this.sees(u.x, u.y))]; }
  get town() { return [...this.s.blds, ...this.rivalTown]; }
  get rivalTown() { return this.no < 2 ? this.rival.s.blds.filter(b => { const m = mid(b); return this.known(id(Math.floor(m.x), Math.floor(m.y))); }) : []; }
  stageOf(b) { return this.own.has(b.id) ? this.s.stage : this.rival.s.stage; }
  newId() { return this.match.nid++; }
  get foes() { const c = this.no < 2 && this.s.blds[0] && mid(this.castle); return c ? this.others.flatMap(o => o.s.units).filter(u => !u.home && !u.in && dist(u, c) < 15 && this.sees(u.x, u.y)) : []; } // hostile people near home
  get nextRaid() { return 999; }
  index() { if (this.match) this.match.index(); }
  reindex() {
    this.occ = this.match.occ; this.byId = this.match.byId; this.own = new Set([...this.s.units, ...this.s.blds].map(o => o.id));
  }
  addUnit(k, x, y) { const u = super.addUnit(k, x, y); this.own?.add(u.id); return u; }
  nearFoe(p, r) { let best = null; for (const o of this.others) for (const u of o.s.units) if (u.hp > 0 && !u.in) { const d = dist(u, p); if (d < r) { r = d; best = u; } } return best; }
  nearPerson(p, r) { return this.no === 2 ? this.nearFoe(p, r) : super.nearPerson(p, r); }
  guards(o) { return this.match.sides[2].s.units.filter(u => u.home === o.id); }
  beaten(o) { return !this.guards(o).length && !!this.nearPerson({ x: o.x + 1, y: o.y + 1 }, 8); }
  claim(o) { super.claim(o); const twin = this.rival.s.sites.find(q => q.id === o.id); if (twin) twin.done = true; }
  maxHp(k) { return Math.round(super.maxHp(k) * (k === 'castle' ? HP : 1)); }

  // ---- walls stop the other side's people, not your own
  blocked(k, breach) {
    if (this.s.nodes[k] || this.s.water[k]) return true; const b = this.occ[k] && this.byId.get(this.occ[k]); if (!b) return false;
    return this.own.has(b.id) ? b.k !== 'farm' && b.k !== 'wall' : b.k !== 'farm' && !breach;
  }
  bars(b) { return !this.own.has(b.id) && b.k !== 'farm'; }
  breach(o) { let c = 4 + o.hp / 32; if (o.k !== 'wall') return c + 4; for (const s of this.others) for (const t of s.s.blds) if (t.k === 'tower' && t.done >= 1 && Math.hypot(t.x - o.x, t.y - o.y) < 6) c += 4; return c; }
  fits(k, x, y) {
    const c = this.no < 2 && this.rival.castle; if (c && Math.hypot(x - c.x - 2, y - c.y - 2) < 13) return false; // no building on the rival's doorstep
    const n = BUILD[k].s; if (this.others.some(o => o.s.units.some(u => u.x > x - .5 && u.y > y - .5 && u.x < x + n + .5 && u.y < y + n + .5))) return false; return super.fits(k, x, y);
  }

  // ---- fighting: people first, then whatever building you were sent at
  attack(us, f) {
    if ('done' in f) { for (const u of us) { this.leaveFarm(u); u.do = 'raze'; u.at = f.id; u.path = []; u.re = 0; const m = mid(f); u.px = m.x; u.py = m.y + size(f) / 2 + 1; } return; }
    us = us.filter(u => u.k !== 'engine'); if (us.length > 5) { const near = this.others.flatMap(o => o.s.units).filter(q => !q.in && dist(q, f) < 3.5).sort((a, b) => dist(a, f) - dist(b, f)).slice(0, Math.ceil(us.length / 3)); if (near.length) { us.forEach((u, i) => this.attack([u], near[i % near.length])); return; } }
    for (const u of us) { this.leaveFarm(u); u.do = 'attack'; u.at = f.id; u.path = []; u.re = 0; }
  }
  fight(u, f, dt) { // like the ordinary fight, but a wall in between has to come down
    const d = UNIT[u.k]; if (dist(u, f) <= d.range || this.no === 2) return super.fight(u, f, dt);
    if ((u.re = (u.re || 0) - dt) <= 0 || !u.path.length) { u.re = .8; u.path = this.route(u, { x: Math.floor(f.x), y: Math.floor(f.y), s: 1, on: true }, true); }
    this.advance(u, dt);
  }
  advance(u, dt) { // walk on, breaking what stands in the way
    const n = u.path[0], o = n && this.byId.get(this.occ[id(Math.floor(n[0]), Math.floor(n[1]))]);
    if (o && this.bars(o) && gap(u, rect(o)) < .9) { this.smash(u, o); return false; } return this.walk(u, dt);
  }
  smash(u, b) { if (u.cd <= 0 && b.hp > 0) this.match.shout(b, { type: 'struck', id: b.id, k: b.k, x: mid(b).x, y: mid(b).y }); const hp = b.hp; super.smash(u, b); if (b.hp < hp) b.hp -= (hp - b.hp) * this.match.age; }
  hit(u, f) { if (this.no < 2) this.match.shout(f, { type: 'struck', id: f.id, k: f.k, x: f.x, y: f.y }); const o = this.match.ownerOf(f); if (UNIT[u.k].range > 2) this.say('arrow', { x: u.x, y: u.y - .6, tx: f.x, ty: f.y - .4 }); else this.say('hit', { x: f.x, y: f.y, id: f.id, dir: u.dir }); if (f.k === 'villager' && f.do !== 'attack') o?.flee(f); }
  stepUnit(u, dt) {
    if (u.k === 'engine' && u.do === 'attack') u.do = 'idle';
    if (u.do !== 'raze') { if (u.k === 'engine' && u.do !== 'raze') { u.cd -= dt; u.busy = false; if (u.do === 'move' && this.walk(u, dt)) u.do = 'idle'; return; } return super.stepUnit(u, dt); }
    u.cd -= dt; u.busy = false; let b = this.byId.get(u.at);
    if (u.k !== 'engine') { const f = this.nearFoe(u, u.k === 'archer' ? 5.2 : 2.6); if (f) { if (dist(u, f) <= UNIT[u.k].range) { super.fight(u, f, dt); return; } if (u.k === 'spearman') { this.fight(u, f, dt); return; } } }
    if (!b || b.hp <= 0) { // done here: the next building close by, or stand guard
      b = this.others.flatMap(o => o.s.blds).filter(q => q.k !== 'wall' && gap(u, rect(q)) < 9).sort((p, q) => gap(u, rect(p)) - gap(u, rect(q)))[0]; if (!b) { u.do = 'idle'; u.px = u.x; u.py = u.y; u.path = []; return; } u.at = b.id; u.path = [];
    }
    if (gap(u, rect(b)) <= (u.k === 'archer' ? 4.4 : 1.15)) { u.path = []; return this.smash(u, b); }
    if (!u.path.length || (u.re -= dt) <= 0) { u.re = 2.5; u.path = this.route(u, rect(b), true); if (!u.path.length) { u.do = 'idle'; return; } }
    this.advance(u, dt);
  }
  tick(dt) { // the parts of a turn that are this side's own business
    const s = this.s, before = this.night, clock0 = this.clock; s.t += dt; if (!before && this.night) this.say('dusk'); if (clock0 > this.clock) this.say('dawn'); if (s.t >= 900 && s.t - dt < 900) this.say('brittle');
    if (s.up && (s.up.p += dt / STAGES[s.stage + 1].time) >= 1) { s.up = null; s.stage++; const c = this.castle, m = this.maxHp('castle'); c.hp += m - c.max; c.max = m; this.say('stage', { stage: s.stage }); }
    if (s.study && (s.study.p += dt / (s.tech[s.study.k] ? 35 : 22)) >= 1) this.learned(s.study.k);
    for (const k in PRICE) s.price[k] += (PRICE[k] - s.price[k]) * Math.min(1, dt / 45);
    if (s.bell) { if (this.foes.length) s.bellFoes = true; else if (s.bellFoes) this.ring(false); }
    if (Math.floor(s.t * 4) !== Math.floor((s.t - dt) * 4)) this.look();
    for (const b of [...s.blds]) this.stepBuilding(b, dt);
  }
  step(dt) { this.match.step(dt); }
}

export class Match {
  constructor(seed, w) { // w: a world sent by the host, instead of making one
    this.seed = seed; this.nid = 1; this.over = null; this.land = 0; this.nodes = {}; this.water = {}; this.ford = {}; this.occ = new Int32Array(W * H); this.byId = new Map(); this.sides = [];
    this.sides = [0, 1, 2].map(i => new Side(this, i)); // the third owns the camp guards
    if (w) { this.seed = w.seed | 0; this.land = Math.max(0, Math.min(3, w.land | 0)); for (const k of w.water) this.water[k] = 1; for (const k of w.ford) this.ford[k] = 1; for (const [k, i, a, v] of w.nodes) this.nodes[k | 0] = { k: WORK[i | 0] || 'tree', a: +a || 1, v: v | 0 }; for (const s of this.sides) s.s.land = this.land; this.index(); return; }
    this.world(); this.index(); for (const s of this.sides.slice(0, 2)) { s.look(); }
  }
  index() {
    this.occ.fill(0); this.byId.clear(); for (const s of this.sides) { for (const b of s.s.blds) { this.byId.set(b.id, b); for (let y = 0; y < size(b); y++) for (let x = 0; x < size(b); x++) this.occ[id(b.x + x, b.y + y)] = b.id; } for (const u of s.s.units) this.byId.set(u.id, u); }
    for (const s of this.sides) s.reindex();
  }
  ownerOf(o) { return this.sides.find(s => s.own.has(o.id)); }
  shout(o, e) { const s = this.ownerOf(o); if (s && s.no < 2) s.events.push(e); }
  world() { // everything is laid down twice, the second time turned half round, so neither side is luckier
    const a = this.sides[0], rnd = () => a.rnd(), r = (p, q) => p + rnd() * (q - p), n = this.nodes, wat = this.water, [bx, by] = BASE[0], cx = bx + 2, cy = by + 2, sites = [];
    const L = LANDS[this.land = Math.floor(rnd() * 4)]; for (const s of this.sides) s.s.land = this.land;
    const free = (x, y) => x >= 3 && y >= 3 && x < W - 3 && y < H - 3 && BASE.every(([p, q]) => Math.max(Math.abs(x + .5 - p - 2), Math.abs(y + .5 - q - 2)) >= 5);
    const blob = (kind, px, py, count, spread) => { for (let i = 0, t = 0; i < count && t < count * 14; t++) { const x = Math.round(px + (rnd() + rnd() - 1) * spread), y = Math.round(py + (rnd() + rnd() - 1) * spread), k = id(x, y); if (!free(x, y) || n[k] || wat[k]) continue; if (kind === 'water') { wat[k] = 1; wat[turn(k)] = 1; } else { const v = Math.floor(rnd() * 3); n[k] = { k: kind, a: NODE[kind][1], v }; n[turn(k)] = { k: kind, a: NODE[kind][1], v }; } i++; } };
    const near = (kind, ang, d, count, sp) => blob(kind, cx + Math.cos(ang) * d, cy + Math.sin(ang) * d, count, sp);
    if (L.river) for (let t = -30; t < 30; t += .4) { // a river between the two, with fords
      const o = Math.sin(t * .22) * 2.6 * Math.sign(t || 1) * Math.min(1, Math.abs(t) / 6), x0 = 26 + t * .72 + o * .7, y0 = 26 + t * .69 - o * .7, shallow = Math.abs(Math.abs(t) - 12) < 2 || Math.abs(t) < 1.6;
      for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) { const px = Math.floor(x0 + x), py = Math.floor(y0 + y), k = id(px, py); if (Math.hypot(x, y) > 1.7 || !inMap(px, py)) continue; for (const q of [k, turn(k)]) { if (shallow || px < 3 || py < 3 || px >= W - 3 || py >= H - 3) { this.ford[q] = 1; delete wat[q]; } else if (!this.ford[q]) wat[q] = 1; } }
    } else for (let i = 0; i < L.lakes; i++) blob('water', r(8, 20), r(8, 22), 26, 3.5);
    const spots = [-1.75, -1.15, -.55, .1, .55].sort(() => rnd() - .5); // directions with room, as the camp sits near a corner
    near('berry', spots[0], 7.6, Math.max(6, L.berry), 2); near('rock', spots[1], 9, Math.max(5, L.rock), 2.1); near('ore', spots[2], 10.5, 4, 1.8); near('tree', spots[3], 9.5, Math.max(22, L.near[0]), 3.8); near('tree', spots[4], 9.5, Math.max(18, L.near[1]), 3.8);
    near('tree', r(1.5, 3.6), 8.5, 12, 3);
    // further out: richer patches, and the middle to fight over
    near('rock', r(-1.6, .2), 16, 8, 2.4); near('ore', r(-1.6, .2), 16.5, 6, 2); blob('ore', 26, 26, 4, 3); blob('rock', 24, 28, 4, 3); near('berry', r(-1.6, .2), 15, 5, 1.8); for (let i = 0; i < L.woods * .6; i++) blob('tree', r(5, 47), r(5, 47), 13, 3.6);
    for (const [k, list] of [['ruin', 1], ['camp', 1], ['ruin', 1]]) for (let q = 0; q < 80; q++) {
      const ang = r(-1.5, .1), d = k === 'camp' ? r(17, 21) : r(12, 20), x = Math.round(cx + Math.cos(ang) * d) - 1, y = Math.round(cy + Math.sin(ang) * d) - 1, x2 = W - 2 - x, y2 = H - 2 - y; if (!free(x, y) || !free(x + 1, y + 1) || Math.hypot(x - x2, y - y2) < 8 || sites.some(o => Math.hypot(o.x - x, o.y - y) < 6)) continue;
      let wet = 0; for (let j = -2; j < 4; j++) for (let i = -2; i < 4; i++) if (wat[id(x + i, y + j)] || this.ford[id(x + i, y + j)]) wet++; if (wet) continue; const loot = k === 'camp' ? 'hoard' : sites.length ? 'stone' : 'gold';
      for (const [sx, sy] of [[x, y], [x2, y2]]) { for (let j = -2; j < 4; j++) for (let i = -2; i < 4; i++) delete n[id(sx + i, sy + j)]; const o = { id: this.nid++, k, x: sx, y: sy, loot }; sites.push(o); if (k === 'camp') for (let j = 0; j < 4; j++) { const u = this.sides[2].addUnit(['raider', 'bowman', 'raider', 'brute'][j], sx + 1 + Math.cos(j * 2.1) * 1.6, sy + 1 + Math.sin(j * 2.1) * 1.4); u.home = o.id; } } break;
    }
    for (const [k, least] of [['berry', 6], ['rock', 5], ['ore', 4], ['tree', 26]]) for (let q = 0; q < 60; q++) { // top up whatever is short near home
      let have = 0; for (const i in n) if (n[i].k === k && Math.hypot(i % W - cx, Math.floor(i / W) - cy) < 13) have++; if (have >= least) break; near(k, r(-1.8, .4), r(7, 10.5), 2, 1.6); for (const o of sites) for (let j = -1; j < 3; j++) for (let i = -1; i < 3; i++) delete n[id(o.x + i, o.y + j)];
    }
    BASE.forEach(([x, y], i) => { const g = this.sides[i], hp = g.maxHp('castle'); g.s.blds.push({ id: this.nid++, k: 'castle', x, y, hp, max: hp, done: 1, cd: 0, q: [], qt: 0 }); g.s.sites = sites.map(o => ({ ...o, done: false, found: false })); });
    this.sides[2].s.sites = sites; this.index(); BASE.forEach(([x, y], i) => { for (let j = 0; j < 4; j++) this.sides[i].addUnit('villager', x + .5 + j, i ? y - .6 : y + 4.6); }); this.index();
    // a way through between the two castles, and to every site, whatever the land did
    const open = (p, q) => { for (let i = 0; i <= 90; i++) for (const d of [0, 1]) { const k = id(Math.floor(p.x + (q.x - p.x) * i / 90) + d, Math.floor(p.y + (q.y - p.y) * i / 90)); if (this.occ[k]) continue; for (const m of [k, turn(k)]) { delete n[m]; if (wat[m]) { delete wat[m]; this.ford[m] = 1; } } } };
    const from = { x: cx, y: cy + 3 }, c2 = mid(this.sides[1].castle); if (!a.route(from, rect(this.sides[1].castle), true).ok) open({ x: cx, y: cy }, c2); for (const o of sites) if (!a.route(from, { x: o.x, y: o.y, s: 2, on: true }, true).ok) open({ x: cx, y: cy }, { x: o.x + 1, y: o.y + 1 });
  }
  step(dt) {
    if (this.over) return; for (const s of this.sides) s.heard = s.events.length; const all = this.sides, two = all.slice(0, 2), order = (this.flip = !this.flip) ? all : [all[1], all[0], all[2]]; // take turns at going first
    for (const s of two) s.tick(dt); all[2].s.t += dt; for (const s of order) for (const u of [...s.s.units]) if (u.hp > 0) s.stepUnit(u, dt);
    this.spread(dt); let gone = false;
    for (const s of all) if (s.s.units.some(u => u.hp <= 0)) { for (const u of s.s.units) if (u.hp <= 0) { s.say('dead', { x: u.x, y: u.y, foe: false, k: u.k, kind: u.kind, dir: u.dir, id: u.id }); for (const o of two) if (o !== s) o.s.killed++; } s.s.units = s.s.units.filter(u => u.hp > 0); gone = true; }
    for (const s of two) for (const b of s.s.blds.filter(b => b.hp <= 0 && b !== s.castle)) { s.say('ruin', { x: mid(b).x, y: mid(b).y, k: b.k, bx: b.x, by: b.y }); s.s.blds.splice(s.s.blds.indexOf(b), 1); gone = true; }
    if (gone) this.index(); for (const s of two) if (s.castle.hp <= 0 && !this.over) this.finish(1 - s.no);
    if (!this.over && two[0].s.t > 2400) { const v = two.map(s => s.s.stage * 1000 + s.castle.hp / s.castle.max * 500 + s.s.killed); this.finish(v[0] >= v[1] ? 0 : 1, 'time'); } // forty minutes: the finer castle wins
    // each side also hears and sees what the others do in front of them
    const heard = all.map(s => s.events.slice(s.heard || 0)); two.forEach(s => all.forEach((o, i) => { if (o === s) return; for (const e of heard[i]) if (['arrow', 'hit', 'smash', 'dead', 'ruin', 'built'].includes(e.type) && !e.far && s.sees(e.x, e.y)) s.events.push({ ...e, far: true, foe: true }); })); for (const s of all) if (s.events.length > 300) s.events.splice(0, s.events.length - 300); all[2].events.length = 0;
  }
  get age() { return Math.max(0, this.sides[0].s.t / 60 - 15) * .2; } // walls grow brittle after a quarter of an hour, so a match always ends
  finish(winner, why = '') { this.over = { winner, why }; this.sides[winner].s.over = 'won'; this.sides[1 - winner].s.over = 'lost'; this.sides[winner].say('won', { why }); this.sides[1 - winner].say('lost', { why }); }
  spread(dt) {
    const us = this.sides.flatMap(s => s.s.units.map(u => [u, s])).filter(([u]) => !u.in), cap = u => u.path.length ? UNIT[u.k].speed * dt * .1 : 1;
    for (let i = 0; i < us.length; i++) for (let j = i + 1; j < us.length; j++) { const [a, s] = us[i], [b, q] = us[j], dx = b.x - a.x, dy = b.y - a.y; if (Math.abs(dx) > .62 || Math.abs(dy) > .62) continue; const d = Math.hypot(dx, dy) || .01; if (d > .62) continue; const f = (.62 - d) * dt * 2.5, ux = d < .02 ? Math.cos(i) : dx / d, uy = d < .02 ? Math.sin(i) : dy / d, fa = Math.min(f, cap(a)), fb = Math.min(f, cap(b)); s.nudge(a, -ux * fa, -uy * fa); q.nudge(b, ux * fb, uy * fb); }
  }
}

// ---- the guest's phone. It shows a copy of the match and sends orders; the host's phone runs the rules.
const KINDS = Object.keys(UNIT), DOS = ['idle', 'move', 'gather', 'farm', 'return', 'build', 'attack', 'raze', 'hide'], WORK = [null, 'berry', 'farm', 'tree', 'rock', 'ore'], LOADS = [null, 'food', 'wood', 'stone', 'gold'], BK = Object.keys(BUILD);
const packU = u => [u.id, KINDS.indexOf(u.k), Math.round(u.x * 100), Math.round(u.y * 100), Math.round(u.hp), u.max || 0, DOS.indexOf(u.do), (u.busy ? 1 : 0) | (u.dir > 0 ? 2 : 0) | (u.path.length ? 4 : 0) | (u.in ? 8 : 0), Math.max(0, WORK.indexOf(u.kind ?? null)), u.n || 0, Math.max(0, LOADS.indexOf(u.load ?? null)), u.path[0] ? Math.round(u.path[0][0] * 100) : 0, u.path[0] ? Math.round(u.path[0][1] * 100) : 0, u.at ?? 0, u.in || 0];
const packB = b => [b.id, BK.indexOf(b.k), b.x, b.y, Math.round(b.hp), b.max, Math.round(b.done * 100), b.q ? b.q.map(k => KINDS.indexOf(k)) : 0, Math.round((b.qt || 0) * 10), b.w || 0, b.rally ?? -1, b.rallyKind || 0, b.post ? [b.post.x, b.post.y] : 0];
export const world = m => ({ seed: m.seed, land: m.land, nid: m.nid, water: Object.keys(m.water).map(Number), ford: Object.keys(m.ford).map(Number), nodes: Object.entries(m.nodes).map(([k, n]) => [+k, WORK.indexOf(n.k), n.a, n.v]), sites: m.sides[2].s.sites, homes: m.sides.slice(0, 2).map(s => packB(s.castle)) });
export function pack(m, no, memo) { // what side `no` is allowed to know, and only what changed among the slow things
  const me = m.sides[no], s = me.s, foe = me.rival, see = u => !u.in && me.sees(u.x, u.y), out = { t: Math.round(s.t * 100) / 100, me: [s.res, s.stage, s.up, s.tech, s.study, s.price, s.bell ? 1 : 0, s.killed], u: s.units.map(packU), r: foe.s.units.filter(see).map(packU), w: m.sides[2].s.units.filter(see).map(packU), rs: foe.s.stage };
  const once = (k, v) => { const j = JSON.stringify(v); if (memo[k] !== j) { memo[k] = j; out[k] = v; } }; once('b', s.blds.map(packB)); once('rb', me.rivalTown.map(b => { const p = packB(b); p[7] = p[7] ? [] : 0; p[8] = p[9] = p[11] = p[12] = 0; p[10] = -1; return p; })); once('si', s.sites.map(o => (o.done ? 1 : 0)));
  const was = memo.nodes ??= {}, n = []; for (const k in m.nodes) if (was[k] !== m.nodes[k].a) { if (was[k] != null) n.push(+k, m.nodes[k].a); was[k] = m.nodes[k].a; } for (const k in was) if (!m.nodes[k]) { n.push(+k, 0); delete was[k]; } if (n.length) out.n = n;
  if (me.events.length) { out.e = me.events.splice(0).map(e => { const q = { ...e }; for (const k of ['x', 'y', 'tx', 'ty']) if (q[k] != null) q[k] = Math.round(q[k] * 100) / 100; return q; }); me.heard = 0; } return out;
}
const list = v => Array.isArray(v) ? v : [];
export class Mirror extends Side { // the guest's own side
  constructor(w, no, send) {
    const m = new Match(w.seed, w); super(m, no); m.sides[no] = this; this.s.sites = w.sites.map(o => ({ id: +o.id, k: o.k === 'camp' ? 'camp' : 'ruin', x: +o.x, y: +o.y, done: false, found: false })); this.send = send; this.deep = 0; this.born = 0; this.s.blds = [unpackB(w.homes[no], {})]; m.sides[1 - no].s.blds = []; m.index(); this.look();
  }
  newId() { return -(++this.born); }
  claim() { /* the host decides */ }
  beaten() { return false; }
  step(dt) { // glide towards the latest word from the host
    const s = this.s, t0 = s.t; s.t += dt; const f = 1 - Math.exp(-dt * 11); for (const q of this.match.sides) for (const u of q.s.units) if (u.tx != null) { const dx = u.tx - u.x, dy = u.ty - u.y; if (Math.abs(dx) + Math.abs(dy) > 3) { u.x = u.tx; u.y = u.ty; } else { u.x += dx * f; u.y += dy * f; } }
    for (const b of s.blds) if (b.q?.length) b.qt += dt; if (Math.floor(s.t * 4) !== Math.floor(t0 * 4)) this.look();
  }
  take(p) {
    const s = this.s, m = this.match, sides = m.sides; p.t = +p.t || 0; s.t = Math.abs(p.t - s.t) > .4 ? p.t : s.t; const num = (o, like) => Object.fromEntries(Object.keys(like).map(k => [k, +o?.[k] || 0])), lvl = v => Math.max(0, Math.min(3, v | 0)); // only plain numbers get in from the other phone
    s.res = num(p.me[0], s.res); s.stage = lvl(p.me[1]); s.up = p.me[2] ? { p: +p.me[2].p || 0 } : null; s.tech = num(p.me[3], s.tech); for (const k in s.tech) s.tech[k] = Math.min(2, lvl(s.tech[k])); s.study = p.me[4] && Object.hasOwn(s.tech, p.me[4].k) ? { k: p.me[4].k, p: +p.me[4].p || 0 } : null; s.price = num(p.me[5], s.price); s.bell = !!p.me[6]; s.killed = p.me[7] | 0; sides[1 - this.no].s.stage = lvl(p.rs);
    const merge = (side, arr) => { const old = new Map(side.s.units.map(u => [u.id, u])); side.s.units = arr.map(a => { const u = old.get(a[0]) || { id: a[0], x: a[2] / 100, y: a[3] / 100, cd: 0 }; u.k = KINDS[a[1]]; u.tx = a[2] / 100; u.ty = a[3] / 100; u.hp = a[4]; if (a[5]) u.max = a[5]; u.do = DOS[a[6]]; u.busy = !!(a[7] & 1); u.dir = a[7] & 2 ? 1 : -1; u.path = a[7] & 4 ? [[a[11] / 100, a[12] / 100]] : []; u.kind = WORK[a[8]]; u.n = a[9]; u.load = LOADS[a[10]]; u.at = a[13]; u.in = a[14]; return u; }); };
    merge(this, p.u); merge(sides[1 - this.no], p.r); merge(sides[2], p.w);
    const town = (side, arr) => { const old = new Map(side.s.blds.map(b => [b.id, b])); side.s.blds = arr.map(a => unpackB(a, old.get(a[0]) || {})); }; if (p.b) town(this, p.b); if (p.rb) town(sides[1 - this.no], p.rb); if (p.si) p.si.forEach((d, i) => { s.sites[i].done = !!d; });
    if (p.n) for (let i = 0; i < p.n.length; i += 2) { if (p.n[i + 1]) { if (m.nodes[p.n[i]]) m.nodes[p.n[i]].a = +p.n[i + 1] || 1; } else delete m.nodes[p.n[i]]; } m.index(); for (const e of list(p.e)) { this.events.push(e); if (e.type === 'won' || e.type === 'lost') s.over = e.type; }
  }
}
function unpackB(a, b) { Object.assign(b, { id: a[0], k: BK[a[1]], x: a[2], y: a[3], hp: a[4], max: a[5], done: a[6] / 100, w: a[9], cd: 0 }); if (a[7]) { b.q = a[7].map(i => KINDS[i]); b.qt = a[8] / 10; } b.rally = a[10] < 0 ? undefined : a[10]; b.rallyKind = a[11] || undefined; b.post = a[12] ? { x: a[12][0], y: a[12][1] } : undefined; return b; }
// Orders: carried out at once on the guest's copy so the screen reacts, and sent to the host, whose answer replaces it
const ORDERS = { move: 'Unn', gather: 'Un', work: 'UB', attack: 'UE', place: 'snnU', demolish: 'B', train: 'Bs', raise: '', study: 's', trade: 'sf', ring: '', shift: 'sn', balance: '', pickJob: 'V', setRally: 'Bn', setPost: 'Bnn' };
for (const name in ORDERS) Mirror.prototype[name] = function (...a) {
  if (!this.deep) this.send([name, ...[...ORDERS[name]].map((c, i) => c === 'U' ? (a[i] || []).map(u => u.id) : 'BEV'.includes(c) ? a[i].id : c === 'f' ? (a[i] ? 1 : 0) : c === 'n' ? +a[i] : a[i])]);
  this.deep++; try { return name === 'move' || name === 'attack' ? undefined : Side.prototype[name].apply(this, a); } finally { this.deep--; }
};
export function obey(side, msg) { // the host carries out a guest's order. Nothing in it is trusted
  if (!Array.isArray(msg) || !Object.hasOwn(ORDERS, msg[0]) || side.match.over) return false; const [name, ...raw] = msg, own = i => { const o = side.byId.get(i); return o && side.own.has(o.id) ? o : null; }, args = []; let ok = true;
  [...ORDERS[name]].forEach((c, i) => { const v = raw[i]; let o = v;
    if (c === 'U') o = list(v).slice(0, 200).map(own).filter(u => u && 'path' in u); else if (c === 'B') { o = own(v); if (!o || !('done' in o)) ok = false; } else if (c === 'V') { o = own(v); if (o?.k !== 'villager') ok = false; } else if (c === 'E') { o = side.byId.get(v); if (!o || side.own.has(o.id) || ('done' in o ? !side.rivalTown.includes(o) : !side.sees(o.x, o.y))) ok = false; } else if (c === 'n') { if (!Number.isFinite(v)) ok = false; } else if (c === 'f') o = !!v; else if (typeof v !== 'string' || v.length > 12) ok = false; args.push(o); });
  if (name === 'place' && (!Object.hasOwn(BUILD, raw[0]) || raw[0] === 'castle' || !Number.isInteger(raw[1]) || !Number.isInteger(raw[2]))) ok = false; if (name === 'train' && ok && !(args[0].k === 'castle' ? raw[1] === 'villager' : args[0].k === 'barracks' && ['spearman', 'archer', 'engine'].includes(raw[1]))) ok = false; if ((name === 'train' || name === 'setPost' || name === 'setRally') && ok && !args[0].q) ok = false; if (name === 'study' && !['tools', 'masonry', 'arrows', 'steel'].includes(raw[0])) ok = false; if (name === 'trade' && (!Object.hasOwn(PRICE, raw[0]) || !side.s.blds.some(b => b.k === 'market' && b.done >= 1))) ok = false; if (name === 'shift' && !['food', 'wood', 'stone', 'gold'].includes(raw[0])) ok = false; if (name === 'setRally' && ok && !side.s.nodes[raw[1]]) ok = false; if (name === 'gather' && !side.s.nodes[raw[1]]) ok = false; if ((name === 'move' || name === 'setPost') && ok && !inMap(raw[1], raw[2])) ok = false;
  if (!ok) return false; Side.prototype[name].apply(side, args); return true;
}
