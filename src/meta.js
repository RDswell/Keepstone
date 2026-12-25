// What carries over from one game to the next: challenges, records and castle styles. No DOM, so it runs in Node too.
import { fromCode, SEEDS } from './sim.js';

// rules: ban (buildings you may not raise), cap (most people), noGold (no ore on the map), early (raids from the first night)
// limit: seconds to win in. need: anything else that must be true at the end
export const CHALLENGES = [
  { id: 'swift', name: 'Swift mason', info: 'Win within 18 minutes', code: 'BBBDD', lvl: 1, limit: 18 * 60 },
  { id: 'steel', name: 'Steel, not stone', info: 'Win without building towers or walls', code: 'BBBRG', lvl: 1, rules: { ban: ['tower', 'wall'] } },
  { id: 'trade', name: 'Merchant prince', info: 'Win on a map with no gold to mine. Trade for it', code: 'BBBKR', lvl: 1, rules: { noGold: true } },
  { id: 'hunt', name: 'Camp breaker', info: 'Clear both raider camps, then win', code: 'BBBBH', lvl: 1, need: s => s.quelled >= 2 },
  { id: 'few', name: 'Small town', info: 'Win with never more than 24 people', code: 'BBBDD', lvl: 1, rules: { cap: 24 } },
  { id: 'dark', name: 'First night', info: 'Raiders come from the very first night. You start with three spearmen', code: 'BBBRG', lvl: 1, rules: { early: true, guard: 3 } },
];
export const seedOf = c => fromCode(c.code);
export const today = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export function daySeed(day) { let h = 2166136261; for (const c of 'keepstone' + day) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return (h >>> 0) % SEEDS; } // the same map for everyone on that date

const cleared = r => CHALLENGES.filter(c => r.chal[c.id]).length, wins = r => r.wins.reduce((a, b) => a + b, 0);
export const STYLES = [
  { id: 'royal', name: 'Royal blue', roof: null, flag: '#c9342a', how: 'Yours from the start', got: () => true },
  { id: 'crimson', name: 'Crimson', roof: [176, 46, 44], flag: '#e8b021', how: 'Win a game', got: r => wins(r) > 0 },
  { id: 'forest', name: 'Evergreen', roof: [52, 118, 74], flag: '#f0ece0', how: 'Complete 2 challenges', got: r => cleared(r) >= 2 },
  { id: 'desert', name: 'Sandstone', roof: [38, 132, 134], flag: '#e0762a', stone: [1.03, .87, .62], how: 'Hold out for 8 raids in endless', got: r => Math.max(...r.endless) >= 8 },
  { id: 'night', name: 'Black keep', roof: [104, 58, 140], flag: '#d23a5a', stone: [.5, .5, .58], how: 'Win on Hard', got: r => r.wins[2] > 0 },
  { id: 'gold', name: 'Golden', roof: [226, 166, 40], flag: '#b3262c', stone: [1.08, 1.05, 1.0], how: 'Complete every challenge', got: r => cleared(r) === CHALLENGES.length },
];

export const blank = () => ({ v: 1, best: [0, 0, 0], wins: [0, 0, 0], endless: [0, 0, 0], chal: {}, daily: {}, games: 0, duels: [0, 0] });
export function tidy(r) { const b = blank(); if (!r || typeof r !== 'object' || r.v !== 1) return b; for (const k in b) if (r[k] == null) r[k] = b[k]; return r; }
export const clock = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
export const passed = (c, s) => (!c.limit || s.t <= c.limit) && (!c.need || c.need(s));

// Called once when a game ends. Changes the records and says, in words, what was new.
export function judge(rec, s) {
  const news = [], had = STYLES.filter(x => x.got(rec)).map(x => x.id), l = s.lvl ?? 1, better = (a, b) => !a || b < a; rec.games++;
  if (s.over === 'won') {
    const c = CHALLENGES.find(c => c.id === s.chal);
    if (c) { if (passed(c, s)) { if (!rec.chal[c.id]) news.push(`Challenge complete: ${c.name}`); else if (s.t < rec.chal[c.id]) news.push(`New best for ${c.name}: ${clock(s.t)}`); if (better(rec.chal[c.id], s.t)) rec.chal[c.id] = s.t; } else news.push(`${c.name} not met: ${c.info.toLowerCase()}`); }
    else {
      if (better(rec.best[l], s.t)) { news.push(rec.best[l] ? `New best time, ${clock(rec.best[l] - s.t)} faster` : 'Your first recorded time'); rec.best[l] = s.t; }
      if (s.daily) { if (better(rec.daily[s.daily], s.t)) { if (rec.daily[s.daily]) news.push('Best run yet on this daily map'); else news.push('Daily map won'); rec.daily[s.daily] = s.t; } const k = Object.keys(rec.daily).sort(); while (k.length > 60) delete rec.daily[k.shift()]; }
    }
    rec.wins[l]++;
  } else if (s.endless && (s.held || 0) > rec.endless[l]) { news.push(`New endless record: ${s.held} raid${s.held > 1 ? 's' : ''} held`); rec.endless[l] = s.held; }
  for (const x of STYLES) if (x.got(rec) && !had.includes(x.id)) news.push(`New castle style: ${x.name}`);
  return news;
}
