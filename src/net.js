// Links two phones directly. A free public service (PeerJS) introduces them by room code; the match itself goes from phone to phone.
const ABC = 'BCDFGHJKLMNPQRSTVWXZ', PRE = 'keepstone-v1-'; export const VERSION = 1;
export const cleanCode = t => (t || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 5);
export const goodCode = c => c.length === 5 && [...c].every(l => ABC.includes(l));
const newCode = () => Array.from(crypto.getRandomValues(new Uint32Array(5)), n => ABC[n % 20]).join('');
let lib; const load = () => lib ??= new Promise((ok, no) => { const s = document.createElement('script'); s.src = new URL('../lib/peerjs.min.js', import.meta.url).href; s.onload = () => ok(window.Peer); s.onerror = () => { lib = null; no(new Error('load')); }; document.head.append(s); });
const local = location.hostname === 'localhost' && window.keepstoneBroker; // tests bring their own introduction service

export class Link { // on: { code, open, message, lost, back, fail }
  constructor(on) { this.on = on; this.conn = null; this.shut = false; this.token = Math.random().toString(36).slice(2); this.heard = 0; }
  async make(id) { const Peer = await load(); if (this.shut) throw new Error('shut'); return new Peer(id, { debug: 0, ...(local || {}) }); }
  async host() {
    this.role = 'host'; const code = newCode(); let peer; try { peer = this.peer = await this.make(PRE + code); } catch { return this.fail('service'); }
    peer.on('open', () => { this.up = true; this.on.code(code); }); peer.on('disconnected', () => { if (!this.shut) setTimeout(() => !this.shut && !peer.destroyed && peer.disconnected && peer.reconnect(), 1500); });
    peer.on('connection', c => c.on('open', () => c.on('data', m => {
      if (this.conn === c) return this.hear(m); if (m?.hi == null) return;
      if (m.v !== VERSION) { c.send({ deny: 'version' }); return; } if (this.guest && this.guest !== m.hi) { c.send({ deny: 'full' }); return; }
      const again = !!this.guest; this.guest = m.hi; const old = this.conn; this.conn = c; old?.close(); this.watch(c); c.send({ ok: 1 }); again ? this.on.back() : this.on.open();
    })));
    peer.on('error', e => { console.warn('link:', e.type, e.message); if (e.type === 'unavailable-id') { peer.destroy(); if (!this.shut) this.host(); } else if (!this.up) this.fail('service'); });
  }
  async join(code) {
    this.role = 'guest'; let peer; try { peer = this.peer = await this.make(undefined); } catch { return this.fail('service'); }
    this.reach = () => {
      if (this.shut || this.conn?.open) return; const c = peer.connect(PRE + code, { reliable: true }); c.on('open', () => c.send({ hi: this.token, v: VERSION }));
      c.on('data', m => { if (m?.ok) { const again = this.met; this.met = true; this.conn = c; this.watch(c); again ? this.on.back() : this.on.open(); } else if (m?.deny) this.fail(m.deny); else if (this.conn === c) this.hear(m); });
    };
    peer.on('open', () => { this.up = true; this.reach(); this.tries = setInterval(() => { if (!this.shut && !this.conn?.open) { if (peer.disconnected && !peer.destroyed) peer.reconnect(); else this.reach(); } }, 4000); this.limit = setTimeout(() => !this.met && this.fail('reach'), 25000); });
    peer.on('error', e => { console.warn('link:', e.type, e.message); if (e.type === 'peer-unavailable') { if (!this.met) this.fail('code'); } else if (!this.up) this.fail('service'); });
  }
  watch(c) { this.heard = Date.now(); clearInterval(this.beat); this.beat = setInterval(() => { this.send({ p: 1 }); if (Date.now() - this.heard > 6000 && this.conn === c) this.drop(c); }, 1500); c.on('close', () => this.drop(c)); }
  drop(c) { if (this.conn !== c || this.shut) return; this.conn = null; clearInterval(this.beat); try { c.close(); } catch { /* gone already */ } this.on.lost(); }
  hear(m) { this.heard = Date.now(); if (m && !m.p) this.on.message(m); }
  send(m) { if (this.conn?.open) this.conn.send(m); }
  fail(why) { if (this.shut) return; this.close(); this.on.fail(why); }
  close() { this.shut = true; clearInterval(this.beat); clearInterval(this.tries); clearTimeout(this.limit); setTimeout(() => this.peer?.destroy(), 300); }
}
