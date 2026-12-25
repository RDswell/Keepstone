// The rules of the game. No DOM here: this file also runs in Node (see test/play.mjs).
export const W = 52, H = 52, DAY = 120, DUSK = 80;

export const BUILD = {
  castle: { name: 'Castle', s: 4, hp: 700 },
  house: { name: 'House', s: 2, hp: 220, time: 10, cost: { wood: 35 }, info: 'Room for 5 more people' },
  farm: { name: 'Farm', s: 2, hp: 120, time: 8, cost: { wood: 45 }, info: 'Endless food, one villager each' },
  store: { name: 'Storehouse', s: 2, hp: 260, time: 9, cost: { wood: 50 }, info: 'Drop-off point; put it near trees or rock' },
  barracks: { name: 'Barracks', s: 3, hp: 480, time: 18, cost: { wood: 90, stone: 40 }, info: 'Trains spearmen and archers' },
  market: { name: 'Market', s: 2, hp: 240, time: 10, cost: { wood: 60 }, info: 'Trade what you have for what you need' },
  tower: { name: 'Tower', s: 1, hp: 420, time: 14, cost: { wood: 25, stone: 60 }, info: 'Shoots raiders in range' },
  wall: { name: 'Wall', s: 1, hp: 320, time: 3, cost: { stone: 6 }, info: 'Drag to draw. Your people can pass through' },
};
export const UNIT = {
  villager: { name: 'Villager', hp: 35, speed: 2.5, dmg: 3, range: 1.1, rate: 1, cost: { food: 40 }, time: 7 },
  spearman: { name: 'Spearman', hp: 85, speed: 2.5, dmg: 9, range: 1.2, rate: .9, wreck: 5, cost: { food: 45, wood: 25 }, time: 9 },
  archer: { name: 'Archer', hp: 45, speed: 2.6, dmg: 7, range: 5.2, rate: 1.1, wreck: 2, cost: { food: 40, wood: 30, gold: 8 }, time: 10 },
  engine: { name: 'Battering ram', many: 'battering rams', hp: 260, speed: 1.2, dmg: 0, wreck: 70, range: 1.3, rate: 2.2, armor: .2, cost: { wood: 110, gold: 25 }, time: 16, info: 'Breaks buildings. Arrows barely scratch it, spearmen do' }, // only in versus
  // wreck: damage to buildings, armor: how much of an arrow's damage gets through
  raider: { name: 'Raider', many: 'raiders', hp: 48, speed: 1.9, dmg: 6, range: 1.1, rate: 1, foe: true, info: 'Goes for the nearest building, or anyone in the way' },
  bowman: { name: 'Bowman', many: 'bowmen', hp: 34, speed: 1.9, dmg: 5, range: 4.8, rate: 1.3, foe: true, info: 'Shoots from a distance, but falls quickly up close' },
  brute: { name: 'Brute', many: 'brutes', hp: 170, speed: 1.35, dmg: 20, wreck: 32, range: 1.3, rate: 1.6, foe: true, info: 'Slow and strong. Wrecks buildings' },
  ram: { name: 'Ram', many: 'rams', hp: 240, speed: 1.1, dmg: 0, wreck: 75, range: 1.3, rate: 2.2, armor: .2, foe: true, info: 'Heads for your towers. Arrows barely scratch it, so send spearmen' },
  warlord: { name: 'Warlord', many: 'warlords', hp: 1100, speed: 1.2, dmg: 26, wreck: 60, range: 1.6, rate: 1.5, armor: .5, foe: true, info: 'Hits everyone around him. When he falls, his raiders lose heart' },
};
export const STAGES = [
  { name: 'Camp', hp: 700 },
  { name: 'Timber hall', hp: 1100, time: 25, cost: { wood: 140, food: 80 }, info: 'Trains villagers faster, room for 5 more' },
  { name: 'Stone keep', hp: 1900, time: 40, cost: { wood: 240, stone: 280 }, info: 'Stronger arrows, room for 5 more' },
  { name: 'Castle', hp: 3200, time: 60, cost: { wood: 420, stone: 600, gold: 240 }, info: 'Calls the final siege. Survive it to win' },
];
// size: how many raiders come, hp: how tough they are, gift: extra supplies at the start
export const LEVELS = [
  { name: 'Easy', size: .6, hp: .85, gift: 80, info: 'Small raids and extra supplies' },
  { name: 'Normal', size: 1.15, hp: 1, gift: 0, info: 'A fair fight if you plan ahead' },
  { name: 'Hard', size: 1.75, hp: 1.15, gift: 0, info: 'Big raids. Every day counts' },
];
// Four kinds of country. The map code decides which one you get, and where everything lies.
export const LANDS = [
  { name: 'Open meadow', info: 'Room to build, but raiders have a clear run', near: [26, 28, 22], woods: 12, lakes: 2, berry: 7, rock: 6 },
  { name: 'River valley', info: 'Water slows raiders. Watch the fords', near: [22, 26, 20], woods: 11, lakes: 0, river: true, berry: 7, rock: 6 },
  { name: 'Deep forest', info: 'Wood everywhere, little stone near home', near: [38, 40, 36], woods: 27, lakes: 1, berry: 9, rock: 3 },
  { name: 'Highlands', info: 'Rich in stone and gold, short of wood', near: [16, 15, 0], woods: 4, lakes: 1, berry: 5, rock: 9, crags: 6 },
];
const ABC = 'BCDFGHJKLMNPQRSTVWXZ';
export const toCode = n => { let c = ''; for (let i = 0; i < 5; i++) { c = ABC[n % 20] + c; n = Math.floor(n / 20); } return c; };
export const fromCode = t => { const c = t.toUpperCase().replace(/[^A-Z]/g, ''); return c.length === 5 && [...c].every(l => ABC.includes(l)) ? [...c].reduce((n, l) => n * 20 + ABC.indexOf(l), 0) : null; };
export const SEEDS = 20 ** 5;
export const TECH = {
  tools: { name: 'Better tools', info: 'Villagers gather 20% faster', cost: [{ food: 90, wood: 90 }, { wood: 160, gold: 60 }] },
  masonry: { name: 'Masonry', info: 'Buildings 25% tougher, faster repairs', cost: [{ wood: 60, stone: 90 }, { stone: 200, gold: 50 }] },
  arrows: { name: 'Fletching', info: 'Archers, towers and castle hit 25% harder', cost: [{ wood: 110, stone: 30 }, { wood: 180, gold: 70 }] },
  steel: { name: 'Steel', info: 'Spearmen 25% stronger and tougher', cost: [{ food: 100, stone: 40 }, { food: 160, gold: 70 }] },
};
export const LOT = 25, PRICE = { food: 10, wood: 10, stone: 14 };
export const CARRY = 10;
export const SHELTER = { castle: 20, house: 5, tower: 4 };
export const NODE = { tree: ['wood', 45], rock: ['stone', 170], ore: ['gold', 130], berry: ['food', 110] };
const ROOM = [6, 11, 16, 16];

export const id = (x, y) => y * W + x;
export const inMap = (x, y) => x >= 0 && y >= 0 && x < W && y < H;
export const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export const size = b => BUILD[b.k].s;
export const mid = b => ({ x: b.x + size(b) / 2, y: b.y + size(b) / 2 });
// Distance from a point to the edge of a square footprint
export const gap = (u, r) => Math.hypot(Math.max(r.x - u.x, 0, u.x - r.x - r.s), Math.max(r.y - u.y, 0, u.y - r.y - r.s));
export const rect = b => ({ x: b.x, y: b.y, s: size(b) });

export class Game {
  constructor(seed, saved, lvl = 1, mode = {}) { // mode: { endless, rules, chal, daily }
    this.events = [];
    if (saved) this.s = saved; else this.fresh(seed ?? 1, lvl, mode);
    this.s.tech ??= { tools: 0, masonry: 0, arrows: 0, steel: 0 }; this.s.study ??= null; this.s.price ??= { ...PRICE }; // saves from before 0.3
    this.s.ford ??= {}; this.s.sites ??= []; this.s.quelled ??= 0; // and before 0.4, which also had no fog
    this.vis = new Uint8Array(W * H); this.index(); this.look();
  }
  rnd() { // small seeded generator, so a map can be replayed
    let t = this.s.rng = (this.s.rng + 0x6D2B79F5) | 0;
    t = Math.imul(t ^ t >>> 15, 1 | t); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  }
  get level() { return LEVELS[this.s.lvl] || { name: 'Normal', size: 1, hp: 1 }; }
  fresh(seed, lvl, mode) {
    const s = this.s = { v: 1, lvl, seed, rng: seed * 7919 | 0, t: 0, nid: 1, stage: 0, up: null, over: null, siege: null, raids: 0, side: 0,
      ford: {}, sites: [], quelled: 0, fog: Array(W * H).fill(0), res: { food: 120, wood: 120, stone: 30, gold: 0 }, nodes: {}, water: {}, units: [], blds: [], killed: 0, gathered: 0, held: 0, endless: !!mode.endless, rules: mode.rules || {}, chal: mode.chal || null, daily: mode.daily || null };
    for (const k of ['food', 'wood', 'stone']) s.res[k] += LEVELS[lvl].gift;
    s.side = Math.floor(this.rnd() * 4);
    const land = LANDS[s.land = Math.floor(this.rnd() * LANDS.length)];
    const c = W / 2, r = (a, b) => a + this.rnd() * (b - a);
    const blob = (kind, ang, d, n, spread) => {
      const cx = c + Math.cos(ang) * d, cy = c + Math.sin(ang) * d;
      for (let i = 0, tries = 0; i < n && tries < n * 12; tries++) {
        const x = Math.round(cx + (this.rnd() + this.rnd() - 1) * spread), y = Math.round(cy + (this.rnd() + this.rnd() - 1) * spread);
        if (x < 3 || y < 3 || x >= W - 3 || y >= H - 3 || Math.max(Math.abs(x + .5 - c), Math.abs(y + .5 - c)) < 5) continue;
        const k = id(x, y); if (s.nodes[k] || s.water[k]) continue;
        if (kind === 'water') s.water[k] = 1; else s.nodes[k] = { k: kind, a: NODE[kind][1], v: Math.floor(this.rnd() * 3) };
        i++;
      }
    };
    const a0 = r(0, 6.28);
    if (land.river) this.river(a0 + r(.5, 5.5), r(11, 13));
    for (let i = 0; i < land.lakes; i++) blob('water', a0 + 1 + i * 3.1, r(16, 19), 34, 4);
    // Near the camp: a little of everything. Further out: richer patches worth a storehouse.
    blob('berry', a0, 7.5, land.berry, 2); blob('rock', a0 + 2.1, 9, land.rock, 2.2); blob('ore', a0 + 4.1, 11, 4, 1.8);
    [1, 3.2, 5.2].forEach((a, i) => blob('tree', a0 + a, 10, land.near[i], 4.2));
    for (let i = 0; i < (land.crags || 0); i++) blob(i % 3 ? 'rock' : 'ore', r(0, 6.28), r(14, 23), i % 3 ? 9 : 5, 2.6);
    for (let i = 0; i < land.woods; i++) blob('tree', r(0, 6.28), r(15, 25), 20, 4);
    blob('rock', a0 + .6, 18, 8, 2.5); blob('rock', a0 + 3.6, 19, 8, 2.5); blob('ore', a0 + 2.6, 18, 6, 2); blob('ore', a0 + 5.6, 19, 6, 2);
    for (const [k, least] of [['berry', 5], ['rock', 3], ['ore', 3], ['tree', 20]]) for (let n = 0; n < 40; n++) { // top up whatever the land left short near home
      let have = 0; for (const q in s.nodes) if (s.nodes[q].k === k && Math.hypot(q % W - c, Math.floor(q / W) - c) < 13) have++; if (have >= least) break; blob(k, r(0, 6.28), r(7, 10), 2, 1.5);
    }
    s.blds.push({ id: s.nid++, k: 'castle', x: c - 2, y: c - 2, hp: 700, max: 700, done: 1, cd: 0, q: [], qt: 0 });
    for (let i = 0; i < 4; i++) this.addUnit('villager', c - 1.5 + i, c + 2.6);
    for (let i = 0; i < (s.rules.guard || 0); i++) this.addUnit('spearman', c - 1 + i, c + 4);
    this.settle(a0);
    if (s.rules.noGold) for (const k in s.nodes) if (s.nodes[k].k === 'ore') delete s.nodes[k];
    this.index();
    // Raiders must be able to walk in from every side, whatever the land did
    for (let side = 0; side < 4; side++) for (const off of [12, 26, 40]) {
      const [x, y] = [[off, 1.5], [W - 1.5, off], [off, H - 1.5], [1.5, off]][side]; if (this.route({ x, y }, { x: c - 2, y: c - 2, s: 4 }).ok) continue;
      for (let i = 0; i <= 60; i++) for (const d of [0, 1]) { const px = Math.floor(x + (c - x) * i / 60) + d, py = Math.floor(y + (c - y) * i / 60), k = id(px, py); if (!inMap(px, py)) continue; delete s.nodes[k]; if (s.water[k]) { delete s.water[k]; s.ford[k] = 1; } }
    }
  }
  river(ang, off) { // crosses the whole map beside the camp, shallow in two places and along the map edge
    const s = this.s, c = W / 2, nx = Math.cos(ang), ny = Math.sin(ang), w1 = this.rnd() * 6, f1 = -13 + this.rnd() * 9, f2 = 5 + this.rnd() * 9;
    for (let t = -45; t < 45; t += .4) {
      const o = off + Math.sin(t * .16 + w1) * 2.4, cx = c + nx * o - ny * t, cy = c + ny * o + nx * t, shallow = Math.abs(t - f1) < 1.6 || Math.abs(t - f2) < 1.6;
      for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) { const px = Math.floor(cx + x), py = Math.floor(cy + y), k = id(px, py); if (Math.hypot(x, y) > 1.7 || !inMap(px, py)) continue; if (shallow || px < 3 || py < 3 || px >= W - 3 || py >= H - 3) { s.ford[k] = 1; delete s.water[k]; } else if (!s.ford[k]) s.water[k] = 1; }
    }
    for (const k in s.ford) delete s.water[k];
  }
  settle(a0) { // ruins to search and raider camps to clear
    const s = this.s, c = W / 2;
    ['ruin', 'camp', 'ruin', 'camp', 'ruin'].forEach((k, i) => {
      for (let n = 0; n < 60; n++) {
        const a = a0 + .5 + i * 1.257 + (this.rnd() - .5) * .9, d = k === 'camp' ? 18 + this.rnd() * 4 : 14 + this.rnd() * 8, x = Math.round(c + Math.cos(a) * d) - 1, y = Math.round(c + Math.sin(a) * d) - 1;
        if (x < 4 || y < 4 || x > W - 6 || y > H - 6) continue; let wet = 0; for (let q = -2; q < 4; q++) for (let p = -2; p < 4; p++) if (s.water[id(x + p, y + q)] || s.ford[id(x + p, y + q)]) wet++; if (wet) continue;
        const m = k === 'camp' ? 2 : 1; for (let q = -m; q < 2 + m; q++) for (let p = -m; p < 2 + m; p++) delete s.nodes[id(x + p, y + q)];
        // a trodden path, so a site is never sealed inside a wood
        for (let j = 0; j < 30; j++) { const px = Math.floor(x + 1 + (c - x - 1) * j / 40), py = Math.floor(y + 1 + (c - y - 1) * j / 40); if (s.nodes[id(px, py)]?.k === 'tree') { delete s.nodes[id(px, py)]; delete s.nodes[id(px + 1, py)]; } }
        const o = { id: s.nid++, k, x, y, loot: k === 'camp' ? 'hoard' : ['gold', 'people', 'stone'][i / 2], done: false, found: false }; s.sites.push(o);
        if (k === 'camp') { const g = Math.max(2, Math.round(3 * this.level.size)); for (let j = 0; j <= g; j++) { const u = this.addUnit(j < g ? (j % 3 === 1 ? 'bowman' : 'raider') : 'brute', x + 1 + Math.cos(j * 2.1) * 1.6, y + 1 + Math.sin(j * 2.1) * 1.4); u.home = o.id; } }
        break;
      }
    });
  }
  // ---- what the player can see. fog: 1 where you have ever been, vis: 1 where someone is looking now
  look() {
    const s = this.s; if (!s.fog) { this.vis.fill(1); return; } this.vis.fill(0);
    const eye = (x, y, r) => { for (let q = Math.max(0, Math.floor(y - r)); q <= Math.min(H - 1, y + r); q++) for (let p = Math.max(0, Math.floor(x - r)); p <= Math.min(W - 1, x + r); p++) if ((p + .5 - x) ** 2 + (q + .5 - y) ** 2 < r * r) { this.vis[id(p, q)] = 1; s.fog[id(p, q)] = 1; } };
    for (const b of s.blds) { const m = mid(b); eye(m.x, m.y, b.done < 1 ? 3 : { castle: 13.5, tower: 9, wall: 3 }[b.k] || 6); }
    for (const u of s.units) if (!UNIT[u.k].foe && !u.in) eye(u.x, u.y, 6);
    for (const o of s.sites) {
      if (!o.found && this.vis[id(o.x + 1, o.y + 1)]) { o.found = true; this.say('found', { k: o.k, x: o.x + 1, y: o.y + 1 }); }
      if (o.done) continue; const c = { x: o.x + 1, y: o.y + 1 };
      if (o.k === 'camp' ? this.beaten(o) : this.nearPerson(c, 1.9)) this.claim(o);
    }
  }
  sees(x, y) { x = Math.floor(x); y = Math.floor(y); return inMap(x, y) && !!this.vis[id(x, y)]; }
  known(k) { return !this.s.fog || !!this.s.fog[k]; }
  beaten(o) { return !this.guards(o).length; }
  guards(o) { return this.s.units.filter(u => u.home === o.id); }
  claim(o) {
    const r = this.s.res, at = { x: o.x + 1, y: o.y + 1 }; o.done = true; let n = 0;
    if (o.loot === 'gold') r.gold += n = 70; if (o.loot === 'stone') r.stone += n = 120; if (o.loot === 'people') for (let i = 0; i < n + 2 && i < 2; i++) { const u = this.addUnit('villager', at.x + i - .5, at.y + .8); u.px = u.x; u.py = u.y; }
    if (o.loot === 'hoard') { r.gold += 110; r.food += 80; this.s.quelled++; }
    this.say('claim', { loot: o.loot, ...at });
  }
  index() {
    this.occ = new Int32Array(W * H);
    this.byId = new Map();
    for (const b of this.s.blds) { this.byId.set(b.id, b); for (let y = 0; y < size(b); y++) for (let x = 0; x < size(b); x++) this.occ[id(b.x + x, b.y + y)] = b.id; }
    for (const u of this.s.units) this.byId.set(u.id, u);
  }
  get castle() { return this.s.blds[0]; }
  get day() { return Math.floor(this.s.t / DAY) + 1; }
  get clock() { return this.s.t % DAY; }
  get night() { return this.clock >= DUSK; }
  get people() { return this.s.units.filter(u => !UNIT[u.k].foe); }
  get foes() { return this.s.units.filter(u => UNIT[u.k].foe && !u.home); } // camp guards stay home and do not count as a raid
  get threat() { return this.level.size * (1 - .15 * this.s.quelled); }
  get room() { return Math.min(this.s.rules?.cap || 999, ROOM[this.s.stage] + 5 * this.s.blds.filter(b => b.k === 'house' && b.done >= 1).length); }
  get firstRaid() { return this.s.rules?.early ? 1 : 2; } // the day of the first raid
  banned(k) { return !!this.s.rules?.ban?.includes(k); }
  get queued() { return this.s.blds.reduce((n, b) => n + (b.q?.length || 0), 0); }
  get idle() { return this.s.units.filter(u => u.k === 'villager' && u.do === 'idle'); }
  inside(b) { return this.s.units.filter(u => u.in === b.id).length; }
  get nextRaid() { const t = this.s.t; let n = Math.floor(t / DAY); if (t % DAY >= DUSK) n++; return Math.max(this.firstRaid - 1, n) * DAY + DUSK - t; }
  say(type, data) { this.events.push({ type, ...data }); if (this.events.length > 300) this.events.shift(); }
  can(cost) { return Object.entries(cost).every(([k, n]) => this.s.res[k] >= n); }
  pay(cost, f = 1) { for (const k in cost) this.s.res[k] -= Math.round(cost[k] * f); }

  newId() { return this.s.nid++; }
  addUnit(k, x, y) {
    const u = { id: this.newId(), k, x, y, hp: UNIT[k].hp, do: 'idle', path: [], cd: 0, n: 0, dir: 1, px: x, py: y };
    if (UNIT[k].foe) u.hp = u.max = Math.round(u.hp * this.level.hp); else if (k === 'spearman') u.hp = u.max = Math.round(u.hp * this.boost('steel'));
    this.s.units.push(u); this.byId?.set(u.id, u); return u;
  }

  // ---- upgrades and trade
  boost(k) { return 1 + .25 * (this.s.tech?.[k] || 0); }
  maxHp(k) { return Math.round((k === 'castle' ? STAGES[this.s.stage].hp : BUILD[k].hp) * this.boost('masonry')); }
  study(k) { // each upgrade has two steps; the second needs the stone keep
    const s = this.s, n = s.tech[k], c = TECH[k].cost[n];
    if (!c) return 'done'; if (s.study) return 'busy'; if (s.stage < n + 1) return 'stage'; if (!this.can(c)) return 'cost';
    this.pay(c); s.study = { k, p: 0 }; return '';
  }
  learned(k) {
    const s = this.s; s.tech[k]++; s.study = null;
    if (k === 'masonry') for (const b of s.blds) { const m = this.maxHp(b.k); b.hp += m - b.max; b.max = m; if (b.done < 1) b.hp = Math.max(1, m * (.1 + .9 * b.done)); }
    if (k === 'steel') for (const u of s.units) if (u.k === 'spearman') { const m = Math.round(UNIT.spearman.hp * this.boost('steel')); u.hp += m - (u.max || UNIT.spearman.hp); u.max = m; }
    this.say('tech', { k });
  }
  sellFor(k) { return Math.max(1, Math.floor(this.s.price[k] * .75)); }
  buyFor(k) { return Math.ceil(this.s.price[k] * 1.2); }
  trade(k, buy) { // prices move against you with every trade and drift back over time
    const r = this.s.res, g = buy ? this.buyFor(k) : this.sellFor(k);
    if (buy ? r.gold < g : r[k] < LOT) return false;
    r.gold += buy ? -g : g; r[k] += buy ? LOT : -LOT; this.s.price[k] = Math.max(PRICE[k] * .35, Math.min(PRICE[k] * 3, this.s.price[k] * (buy ? 1.09 : .92))); return true;
  }

  // ---- movement
  blocked(k, foe) {
    if (this.s.nodes[k] || this.s.water[k]) return true;
    const b = this.occ[k] && this.byId.get(this.occ[k]);
    return !!b && !foe && b.k !== 'farm' && b.k !== 'wall';
  }
  // How raiders judge a way through a building: the weaker it is, and the fewer towers cover it, the better
  breach(o) {
    let c = 4 + o.hp / 32; if (o.k !== 'wall') return c + 4;
    for (const t of this.s.blds) if (t.k === 'tower' && t.done >= 1 && Math.hypot(t.x - o.x, t.y - o.y) < 6) c += 4; return c;
  }
  bars(b) { return true; } // must a raider break this to get through?
  hostile(u) { return !!UNIT[u.k]?.foe; }
  get everyone() { return this.s.units; } // units and buildings on the map, whoever they belong to
  get town() { return this.s.blds; }
  stageOf() { return this.s.stage; }
  mine(o) { return true; }
  setPost(b, x, y) { b.post = { x, y }; }
  strike(f, dmg, arrow) { f.hp -= dmg * (arrow ? UNIT[f.k].armor ?? 1 : 1); }
  // A* to within `reach` of a square. Raiders may plan through buildings at a price; they then have to break them.
  route(u, r, foe = false) {
    const sx = Math.max(0, Math.min(W - 1, Math.floor(u.x))), sy = Math.max(0, Math.min(H - 1, Math.floor(u.y))), start = id(sx, sy);
    const g = new Float32Array(W * H).fill(1e9), from = new Int32Array(W * H).fill(-1), closed = new Uint8Array(W * H);
    const h = (x, y) => { const dx = Math.max(r.x - x, 0, x - (r.x + r.s - 1)), dy = Math.max(r.y - y, 0, y - (r.y + r.s - 1)); return Math.max(dx, dy) + .41 * Math.min(dx, dy); };
    const near = (x, y) => r.on ? h(x, y) === 0 : h(x, y) <= 1.42;
    const heap = [[h(sx, sy), start]]; g[start] = 0;
    const push = e => { let i = heap.push(e) - 1; while (i) { const p = i - 1 >> 1; if (heap[p][0] <= e[0]) break; heap[i] = heap[p]; i = p; } heap[i] = e; };
    const pop = () => { const top = heap[0], e = heap.pop(); if (heap.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[c][0] >= e[0]) break; heap[i] = heap[c]; i = c; } heap[i] = e; } return top; };
    let best = start, bh = h(sx, sy), ok = false;
    while (heap.length) {
      const k = pop()[1]; if (closed[k]) continue; closed[k] = 1;
      const x = k % W, y = (k - x) / W, hh = h(x, y);
      if (hh < bh) { bh = hh; best = k; }
      if (near(x, y) && (k === start || !this.blocked(k, foe))) { best = k; ok = true; break; }
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy || !inMap(x + dx, y + dy)) continue;
        const n = id(x + dx, y + dy); if (closed[n]) continue;
        const bn = this.blocked(n, foe);
        if (bn && !(this.occ[k] && this.occ[n] === this.occ[k])) continue; // walking out of a new building is fine
        if (dx && dy && !bn && (this.blocked(id(x + dx, y), foe) || this.blocked(id(x, y + dy), foe))) continue;
        const b = foe && this.occ[n] ? this.byId.get(this.occ[n]) : null, o = b && this.bars(b) ? b : null;
        if (o && dx && dy) continue;
        const c = g[k] + (dx && dy ? 1.41 : 1) + (o ? this.breach(o) : 0) + (this.s.ford[n] ? 1 : 0);
        if (c < g[n]) { g[n] = c; from[n] = k; push([c + h(x + dx, y + dy), n]); }
      }
    }
    const path = [];
    for (let k = best; k !== start && k >= 0; k = from[k]) path.push([k % W + .5, Math.floor(k / W) + .5]);
    path.reverse(); path.ok = ok; return path;
  }
  walk(u, dt) {
    if (!u.path.length) return true;
    let step = UNIT[u.k].speed * dt * (this.s.ford[id(Math.floor(u.x), Math.floor(u.y))] ? .55 : 1);
    while (step > 0 && u.path.length) {
      const [tx, ty] = u.path[0], d = Math.hypot(tx - u.x, ty - u.y);
      if (Math.abs(tx - u.x) > .05) u.dir = tx > u.x ? 1 : -1;
      if (d <= step) { u.x = tx; u.y = ty; step -= d; u.path.shift(); } else { u.x += (tx - u.x) / d * step; u.y += (ty - u.y) / d * step; step = 0; }
    }
    return !u.path.length;
  }

  // ---- orders from the player
  move(us, x, y) {
    us.forEach((u, i) => {
      const a = i * 2.4, r = us.length > 1 ? .72 * Math.sqrt(i) : 0, tx = Math.floor(x + Math.cos(a) * r), ty = Math.floor(y + Math.sin(a) * r);
      u.calm = u.k !== 'villager' && this.nearFoe(u, 4.5) ? 3 : 0; // already fighting? then this is a retreat, so do not turn back at once
      u.do = 'move'; u.at = null; u.path = this.route(u, { x: tx, y: ty, s: 1, on: !this.blocked(id(Math.max(0, Math.min(W - 1, tx)), Math.max(0, Math.min(H - 1, ty)))) });
      const e = u.path.at(-1); if (e && us.length > 1) { e[0] += Math.cos(a) * .25; e[1] += Math.sin(a) * .25; }
      u.px = e ? e[0] : u.x; u.py = e ? e[1] : u.y;
    });
  }
  gather(us, key) {
    const kind = this.s.nodes[key]?.k; if (!kind) return;
    for (const u of us) if (u.k === 'villager') { u.kind = kind; this.toNode(u, +key); }
  }
  toNode(u, key) {
    this.leaveFarm(u);
    let p = this.route(u, { x: key % W, y: Math.floor(key / W), s: 1 });
    if (!p.ok) { // buried deep in the wood: take the closest one we can reach
      const alt = this.nearNode(u.kind, key % W, Math.floor(key / W), u, key);
      if (alt == null) { u.do = 'idle'; u.path = []; return; }
      key = alt.key; p = alt.p;
    }
    u.do = 'gather'; u.at = key; u.path = p; u.cd = 0;
  }
  nearNode(kind, x, y, u, skip, max = 14) {
    const c = [];
    const busy = {}; for (const v of this.s.units) if (v !== u && v.do === 'gather') busy[v.at] = (busy[v.at] || 0) + 1;
    for (const k in this.s.nodes) if (this.s.nodes[k].k === kind && +k !== skip && this.known(k)) { const d = Math.hypot(k % W - x, Math.floor(k / W) - y); if (d < max) c.push([d + (busy[k] || 0) * 1.5, +k]); }
    c.sort((a, b) => a[0] - b[0]);
    for (const [, key] of c.slice(0, 14)) { const p = this.route(u, { x: key % W, y: Math.floor(key / W), s: 1 }); if (p.ok) return { key, p }; }
    return null;
  }
  leaveFarm(u) { for (const b of this.s.blds) if (b.w === u.id) b.w = 0; }
  farm(u, b) {
    if (b.w && b.w !== u.id && this.byId.has(b.w)) { // taken: look for a free one nearby
      b = this.s.blds.filter(f => f.k === 'farm' && f.done >= 1 && (!f.w || !this.byId.has(f.w))).sort((p, q) => dist(mid(p), u) - dist(mid(q), u))[0];
      if (!b) { u.do = 'idle'; return false; }
    }
    this.leaveFarm(u); b.w = u.id; u.do = 'farm'; u.at = b.id; u.kind = 'farm';
    u.path = this.route(u, { x: b.x, y: b.y, s: 2, on: true }); return true;
  }
  work(us, b) { // villagers sent to a building: build it, mend it, or work it
    for (const u of us) if (u.k === 'villager') {
      if (b.done >= 1 && b.k === 'farm' && b.hp >= b.max) this.farm(u, b);
      else if (b.done < 1 || b.hp < b.max) { this.leaveFarm(u); u.do = 'build'; u.at = b.id; u.path = this.route(u, rect(b)); }
      else if (u.n && (b.k === 'castle' || b.k === 'store')) this.toDrop(u, b);
      else this.move([u], mid(b).x, b.y + size(b) + .5);
    }
  }
  // ---- jobs: who works on what, without having to find a tree on the map
  static JOBS = { food: ['farm', 'berry'], wood: ['tree'], stone: ['rock'], gold: ['ore'] };
  jobOf(u) { if (u.k !== 'villager' || u.do === 'idle' || u.do === 'move' || !u.kind) return null; for (const r in Game.JOBS) if (Game.JOBS[r].includes(u.kind)) return r; return null; }
  get jobs() { const n = { food: 0, wood: 0, stone: 0, gold: 0 }; for (const u of this.s.units) { const j = this.jobOf(u); if (j) n[j]++; } return n; }
  give(u, res) { // finds the villager a place to do this; false when there is none
    const c = mid(this.castle);
    if (res === 'food') { const f = this.s.blds.filter(f => f.k === 'farm' && f.done >= 1 && (!f.w || f.w === u.id || !this.byId.has(f.w))).sort((p, q) => dist(mid(p), u) - dist(mid(q), u))[0]; if (f) return this.farm(u, f); }
    const kind = { food: 'berry', wood: 'tree', stone: 'rock', gold: 'ore' }[res], stores = this.s.blds.filter(b => b.k === 'store' && b.done >= 1).map(mid); let best = null;
    for (const p of [c, ...stores]) { const n = this.nearNode(kind, p.x, p.y, u, null, p === c ? 24 : 9); if (n) { const d = Math.hypot(n.key % W - p.x, Math.floor(n.key / W) - p.y); if (!best || d < best.d) best = { d, n }; } }
    if (!best) return false; u.kind = kind; this.toNode(u, best.n.key); return u.do === 'gather';
  }
  get wants() { // how many hands each job deserves right now: more for what the next step of the castle lacks, fewer for what lies in heaps
    const s = this.s, w = { food: .34, wood: .34, stone: .2, gold: s.stage ? .1 : 0 }, next = STAGES[s.stage + 1]?.cost || {};
    for (const r in w) { const lack = (next[r] || 0) - s.res[r]; if (lack > 0) w[r] *= 1 + Math.min(1.2, lack / 180); else if (s.res[r] > 350) w[r] *= .35; } if (s.res.food < 90) w.food *= 1.5; return w;
  }
  balance() { // share everyone out again
    let moved = 0; const shut = new Set(); for (const u of this.idle) if (this.pickJob(u)) moved++;
    for (let i = 0; i < 12; i++) {
      const n = this.jobs, w = this.wants, all = Object.values(n).reduce((a, b) => a + b, 0), sum = Object.values(w).reduce((a, b) => a + b, 0), gap = Object.keys(w).filter(r => !shut.has(r)).map(r => [n[r] - w[r] / sum * all, r]).sort((a, b) => b[0] - a[0]), [over, a] = gap[0], [under, b] = gap.at(-1);
      if (gap.length < 2 || over < .6 || under > -.6) break; const u = this.s.units.find(u => this.jobOf(u) === a && !u.n) || this.s.units.find(u => this.jobOf(u) === a), kind = u.kind, at = u.at; if (!this.give(u, b)) { u.kind = kind; u.at = at; this.resume(u); shut.add(b); continue; } moved++;
    }
    return moved;
  }
  // Rough strength of the town against what is coming, for the hints
  get strength() { let p = 1 + this.s.stage * .8; for (const u of this.s.units) p += { spearman: 1, archer: .9 }[u.k] || 0; for (const b of this.s.blds) if (b.k === 'tower' && b.done >= 1) p += 1.6; return p; }
  get danger() { const p = this.plan(); return 1.25 * (p.raider * .55 + p.bowman * .6 + p.brute * 1.5 + p.ram * 1.7 + (p.warlord || 0) * 6); }
  pickJob(u) { // the job that is shortest of hands
    const n = this.jobs, want = this.wants;
    for (const r of Object.keys(want).filter(r => want[r]).sort((a, b) => n[a] / want[a] - n[b] / want[b])) if (this.give(u, r)) return true;
    u.do = 'idle'; return false;
  }
  shift(res, d) { // one more or one fewer on a job. More: an idle villager first, else one from the most crowded job
    const v = this.s.units.filter(u => u.k === 'villager' && u.do !== 'build' && u.do !== 'hide'), n = this.jobs;
    if (d < 0) { const u = v.find(u => this.jobOf(u) === res && !u.n) || v.find(u => this.jobOf(u) === res); if (!u) return 'none'; this.leaveFarm(u); u.do = 'idle'; u.kind = null; u.path = []; return ''; }
    const from = Object.keys(n).filter(r => r !== res && n[r]).sort((a, b) => n[b] - n[a])[0], u = v.find(u => u.do === 'idle') || v.find(u => from && this.jobOf(u) === from && !u.n) || v.find(u => from && this.jobOf(u) === from);
    if (!u) return 'none'; const was = { do: u.do, kind: u.kind, at: u.at }; if (this.give(u, res)) return ''; if (was.do !== 'idle' && u.do !== was.do) { u.kind = was.kind; u.at = was.at; this.resume(u); } return 'nowhere';
  }
  // Bring the next raid on now. You give up the time, and are paid for your nerve
  get bold() { return this.s.over || this.s.siege || this.foes.length || this.nextRaid < 12 ? 0 : Math.round(this.nextRaid * .22); }
  callRaid() { const g = this.bold; if (!g) return 0; this.s.res.gold += g; this.s.t += this.nextRaid - .5; this.say('called', { n: g }); return g; }

  // ---- the bell: villagers drop everything and take shelter, then go back to what they were doing
  ring(on = !this.s.bell) {
    if (on === !!this.s.bell) return; this.s.bell = on; this.s.bellFoes = false; this.say(on ? 'bell' : 'clear');
    for (const u of this.s.units) if (u.k === 'villager') { if (on) this.hide(u); else if (u.do === 'hide') this.unhide(u); }
  }
  hide(u) {
    if (u.do !== 'hide') u.was = { do: u.do, at: u.at };
    const n = {}; for (const v of this.s.units) if (v !== u && v.do === 'hide') n[v.shel] = (n[v.shel] || 0) + 1;
    const b = this.s.blds.filter(b => SHELTER[b.k] && b.done >= 1 && (n[b.id] || 0) < SHELTER[b.k]).sort((p, q) => gap(u, rect(p)) - gap(u, rect(q)))[0] || this.castle;
    u.do = 'hide'; u.in = 0; u.shel = b.id; u.path = this.route(u, rect(b));
  }
  flee(u) { if (this.s.bell || u.do === 'hide') return; this.hide(u); u.scared = true; } // a villager in danger runs for cover without waiting for the bell
  unhide(u) {
    u.scared = false; const w = u.was || { do: 'idle' }, b = this.byId.get(w.at); u.was = null; u.in = 0; u.path = []; u.at = w.at;
    if (w.do === 'build') return b?.max ? this.work([u], b) : this.after(u, null);
    if (w.do === 'idle' || w.do === 'move' || w.do === 'attack' || !u.kind) { u.do = 'idle'; return; }
    if (u.n >= CARRY / 2) this.toDrop(u); else this.resume(u);
  }
  attack(us, foe) {
    if (us.length > 5 && !['warlord', 'ram'].includes(foe.k)) { // a big group spreads over the enemies around the target instead of queueing up
      const near = this.s.units.filter(f => UNIT[f.k].foe && dist(f, foe) < 3.5).sort((a, b) => dist(a, foe) - dist(b, foe)).slice(0, Math.ceil(us.length / 3)); us.forEach((u, i) => this.attack([u], near[i % near.length])); return;
    }
    for (const u of us) { this.leaveFarm(u); u.do = 'attack'; u.at = foe.id; u.path = []; u.re = 0; } }
  fits(k, x, y) {
    const n = BUILD[k].s;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const c = id(x + i, y + j); if (x + i < 1 || y + j < 1 || x + i >= W - 1 || y + j >= H - 1 || this.occ[c] || this.s.nodes[c] || this.s.water[c] || this.s.ford[c] || !this.known(c)) return false; }
    if (this.s.sites.some(o => !(o.done && o.k === 'camp') && x < o.x + 2 && y < o.y + 2 && x + n > o.x && y + n > o.y)) return false;
    return !this.s.units.some(u => UNIT[u.k].foe && u.x > x - .5 && u.y > y - .5 && u.x < x + n + .5 && u.y < y + n + .5);
  }
  place(k, x, y, us) {
    const d = BUILD[k]; if (this.banned(k) || !this.can(d.cost) || !this.fits(k, x, y)) return null;
    this.pay(d.cost);
    const b = { id: this.newId(), k, x, y, hp: this.maxHp(k) * .1, max: this.maxHp(k), done: 0, cd: 0 }; if (k === 'barracks') { b.q = []; b.qt = 0; }
    this.s.blds.push(b); this.index();
    let team = (us || []).filter(u => u.k === 'villager');
    if (!team.length) { // nobody chosen: call the nearest idle hand, or borrow one
      const c = mid(b), v = this.s.units.filter(u => u.k === 'villager' && u.do !== 'build');
      const free = v.filter(u => u.do === 'idle'); team = (free.length ? free : v).sort((p, q) => dist(p, c) - dist(q, c)).slice(0, k === 'wall' ? 1 : 2);
      if (k === 'wall' && this.s.units.some(u => u.do === 'build' && this.byId.get(u.at)?.k === 'wall')) team = [];
    }
    for (const u of team) if (u.do !== 'build') { u.back = u.do === 'farm' ? { farm: u.at } : u.kind && u.do !== 'idle' ? { kind: u.kind, at: u.at } : null; this.work([u], b); }
    return b;
  }
  demolish(b) {
    if (b === this.castle) return;
    const c = BUILD[b.k].cost, f = b.done < 1 ? 1 : .5; for (const k in c) this.s.res[k] += Math.floor(c[k] * f);
    this.drop(b);
  }
  drop(b) { this.s.blds.splice(this.s.blds.indexOf(b), 1); this.index(); }
  train(b, k) {
    if (!this.can(UNIT[k].cost)) return 'cost'; if (b.q.length >= 5) return 'queue';
    if (this.people.length + this.queued >= this.room) return 'room';
    this.pay(UNIT[k].cost); b.q.push(k); return '';
  }
  raise() {
    const s = this.s, n = STAGES[s.stage + 1]; if (!n || s.up || !this.can(n.cost)) return false;
    this.pay(n.cost); s.up = { p: 0 }; return true;
  }

  // ---- one tick
  step(dt) {
    const s = this.s; if (s.over) return;
    const before = this.night, clock0 = this.clock; s.t += dt;
    if (!before && this.night) { this.say('dusk'); if (this.day >= this.firstRaid && !s.siege) this.raid(); }
    if (clock0 > this.clock) this.say('dawn');
    if (s.up) {
      s.up.p += dt / STAGES[s.stage + 1].time;
      if (s.up.p >= 1) {
        s.up = null; s.stage++; const c = this.castle, m = this.maxHp('castle'); c.hp += m - c.max; c.max = m;
        this.say('stage', { stage: s.stage }); if (s.stage === 3 && !s.endless) s.siege = { in: 25 };
      }
    }
    if (s.study && (s.study.p += dt / (s.tech[s.study.k] ? 35 : 22)) >= 1) this.learned(s.study.k);
    for (const k in PRICE) s.price[k] += (PRICE[k] - s.price[k]) * Math.min(1, dt / 45);
    if (s.raiding && !this.foes.length) { s.raiding = false; s.held = (s.held || 0) + 1; this.say('held', { n: s.held }); }
    if (s.siege) {
      if (s.siege.in > 0) { s.siege.in -= dt; if (s.siege.in <= 0) { this.siege(); } }
      else if (!this.foes.length) { s.over = 'won'; this.say('won'); }
    }
    if (s.bell) { if (this.foes.length) s.bellFoes = true; else if (s.bellFoes) this.ring(false); } // danger over: back to work
    if (Math.floor(s.t * 4) !== Math.floor((s.t - dt) * 4)) this.look();
    for (const b of [...s.blds]) this.stepBuilding(b, dt);
    for (const u of [...s.units]) if (u.hp > 0) this.stepUnit(u, dt);
    this.spread(dt);
    if (s.units.some(u => u.hp <= 0)) { for (const u of s.units) if (u.hp <= 0) { this.say('dead', { x: u.x, y: u.y, foe: !!UNIT[u.k].foe, k: u.k, kind: u.kind, dir: u.dir, id: u.id }); if (UNIT[u.k].foe) s.killed++; if (u.k === 'warlord') { for (const f of this.foes) f.hp *= .5; this.say('broken', { x: u.x, y: u.y }); } } s.units = s.units.filter(u => u.hp > 0); this.index(); }
    if (this.castle.hp <= 0) { this.castle.hp = 0; s.over = 'lost'; this.say('lost'); return; }
    for (const b of s.blds.filter(b => b.hp <= 0)) { this.say('ruin', { x: mid(b).x, y: mid(b).y, k: b.k, bx: b.x, by: b.y }); this.drop(b); }
  }
  raid() {
    const s = this.s; s.raids++; const n = s.raids, side = s.side, plan = this.plan(n);
    this.spawn(side, plan); s.raiding = true; this.say('raid', { side, plan });
    s.side = Math.floor(this.rnd() * 4);
  }
  plan(n = this.s.raids + 1) { // who comes with raid number n. Bowmen join from the second, rams from the third
    const t = this.threat * (this.s.endless ? 1 + Math.max(0, n - 7) * .07 : 1), all = Math.max(1, Math.round((1 + n * 1.9) * t)), bow = n < 2 ? 0 : Math.max(1, Math.floor(all * .28));
    return { raider: all - bow, bowman: bow, brute: Math.floor(n / 2 * t), ram: n < 3 ? 0 : Math.max(1, Math.round((n - 1) * .45 * t)), warlord: this.s.endless && n % 5 === 0 ? 1 : 0 };
  }
  goOn() { const s = this.s; s.over = null; s.siege = null; s.endless = true; s.raiding = false; } // after a win, for as long as the castle stands
  siege() {
    const s = this.s, t = this.threat, all = Math.round((2.6 + s.raids * .5) * t), bow = Math.max(1, Math.floor(all * .3));
    for (let i = 0; i < 4; i++) this.spawn(i, { raider: all - bow, bowman: bow, brute: Math.round((.6 + s.raids / 5) * t), ram: i % 2 === s.side % 2 ? Math.max(1, Math.round(t)) : 0, warlord: i === s.side ? 1 : 0 });
    this.say('siege', { side: s.side });
  }
  spawn(side, plan) {
    const kinds = Object.entries(plan).flatMap(([k, n]) => Array(n).fill(k));
    const p = 8 + this.rnd() * (W - 16);
    for (let i = 0; i < kinds.length; i++) {
      const o = Math.max(1.5, Math.min(W - 1.5, p + (i - kinds.length / 2) * .8)), e = i % 2 ? .6 : 1.6;
      const [x, y] = [[o, e], [W - e, o], [o, H - e], [e, o]][side]; this.addUnit(kinds[i], x, y);
    }
  }
  spread(dt) { // keep people from standing inside each other
    const us = this.s.units, cap = u => u.path.length ? UNIT[u.k].speed * dt * .1 : 1; // never push a walker harder than it can walk, or crowds jam in fords
    for (let i = 0; i < us.length; i++) for (let j = i + 1; j < us.length; j++) {
      const a = us[i], b = us[j]; if (a.in || b.in) continue; const dx = b.x - a.x, dy = b.y - a.y; if (Math.abs(dx) > .62 || Math.abs(dy) > .62) continue;
      const d = Math.hypot(dx, dy) || .01; if (d > .62) continue;
      const f = (.62 - d) * dt * 2.5, ux = d < .02 ? Math.cos(i) : dx / d, uy = d < .02 ? Math.sin(i) : dy / d;
      const fa = Math.min(f, cap(a)), fb = Math.min(f, cap(b)); this.nudge(a, -ux * fa, -uy * fa); this.nudge(b, ux * fb, uy * fb);
    }
  }
  nudge(u, dx, dy) { const x = u.x + dx, y = u.y + dy, k = id(Math.floor(x), Math.floor(y)); if (inMap(Math.floor(x), Math.floor(y)) && !this.blocked(k) ) { u.x = x; u.y = y; } }
  stepBuilding(b, dt) {
    if (b.done < 1) return;
    if (b.q?.length) {
      b.qt += dt * (b.k === 'castle' && this.s.stage ? 1.35 : 1);
      if (b.qt >= UNIT[b.q[0]].time) {
        const k = b.q.shift(); b.qt = 0; const u = this.addUnit(k, mid(b).x + this.rnd() - .5, b.y + size(b) + .4); this.say('born', { x: u.x, y: u.y });
        if (k === 'villager' && this.s.bell) this.hide(u); else if (k === 'villager' && b.rally == null && this.s.auto) this.pickJob(u); else if (b.rally != null && k === 'villager') this.rally(b, u); else if (b.post) this.move([u], b.post.x + this.rnd() * 1.6 - .8, b.post.y + this.rnd() * 1.6 - .8); else { u.px = u.x; u.py = u.y; }
      }
    }
    const pow = b.k === 'tower' ? 9 : b.k === 'castle' ? 4 + 5 * this.s.stage : 0;
    if (pow && (b.cd -= dt) <= 0) {
      const c = mid(b), f = this.nearFoe(c, b.k === 'tower' ? 6.5 : 7.5);
      if (f) { b.cd = 1; this.strike(f, pow * this.boost('arrows') + Math.min(12, this.inside(b)) * (b.k === 'tower' ? 1.5 : 1), true); this.say('arrow', { x: c.x, y: c.y - (b.k === 'tower' ? 1.4 : 2.4), tx: f.x, ty: f.y - .4 }); }
    }
  }
  rally(b, u) { if (this.s.nodes[b.rally]) this.gather([u], b.rally); else if (b.rallyKind) { u.kind = b.rallyKind; const n = this.nearNode(u.kind, b.rally % W, Math.floor(b.rally / W), u); if (n) this.toNode(u, n.key); } }
  setRally(b, key) { b.rally = +key; b.rallyKind = this.s.nodes[key]?.k; }
  nearFoe(p, r) { let best = null; for (const u of this.s.units) if (UNIT[u.k].foe && u.hp > 0) { const d = dist(u, p); if (d < r) { r = d; best = u; } } return best; }
  nearPerson(p, r) { let best = null; for (const u of this.s.units) if (!UNIT[u.k].foe && u.hp > 0 && !u.in) { const d = dist(u, p); if (d < r) { r = d; best = u; } } return best; }
  toDrop(u, b) {
    b ??= this.s.blds.filter(b => (b.k === 'castle' || b.k === 'store') && b.done >= 1).sort((p, q) => gap(u, rect(p)) - gap(u, rect(q)))[0];
    u.do = 'return'; u.to = b.id; u.path = this.route(u, rect(b));
  }
  resume(u) {
    if (u.kind === 'farm') { const f = this.byId.get(u.at); if (f?.k === 'farm') return this.farm(u, f); u.do = 'idle'; return; }
    if (this.s.nodes[u.at]?.k === u.kind) return this.toNode(u, u.at);
    const a = u.at ?? 0, n = this.nearNode(u.kind, a % W, Math.floor(a / W), u) || this.nearNode(u.kind, u.x, u.y, u, null, 22);
    if (n) this.toNode(u, n.key); else if (this.s.auto && this.pickJob(u)) this.say('moved', { kind: 'berry' }); else { u.do = 'idle'; this.say('idle', { x: u.x, y: u.y, kind: u.kind }); }
  }
  bank(u) {
    const r = u.load; if (u.n && r) { this.s.res[r] += u.n; this.s.gathered += u.n; this.say('gain', { x: u.x, y: u.y, n: u.n, r }); } u.n = 0;
  }
  stepUnit(u, dt) {
    u.cd -= dt; u.busy = false;
    if (UNIT[u.k].foe) return this.stepFoe(u, dt);
    const s = this.s; if (u.in && u.do !== 'hide') u.in = 0; // called out by an order
    switch (u.do) {
      case 'hide': {
        const b = this.byId.get(u.shel); if (!b) { u.in = 0; this.hide(u); break; }
        if (u.scared && !this.s.bell && u.in && !this.nearFoe(u, 9)) { this.unhide(u); break; }
        if (!u.in && this.walk(u, dt)) { if (gap(u, rect(b)) < 1.6) u.in = b.id; else this.hide(u); } break;
      }
      case 'move': {
        if (u.k !== 'villager' && (u.calm = (u.calm || 0) - dt) <= 0) { const f = this.nearFoe(u, 5); if (f) { this.attack([u], f); break; } } // soldiers fight what they meet, then march on
        if (this.walk(u, dt)) u.do = 'idle'; break;
      }
      case 'gather': {
        if (!this.walk(u, dt)) break;
        const n = s.nodes[u.at]; if (!n) { if (u.n >= CARRY / 2) this.toDrop(u); else this.resume(u); break; }
        const res = NODE[n.k][0]; if (u.load !== res) { u.load = res; u.n = 0; }
        u.busy = true; u.dir = (u.at % W + .5) >= u.x ? 1 : -1;
        if (u.cd <= 0) { u.cd = (n.k === 'ore' ? 1.15 : .85) / (1 + .2 * s.tech.tools); u.n++; this.say('work', { x: u.x, y: u.y, k: n.k }); if (--n.a <= 0) { delete s.nodes[u.at]; this.say('gone', { key: u.at }); } }
        if (u.n >= CARRY) this.toDrop(u); break;
      }
      case 'farm': {
        const b = this.byId.get(u.at); if (!b) { u.do = 'idle'; break; }
        if (!this.walk(u, dt)) break;
        if (u.load !== 'food') { u.load = 'food'; u.n = 0; }
        u.busy = true; if (u.cd <= 0) { u.cd = 1.05 / (1 + .2 * s.tech.tools); u.n++; this.say('work', { x: u.x, y: u.y, k: 'farm' }); } if (u.n >= CARRY) this.toDrop(u); break;
      }
      case 'return': {
        const b = this.byId.get(u.to); if (!b) { this.toDrop(u); break; }
        if (this.walk(u, dt)) { this.bank(u); if (u.kind) this.resume(u); else u.do = 'idle'; } break;
      }
      case 'build': {
        const b = this.byId.get(u.at); if (!b) { this.after(u, null); break; }
        if (!this.walk(u, dt)) break;
        u.busy = true; u.dir = mid(b).x >= u.x ? 1 : -1; if (u.cd <= 0) { u.cd = .65; this.say('work', { x: u.x, y: u.y, k: 'build' }); }
        if (b.done < 1) { const p = Math.min(dt / BUILD[b.k].time, 1 - b.done); b.done += p; b.hp = Math.min(b.max, b.hp + p * b.max * .9); if (b.done > .9999) { b.done = 1; this.say('built', { x: mid(b).x, y: mid(b).y, k: b.k }); this.after(u, b); } }
        else { b.hp = Math.min(b.max, b.hp + 14 * this.boost('masonry') ** 2 * dt); if (b.hp >= b.max) this.after(u, b); } break;
      }
      case 'attack': {
        const f = this.byId.get(u.at); if (!f || f.hp <= 0) { u.do = 'idle'; u.path = []; break; }
        this.fight(u, f, dt); break;
      }
      default: { // idle: soldiers look after their surroundings, then go back to their post
        if (u.k === 'villager') { if (this.nearFoe(u, 3)) this.flee(u); break; }
        const f = this.nearFoe(u, 8); if (f) { this.attack([u], f); break; }
        if (Math.hypot(u.x - u.px, u.y - u.py) > 1.5 && !u.path.length) u.path = this.route(u, { x: Math.floor(u.px), y: Math.floor(u.py), s: 1 });
        this.walk(u, dt);
      }
    }
  }
  after(u, b) { // builder looks for the next job
    const site = this.s.blds.filter(o => o.done < 1 && gap(u, rect(o)) < 12).sort((p, q) => gap(u, rect(p)) - gap(u, rect(q)))[0];
    if (site) return this.work([u], site);
    const back = u.back; u.back = null;
    if (b?.k === 'farm' && !b.w) return this.farm(u, b);
    if (back?.farm && this.byId.get(back.farm)?.k === 'farm') return this.farm(u, this.byId.get(back.farm));
    if (back?.kind && back.kind !== 'farm') { u.kind = back.kind; u.at = back.at; return this.resume(u); }
    if (b?.k === 'store') { let best = null; for (const k of ['tree', 'rock', 'ore', 'berry']) { const n = this.nearNode(k, b.x, b.y, u, null, 6); if (n && (!best || n.p.length < best.n.p.length)) best = { k, n }; } if (best) { u.kind = best.k; return this.toNode(u, best.n.key); } }
    u.do = 'idle'; u.path = [];
  }
  fight(u, f, dt) {
    const d = UNIT[u.k];
    if (dist(u, f) <= d.range) { u.path = []; u.busy = true; u.dir = f.x >= u.x ? 1 : -1; if (u.cd <= 0) { u.cd = d.rate; this.strike(f, d.dmg * (u.k === 'spearman' ? this.boost('steel') : u.k === 'archer' ? this.boost('arrows') : 1), d.range > 2); this.hit(u, f);
      if (u.k === 'warlord') { for (const v of this.s.units) if (v !== f && !UNIT[v.k].foe && !v.in && dist(v, u) < 1.9) { v.hp -= d.dmg * .6; this.hit(u, v); } this.say('slam', { x: u.x, y: u.y }); } } return; }
    if ((u.re = (u.re || 0) - dt) <= 0 || !u.path.length) { u.re = .7; u.path = this.route(u, { x: Math.floor(f.x), y: Math.floor(f.y), s: 1, on: true }, !!d.foe); }
    this.walk(u, dt);
  }
  hit(u, f) {
    if (f.k === 'villager' && f.do !== 'attack') this.flee(f);
    if (UNIT[u.k].range > 2) this.say('arrow', { x: u.x, y: u.y - .6, tx: f.x, ty: f.y - .4 }); else this.say('hit', { x: f.x, y: f.y, id: f.id, dir: u.dir }); }
  smash(u, b) {
    u.busy = true; u.dir = mid(b).x >= u.x ? 1 : -1;
    if (u.cd <= 0) { u.cd = UNIT[u.k].rate; b.hp -= UNIT[u.k].wreck || UNIT[u.k].dmg; if (UNIT[u.k].range > 2) this.say('arrow', { x: u.x, y: u.y - .6, tx: mid(b).x, ty: mid(b).y - .5 }); this.say('smash', { x: (u.x + mid(b).x) / 2, y: (u.y + mid(b).y) / 2, id: b.id, k: b.k }); }
  }
  stepFoe(u, dt) {
    if (u.home) { // a guard: fights whoever comes close, never strays far
      const o = this.s.sites.find(o => o.id === u.home), c = { x: o.x + 1, y: o.y + 1 }, q = this.nearPerson(u, 5.6);
      if (q && dist(q, c) < 9) return this.fight(u, q, dt);
      if (dist(u, c) > 2.4 && !u.path.length) u.path = this.route(u, { x: o.x, y: o.y, s: 2, on: true }, true);
      this.walk(u, dt); return;
    }
    const p = u.k === 'ram' ? null : this.nearPerson(u, { brute: 1.8, bowman: 5.6, warlord: 3 }[u.k] || 3.2), bow = u.k === 'bowman';
    if (p) { // a wall between us? knock it down first
      const n = u.path[0], b = n && this.occ[id(Math.floor(n[0]), Math.floor(n[1]))], o = b && this.byId.get(b);
      if (o && o.k !== 'farm' && dist(u, p) > UNIT[u.k].range) return this.smash(u, o);
      u.at = null; return this.fight(u, p, dt);
    }
    const lure = b => b.k === 'castle' ? 4 : b.k === 'tower' && u.k === 'ram' ? 9 : 0;
    let b = this.byId.get(u.at);
    if (!b || !b.max || !('done' in b)) { b = this.s.blds.filter(b => b.k !== 'wall').sort((p, q) => gap(u, rect(p)) - lure(p) - gap(u, rect(q)) + lure(q))[0]; if (!b) return; u.at = b.id; u.path = this.route(u, rect(b), true); }
    if (gap(u, rect(b)) <= (bow ? 4.2 : 1.15)) { u.path = []; return this.smash(u, b); }
    const n = u.path[0], oid = n && this.occ[id(Math.floor(n[0]), Math.floor(n[1]))], o = oid && this.byId.get(oid);
    if (o && o.k !== 'farm' && gap(u, rect(o)) < .8) return this.smash(u, o);
    if (this.walk(u, dt)) { u.path = this.route(u, rect(b), true); if (!u.path.length) u.at = null; }
  }
}
