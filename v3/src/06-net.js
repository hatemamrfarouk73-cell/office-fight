/* ---------- live room ----------
   Everything travels as presence, which every admitted viewer may send. Each page is
   the judge of its own hits; the longest-present page also runs the clock and the bots. */
const num = (v, lo, hi, d = 0) => typeof v == 'number' && isFinite(v) ? Math.max(lo, Math.min(hi, v)) : d;
const Net = {
  room: null, id: 'me', floor: 1, state: {}, peers: new Map(), last: 0, status: 'solo', cb: () => { }, counts: {},
  async connect(cb) {
    this.cb = cb; let room = null; try { room = self.__public ? await openPublicRoom() : await self.claude?.use?.('room'); } catch (e) { console.warn('room', e); } if (!room) { cb(); return; }
    this.room = room; const lost = () => { this.status = 'solo'; this.room = null; this.peers.clear(); cb(); };
    room.onConnection(c => { this.status = c ? 'live' : 'wait'; cb(); }, lost); room.onPeers(ch => this.read(ch.peers), lost);
  },
  read(list) {
    const seen = new Set(), counts = {}; this.names = [];
    for (const p of list) {
      if (p.sameTab) { this.id = p.peer; continue; } if (p.kind != 'viewer') continue; const d = p.presence; if (!d || d.v !== 1 || !Array.isArray(d.s)) continue;
      const f = num(d.f, 1, 5, 1) | 0; counts[f] = (counts[f] || 0) + 1; this.names.push(typeof d.n == 'string' ? d.n.slice(0, 18) : 'زميل'); if (f != this.floor || !this.playing) continue; seen.add(p.peer); this.peers.set(p.peer, d);
    }
    for (const k of this.peers.keys()) if (!seen.has(k)) this.peers.delete(k); this.counts = counts; this.cb();
  },
  // whoever was here first keeps the clock, even if a newcomer's own clock is slow
  join(floor) { this.floor = floor; this.playing = true; this.joined = Date.now(); if (this.room) this.read(this.room.peers()); for (const d of this.peers.values()) this.joined = Math.max(this.joined, num(d.j, 0, 9e15) + 1); },
  leave() { this.playing = false; this.peers.clear(); this.room?.presence({ v: null, s: null, t: null, h: null, p: null, c: null, m: null, k: null, z: null, g: null, b: null }).catch(() => { }); },
  send(now, make) { if (!this.room || !this.playing || now - this.last < 1 / 16) return; this.last = now; this.room.presence(make()).catch(() => { }); },
  host() { let best = this.id, j = this.joined; for (const [id, d] of this.peers) { const k = num(d.j, 0, 9e15, 9e15); if (k < j || (k == j && id < best)) { best = id; j = k; } } return best; },
};
