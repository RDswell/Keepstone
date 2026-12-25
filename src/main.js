// Input, panels, saving and the frame loop.
import { Game, BUILD, UNIT, STAGES, SHELTER, LEVELS, TECH, LOT, LANDS, SEEDS, toCode, fromCode, W, H, size, mid } from './sim.js';
import { draw, minimap, icon as picture, loadArt, setThrift, setStyle, setRival, T } from './draw.js';
import { Sound } from './sound.js';
import { Match, Mirror, world as worldOf, pack, obey } from './versus.js';
import { Link, cleanCode, goodCode } from './net.js';
import { CHALLENGES, STYLES, seedOf, today, daySeed, judge, tidy, passed, clock as mmss } from './meta.js';

const $ = i => document.getElementById(i), cv = $('map'), ctx = cv.getContext('2d'), mini = $('mini').getContext('2d');
const KEY = 'keepstone-1', coarse = matchMedia('(pointer:coarse)').matches;
const HUE = { food: '#ff7d92', wood: '#d59a5e', stone: '#d5d8e2', gold: '#ffd23f', people: '#fff' };
const SHAPE = { food: '<circle cx="7" cy="14" r="4.5"/><circle cx="14" cy="13" r="4.5"/><path d="M7 10q3-7 9-7-5 2-3 6" fill="none" stroke="#7fc36a" stroke-width="2"/>', wood: '<rect x="2" y="11" width="16" height="6" rx="3"/><rect x="4" y="4" width="13" height="6" rx="3"/>', stone: '<path d="M2 17 5 7l7-4 6 7v7z"/>', gold: '<ellipse cx="10" cy="14" rx="7.5" ry="3.5"/><ellipse cx="10" cy="9" rx="7.5" ry="3.5" stroke="#8a6200"/>', people: '<circle cx="10" cy="6" r="4"/><path d="M3 18q0-7 7-7t7 7z"/>' };
const icon = k => `<svg class="i" viewBox="0 0 20 20" fill="${HUE[k]}" role="img" aria-label="${k}">${SHAPE[k]}</svg>`;
const cost = c => `<span class="cost">${Object.entries(c).map(([k, n]) => `<span class="${game.s.res[k] < n ? 'short' : ''}">${icon(k)}${n}</span>`).join('')}</span>`;

let game, view = { x: W / 2, y: H / 2, z: 1 }, playing = false, paused = false, speed = 1, vw = 0, vh = 0, time = 0, last = 0;
const ui = { sel: new Set(), bld: 0, node: null, ghost: null, box: null, fx: [], hot: {}, menu: false, site: 0, foe: 0, grouping: false, ups: false, hurt: {}, push: {} };
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches; let shake = 0, alert = null, alertAt = -99;

// ---- goals double as the tutorial
// Each: name, what to do, how to do it, whether it is done, and what "tap to be shown" does. The first unfinished one shows.
const GOALS = [
  ['send', () => 'Put your 4 villagers to work', () => 'Tap here, then use + on food and wood', g => g.s.units.length > 0 && g.idle.length === 0, () => jobsPanel()],
  ['house', () => 'Build a house', () => 'More room means more villagers', g => has(g, 'house'), () => showBuild('house')],
  ['grow', g => `Grow to 8 villagers (${count(g)})`, () => 'Train them at your camp. They find work themselves', g => count(g) >= 8, () => showCastle()],
  ['stone', () => 'Put 2 villagers on stone', () => 'You need it for towers', g => g.jobs.stone >= 2 || g.s.res.stone >= 60, () => jobsPanel()],
  ['tower', () => 'Build a tower', g => `Face it ${SIDES[g.s.side]}, where the raid comes from`, g => has(g, 'tower') || g.banned('tower'), () => showBuild('tower')],
  ['farm', () => 'Build a farm', () => 'Berries run out, farms never do', g => has(g, 'farm'), () => showBuild('farm')],
  ['hall', () => 'Raise the timber hall', () => 'It opens upgrades and makes room', g => g.s.stage >= 1, () => showCastle()],
  ['army', g => `Train 4 soldiers (${g.people.length - count(g)})`, g => has(g, 'barracks') ? 'Then drag from a soldier to where they should go' : 'Build a barracks first', g => g.people.length - count(g) >= 4, () => { const b = game.s.blds.find(b => b.k === 'barracks'); if (b) { clear(); ui.bld = b.id; look(mid(b)); } else showBuild('barracks'); }],
  ['ruin', () => 'Search a ruin', () => 'Send a villager into the fog to find one', g => !g.s.sites.length || g.s.sites.some(o => o.done) || g.s.t > 330, () => { const o = game.s.sites.find(o => o.k === 'ruin' && o.found && !o.done); if (o) { clear(); ui.site = o.id; look({ x: o.x + 1, y: o.y + 1 }); } else { const us = hands(mid(game.castle), 1); if (us.length) { pick(us); look(us[0]); toast('Now tap somewhere near the edge of the fog'); } } }],
  ['tech', () => 'Choose an upgrade', () => 'One at a time, at your hall', g => g.s.study || Object.values(g.s.tech).some(Boolean), () => { showCastle(); ui.ups = game.s.stage > 0; }],
  ['keep', () => 'Raise the stone keep', () => 'A storehouse next to rock speeds up stone', g => g.s.stage >= 2, () => showCastle()],
  ['castle', () => 'Raise the castle', g => g.s.endless ? 'The strongest walls you can have' : 'It calls the final siege, so prepare first', g => g.s.stage >= 3, () => showCastle()],
  ['end', g => g.s.endless ? `Hold out (${g.s.held || 0} raids held)` : 'Survive the siege', g => g.s.endless ? 'Every fifth raid brings a warlord' : 'Bring down the warlord and the rest lose heart', () => false, () => showCastle()],
];
const VGOALS = [...GOALS.filter(g => ['send', 'house', 'grow', 'stone', 'farm'].includes(g[0])),
  ['army', g => `Train 5 soldiers (${soldiers()})`, g => has(g, 'barracks') ? 'Keep them near home until you are ready' : 'Build a barracks first', () => soldiers() >= 5, GOALS.find(g => g[0] === 'army')[4]],
  ['hall', ...GOALS.find(g => g[0] === 'hall').slice(1)], ['tower', () => 'Build a tower', g => `Face it ${g.no ? 'south west' : 'north east'}, towards the other castle`, g => has(g, 'tower'), () => showBuild('tower')],
  ['tech', ...GOALS.find(g => g[0] === 'tech').slice(1)], ['rams', g => `Build 2 battering rams (${g.s.units.filter(u => u.k === 'engine').length})`, () => 'They break castles. Train them at the barracks', g => g.s.units.filter(u => u.k === 'engine').length >= 2, GOALS.find(g => g[0] === 'army')[4]],
  ['more', g => `Grow the army to 14 (${soldiers()})`, () => 'Rams need guarding on the way', () => soldiers() >= 14, GOALS.find(g => g[0] === 'army')[4]],
  ['end', () => 'Bring down their castle', g => `March to the ${g.no ? 'south west' : 'north east'}. Tap to see where`, () => false, () => { clear(); const c = mid(game.rival.castle || { k: 'castle', x: game.no ? 9 : 39, y: game.no ? 37 : 11 }); look(c); pick(game.people.filter(u => u.k !== 'villager')); toast('Your army is chosen. Tap where it should go'); }],
];
const look = p => { view.x = p.x; view.y = p.y + (vh > 620 ? 2.5 : 1.5); clampView(); };
const showCastle = () => { clear(); ui.bld = game.castle.id; look(mid(game.castle)); };
const jobsPanel = () => { clear(); ui.jobs = true; };
function showBuild(k) { if (!game.can(BUILD[k].cost)) { toast(`${lack(BUILD[k].cost)} yet. ${BUILD[k].name} needs ${Object.entries(BUILD[k].cost).map(([r, n]) => `${n} ${r}`).join(' and ')}`); return jobsPanel(); } clear(); if (k === 'tower') { const c = mid(game.castle), [dx, dy] = game.s.versus ? (game.no ? [-.7, .7] : [.7, -.7]) : [[0, -1], [1, 0], [0, 1], [-1, 0]][game.s.side]; view.x = c.x + dx * 6; view.y = c.y + dy * 6; clampView(); } ui.ghost = { k, ...free(k) }; }
// Some things cannot wait for their turn: a coming raid the town is too weak for, damage, a full town, a shortage
const soldiers = () => game.people.length - count(game), towers = () => game.s.blds.filter(b => b.k === 'tower').length;
function strengthen() {
  const b = game.s.blds.find(b => b.k === 'barracks' && b.done >= 1);
  if (game.people.length + game.queued >= game.room && game.room !== game.s.rules?.cap) showBuild('house'); else if (!b) { if (game.s.blds.some(b => b.k === 'barracks')) showBuild(game.banned('tower') ? 'house' : 'tower'); else showBuild('barracks'); }
  else if (soldiers() + b.q.length <= towers() * 2.5 || game.banned('tower')) { clear(); ui.bld = b.id; look(mid(b)); } else showBuild('tower');
}
function urgent() {
  const s = game.s, broken = !game.foes.length && s.blds.filter(b => b.done >= 1 && b.hp < b.max * .6 && b.k !== 'wall' && !s.units.some(u => u.do === 'build' && u.at === b.id))[0];
  if (broken) return ['fix', () => `Repair the ${broken.k === 'castle' ? STAGES[s.stage].name.toLowerCase() : BUILD[broken.k].name.toLowerCase()}`, () => 'It is badly damaged', null, () => { clear(); ui.bld = broken.id; look(mid(broken)); }];
  if (s.versus) { if (game.foes.length > 1) { const f = game.foes[0]; return ['raid', () => `${game.foes.length} enemies near your town`, () => 'Tap to send your army at them', null, () => { const us = game.people.filter(u => u.k !== 'villager'); if (us.length) { game.attack(us, f); look(f); } else { game.ring(true); toast('No soldiers. Villagers take shelter'); } }]; } }
  else if (!s.goals.tower && !game.banned('tower') || s.siege && s.siege.in <= 0) return null;
  if (!s.versus) { const have = game.strength, big = s.stage === 2 && !s.endless && !s.up, need = s.siege ? 99 : big ? Math.max(game.danger, (16 + s.raids) * game.threat) : game.danger;
  if (have < need && (game.nextRaid < 110 || big || s.siege)) return ['ready', () => s.siege ? `The siege comes in ${Math.max(1, Math.ceil(s.siege.in))}` : big ? 'Get ready for the siege' : `Get ready: ${crowd(Object.fromEntries(Object.entries(game.plan()).filter(([, c]) => c)))}`, () => game.people.length + game.queued >= game.room && game.room !== s.rules?.cap ? 'The town is full. Build a house, then train soldiers' : `More soldiers and towers. Strength ${Math.round(have)} of ${s.siege ? 'all you can get' : Math.ceil(need)}`, null, strengthen];
  }
  const farms = s.blds.filter(b => b.k === 'farm').length; if (s.goals.farm && s.res.food < 100 && farms < Math.min(8, Math.ceil(count(game) / 2.6))) return ['food', () => 'Build another farm', () => `Food is low, and ${farms} farm${farms === 1 ? '' : 's'} cannot feed everyone`, null, () => showBuild('farm')];
  if (s.goals.army && count(game) < Math.min(18, (s.rules?.cap || 99) * .55) && game.queued < 2) return game.people.length + game.queued >= game.room && game.room !== s.rules?.cap ? ['room', () => 'Build another house', () => 'The town is full', null, () => showBuild('house')] : ['more', () => `Grow to 18 villagers (${count(game)})`, () => 'More hands, faster castle', null, () => showCastle()];
  return null;
}
const goalNow = () => { const s = game.s; if (typeof s.goals !== 'object') s.goals = {}; const G = s.versus ? VGOALS : GOALS; for (const g of G) if (!s.goals[g[0]] && g[3](game)) s.goals[g[0]] = 1; const g = urgent() || G.find(g => !s.goals[g[0]]) || G.at(-1), step = { hall: 1, keep: 2, castle: 3 }[g[0]];
  if (step && !s.up) { const c = STAGES[step].cost, k = Object.keys(c).filter(k => s.res[k] < c[k]).sort((a, b) => (c[b] - s.res[b]) - (c[a] - s.res[a]))[0]; if (k) return [g[0], g[1], () => `Still needs ${c[k] - s.res[k]} ${k}. Tap to move people`, g[3], () => jobsPanel()]; }
  if (step && s.up) return [g[0], () => `Raising the ${STAGES[step].name.toLowerCase()}`, () => 'Use the time to strengthen the town', g[3], strengthen]; return g; };

const has = (g, k) => g.s.blds.some(b => b.k === k && b.done >= 1), count = g => g.s.units.filter(u => u.k === 'villager').length;

// ---- sound starts with the first touch, as browsers require
let snd = null, muted = false; try { muted = localStorage.getItem('keepstone-mute') === '1'; } catch { /* default: on */ }
function wake() { try { if (!snd) { snd = new Sound(new (window.AudioContext || window.webkitAudioContext)()); snd.mute(muted); } if (snd.ctx.state !== 'running' && !document.hidden) snd.ctx.resume(); } catch { /* no audio here: play on in silence */ } }
for (const e of ['pointerup', 'keydown']) addEventListener(e, wake, true);
const say = (n, v) => snd?.play(n, v);
function sayAt(n, x, y, v = 1, gap) { const w = vw / view.z / T / 2, h = vh / view.z / T / 2, dx = (x - view.x) / w, dy = (y - view.y) / h, d = Math.max(Math.abs(dx), Math.abs(dy)); snd?.play(n, v * Math.max(0, Math.min(1, 1.9 - d)) * Math.min(1, .45 + view.z * .4), dx * .6, gap); }
const drawMute = () => { $('mute').innerHTML = `<svg viewBox="0 0 24 24" width="24" height="24" style="vertical-align:middle" fill="#fff" stroke="#fff" stroke-width="2" stroke-linecap="round"><path d="M4 9.5h3.5L12 6v12l-4.500-3.500H4z"/>${muted ? '<path d="m16 9.500 5 5m0-5-5 5"/>' : '<path d="M15.500 9.500q2 2.500 0 5M18.500 7q4 5 0 10" fill="none"/>'}</svg>`; $('mute').setAttribute('aria-label', muted ? 'Turn sound on' : 'Turn sound off'); };
$('mute').onclick = () => { muted = !muted; try { localStorage.setItem('keepstone-mute', muted ? '1' : '0'); } catch { /* not remembered */ } snd?.mute(muted); drawMute(); say('tap'); }; drawMute();

// ---- saving
const save = () => { if (playing && !game.s.over && !game.s.versus) try { localStorage.setItem(KEY, JSON.stringify(game.s)); } catch { /* private mode: play without saves */ } };
const wipe = () => { try { localStorage.removeItem(KEY); } catch { /* nothing to remove */ } };
const load = () => { try { const s = JSON.parse(localStorage.getItem(KEY)); return s?.v === 1 && !s.over ? s : null; } catch { return null; } };
setInterval(save, 5000); addEventListener('visibilitychange', () => { if (document.hidden) { save(); snd?.ctx.suspend(); } else snd?.ctx.resume(); });

// ---- screens
let demoing = false, lastRun = null;
function demo() { // the title screen shows a finished castle at work
  let n = 4; do game = new Game(n++); while (game.s.land !== 0); const s = game.s; s.fog = null; s.sites = []; s.units = s.units.filter(u => !UNIT[u.k].foe); game.look();
  for (let y = 19; y < 35; y++) for (let x = 18; x < 34; x++) { delete s.nodes[y * W + x]; delete s.water[y * W + x]; } game.index(); s.res = { food: 999, wood: 9999, stone: 9999, gold: 999 }; s.stage = 3; s.t = 30;
  for (const [k, x, y] of [['tower', 19, 20], ['tower', 32, 20], ['tower', 19, 32], ['tower', 32, 32], ['house', 20, 24], ['house', 30, 27], ['farm', 23, 30], ['farm', 27, 30], ['barracks', 30, 22]]) { const b = game.place(k, x, y, []); if (b) { b.done = 1; b.hp = b.max; } }
  for (const y of [20, 32]) for (let x = 20; x < 32; x++) { const b = game.place('wall', x, y, []); if (b) { b.done = 1; b.hp = b.max; } }
  for (let i = 0; i < 6; i++) game.addUnit('villager', 24 + i, 29); game.addUnit('spearman', 25, 33.6); game.addUnit('spearman', 27, 33.6); game.index();
  s.units.forEach((u, i) => { u.do = 'idle'; u.back = null; if (u.k !== 'villager') return; const f = s.blds.filter(b => b.k === 'farm')[i]; if (f) return game.farm(u, f); u.kind = ['tree', 'rock', 'tree', 'ore'][i % 4]; const n = game.nearNode(u.kind, W / 2, H / 2, u, null, 20); if (n) game.toNode(u, n.key); });
  demoing = true; view = { x: W / 2, y: H / 2 + .9, z: Math.max(.75, Math.min(1.5, vw / 480)) };
}
function start(saved, seed, mode = {}) {
  if (duel) leaveDuel(); demoing = false; if (!saved) { seed ??= Math.floor(Math.random() * SEEDS); lastRun = { seed, lvl: mode.lvl ?? lvl, mode }; }
  game = saved ? new Game(0, saved) : new Game(seed, null, mode.lvl ?? lvl, mode); $('sheet').hidden = true;
  Object.assign(ui, { bld: 0, node: null, ghost: null, box: null, fx: [], menu: false, grouping: false, hurt: {}, push: {} }); alert = null; alertAt = -99; shake = 0; ui.sel.clear(); ui.site = 0; ui.foe = 0; ui.ups = false; ui.jobs = false; ui.raid = false; ui.order = null; game.s.auto = true;
  view = { x: W / 2, y: H / 2, z: vw < 700 ? 1 : 1.35 }; playing = true; paused = false; document.body.classList.toggle('versus', !!game.s.versus); $('title').hidden = true; chrome(true); refresh(); save();
  if (!saved) toast(`${mode.name ? mode.name + '. ' : ''}${LANDS[game.s.land].name}. ${LANDS[game.s.land].info}`), toastEnd += 3500;
}
const code = () => game.s.fog ? ` Map code: ${toCode(game.s.seed)}.` : '';
function chrome(on) { for (const i of ['top', 'info', 'side', 'dock']) $(i).hidden = !on; }
function title(head, text) {
  playing = false; chrome(false); $('title').hidden = false; $('tHead').textContent = head; $('tText').textContent = text; $('tOld').hidden = !load(); $('tHelp').hidden = head !== 'Keepstone' || rec.games > 0; const end = head !== 'Keepstone', s = game.s; $('title').classList.toggle('end', end); $('title').classList.toggle('duel', !!s.versus && end);
  $('tAgain').hidden = !end || !s.fog; $('tAgain').classList.remove('go'); $('tAgain').textContent = s.chal ? 'Try this challenge again' : 'Same map again'; $('tKeep').hidden = !(end && s.over === 'won'); $('tGo').textContent = end ? 'New map' : 'New game'; $('tGo').classList.toggle('go', !end || s.over !== 'won');
  $('news').hidden = !(end && news.length); $('news').innerHTML = news.map(n => `<li>${n}</li>`).join('');
}
// ---- records, challenges and styles
const REC = 'keepstone-records'; let rec = tidy(null), news = [], style = 'royal', endless = false; const store = (k, v) => { try { localStorage.setItem(k, v); } catch { /* not remembered */ } }, fetchKey = k => { try { return localStorage.getItem(k); } catch { return null; } };
try { rec = tidy(JSON.parse(fetchKey(REC))); } catch { /* damaged: start afresh */ } style = fetchKey('keepstone-style') || 'royal'; endless = fetchKey('keepstone-endless') === '1';
const styleNow = () => { const s = STYLES.find(s => s.id === style); return s && s.got(rec) ? s : STYLES[0]; };
function chalLine() { // the challenge being played, and how it is going
  const c = CHALLENGES.find(c => c.id === game.s.chal); if (!c || game.s.won) return ''; const left = c.limit && c.limit - game.s.t;
  return `<small style="color:var(--go)">${c.name}: ${c.limit ? (left > 0 ? `${mmss(left)} left` : 'time is up') : c.id === 'hunt' ? `${game.s.quelled} of 2 camps cleared` : c.info.toLowerCase()}</small>`;
}
// ---- playing a friend. The host's phone runs the match; the guest's sends orders and is told what it may see
const HOME = 'https://rdswell.github.io/Keepstone/'; let duel = null, wakeLock = null;
const WHY = { service: 'Could not reach the meeting service. Check your connection and try again.', code: 'No room with that code. Check it with your friend, and that their screen is still open.', reach: 'Your phones could not find each other. Some mobile networks block this: try the same Wi-Fi.', full: 'That room already has two players.', version: 'One of you has an older version. Both reload the page and try again.' };
const waitText = t => { $('hold').hidden = !t; $('hold').firstElementChild.textContent = t || ''; };
function leaveDuel() { if (!duel) return; duel.link?.send({ bye: 1 }); const l = duel.link; setTimeout(() => l?.close(), 150); duel = null; waitText(''); wakeLock?.release?.().catch(() => {}); wakeLock = null; }
function openDuel(role, code) {
  leaveDuel(); const d = duel = { role, link: null, hold: '', away: false, theirAway: false, last: 0, memo: {}, again: [false, false], round: 0 };
  d.link = new Link({
    code: c => { if (duel === d) { d.code = c; duelSheet(); } }, open: () => { if (duel !== d) return; if (role === 'host') newRound(); else { d.joined = true; duelSheet(); } }, message: m => duel === d && hearDuel(d, m),
    lost: () => { if (duel === d && !d.over) d.hold = 'Connection lost. Trying to get it back'; }, back: () => { if (duel !== d) return; d.hold = ''; if (role === 'host' && d.match) { d.memo = {}; d.link.send({ start: worldOf(d.match), no: d.seat ^ 1, resume: 1 }); if (d.over) d.link.send({ s: pack(d.match, d.seat ^ 1, d.memo) }); } },
    fail: why => { if (duel !== d) return; duel = null; d.failed = why; duelSheet(WHY[why] || WHY.service); },
  });
  role === 'host' ? d.link.host() : d.link.join(code); duelSheet();
}
function beginDuel(side) { // both phones, at the start of each round
  game = side; demoing = false; $('sheet').hidden = true; Object.assign(ui, { bld: 0, node: null, ghost: null, box: null, fx: [], menu: false, grouping: false, hurt: {}, push: {} }); clear(); ui.order = null; alert = null; alertAt = -99; shake = 0; duel.over = false; duel.hold = ''; duel.again = [false, false];
  const mineIs = styleNow(), RED = '#c2271e', BLUE = '#2f62b5', red = mineIs.id === 'crimson'; // you are blue and they are red, unless you wear the red castle yourself
  setStyle(mineIs.id === 'royal' ? { ...mineIs, flag: BLUE, cloth: 1 } : mineIs); setRival(red ? { ...STYLES[0], flag: BLUE } : { ...STYLES[1], flag: RED }); const c = mid(game.castle); view = { x: c.x, y: c.y + 1, z: vw < 700 ? 1 : 1.35 }; clampView(); playing = true; paused = false; document.body.classList.add('versus'); $('title').hidden = true; chrome(true); refresh();
  toast(`${LANDS[game.s.land].name}. Their castle lies to the ${game.no ? 'south west' : 'north east'}`); toastEnd += 3000; navigator.wakeLock?.request?.('screen').then(l => { wakeLock = l; }).catch(() => {});
}
function newRound() { const d = duel; d.match = new Match(Math.floor(Math.random() * SEEDS)); d.seat = d.round++ % 2; d.memo = {}; d.link.send({ start: worldOf(d.match), no: d.seat ^ 1 }); beginDuel(d.match.sides[d.seat]); }
function hearDuel(d, m) {
  if (m.bye) { if (d.over) { d.gone = true; $('tText').textContent += ' Your friend has left.'; $('tAgain').hidden = true; return; } if (!game?.s.versus || demoing) { duel = null; d.link.close(); return duelSheet('Your friend left.'); } return endDuel(true, 'left'); }
  if (m.away != null) { d.theirAway = !!m.away; return; }
  if (m.again) { d.again[1] = true; if (d.role === 'host' && d.again[0]) newRound(); else if (d.over) $('tText').textContent = 'Your friend wants another round.'; return; }
  if (d.role === 'host') { if (m.do && d.match && !d.over) { try { obey(d.match.sides[d.seat ^ 1], m.do); } catch (e) { console.warn('order refused', e); } } else if (m.quit && !d.over) d.match.finish(d.seat, 'quit'); }
  else if (m.start) { const keep = m.resume && game?.s.versus && !demoing && { ...view }, fog = keep && game.s.fog, goals = keep && game.s.goals; beginDuel(new Mirror(m.start, m.no, o => d.link.send({ do: o }))); if (keep) { game.s.fog = fog; game.s.goals = goals; view = keep; } }
  else if (m.s && game instanceof Mirror) { d.heard = performance.now(); game.take(m.s); }
}
function duelFrame(dt, now) {
  const d = duel; if (!playing || !game.s.versus) return; const quiet = d.role === 'guest' && now - (d.heard || now) > 2500, hold = d.hold || (d.theirAway ? 'Your friend switched away. Waiting for them' : quiet ? 'Waiting for your friend' : ''); if (!d.over) waitText(hold); if (hold && !d.over) return;
  if (d.role === 'guest') { game.step(dt); return; }
  if (!d.over) d.match.step(dt); if (now - d.last > 120) { d.last = now; d.link.send({ s: pack(d.match, d.seat ^ 1, d.memo) }); }
}
function giveUp() { clear(); if (duel.role === 'host') duel.match.finish(duel.seat ^ 1, 'quit'); else duel.link.send({ quit: 1 }); }
function endDuel(won, why) {
  const d = duel; if (!d || d.over) return; if (d.role === 'host') d.link.send({ s: pack(d.match, d.seat ^ 1, d.memo) }); d.over = true; waitText(''); game.s.over = won ? 'won' : 'lost'; rec.duels[won ? 0 : 1]++; store(REC, JSON.stringify(rec)); news = []; if (why === 'left') say('won'); const t = mmss(game.s.t);
  const text = { quit: won ? `Your friend gave up after ${t}.` : `You gave up after ${t}.`, left: `Your friend left after ${t}.`, time: won ? 'Forty minutes, and yours is the finer castle.' : 'Forty minutes, and theirs is the finer castle.' }[why] || (won ? `Their castle fell after ${t}.` : `Your castle fell after ${t}.`);
  setTimeout(() => { if (duel !== d) return; title(won ? 'Victory' : 'Defeat', `${text} Wins ${rec.duels[0]}, losses ${rec.duels[1]}.`); $('tAgain').hidden = why === 'left' || !!d.gone; $('tAgain').textContent = 'Play again'; $('tAgain').classList.add('go'); $('tGo').classList.remove('go'); $('tGo').textContent = 'Play alone'; setStyle(styleNow()); if (d.again[1]) $('tText').textContent = 'Your friend wants another round.'; }, why === 'left' ? 200 : 1800);
}
function rematch() { const d = duel; d.again[0] = true; d.link.send({ again: 1 }); if (d.role === 'host' && d.again[1]) return newRound(); $('tText').textContent = 'Waiting for your friend to accept.'; $('tAgain').hidden = true; }
document.addEventListener('visibilitychange', () => { if (duel && !duel.over) duel.link?.send({ away: document.hidden ? 1 : 0 }); });
addEventListener('pagehide', () => duel?.link?.send({ bye: 1 }));
function duelSheet(problem) {
  const e = $('sheet'), top = `<div class="in"><header><h2>Play a friend</h2><button data-x aria-label="Close" style="width:48px">✕</button></header>`; let h;
  if (window.claude && !window.keepstoneBroker) h = `<p>Two phones can only connect from the game's own web page, not from inside Claude. Open this on both phones:</p><p><a href="${HOME}" target="_blank" rel="noopener" style="color:var(--go);font-weight:700;overflow-wrap:anywhere;user-select:text;-webkit-user-select:text">${HOME}</a></p>`;
  else if (duel?.role === 'host') h = duel.code ? `<p>Your friend opens the link, or types this code under Play a friend.</p><div class="roomcode">${duel.code}</div><button class="go" style="width:100%;min-height:54px" data-v="copy">Copy invite link</button><p style="margin-top:14px">Waiting for your friend. Keep this screen open.</p>` : '<p>Opening a room…</p>';
  else if (duel?.role === 'guest') h = `<p>${duel.joined ? 'Connected. Starting…' : 'Looking for the room…'}</p>`;
  else h = `${problem ? `<p class="problem" role="alert">${problem}</p>` : ''}<p>Two castles, one map. Build up, march across, and bring down the other castle. It takes 10 to 20 minutes.</p><button class="go" style="width:100%;min-height:54px" data-v="host">Create a room</button><h3>Or join one</h3><div style="display:flex;gap:8px"><input id="room" maxlength="8" placeholder="Room code" aria-label="Room code" autocomplete="off" autocapitalize="characters" spellcheck="false"><button data-v="join">Join</button></div><p style="margin-top:18px">A free outside service (PeerJS) introduces the two phones. After that the match runs directly between them, so each phone can see the other's network address. Only play with people you trust.</p>`;
  e.innerHTML = top + h + '</div>'; e.hidden = false; if ($('room')) $('room').onkeydown = k => { if (k.key === 'Enter') tryJoin(); };
}
function tryJoin(c = $('room')?.value) { const k = cleanCode(c); if (!goodCode(k)) return duelSheet('A room code has five letters, with no A, E, I, O, U or Y.'); openDuel('guest', k); }
const invite = () => { const c = location.hash.match(/^#join-([A-Za-z]{5})$/); if (c) { history.replaceState(null, '', location.pathname); if (!playing) tryJoin(c[1]); } }; addEventListener('hashchange', invite);
const play = (c, seed) => c.id === 'daily' ? start(null, seed, { lvl: 1, daily: c.day, name: "Today's map" }) : start(null, seedOf(c), { lvl: c.lvl, rules: c.rules, chal: c.id, name: c.name });
function sheet(k) {
  const e = $('sheet'), top = t => `<div class="in"><header><h2>${t}</h2><button data-x aria-label="Close" style="width:48px">✕</button></header>`, day = today(); let h;
  if (k === 'chal') h = top('Challenges') + `<button class="item main" data-c="daily"><b>Today's map</b><span>A new map every day, the same for everyone. Played on Normal</span><em>${rec.daily[day] ? mmss(rec.daily[day]) : 'Play'}</em></button><h3>${CHALLENGES.filter(c => rec.chal[c.id]).length} of ${CHALLENGES.length} complete</h3>` + CHALLENGES.map(c => `<button class="item" data-c="${c.id}"><b>${c.name}</b><span>${c.info}</span><em>${rec.chal[c.id] ? '★ ' + mmss(rec.chal[c.id]) : 'Play'}</em></button>`).join('');
  if (k === 'rec') h = top('Records') + `<table><tr><th></th>${LEVELS.map(l => `<th>${l.name}</th>`).join('')}</tr><tr><td>Best time</td>${rec.best.map(t => `<td>${t ? mmss(t) : '–'}</td>`).join('')}</tr><tr><td>Wins</td>${rec.wins.map(t => `<td>${t}</td>`).join('')}</tr><tr><td>Endless raids held</td>${rec.endless.map(t => `<td>${t || '–'}</td>`).join('')}</tr></table><p style="margin-top:14px">Against friends: ${rec.duels[0]} won, ${rec.duels[1]} lost.</p><h3>Daily maps</h3>${Object.keys(rec.daily).length ? `<table>${Object.keys(rec.daily).sort().reverse().slice(0, 7).map(d => `<tr><td>${d === day ? 'Today' : new Date(d + 'T12:00').toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}</td><td>${mmss(rec.daily[d])}</td></tr>`).join('')}</table>` : '<p>Win a daily map and it shows here.</p>'}<h3>${rec.games} game${rec.games === 1 ? '' : 's'} finished</h3><p>Records are kept in this browser on this device.</p>`;
  if (k === 'style') h = top('Castle styles') + `<p>Only the look changes. Tap one you have earned to use it.</p><div class="styles">${STYLES.map(s => { const ok = s.got(rec); return `<button data-y="${s.id}" class="${ok ? '' : 'lock'}" ${ok ? '' : 'disabled'} aria-pressed="${s === styleNow()}" style="opacity:1"><canvas width="240" height="280" data-p="${s.id}"></canvas><b>${s.name}</b><small>${ok ? (s === styleNow() ? 'In use' : 'Tap to use') : s.how}</small></button>`; }).join('')}</div>`;
  e.innerHTML = h + '</div>'; e.hidden = false; e.scrollTop = 0; if (k === 'style') { for (const c of e.querySelectorAll('[data-p]')) { setStyle(STYLES.find(s => s.id === c.dataset.p)); picture(c, 'castle', 3); } setStyle(styleNow()); }
}
$('tDuel').onclick = () => { say('tap'); duelSheet(); }; $('holdQuit').onclick = () => { leaveDuel(); demo(); title('Keepstone', 'Gather by day. Hold the wall by night. Turn a camp fire into a castle.'); };
$('more').onclick = e => { const k = e.target.dataset.s; if (k === 'duel') { say('tap'); return duelSheet(); } if (k) { say('tap'); sheet(k); } };
$('sheet').onclick = e => {
  const v = e.target.closest('[data-v]')?.dataset.v; if (v === 'host') return openDuel('host'); if (v === 'join') return tryJoin(); if (v === 'copy') { const l = `${location.origin}${location.pathname}#join-${duel.code}`; navigator.clipboard?.writeText(l).then(() => { e.target.textContent = 'Copied. Send it to your friend'; }, () => { e.target.textContent = l; }); return; }
  if (e.target.closest('[data-x]')) { if (duel && !duel.match) leaveDuel(); $('sheet').hidden = true; return say('tap'); } const c = e.target.closest('[data-c]')?.dataset.c, y = e.target.closest('[data-y]')?.dataset.y;
  if (c === 'daily') play({ id: 'daily', day: today() }, daySeed(today())); else if (c) play(CHALLENGES.find(x => x.id === c));
  if (y) { style = y; store('keepstone-style', y); say('built'); const at = $('sheet').scrollTop; sheet('style'); $('sheet').scrollTop = at; }
};
const MODES = [['Castle', () => LEVELS[lvl].info], ['Endless', () => 'No final siege. Hold out as long as you can']];
const showMode = () => { $('mode').innerHTML = MODES.map((m, i) => `<button data-n="${i}" aria-pressed="${!!i === endless}">${m[0]}</button>`).join(''); const b = endless ? rec.endless[lvl] : rec.best[lvl]; $('lvlInfo').textContent = MODES[+endless][1]() + (b ? `. Best: ${endless ? b + ' raids' : mmss(b)}` : ''); };
$('mode').onclick = e => { const n = e.target.dataset.n; if (n == null) return; endless = n === '1'; store('keepstone-endless', n); showMode(); say('tap'); };
$('tKeep').onclick = () => { game.goOn(); start(game.s); toast('Endless now. Hold out as long as you can'); };

let lvl = 1; try { lvl = LEVELS[localStorage.getItem('keepstone-level')] ? +localStorage.getItem('keepstone-level') : 1; } catch { /* default: normal */ }
function showLevel() { $('lvl').innerHTML = LEVELS.map((l, i) => `<button data-n="${i}" aria-pressed="${i === lvl}">${l.name}</button>`).join(''); showMode(); }
$('lvl').onclick = e => { const n = e.target.dataset.n; if (n == null) return; lvl = +n; try { localStorage.setItem('keepstone-level', n); } catch { /* not remembered */ } showLevel(); say('tap'); }; showLevel();
$('tGo').onclick = () => { const t = $('code').value.trim(), n = t ? fromCode(t) : undefined; if (n === null) { $('lvlInfo').textContent = 'That code does not look right. It has five letters, like ' + toCode(1234567); $('code').focus(); return; } $('code').blur(); start(null, n, { endless }); };
$('tAgain').onclick = () => { if (duel?.over) return rematch(); const s = game.s; start(null, s.seed, lastRun?.seed === s.seed ? lastRun.mode : { lvl: s.lvl, endless: s.endless && !s.won, rules: s.rules, chal: s.chal, daily: s.daily }); }; $('code').onkeydown = e => { if (e.key === 'Enter') $('tGo').click(); }; $('tOld').onclick = () => start(load());

// ---- messages
let toastEnd = 0, toastAt = null; $('toast').onclick = () => { if (toastAt) { view.x = toastAt.x; view.y = toastAt.y; clampView(); } $('toast').hidden = true; };
function danger(e, what) { // tell the player once in a while, and only about things they cannot see
  if (time - alertAt < 9 || performance.now() < toastEnd) return; const seen = Math.abs(e.x - view.x) < vw / view.z / T / 2 && Math.abs(e.y - view.y) < vh / view.z / T / 2; if (seen) return;
  alertAt = time; alert = { x: e.x, y: e.y, t: time }; say('alarm'); toast(`${what} under attack. Tap to look`, 1, e);
}
function toast(text, bad, at) { if (bad && !at) say('no'); toastAt = at; const e = $('toast'); e.hidden = true; e.offsetWidth; e.textContent = text; e.className = bad ? 'bad' : ''; e.hidden = false; toastEnd = performance.now() + (bad ? 5000 : 3000); }
// What is coming, in words
const crowd = p => { const a = Object.entries(p).filter(([, n]) => n).map(([k, n]) => `${n} ${n > 1 ? UNIT[k].many : UNIT[k].name.toLowerCase()}`); return a.length > 1 ? a.slice(0, -1).join(', ') + ' and ' + a.at(-1) : a[0]; };
const TIPS = { bowman: 'Bowmen shoot from afar. Get soldiers close to them', brute: 'Brutes wreck buildings. Stop them early', ram: 'Arrows barely scratch rams. Send spearmen' };
const forecast = () => { const s = game.s; toast(s.siege ? 'The siege: raiders on every side, rams, and their warlord' : `Scouts expect ${crowd(game.plan())} from the ${SIDES[s.side]}`); toastEnd += 2500; };
$('clock').onclick = () => { const was = ui.raid; clear(); ui.raid = !was; say('tap'); refresh(); };
const SIDES = ['north', 'east', 'south', 'west'];
function listen() {
  ui.hot = {};
  for (const e of game.events.splice(0)) {
    const fx = o => ui.fx.push({ t: time, d: .8, ...o });
    if (playing) {
      if (e.type === 'work') { sayAt(e.k, e.x, e.y, .45, .11); if (e.k !== 'farm' && e.k !== 'berry') fx({ type: 'bits', x: e.x, y: e.y - .35, n: 3, c: { tree: '#d9b27a', rock: '#c9ccd4', ore: '#ffcf4a', build: '#d8b57e' }[e.k], d: .45 }); }
      else if (e.type === 'gain') sayAt('gain', e.x, e.y, .5, .15);
      else if (['arrow', 'hit', 'smash', 'dead', 'born', 'built'].includes(e.type)) sayAt(e.type, e.x, e.y, .8);
      else if (e.type === 'ruin') sayAt('ruin', e.x, e.y, 1.2);
      else if (['bell', 'clear', 'stage', 'won', 'lost'].includes(e.type)) say(e.type);
      if (e.type === 'raid' || e.type === 'siege') say(e.type === 'siege' ? 'boss' : 'horn');
      if (e.type === 'smash' && !game.s.versus) danger(e, `Your ${e.k === 'castle' ? STAGES[game.s.stage].name.toLowerCase() : BUILD[e.k].name.toLowerCase()} is`);
      if (e.type === 'struck') danger(e, e.k === 'villager' ? 'Your villagers are' : BUILD[e.k] ? `Your ${e.k === 'castle' ? STAGES[game.s.stage].name.toLowerCase() : BUILD[e.k].name.toLowerCase()} is` : 'Your soldiers are');
      if (e.type === 'hit' && !game.s.versus) { const u = game.byId.get(e.id); if (u && !UNIT[u.k].foe) danger(e, u.k === 'villager' ? 'Your villagers are' : 'Your soldiers are'); }
    }
    if (e.id && (e.type === 'hit' || e.type === 'smash')) { ui.hurt[e.id] = time; ui.push[e.id] = e.dir; }
    if (e.type === 'arrow') fx({ ...e, d: .28 });
    else if (e.type === 'gain') fx({ type: 'text', x: e.x, y: e.y, text: '+' + e.n, c: HUE[e.r], d: 1.1 });
    else if (e.type === 'hit') fx({ type: 'puff', x: e.x, y: e.y - .3, n: 4, r: .4, c: '#fff1c4', d: .25 });
    else if (e.type === 'smash') fx({ type: 'puff', x: e.x, y: e.y, n: 6, r: .7, c: '#cfc6b0', d: .45 });
    else if (e.type === 'dead') { delete ui.hurt[e.id]; fx({ type: 'fall', d: 1.5, u: { ...e, path: [] } }); fx({ type: 'puff', x: e.x, y: e.y - .2, n: 8, r: .8, c: e.foe ? '#54303f' : '#f3efe0', d: .7 }); }
    else if (e.type === 'ruin') { shake = Math.max(shake, e.k === 'wall' ? .15 : .45); fx({ type: 'collapse', k: e.k, bx: e.bx, by: e.by, d: .8 }); fx({ type: 'puff', x: e.x, y: e.y, n: 16, r: 2, c: '#8d8576', d: 1.1 }); if (playing) e.far ? toast(`Enemy ${BUILD[e.k].name.toLowerCase()} destroyed`) : toast(`${BUILD[e.k].name} destroyed`, 1, e); }
    else if (e.type === 'built' || e.type === 'born') fx({ type: 'puff', x: e.x, y: e.y, n: 9, r: 1.2, c: '#fff6cf', d: .6 });
    if (!playing) continue;
    if (e.type === 'built' && e.k !== 'wall' && !e.far) toast(`${BUILD[e.k].name} finished`);
    if (e.type === 'brittle') toast('Walls are growing brittle. Buildings now fall faster every minute', 1, mid(game.castle));
    if (e.type === 'dawn' && !game.s.versus && game.day >= 2 && !game.foes.length) forecast();
    if (e.type === 'slam') { sayAt('slam', e.x, e.y); fx({ type: 'ring', x: e.x, y: e.y, c: '#ff8a5c', d: .4 }); shake = Math.max(shake, .12); }
    if (e.type === 'broken') { say('stage'); shake = .6; fx({ type: 'puff', x: e.x, y: e.y, n: 22, r: 3, c: '#ffd23f', d: 1.3 }); toast('The warlord is down! His raiders lose heart', 0, e); }
    if (e.type === 'called') { sayAt('gain', view.x, view.y); toast(`You sound the horn. +${e.n} gold`); }
    if (e.type === 'moved' && time - (listen.moved || -99) > 20) { listen.moved = time; toast('That patch is used up. Villagers moved to other work'); }
    if (e.type === 'found') { toast(e.k === 'ruin' ? 'You found an old ruin' : 'You found a raider camp', 0, e); say('born'); alert = { x: e.x, y: e.y, t: time }; }
    if (e.type === 'claim') { say('built'); fx({ type: 'puff', x: e.x, y: e.y, n: 14, r: 1.6, c: '#ffe58a', d: .9 }); toast({ gold: 'The ruin held 70 gold', stone: 'You carry off 120 stone from the ruin', people: 'Two villagers were hiding here. They join you', hoard: `Camp cleared: 110 gold and 80 food.${game.s.versus ? '' : ' Later raids will be smaller'}` }[e.loot], 0, e); }
    if (e.type === 'tech') { say('built'); toast(`${TECH[e.k].name} ready`); }
    if (e.type === 'raid') { const f = game.foes[0]; const met = game.s.met ??= {}, fresh = ['ram', 'brute', 'bowman'].find(k => e.plan[k] && !met[k]); if (fresh) met[fresh] = 1; toast(`Raiders from the ${SIDES[e.side]}! ${fresh ? TIPS[fresh] : game.s.raids < 3 ? 'Villagers in danger run for cover' : ''}`, 1, f && { x: f.x, y: f.y }); toastEnd += 3000; }
    if (e.type === 'siege') toast(`The siege has begun! Their warlord comes from the ${SIDES[e.side]}`, 1, { x: W / 2, y: H / 2 });
    if (e.type === 'bell') toast('Villagers are taking shelter'); if (e.type === 'clear') toast('All clear. Back to work');
    if (e.type === 'lost' || e.type === 'won' && game.s.versus) { const at = e.type === 'lost' ? mid(game.castle) : { x: game.no ? 11 : 41, y: game.no ? 39 : 13 }; shake = 1; if (game.s.versus) look(at); for (let i = 0; i < 6; i++) fx({ type: 'puff', x: at.x + (i % 3 - 1) * 1.4, y: at.y + (i % 2) - 1, n: 18, r: 3, c: '#8d8576', d: 1.6, t: time + i * .12 }); }
    if (e.type === 'stage') { toast(e.stage === 3 ? (game.s.endless || game.s.versus ? 'The castle stands!' : 'The castle stands! The siege is coming') : `${STAGES[e.stage].name} finished`); fx({ type: 'puff', x: mid(game.castle).x, y: mid(game.castle).y, n: 24, r: 4, c: '#fff6cf', d: 1.4 }); }
    if (e.type === 'idle') toast({ berry: 'No berries left nearby. Build a farm', tree: 'No trees left nearby', rock: 'No rock left nearby', ore: 'No gold left nearby' }[e.kind]);
    if (e.type === 'held' && game.s.endless) toast(`Raid ${e.n} held${e.n === rec.endless[game.s.lvl ?? 1] + 1 && e.n > 1 ? '. That is a new record' : ''}`);
    if ((e.type === 'won' || e.type === 'lost') && game.s.versus) { endDuel(e.type === 'won', e.why); continue; }
    if (e.type === 'won' || e.type === 'lost') {
      const s = game.s, again = s.won; s.over = e.type; news = again && e.type === 'won' ? [] : judge(rec, s); store(REC, JSON.stringify(rec)); if (e.type === 'won') s.won = true; wipe();
      const c = CHALLENGES.find(c => c.id === s.chal), n = s.held || 0;
      setTimeout(() => { e.type === 'won' ? title(c && !passed(c, s) ? 'So close' : s.lvl === 2 ? 'Legend' : 'Victory', `Won on ${game.level.name} in ${mmss(s.t)}, with ${s.killed} raiders beaten.${code()}`) : s.endless ? title('Well held', `You held off ${n} raid${n === 1 ? '' : 's'} on ${game.level.name} before the ${STAGES[s.stage].name.toLowerCase()} fell.${code()}`) : title('Fallen', `Your ${STAGES[s.stage].name.toLowerCase()} fell on day ${game.day}. ${s.raids > 2 ? 'Spearmen stop the rams that towers cannot' : 'A tower and a few soldiers by the second night buy you time'}.${code()}`); setStyle(styleNow()); }, 1600);
    }
  }
  ui.fx = ui.fx.filter(e => time - e.t < e.d);
}

// ---- panels
let dirty = true, orders = 0; try { orders = +localStorage.getItem('keepstone-orders') || 0; } catch { /* show the tip */ }
const ordered = () => { say('order'); orders++; try { localStorage.setItem('keepstone-orders', orders); } catch { /* not remembered */ } };
const selected = () => [...ui.sel].map(i => game.byId.get(i)).filter(u => u && u.hp > 0 && 'do' in u);
const clear = () => { ui.sel.clear(); ui.bld = 0; ui.node = null; ui.site = 0; ui.foe = 0; ui.squads = false; ui.jobs = false; ui.raid = false; ui.raze = 0; ui.quit = false; ui.menu = false; ui.ups = false; ui.ghost = null; dirty = true; };
const pick = us => { clear(); us.forEach(u => ui.sel.add(u.id)); };
const head = t => `<header><h2>${t}</h2><button data-a="close" aria-label="Close">✕</button></header>`;
const trainBtn = (b, k) => `<button class="card" data-a="train" data-k="${k}"><span>Train ${UNIT[k].name.toLowerCase()}</span>${cost(UNIT[k].cost)}</button>`;
const queue = b => b.q.length ? `<div class="track"><i id="qbar"></i></div><p>Training ${UNIT[b.q[0]].name.toLowerCase()}${b.q.length > 1 ? `, ${b.q.length - 1} waiting` : ''}</p>` : '';
function panel() {
  const p = $('panel'), s = game.s, us = selected(), b = ui.bld && game.byId.get(ui.bld), n = ui.node != null && s.nodes[ui.node]; let h = '';
  if (ui.ghost) {
    const d = BUILD[ui.ghost.k];
    h = head(d.name) + `<p>${d.info}. ${ui.ghost.k === 'wall' ? '' : coarse ? 'Tap the map to move it.' : 'Click the map to place it.'}</p>` + (coarse && ui.ghost.k !== 'wall' ? `<button class="go" style="width:100%" data-a="place">Build here ${cost(d.cost)}</button>` : cost(d.cost));
  } else if (ui.jobs) {
    const n = game.jobs, idle = game.idle.length; h = head('Jobs') + ['food', 'wood', 'stone', 'gold'].map(k => `<div class="job"><span>${icon(k)}${k[0].toUpperCase() + k.slice(1)}</span><button data-a="less" data-k="${k}" aria-label="One fewer on ${k}" ${n[k] ? '' : 'disabled'}>−</button><b>${n[k]}</b><button data-a="more" data-k="${k}" aria-label="One more on ${k}">+</button></div>`).join('') + (idle ? `<div class="row"><button class="go" data-a="allwork">Find work for ${idle} idle</button><button data-a="pickidle">Choose them</button></div>` : '<button style="width:100%" data-a="share">Share them out for me</button>');
  } else if (ui.raid && s.versus) {
    const f = game.rivalTown.find(b => b.k === 'castle'), low = Math.max(0, 900 - s.t); h = head('The match') + `<p>${mmss(s.t)} played. ${f ? `Their castle is a ${STAGES[game.stageOf(f)].name.toLowerCase()}, ${Math.round(f.hp / f.max * 100)}% standing.` : `Their castle lies to the ${game.no ? 'south west' : 'north east'}, still hidden.`} ${low ? `In ${mmss(low)} all walls start to grow brittle.` : 'Walls are brittle now: buildings fall faster every minute.'}</p>` + (ui.quit ? '<p>Give up the match?</p><button class="raze sure" data-a="quit">Yes, give up</button><button class="go" style="width:100%" data-a="noquit">Keep playing</button>' : '<button class="raze" data-a="askquit">Give up</button>');
  } else if (ui.raid) {
    const g = game.bold, p = Object.entries(game.plan()).filter(([, c]) => c); h = head(s.siege ? 'The siege' : game.foes.length ? 'Under attack' : `From the ${SIDES[s.side]}`) + (s.siege ? '<p style="margin:0">Raiders on every side, rams, and their warlord.</p>' : `<p>${game.foes.length ? 'The next raid after this one:' : `In ${mmss(game.nextRaid)}:`}</p><ul class="foes">${p.map(([k, c]) => `<li><b>${c} ${c > 1 ? UNIT[k].many : UNIT[k].name.toLowerCase()}</b> ${UNIT[k].info}.</li>`).join('')}</ul>${g ? `<button class="go" style="width:100%" data-a="call"><span>Bring them on now <span class="cost">${icon('gold').replace('#ffd23f', '#a87400')}+${g}</span></span></button>` : ''}`);
  } else if (ui.menu) h = head('Build') + `<div class="cards">${Object.keys(BUILD).filter(k => k !== 'castle' && !game.banned(k)).map(k => `<button class="card" data-a="ghost" data-k="${k}"><canvas width="128" height="116" data-art="${k}"></canvas><span>${BUILD[k].name}</span>${cost(BUILD[k].cost)}</button>`).join('')}</div>`;
  else if (us.length) {
    const by = {}; us.forEach(u => by[u.k] = (by[u.k] || 0) + 1);
    const t = Object.entries(by).map(([k, c]) => `${c} ${c > 1 ? { villager: 'villagers', spearman: 'spearmen', archer: 'archers', engine: 'rams' }[k] : UNIT[k].name.toLowerCase()}`).join(', ');
    const tip = by.villager ? `${coarse ? 'Tap' : 'Right-click'} a resource to gather, a building to work on it, or the ground to walk.` : `${coarse ? `Tap ${game.s.versus ? 'an enemy' : 'a raider'} or the ground, or drag from a soldier to the target.` : 'Right-click a raider to attack or the ground to march there.'}`;
    h = head(t) + (orders < 4 ? `<p style="margin:0 0 8px">${tip}</p>` : ''); // the tip goes away once it has been used a few times, to leave more map
    if (!by.villager) { const f = nearestFoe(us); h += ui.squads ? `<div class="row three">${[1, 2, 3].map(n => `<button data-a="squad" data-n="${n}">${us.every(u => u.sq === n) ? 'Leave' : 'Squad'} ${n}</button>`).join('')}</div>` : `<div class="row three"><button class="${f ? 'go' : ''}" data-a="nearest" aria-label="Attack the nearest raider" ${f ? '' : 'disabled'}>Attack</button><button data-a="home" aria-label="Guard the castle">Guard</button><button data-a="squads">Squads</button></div>`; }
  } else if (b) {
    h = head(b.k === 'castle' ? STAGES[s.stage].name : BUILD[b.k].name);
    if (b.k === 'castle' && ui.ups) {
      h = head('Upgrades').replace('data-a="close" aria-label="Close">✕', 'data-a="ups" aria-label="Back">‹') + (s.study ? `<p>Working on ${TECH[s.study.k].name.toLowerCase()}</p><div class="track"><i id="sbar"></i></div>` : '<p>One at a time. The second step needs the stone keep.</p>');
      h += `<div class="cards two">${Object.entries(TECH).map(([k, t]) => { const n = s.tech[k], c = t.cost[n], lock = c && s.stage < n + 1; return `<button class="card" data-a="study" data-k="${k}" ${!c || s.study || lock ? 'disabled' : ''}><span>${t.name}${n ? ' ' + 'I'.repeat(n) : ''}</span><small>${t.info}</small>${!c ? '<small>Complete</small>' : lock ? `<small>Needs the ${STAGES[n + 1].name.toLowerCase()}</small>` : cost(c)}</button>`; }).join('')}</div>`;
    } else if (b.k === 'castle') {
      h += queue(b); const nx = STAGES[s.stage + 1];
      if (s.up) h += `<p>Raising the ${nx.name.toLowerCase()}</p><div class="track"><i id="ubar"></i></div>`;
      h += `<div class="row">${trainBtn(b, 'villager')}${nx && !s.up ? `<button class="card go" data-a="raise"><span>Raise ${nx.name.toLowerCase()}</span>${cost(nx.cost).replace(/#d5d8e2/g, '#7c8194').replace(/#ffd23f/g, '#a87400').replace(/#ff7d92/g, '#c42847').replace(/#d59a5e/g, '#8a5526')}</button>` : ''}</div>`;
      h += s.stage ? `<button style="width:100%;margin-top:8px" data-a="ups">Upgrades${s.study ? `: ${TECH[s.study.k].name.toLowerCase()} under way` : ''}</button>` : '';
      h += `<p style="margin:10px 0 0">${nx && !s.up ? (s.endless && s.stage === 2 ? 'The strongest arrows and walls' : nx.info) + '. ' : ''}${b.rally != null ? `New villagers go to ${({ tree: 'wood', rock: 'stone', ore: 'gold', berry: 'berries' })[b.rallyKind]}.` : `${coarse ? 'Tap' : 'Right-click'} a tree or rock now to send new villagers there.`}</p>`;
    } else {
      if (b.done < 1) h += '<p>Under construction.</p>'; else if (b.k === 'market') h += '<p>Prices shift as you trade, then settle again.</p><div class="trade">' + ['food', 'wood', 'stone'].map(k => `<span>${icon(k)}${LOT}</span><button data-a="trade" data-k="${k}"><span>Sell for ${game.sellFor(k)}${icon('gold')}</span></button><button data-a="trade" data-k="${k}" data-buy="1"><span>Buy for ${game.buyFor(k)}${icon('gold')}</span></button>`).join('') + '</div>'; else if (b.k === 'barracks') h += queue(b) + `<div class="row" style="margin-bottom:8px">${trainBtn(b, 'spearman')}${trainBtn(b, 'archer')}${s.versus ? trainBtn(b, 'engine') : ''}</div><p>${b.post ? 'New soldiers go to the flag.' : 'New soldiers wait at the door.'} ${coarse ? 'Tap' : 'Right-click'} the ground to ${b.post ? 'move the flag' : 'plant a flag for them'}.</p>`; else h += `<p>${BUILD[b.k].info}.${b.k === 'house' || b.k === 'tower' ? ` Shelters ${SHELTER[b.k]} villagers when the bell rings.` : ''}${b.k === 'farm' && !(b.w && game.byId.has(b.w)) ? ' Nobody works here yet.' : ''}</p>`;
      // Tear down keeps its own line at the very bottom, so it never slides under a finger when another button goes away, and it asks first
      const back = Object.entries(BUILD[b.k].cost).map(([k, n]) => `${Math.floor(n * (b.done < 1 ? 1 : .5))} ${k}`).join(' and ');
      const act = b.done < 1 || b.hp < b.max ? (b.done < 1 ? 'Send a builder' : 'Repair') : b.k === 'farm' && !(b.w && game.byId.has(b.w)) ? 'Send a villager' : '';
      if (ui.raze === b.id) h += `<p>${b.done < 1 ? 'Stop building' : 'Tear down'} the ${BUILD[b.k].name.toLowerCase()}? You get back ${back}.</p><button class="raze sure" data-a="raze">${b.done < 1 ? 'Yes, stop building' : 'Yes, tear it down'}</button><button class="go" style="width:100%" data-a="keep">Keep it</button>`;
      else h += `${act ? `<button class="go" style="width:100%" data-a="help">${act}</button>` : ''}<button class="raze" data-a="askraze">${b.done < 1 ? 'Cancel' : 'Tear down'}</button>`;
    }
  } else if (ui.foe && theirs(game.byId.get(ui.foe)) && 'done' in game.byId.get(ui.foe)) {
    const f = game.byId.get(ui.foe), army = soldiers(); h = head(f.k === 'castle' ? `Enemy ${STAGES[game.stageOf(f)].name.toLowerCase()}` : `Enemy ${BUILD[f.k].name.toLowerCase()}`) + `<p>${f.k === 'castle' ? 'Bring this down and you win. Battering rams do it fastest.' : 'Soldiers can break this. Rams are much quicker.'} ${Math.round(f.hp / f.max * 100)}% standing.</p><button class="go" style="width:100%" data-a="charge" ${army ? '' : 'disabled'}>${army ? `Send the army (${army})` : 'You need soldiers first'}</button>`;
  } else if (ui.foe && game.byId.get(ui.foe)?.hp > 0) {
    const f = game.byId.get(ui.foe), army = game.people.length - count(game);
    h = head(UNIT[f.k].name) + `<p>${UNIT[f.k].info}.</p><button class="go" style="width:100%" data-a="charge" ${army ? '' : 'disabled'}>${army ? `Send the army (${army})` : 'You need soldiers first'}</button>`;
  } else if (ui.site) {
    const o = s.sites.find(o => o.id === ui.site), g = game.guards(o).length, army = game.people.length - count(game);
    if (o.k === 'ruin') h = head('Old ruin') + (o.done ? '<p style="margin:0">Nothing left but stones.</p>' : '<p>Something is still hidden here. Anyone can search it.</p><button class="go" style="width:100%" data-a="visit">Send a villager</button>');
    else h = head('Raider camp') + (o.done ? '<p style="margin:0">Burned out. Raids are smaller without it.</p>' : `<p>${g} guards and a hoard of gold. Clear it and every later raid is smaller.</p><button class="go" style="width:100%" data-a="visit" ${army ? '' : 'disabled'}>${army ? `Send the army (${army})` : 'You need soldiers first'}</button>`);
  } else if (n) {
    h = head({ tree: 'Tree', rock: 'Rock', ore: 'Gold ore', berry: 'Berry bush' }[n.k]) + `<p>${n.a} left. Gives ${{ tree: 'wood', rock: 'stone', ore: 'gold', berry: 'food' }[n.k]}.</p><div class="row"><button class="go" data-a="send" data-n="1">Send 1 villager</button><button class="go" data-a="send" data-n="2">Send 2</button></div>`;
  }
  p.hidden = !h; p.innerHTML = h;
  for (const c of p.querySelectorAll('[data-art]')) picture(c, c.dataset.art);
}
let sig = '', holding = false, squadSig = ''; // never redraw the panel under a finger, or the tap is lost
$('panel').addEventListener('pointerdown', () => { holding = true; }); for (const e of ['pointerup', 'pointercancel']) addEventListener(e, () => setTimeout(() => { holding = false; }, 80));
function refresh() {
  const s = game.s, idle = game.idle.length, army = game.people.length - count(game);
  $('res').innerHTML = ['food', 'wood', 'stone', 'gold'].map(k => `<span>${icon(k)}${Math.floor(s.res[k])}</span>`).join('') + `<span class="${game.people.length + game.queued >= game.room ? 'short' : ''}">${icon('people')}${game.people.length}/${game.room}</span>`;
  const foes = game.foes.length, left = Math.ceil(game.nextRaid), mm = n => `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`;
  if (s.versus) { $('clock').innerHTML = `<b>${mmss(s.t)}</b> ${foes ? `${foes} enem${foes > 1 ? 'ies' : 'y'} near your town` : `Day ${game.day}, against a friend`}`; $('clock').className = foes ? 'warn' : ''; } else {
  $('clock').innerHTML = `<b>Day ${game.day}</b> ` + (foes ? `${foes} raider${foes > 1 ? 's' : ''} attacking` : s.siege ? `Siege in ${Math.ceil(s.siege.in)}` : `Raid from ${SIDES[s.side]} in ${mm(left)}`);
  $('clock').className = foes || s.siege || left <= 15 ? 'warn' : ''; }
  const goal = goalNow(); $('goal').innerHTML = `${goal[1](game)}<small>${goal[2](game)}</small>${chalLine()}`;
  $('bIdle').textContent = idle ? `Idle ${idle}` : 'Jobs'; $('bIdle').className = ui.jobs ? 'on' : idle ? 'call' : '';
  $('bArmy').textContent = army ? `Army ${army}` : 'Army'; $('bArmy').disabled = !army; $('bBox').className = ui.grouping ? 'on' : ''; $('bBuild').className = ui.menu || ui.ghost ? 'on' : '';
  const boss = (s.siege || s.endless) && s.units.find(u => u.k === 'warlord'); $('boss').hidden = !boss; if (boss) $('bossbar').style.width = boss.hp / boss.max * 100 + '%';
  $('bBell').textContent = s.bell ? 'All clear' : 'Bell'; $('bBell').className = s.bell ? 'on' : foes ? 'alarm' : '';
  const squads = [1, 2, 3].map(n => s.units.filter(u => u.sq === n).length), qs = squads.join(); $('squads').hidden = !squads.some(Boolean);
  if (qs !== squadSig) { squadSig = qs; $('squads').innerHTML = squads.map((c, i) => c ? `<button data-n="${i + 1}" aria-label="Squad ${i + 1}, ${c} soldiers"><b>${i + 1}</b> · ${c}</button>` : '').join(''); }
  if (performance.now() > toastEnd) $('toast').hidden = true;
  // Rebuild the panel only when something it shows has changed, so taps never land on a vanishing button
  const b = ui.bld && game.byId.get(ui.bld), costs = b?.k === 'castle' ? [UNIT.villager.cost, STAGES[s.stage + 1]?.cost, ...Object.keys(TECH).map(k => TECH[k].cost[s.tech[k]])] : b?.k === 'barracks' ? [UNIT.spearman.cost, UNIT.archer.cost, UNIT.engine.cost] : ui.ghost ? [BUILD[ui.ghost.k].cost] : ui.menu ? Object.values(BUILD).map(d => d.cost) : [];
  const now = [ui.quit, s.versus && ui.raid && Math.floor(s.t / 5), ui.raze, ui.jobs && [Object.values(game.jobs), game.idle.length], ui.raid && [Math.ceil(game.nextRaid), game.foes.length > 0, s.raids], ui.squads, orders < 4, ui.menu, ui.ghost?.k, [...ui.sel].filter(i => game.byId.has(i)), selected().map(u => u.sq), ui.sel.size && !!nearestFoe(selected()), ui.bld, b && [b.done >= 1, b.hp < b.max, b.q?.join(), b.rally, !!b.post, b.w && game.byId.has(b.w)], ui.node, ui.foe && [ui.foe, game.byId.has(ui.foe), theirs(game.byId.get(ui.foe)) && Math.round(game.byId.get(ui.foe).hp / 40), game.people.length - count(game)], ui.site, ui.site && [s.sites.find(o => o.id === ui.site).done, game.guards({ id: ui.site }).length, game.people.length - count(game)], s.nodes[ui.node]?.a, s.stage, !!s.up, ui.ups, s.study?.k, Object.values(s.tech), b?.k === 'market' && ['food', 'wood', 'stone'].map(k => [game.sellFor(k), game.buyFor(k)]), costs.map(c => c && Object.entries(c).map(([k, n]) => s.res[k] >= n))].join('|');
  if ((dirty || now !== sig) && !holding) { sig = now; dirty = false; if (ui.bld && !b) ui.bld = 0; if (ui.node != null && !s.nodes[ui.node]) ui.node = null; panel(); }
  if ($('qbar') && b?.q?.length) $('qbar').style.width = b.qt / UNIT[b.q[0]].time * 100 + '%'; if ($('ubar') && s.up) $('ubar').style.width = s.up.p * 100 + '%'; if ($('sbar') && s.study) $('sbar').style.width = s.study.p * 100 + '%';
}
const nearestFoe = us => { if (!us.length) return null; const x = us.reduce((a, u) => a + u.x, 0) / us.length, y = us.reduce((a, u) => a + u.y, 0) / us.length, far = f => Math.hypot(f.x - x, f.y - y) + (f.home ? 30 : 0); const f = game.everyone.filter(f => game.hostile(f) && game.sees(f.x, f.y)).sort((a, b) => far(a) - far(b))[0]; if (!game.s.versus || f && far(f) < 12) return f; const wide = b => Math.hypot(mid(b).x - x, mid(b).y - y); return game.rivalTown.filter(b => b.k !== 'wall').sort((a, b) => wide(a) - wide(b))[0] || f; }; // raiders before camp guards
const storm = (o, us) => { const g = game.guards(o); us.forEach((u, i) => g.length && game.attack([u], g[i % g.length])); };
const lack = c => { const k = Object.keys(c).find(k => game.s.res[k] < c[k]); return `Not enough ${k}`; };
const hands = (p, n) => { const v = game.s.units.filter(u => u.k === 'villager' && u.do !== 'build'), near = (a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y); const f = v.filter(u => u.do === 'idle').sort(near); return (f.length ? f : v.sort(near)).slice(0, n); };
$('panel').onclick = e => {
  const d = e.target.closest('[data-a]')?.dataset; if (!d) return; const b = game.byId.get(ui.bld);
  if (d.a !== 'place') say('tap'); holding = false;
  if (d.a === 'close') clear();
  if (d.a === 'squad') { const n = +d.n, us = selected(), leave = us.every(u => u.sq === n); us.forEach(u => { u.sq = leave ? 0 : n; }); ui.squads = false; toast(leave ? `Left squad ${n}` : `Squad ${n}: ${game.s.units.filter(u => u.sq === n).length} soldiers`); }
  if (d.a === 'ghost') { if (!game.can(BUILD[d.k].cost)) return toast(lack(BUILD[d.k].cost), 1); const keep = selected(); clear(); keep.forEach(u => u.k === 'villager' && ui.sel.add(u.id)); ui.ghost = { k: d.k, ...free(d.k) }; }
  if (d.a === 'place') place();
  if (d.a === 'train') { const r = game.train(b, d.k); if (r) toast(r === 'room' ? (game.room === game.s.rules?.cap ? `This challenge allows ${game.room} people` : 'No room. Build a house') : r === 'queue' ? 'The queue is full' : lack(UNIT[d.k].cost), 1); }
  if (d.a === 'more' || d.a === 'less') { const r = game.shift(d.k, d.a === 'more' ? 1 : -1); if (r) toast(r === 'none' ? 'Nobody free to move' : d.k === 'food' ? 'No berries or free farm in sight. Build a farm' : `No ${d.k} in sight. Explore to find some`, 1); }
  if (d.a === 'allwork') { game.idle.forEach(u => game.pickJob(u)); if (game.idle.length) toast('Not enough work in sight. Build a farm or explore', 1); }
  if (d.a === 'share') toast(game.balance() ? 'Villagers moved to what you need most' : 'They are already where you need them');
  if (d.a === 'pickidle') { const us = game.idle; if (us.length) { pick(us); look(us[0]); } }
  if (d.a === 'call') { game.callRaid(); clear(); }
  if (d.a === 'squads') ui.squads = true;
  if (d.a === 'nearest') { const us = selected(), f = nearestFoe(us); if (f) { game.attack(us, f); const m = 'done' in f ? mid(f) : f; ring(m.x, m.y, '#ff5d47'); } }
  if (d.a === 'home') { const c = mid(game.castle); game.move(selected(), c.x, c.y + 3.6); ring(c.x, c.y + 3.6); }
  if (d.a === 'charge') { const f = game.byId.get(ui.foe); if (f) game.attack(game.people.filter(u => u.k !== 'villager'), f); clear(); }
  if (d.a === 'visit') { const o = game.s.sites.find(o => o.id === ui.site), at = { x: o.x + 1, y: o.y + 1 }; if (o.k === 'ruin') { const us = hands(at, 1); us.forEach(u => { u.back = null; }); if (us.length) game.move(us, at.x, at.y + .3); else toast('No villagers free', 1); } else storm(o, game.people.filter(u => u.k !== 'villager')); clear(); }
  if (d.a === 'ups') ui.ups = !ui.ups;
  if (d.a === 'study') { const r = game.study(d.k); if (r === 'cost') toast(lack(TECH[d.k].cost[game.s.tech[d.k]]), 1); }
  if (d.a === 'trade') { if (game.trade(d.k, !!d.buy)) say('gain'); else toast(d.buy ? 'Not enough gold' : `You need ${LOT} ${d.k} to sell`, 1); }
  if (d.a === 'raise' && !game.raise()) toast(lack(STAGES[game.s.stage + 1].cost), 1);
  if (d.a === 'askquit') { ui.quit = true; ui.razeAt = performance.now(); }
  if (d.a === 'noquit') ui.quit = false;
  if (d.a === 'quit' && performance.now() - ui.razeAt > 400) giveUp();
  if (d.a === 'askraze') { ui.raze = b.id; ui.razeAt = performance.now(); }
  if (d.a === 'keep') ui.raze = 0;
  if (d.a === 'raze' && ui.raze === b?.id && performance.now() - ui.razeAt > 400) { game.demolish(b); ui.bld = 0; ui.raze = 0; } // a quick double tap is not a yes
  if (d.a === 'help') game.work(hands(mid(b), 1), b);
  if (d.a === 'send') { const k = ui.node, us = hands({ x: k % W, y: k / W }, +d.n); if (!us.length) toast('No villagers free', 1); game.gather(us, k); ui.node = null; }
  dirty = true; refresh();
};
function free(k) { // first open spot near the middle of the screen
  const n = BUILD[k].s, cx = Math.round(view.x - n / 2), cy = Math.round(view.y - n / 2);
  for (let r = 0; r < 12; r++) for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (Math.max(Math.abs(x), Math.abs(y)) === r && game.fits(k, cx + x, cy + y)) return { x: cx + x, y: cy + y };
  return { x: cx, y: cy };
}
function place() {
  const p = ui.ghost, d = BUILD[p.k]; if (!game.can(d.cost)) { toast(lack(d.cost), 1); return false; } if (!game.fits(p.k, p.x, p.y)) { if (p.k !== 'wall') toast(game.s.fog && !game.known(Math.min(H - 1, Math.max(0, p.y)) * W + Math.min(W - 1, Math.max(0, p.x))) ? 'Explore this place first' : game.s.versus && Math.hypot(p.x - (game.no ? 9 : 39) - 2, p.y - (game.no ? 37 : 11) - 2) < 13 ? 'Too close to their castle' : 'Something is in the way', 1); return false; }
  game.place(p.k, p.x, p.y, selected()); sayAt('build', p.x, p.y); if (p.k !== 'wall') { ui.ghost = null; ui.sel.clear(); } dirty = true; return true;
}
$('bBuild').onclick = () => { const was = ui.menu || ui.ghost, keep = [...ui.sel]; clear(); keep.forEach(i => ui.sel.add(i)); ui.menu = !was; refresh(); };
$('bIdle').onclick = () => { const was = ui.jobs; clear(); ui.jobs = !was; refresh(); };
$('goal').onclick = () => { goalNow()[4](); say('tap'); dirty = true; refresh(); };
$('bArmy').onclick = () => { pick(game.people.filter(u => u.k !== 'villager')); refresh(); };
function squad(n) { const us = game.s.units.filter(u => u.sq === n); if (!us.length) return; const again = us.length === ui.sel.size && us.every(u => ui.sel.has(u.id)); pick(us); if (again) { view.x = us.reduce((a, u) => a + u.x, 0) / us.length; view.y = us.reduce((a, u) => a + u.y, 0) / us.length; clampView(); } say('tap'); refresh(); }
$('squads').onclick = e => { const n = e.target.closest('button')?.dataset.n; if (n) squad(+n); };
$('bBell').onclick = () => { game.ring(); refresh(); };
$('acts').addEventListener('click', e => { if (e.target.id !== 'bBell') say('tap'); });
$('bBox').onclick = () => { ui.grouping = !ui.grouping; ui.ghost = null; ui.menu = false; if (ui.grouping) toast('Drag a box around your people'); dirty = true; refresh(); };
$('pause').onclick = () => { if (game.s.versus) return; paused = !paused; $('pause').textContent = paused ? '▶' : '❚❚'; $('pause').setAttribute('aria-label', paused ? 'Resume' : 'Pause'); if (paused) toast(`Paused. You can still give orders.${code()}`); };
$('speed').onclick = () => { say('tap'); speed = speed % 3 + 1; $('speed').textContent = speed + '×'; };

// ---- choosing and commanding
const world = (x, y) => ({ x: view.x + (x - vw / 2) / view.z / T, y: view.y + (y - vh / 2) / view.z / T });
function under(x, y, touch) {
  const p = world(x, y), px = 1 / view.z / T, army = selected().some(u => u.k !== 'villager'), any = ui.sel.size > 0; let unit = null, best = 1;
  // How close a tap must be, in pixels. With soldiers chosen, raiders are the easy target; your own people are not in the way
  for (const u of game.everyone) {
    const foe = game.hostile(u); if (u.in || foe && !game.sees(u.x, u.y)) continue; const big = { brute: 1.3, warlord: 1.7, ram: 1.6, engine: 1.6 }[u.k] || 1;
    const r = Math.max((touch ? (foe ? (army ? 44 : 30) : any ? 18 : 30) : foe ? 22 : 17) * px, .5) * big, d = Math.hypot(u.x - p.x, (u.y - .45 * big - p.y) * .85) / r - (foe && army ? .25 : 0); if (d < best && d < (foe && army ? .75 : 1)) { best = d; unit = u; }
  }
  const tx = Math.floor(p.x), ty = Math.floor(p.y), at = (dx, dy) => (ty + dy) * W + tx + dx; let node = null, bld = null;
  const inside = dy => tx >= 0 && tx < W && ty + dy >= 0 && ty + dy < H;
  if (inside(0)) { if (game.s.nodes[at(0, 0)]) node = at(0, 0); if (game.occ[at(0, 0)]) bld = game.byId.get(game.occ[at(0, 0)]); }
  if (node == null && !bld) for (let dy = 1; dy < 4 && !bld && node == null; dy++) if (inside(dy)) { const o = game.byId.get(game.occ[at(0, dy)]), tall = o && { castle: 1 + game.stageOf(o), tower: 2, wall: 1 }[o.k]; if (o && dy <= (tall ?? (o.k === 'farm' ? 0 : 1))) bld = o; else if (dy === 1 && game.s.nodes[at(0, 1)]?.k === 'tree') node = at(0, 1); }
  if (node != null && !game.known(node)) node = null; if (theirs(bld) && !game.town.includes(bld)) bld = null;
  const site = !bld && node == null && game.s.sites.find(o => o.found && p.x > o.x - .3 && p.x < o.x + 2.3 && p.y > o.y - .8 && p.y < o.y + 2.2) || null;
  return { p, unit, node, bld, site };
}
const ring = (x, y, c = '#fff') => ui.fx.push({ type: 'ring', x, y, c, t: time, d: .5 });
const theirs = b => b && game.s.versus && game.hostile(b), target = (h, us) => h.unit && game.hostile(h.unit) ? h.unit : theirs(h.bld) && us.some(u => u.k !== 'villager') ? h.bld : null;
function command(h, touch) { // true when the tap was an order
  const us = selected(), b0 = game.byId.get(ui.bld);
  if (!us.length) { if (b0?.k === 'castle' && h.node != null) { game.setRally(b0, h.node); ring(h.node % W + .5, Math.floor(h.node / W) + .8, '#ffd23f'); return true; } if (b0?.k === 'barracks' && b0.done >= 1 && !h.unit && !h.bld && !h.site && h.node == null && h.p.x > 1 && h.p.y > 1 && h.p.x < W - 1 && h.p.y < H - 1) { game.setPost(b0, h.p.x, h.p.y); ring(h.p.x, h.p.y, '#ffd23f'); return true; } return false; }
  const foe = target(h, us), vil = us.some(u => u.k === 'villager');
  if (foe) { game.attack(us, foe); const m = 'done' in foe ? mid(foe) : foe; ring(m.x, m.y, '#ff5d47'); return true; }
  if (h.node != null && vil) { game.gather(us, h.node); ring(h.node % W + .5, Math.floor(h.node / W) + .8, '#ffd23f'); if (touch) clear(); return true; }
  if (h.bld && vil && !theirs(h.bld) && (h.bld.done < 1 || h.bld.hp < h.bld.max || h.bld.k === 'farm' || (us.some(u => u.n) && ['castle', 'store'].includes(h.bld.k)))) { game.work(us, h.bld); ring(mid(h.bld).x, mid(h.bld).y, '#ffd23f'); if (touch) clear(); return true; }
  if (h.site?.k === 'camp' && !h.site.done && !vil) { storm(h.site, us); ring(h.site.x + 1, h.site.y + 1, '#ff5d47'); return true; }
  if (h.unit || h.bld) return false;
  game.move(us, h.p.x, h.p.y); ring(h.p.x, h.p.y); return true;
}
let lastTap = { t: 0, id: 0 };
const mates = u => game.people.filter(o => o.k !== 'villager' && !o.in && Math.hypot(o.x - u.x, o.y - u.y) < 4.5);
function choose(h, add, touch) {
  const u = h.unit && !game.hostile(h.unit) ? h.unit : null;
  if (u) { const twice = lastTap.id === u.id && performance.now() - lastTap.t < 350; lastTap = { t: performance.now(), id: u.id }; if (twice) return pick(game.people.filter(o => o.k === u.k && Math.abs(o.x - view.x) < vw / view.z / T / 2 && Math.abs(o.y - view.y) < vh / view.z / T / 2)); if (add) { ui.bld = 0; ui.node = null; ui.sel.add(u.id); dirty = true; } else pick(touch && u.k !== 'villager' && !ui.sel.has(u.id) ? mates(u) : [u]); return; } // one tap takes the whole group, a second tap just that soldier
  clear(); if (h.unit) ui.foe = h.unit.id; else if (theirs(h.bld)) ui.foe = h.bld.id; else if (h.site) ui.site = h.site.id; else if (h.bld) ui.bld = h.bld.id; else if (h.node != null) ui.node = h.node;
}

// ---- pointers: one finger pans, two zoom. A mouse drags a box, and orders with the right button.
const ptr = new Map(); let drag = null, pinch = null;
const clampView = () => { view.z = Math.max(.55, Math.min(2.6, view.z)); view.x = Math.max(3, Math.min(W - 3, view.x)); view.y = Math.max(3, Math.min(H - 3, view.y)); };
const ghostTo = (x, y) => { const p = world(x, y), n = BUILD[ui.ghost.k].s; ui.ghost.x = Math.round(p.x - n / 2); ui.ghost.y = Math.round(p.y - n / 2); };
cv.onpointerdown = e => {
  if (!playing) return; try { cv.setPointerCapture(e.pointerId); } catch { /* already released */ } ptr.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (ptr.size === 2) { const [a, b] = [...ptr.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), z: view.z, w: world((a.x + b.x) / 2, (a.y + b.y) / 2) }; drag = null; ui.box = null; ui.order = null; return; }
  const mouse = e.pointerType === 'mouse', wall = ui.ghost?.k === 'wall';
  drag = { x: e.clientX, y: e.clientY, vx: view.x, vy: view.y, button: e.button, mouse, moved: false, mode: e.button === 1 ? 'pan' : wall && e.button === 0 ? 'wall' : ui.grouping || mouse && e.button === 0 && !ui.ghost ? 'box' : 'pan' };
  if (drag.mode === 'wall') { ghostTo(e.clientX, e.clientY); place(); }
  if (!mouse && drag.mode === 'pan' && !ui.ghost) { // a finger that lands on a soldier, or on anyone already chosen, drags an order instead of the map
    const p = world(e.clientX, e.clientY), r = Math.max(22 / view.z / T, .5), u = game.people.filter(u => !u.in && (u.k !== 'villager' || ui.sel.has(u.id))).map(u => [Math.hypot(u.x - p.x, u.y - .45 - p.y), u]).filter(a => a[0] < r).sort((a, b) => a[0] - b[0])[0]?.[1];
    if (u) { drag.mode = 'order'; drag.unit = u; }
  }
};
function aim(x, y) { // what letting go here would do
  const h = under(x, y, true), foe = target(h, selected()), vil = selected().some(u => u.k === 'villager'), camp = h.site?.k === 'camp' && !h.site.done;
  ui.order.kind = foe || camp && !vil ? 'attack' : vil && (h.node != null || h.bld && !theirs(h.bld)) ? 'work' : 'move'; ui.order.to = foe ? ('done' in foe ? mid(foe) : { x: foe.x, y: foe.y }) : h.p; if (h.unit && !foe) h.unit = null; return h;
}
cv.onpointermove = e => {
  if (!playing) return; if (ui.ghost && e.pointerType === 'mouse' && !ptr.size) ghostTo(e.clientX, e.clientY);
  if (!ptr.has(e.pointerId)) return; ptr.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pinch && ptr.size === 2) { const [a, b] = [...ptr.values()]; view.z = pinch.z * Math.hypot(a.x - b.x, a.y - b.y) / pinch.d; clampView(); view.x = pinch.w.x - ((a.x + b.x) / 2 - vw / 2) / view.z / T; view.y = pinch.w.y - ((a.y + b.y) / 2 - vh / 2) / view.z / T; clampView(); return; }
  if (!drag) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (Math.hypot(dx, dy) > 9) drag.moved = true; if (!drag.moved) return;
  if (drag.mode === 'pan') { view.x = drag.vx - dx / view.z / T; view.y = drag.vy - dy / view.z / T; clampView(); }
  if (drag.mode === 'box') ui.box = { x: Math.min(drag.x, e.clientX), y: Math.min(drag.y, e.clientY), w: Math.abs(dx), h: Math.abs(dy) };
  if (drag.mode === 'order') { const u = drag.unit; if (!ui.order) { if (!ui.sel.has(u.id)) { pick(mates(u)); refresh(); } ui.order = { x: u.x, y: u.y }; say('tap'); } drag.at = { x: e.clientX, y: e.clientY }; ui.order.x = u.x; ui.order.y = u.y; aim(e.clientX, e.clientY); }
  if (drag.mode === 'wall') { const ox = ui.ghost.x, oy = ui.ghost.y; ghostTo(e.clientX, e.clientY); if (ox !== ui.ghost.x || oy !== ui.ghost.y) place(); }
};
const up = e => {
  if (!ptr.delete(e.pointerId)) return; if (pinch) { if (!ptr.size) pinch = null; drag = null; return; } const d = drag; drag = null; if (!d || e.type === 'pointercancel') { ui.box = null; ui.order = null; return; }
  if (d.mode === 'order' && ui.order) { const h = aim(e.clientX, e.clientY); ui.order = null; if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > 24 && command(h, true)) ordered(); dirty = true; refresh(); return; }
  if (ui.box) {
    const a = world(ui.box.x, ui.box.y), b = world(ui.box.x + ui.box.w, ui.box.y + ui.box.h), all = game.people.filter(u => !u.in && u.x > a.x && u.x < b.x && u.y > a.y && u.y - .7 < b.y), army = all.filter(u => u.k !== 'villager');
    pick(army.length ? army : all); ui.box = null; ui.grouping = false; refresh(); return;
  }
  if (d.moved || d.mode === 'wall') return;
  if (ui.ghost) { if (d.button === 2) ui.ghost = null; else { ghostTo(e.clientX, e.clientY); if (d.mouse) place(); } dirty = true; refresh(); return; }
  const h = under(e.clientX, e.clientY, !d.mouse);
  if (d.mouse ? d.button === 2 : true) { if (command(h, !d.mouse)) { ordered(); dirty = true; refresh(); return; } if (d.mouse) return; }
  ui.menu = false; choose(h, e.shiftKey, !d.mouse); if (ui.sel.size || ui.bld || ui.site || ui.foe || ui.node != null) say('tap'); refresh();
};
cv.onpointerup = up; cv.onpointercancel = up; cv.oncontextmenu = e => e.preventDefault();
cv.onwheel = e => { if (!playing) return; e.preventDefault(); const p = world(e.clientX, e.clientY); view.z *= Math.exp(-e.deltaY * .0014); clampView(); const q = world(e.clientX, e.clientY); view.x += p.x - q.x; view.y += p.y - q.y; clampView(); };
const jump = e => { if (e.buttons || e.type === 'pointerdown') { const r = $('mini').getBoundingClientRect(); view.x = (e.clientX - r.left) / r.width * W; view.y = (e.clientY - r.top) / r.height * H; clampView(); } };
$('mini').onpointerdown = jump; $('mini').onpointermove = jump;
const keys = new Set();
addEventListener('keydown', e => { if (!playing) return; keys.add(e.key.toLowerCase()); const f = { b: 'bBuild', i: 'bIdle', m: 'bArmy', g: 'bBox', p: 'pause', h: 'bBell' }[e.key.toLowerCase()]; if (f && !$(f).disabled) $(f).click(); if (['1', '2', '3'].includes(e.key)) { const n = +e.key; if (e.ctrlKey || e.metaKey) { e.preventDefault(); const us = selected().filter(u => u.k !== 'villager'); if (us.length) { game.s.units.forEach(u => { if (u.sq === n) u.sq = 0; }); us.forEach(u => { u.sq = n; }); refresh(); } } else squad(n); } if (e.key === 'Escape') { clear(); refresh(); } });
addEventListener('keyup', e => keys.delete(e.key.toLowerCase())); addEventListener('blur', () => keys.clear());

// ---- frame
let thrift = 0, slow = 0, calmFrames = 0; // on a slow device, drop the costliest effects first and sharpness last
function pace(ms) { if (ms > 200) return; slow += (ms - slow) * .03; if (++calmFrames > 150 && slow > 27 && thrift < 3) { calmFrames = 0; slow = 16; setThrift(++thrift); resize(); } }
function resize() { vw = innerWidth; vh = innerHeight; const d = Math.min(devicePixelRatio || 1, thrift > 2 ? 1.25 : 2.5); cv.width = vw * d; cv.height = vh * d; }
addEventListener('resize', resize);
let nextUi = 0;
function frame(now) {
  requestAnimationFrame(frame); pace(now - last); const dt = Math.min(.05, (now - last) / 1000 || 0); last = now; if (!paused || !playing) time += dt;
  const k = 9 * dt / Math.sqrt(view.z), held = (a, b) => keys.has(a) || keys.has(b); if (keys.size) { view.x += k * (held('d', 'arrowright') - held('a', 'arrowleft')); view.y += k * (held('s', 'arrowdown') - held('w', 'arrowup')); clampView(); }
  if (duel && !demoing) duelFrame(dt, now); else if (!paused || !playing) for (let i = 0; i < (playing ? speed : 1); i++) { if (demoing) game.s.t = 30; game.step(dt); }
  document.body.classList.toggle('aiming', !!ui.order); listen(); shake = Math.max(0, shake - dt * 1.4); const j = calm ? 0 : shake * .16;
  if (playing && !paused && Math.random() < dt * .22) say(game.night ? 'cricket' : 'bird', .8);
  draw(ctx, vw, vh, cv.width / vw, game, j ? { ...view, x: view.x + Math.sin(time * 61) * j, y: view.y + Math.cos(time * 53) * j } : view, ui, time);
  if (playing && drag?.mode === 'order' && ui.order && drag.at) { // near the edge, the map slides along
    const a = drag.at, m = 46, v = 7 * dt / view.z; view.x += v * ((a.x > vw - m) - (a.x < m)); view.y += v * ((a.y > vh - m - 60) - (a.y < m + 50)); clampView(); aim(a.x, a.y);
  }
  if (playing) { arrows(); if (now > nextUi || dirty) { nextUi = now + 200; refresh(); minimap(mini, 200, game, view, vw, vh, alert && time - alert.t < 6 ? { ...alert, f: (time - alert.t) % 1 } : null); } }
}
function arrows() { // point at raiders outside the screen
  for (const f of game.foes) { if (!game.sees(f.x, f.y)) continue; const x = (f.x - view.x) * T * view.z, y = (f.y - view.y) * T * view.z, mx = vw / 2 - 22, my = vh / 2 - (y > 0 ? 140 : 60); if (Math.abs(x) < vw / 2 && Math.abs(y) < vh / 2) continue; const k = Math.min(mx / Math.abs(x || 1), my / Math.abs(y || 1)); ctx.save(); ctx.translate(vw / 2 + x * k, vh / 2 + y * k); ctx.rotate(Math.atan2(y, x)); ctx.fillStyle = '#e2402f'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(13, 0); ctx.lineTo(-8, -9); ctx.lineTo(-3, 0); ctx.lineTo(-8, 9); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore(); }
}
async function boot(d) {
  resize(); chrome(false); $('title').classList.add('wait');
  try { await loadArt(f => { $('tHelp').textContent = `Loading ${Math.round(f * 100)}%`; }); } catch { $('tHelp').textContent = 'The pictures did not load. Check your connection and open the game again.'; return; }
  $('title').classList.remove('wait'); $('tHelp').textContent = 'Drag to look around, pinch to zoom, tap to choose and command.';
  setStyle(styleNow()); if (d?.s) start(d.s); else { demo(); title('Keepstone', $('tText').textContent); invite(); } requestAnimationFrame(frame); }
const hot = window.claude?.hot; hot?.snapshot?.(() => playing && !game.s.over && !game.s.versus ? { s: game.s } : {});
if (hot?.ready) hot.ready(boot); else boot(hot?.data);
export const debug = { get game() { return game; }, get view() { return view; }, get duel() { return duel; }, ui, world };
if (location.hostname === 'localhost') window.keepstone = debug;
