// Every sound is made here from tones and noise, so there are no audio files to load.
const LOUD = .9;
export class Sound {
  constructor(ctx, out) {
    this.ctx = ctx; this.last = {}; this.on = true;
    this.master = ctx.createGain(); this.master.gain.value = LOUD;
    const c = ctx.createDynamicsCompressor(); c.threshold.value = -14; c.ratio.value = 6; this.master.connect(c); c.connect(out || ctx.destination);
    const n = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; this.buf = n;
  }
  mute(m) { this.on = !m; this.master.gain.setTargetAtTime(m ? 0 : LOUD, this.ctx.currentTime, .03); }
  env(v, at, d, attack = .004) { const g = this.ctx.createGain(); g.gain.setValueAtTime(.0001, at); g.gain.linearRampToValueAtTime(v * this.vol, at + attack); g.gain.exponentialRampToValueAtTime(Math.max(.0001, v * this.vol * .03), at + d * .9); g.gain.linearRampToValueAtTime(0, at + d); g.connect(this.dest); return g; }
  tone(f, d, v, { type = 'sine', to = f, at = 0, attack, cut } = {}) {
    const t = this.ctx.currentTime + at, o = this.ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + d);
    let end = this.env(v, t, d, attack); if (cut) { const l = this.ctx.createBiquadFilter(); l.frequency.value = cut; l.connect(end); end = l; } o.connect(end); o.start(t); o.stop(t + d + .02);
  }
  noise(d, freq, v, { q = 1, at = 0, type = 'bandpass', attack } = {}) {
    const t = this.ctx.currentTime + at, s = this.ctx.createBufferSource(); s.buffer = this.buf; const f = this.ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    s.connect(f); f.connect(this.env(v, t, d, attack)); s.start(t, Math.random() * .5); s.stop(t + d + .02);
  }
  // vol 0..1 and pan -1..1 come from where it happens on screen; gap stops a crowd becoming a roar
  play(name, vol = 1, pan = 0, gap = .07) {
    const now = this.ctx.currentTime; if (!this.on || vol < .04 || now - (this.last[name] ?? -9) < gap) return; this.last[name] = now;
    this.vol = vol; this.dest = this.master;
    if (pan && this.ctx.createStereoPanner) { const p = this.ctx.createStereoPanner(); p.pan.value = Math.max(-.8, Math.min(.8, pan)); p.connect(this.master); this.dest = p; }
    this.vol *= MIX[name] ?? 1; SOUNDS[name](this, .94 + Math.random() * .12);
  }
}
// Evens out how loud each one feels: work stays in the background, warnings do not
const MIX = { tree: 2.2, rock: 3, ore: 3, berry: 3.5, farm: 3.5, build: 2.4, gain: 1.6, arrow: 3.5, hit: 2.6, smash: 1.8, dead: 1.8, born: 1.3, built: 1.1, horn: .6, boss: .6, slam: 1.4, bell: .7, won: .8, stage: .9, tap: 2.2, order: 1.5, no: 1.7, bird: 1.2 };
const chord = (s, notes, step, d, v, type = 'triangle') => notes.forEach((f, i) => s.tone(f, d, v, { type, at: i * step }));
export const SOUNDS = {
  tree: (s, r) => { s.noise(.09, 900 * r, .5, { q: 2 }); s.tone(190 * r, .09, .35, { to: 90 }); },
  rock: (s, r) => { s.tone(1900 * r, .11, .1, { type: 'triangle', to: 1500 }); s.noise(.05, 3200, .3, { q: 3 }); },
  ore: (s, r) => { s.tone(2300 * r, .16, .1, { to: 2200 }); s.noise(.05, 3600, .25, { q: 3 }); },
  berry: (s, r) => s.noise(.07, 2400 * r, .12, { q: .8 }), farm: (s, r) => s.noise(.12, 1700 * r, .12, { q: .7 }),
  build: (s, r) => { s.tone(420 * r, .06, .3, { type: 'triangle', to: 210 }); s.noise(.04, 1800, .3); },
  gain: (s, r) => { s.tone(660 * r, .08, .1, { type: 'triangle' }); s.tone(880 * r, .12, .1, { type: 'triangle', at: .06 }); },
  arrow: (s, r) => s.noise(.14, 2600 * r, .28, { q: 1.6 }),
  hit: (s, r) => { s.tone(820 * r, .12, .13, { type: 'square', to: 640, cut: 2600 }); s.noise(.06, 2900, .35, { q: 2 }); },
  smash: (s, r) => { s.tone(120 * r, .2, .6, { to: 48 }); s.noise(.13, 480, .55, { q: .8 }); },
  slam: s => { s.tone(95, .3, .7, { to: 38 }); s.noise(.18, 300, .6, { type: 'lowpass' }); },
  boss: s => { for (const [f, at, d] of [[98, 0, 1.1], [92.5, .9, 1.1], [98, 1.8, 1.8]]) { s.tone(f, d, .5, { type: 'sawtooth', at, attack: .12, cut: 620 }); s.tone(f * 1.5, d, .22, { type: 'sawtooth', at, attack: .12, cut: 700 }); } },
  dead: (s, r) => s.tone(300 * r, .24, .25, { type: 'triangle', to: 90 }),
  ruin: s => { s.tone(85, .8, .9, { to: 30 }); s.noise(1.1, 420, .9, { type: 'lowpass' }); for (let i = 0; i < 5; i++) s.noise(.12, 700, .4, { at: .12 + i * .13 }); },
  built: s => chord(s, [523, 659, 784], .08, .3, .2),
  born: s => chord(s, [440, 587], .07, .16, .14),
  stage: s => { chord(s, [392, 523, 659, 784], .14, .6, .24); for (const f of [523, 659, 1046]) s.tone(f, 1.4, .15, { type: 'triangle', at: .6 }); },
  horn: s => { for (const [f, at, d] of [[147, 0, .7], [196, .6, 1.3]]) { s.tone(f, d, .4, { type: 'sawtooth', at, attack: .09, cut: 900 }); s.tone(f * 1.005, d, .3, { type: 'sawtooth', at, attack: .09, cut: 700 }); } },
  bell: s => { for (const at of [0, .55, 1.1]) for (const [m, v, d] of [[1, .3, 1.6], [2.01, .18, 1.1], [2.42, .14, .8], [3.02, .08, .5], [4.6, .05, .3]]) s.tone(490 * m, d, v, { at }); },
  clear: s => { for (const [m, v, d] of [[1, .25, 1.6], [2.01, .15, 1], [2.42, .1, .7]]) s.tone(654 * m, d, v); },
  alarm: s => { s.tone(330, .16, .3, { type: 'square', cut: 1200 }); s.tone(330, .16, .3, { type: 'square', cut: 1200, at: .2 }); },
  won: s => { chord(s, [392, 523, 659, 784, 1046], .16, .8, .26); for (const f of [523, 659, 784, 1046]) s.tone(f, 2.4, .13, { type: 'triangle', at: .9 }); },
  lost: s => chord(s, [392, 349, 311, 233], .32, .9, .28),
  tap: s => s.tone(520, .05, .12, { type: 'triangle', to: 700 }), order: s => { s.tone(430, .06, .14, { type: 'triangle' }); s.tone(640, .08, .14, { type: 'triangle', at: .05 }); },
  no: s => s.tone(190, .16, .22, { type: 'square', to: 140, cut: 900 }),
  bird: (s, r) => { for (let i = 0; i < 3; i++) s.tone(2500 * r + i * 260, .09, .035, { to: 3200 * r, at: i * .13 }); },
  cricket: (s, r) => { for (let i = 0; i < 4; i++) s.tone(4300 * r, .035, .018, { at: i * .055 }); },
};
