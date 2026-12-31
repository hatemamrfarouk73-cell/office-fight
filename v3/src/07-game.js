/* ---------- rules, projectiles, bots ---------- */
const COLORS = ['#e4572e', '#2f8f83', '#d8a020', '#4a7fd0', '#b0488f', '#6f9a3a', '#c06a3a', '#6a6fd0'];
const ents = new Map(), shots = [], events = { t: [], h: [], p: [], c: [], m: [], k: [], z: [] }, seen = new Map(); let seq = 1;
const G = { r: 0, ph: 'w', u: 0, w: {}, win: null, L: 1, tm: null, tw: [0, 0] }, opt = { teams: 0, name: '', dept: 0, av: null, floor: 1, bots: 4, lives: 1 };
const PLAY = 150, GOAL = 5; let me = null, scene, spectate = null, lastHost = null, hostSince = 0;
const r2 = v => Math.round(v * 100) / 100, hash = s => { let h = 0; for (const c of s) h = Math.imul(h, 31) + c.charCodeAt(0) | 0; return Math.abs(h); };
const isHost = () => Net.host() === Net.id;
const inRound = e => e.active === G.r, alive = e => e.alive && inRound(e);
const height = e => e.crouch ? 1.12 : 1.76;
function ent(id, kind) {
  let e = ents.get(id); if (e) return e;
  e = { id, kind, x: 0, z: 0, yaw: 0, pitch: 0, vx: 0, vz: 0, crouch: false, alive: true, lives: 1, active: -1, charge: 0, held: 0, name: '', char: 0, color: COLORS[hash(id) % COLORS.length], safe: 0 };
  e.person = new Person(scene); ents.set(id, e); return e;
}
function drop(id) { const e = ents.get(id); if (!e) return; e.person.dispose(); ents.delete(id); if (spectate === e) spectate = null; }
function setName(e, n, dept) { if (e.nm === n && e.own === dept) return; e.nm = n; e.own = dept; label(e); }

/* throwing */
const pull = (it, sp) => 9.8 * (1 - it.glide * Math.min(1, sp * sp / 120)); // gravity left after glide
function flight(it, v, pitch, d) { // height and time when the object has covered d metres, by the same steps the game uses
  let x = 0, y = 0, vx = v * Math.cos(pitch), vy = v * Math.sin(pitch), t = 0; const h = 1 / 120;
  while (x < d && t < 2.5) { const sp = Math.hypot(vx, vy), f = 1 - it.k * sp * h; vy = (vy - pull(it, sp) * h) * f; vx *= f; x += vx * h; y += vy * h; t += h; } return x < d ? { y: -99, t } : { y, t };
}
let airTime = 0;
function aimVelocity(o, tgt, v, it) { // the lowest arc that passes through the target
  const dx = tgt.x - o.x, dz = tgt.z - o.z, d = Math.max(.3, Math.hypot(dx, dz)), dy = tgt.y - o.y; let lo = Math.atan2(dy, d) - .02, hi = Math.min(1, lo + .6), f;
  for (let i = 0; i < 11; i++) { const m = (lo + hi) / 2; f = flight(it, v, m, d); if (f.y < dy) lo = m; else hi = m; } airTime = f.t; const vh = v * Math.cos(hi);
  return new THREE.Vector3(dx / d * vh, v * Math.sin(hi), dz / d * vh);
}
const handPos = (e, out = new THREE.Vector3()) => { const c = Math.cos(e.yaw), s = Math.sin(e.yaw); out.set(e.x + c * .24 - s * .28, e.crouch ? 1.2 : 1.72, e.z - s * .24 - c * .28); const chest = { x: e.x, y: out.y, z: e.z }, t = segHit(chest, out); if (t < 1) { out.x = e.x + (out.x - e.x) * t * .6; out.z = e.z + (out.z - e.z) * t * .6; } return out; };
function launch(e, item, o, v, own) {
  const it = ITEMS[item], m = new THREE.Mesh(it.geo, it.mat); m.castShadow = quality == 'high'; scene.add(m); for (const q of [o, v]) q.set(r2(q.x), r2(q.y), r2(q.z)); m.position.copy(o);
  m.rotation.order = 'YXZ'; m.rotation.set(it.flat ? .12 : 0, Math.atan2(-v.x, -v.z), it.flat ? .2 : 0);
  shots.push({ item, owner: e ? e.id : '?', p: o.clone(), v: v.clone(), av: it.flat ? new THREE.Vector3(0, it.spin, 0) : new THREE.Vector3(-it.spin, it.wob ? it.spin * .6 : 0, it.wob ? it.spin * .4 : 0), age: 0, live: true, m, hits: 0, warn: false, seed: Math.abs(v.x * 13.7 + v.z * 7.1) % 6.28, drip: 0 });
  if (e) { e.person.throwAnim(it.style); } Snd.whoosh(o, it.mass);
  if (own) { events.t.push([seq++, item, e.kind == 'me' ? '' : e.id, r2(o.x), r2(o.y), r2(o.z), r2(v.x), r2(v.y), r2(v.z)]); if (events.t.length > 8) events.t.shift(); }
}
const tmp = new THREE.Vector3();
function stepShots(dt) {
  for (let i = shots.length - 1; i >= 0; i--) {
    const s = shots[i], it = ITEMS[s.item]; s.age += dt; const n = Math.max(1, Math.ceil(dt * 120)), h = dt / n;
    for (let k = 0; k < n && !s.rest; k++) {
      const sp = s.v.length(); s.v.y -= pull(it, sp) * h; s.v.multiplyScalar(1 - it.k * sp * h); s.p.addScaledVector(s.v, h);
      if (it.wob && !s.hits) { const w = Math.cos(s.age * 11 + k * h * 11 + s.seed) * it.wob * h / Math.max(sp, 3) * .09 * 11; s.p.x += -s.v.z * w; s.p.z += s.v.x * w; }
      const r = it.big ? .24 : Math.min(it.r, .085), floorY = it.big ? .3 : it.lift * .9 + .005;
      if (s.p.y < floorY) { s.p.y = floorY; const vy = -s.v.y; if (vy > 1) Snd.land(it.snd, s.p, vy / 7); s.live = false; if (it.brk && vy > 1) { smash(s); break; } if (it.pages && !s.hits) FX.burst(s.p, 4, 9); s.v.y = vy > .9 ? vy * it.bounce : 0; const sl = vy > .9 ? it.slide : Math.pow(it.slide, h * 14); s.v.x *= sl; s.v.z *= sl; s.av.multiplyScalar(.6); s.hits++; if (s.v.length() < .35) { s.rest = true; } }
      if (s.p.y > CEIL - r) { s.p.y = CEIL - r; s.v.y = -Math.abs(s.v.y) * .3; }
      for (const c of near(s.p.x, s.p.z)) {
        if (c.off) continue;
        const qx = Math.max(c.x0, Math.min(s.p.x, c.x1)), qy = Math.max(c.y0, Math.min(s.p.y, c.y1)), qz = Math.max(c.z0, Math.min(s.p.z, c.z1)); tmp.set(s.p.x - qx, s.p.y - qy, s.p.z - qz); let d = tmp.length(); if (d >= r) continue;
        if (d < 1e-5) { const a = [s.p.x - c.x0, c.x1 - s.p.x, s.p.y - c.y0, c.y1 - s.p.y, s.p.z - c.z0, c.z1 - s.p.z]; let j = a.indexOf(Math.min(...a)); { const w = j >> 1, vv = [s.v.x, s.v.y, s.v.z][w]; j = w * 2 + (vv > 0 ? 0 : 1); } /* always back out of the face it came in by */ tmp.set(j == 0 ? -1 : j == 1 ? 1 : 0, j == 2 ? -1 : j == 3 ? 1 : 0, j == 4 ? -1 : j == 5 ? 1 : 0); s.p.addScaledVector(tmp, a[j] + r); } else { tmp.multiplyScalar(1 / d); s.p.addScaledVector(tmp, r - d); }
        const vn = s.v.dot(tmp); if (c.br !== undefined && -vn * it.mass > KIND[breaks[c.br].type].need) { breakIt(c.br, mine(ents.get(s.owner) || 0), s.v.x, s.v.z); s.v.multiplyScalar(breaks[c.br].type == 'glass' ? .75 : .45); continue; }
        if (vn < 0) { if (vn < -1.2) { Snd.land(c.tag == 'glass' ? 'glass' : it.snd, s.p, -vn / 10); if (-vn > 6) FX.burst(s.p, s.item, it.pages ? 10 : 4); if (it.brk && vn < -3) { smash(s); break; } } s.v.addScaledVector(tmp, -(1 + it.bounce) * vn); s.v.multiplyScalar(.8); s.av.multiplyScalar(.7); s.hits++; if (s.hits > 1 || s.v.length() < 5) s.live = false; }
      }
      if (s.live && G.ph == 'p') for (const e of ents.values()) {
        if (e.id === s.owner || !alive(e) || e.safe > 0 || !isFinite(e.x + e.z + s.p.x)) continue; const top = height(e), dx = s.p.x - e.x, dz = s.p.z - e.z; if (G.tm && !foes(ents.get(s.owner), e)) continue; if (covers(e, s)) { const it2 = s.item; deflect(s); if (mine(e)) blocked(e, s.owner, it2); break; } if (e.grab > 0) { if (e.kind == 'peer' || e.kind == 'bot' && !isHost()) { if (facing(e, s)) continue; } else if (catches(e, s)) { caught(e, s); break; } } const rr = .3 + it.r * .8; if (dx * dx + dz * dz > rr * rr || s.p.y > top + it.r * .5 || s.p.y < .05) continue;
        s.live = false; if (s.aim) { s.aim = null; if (e.kind == 'peer') claims.push({ id: e.id, t: .8, text: 'فلت منها' }); } const imp = s.v.clone(); s.v.multiplyScalar(-it.bounce * .8); s.v.y += .6 + it.bounce * 3; hitSound(e, ents.get(s.owner), s.item, s.p); FX.burst(s.p, s.item, it.pages ? 26 : 5 + it.mass * 12 | 0); if (it.brk) smash(s);
        if (e.kind == 'me' || (e.kind == 'bot' && isHost())) takeHit(e, s.owner, s.item, imp); else e.person.flinch = .4 + it.mass * .6; break;
      }
    }
    if (s.aim) { const a = ents.get(s.aim); if (a) s.nm = Math.min(s.nm ?? 9, Math.hypot(a.x - s.p.x, a.z - s.p.z, Math.max(0, s.p.y - height(a)))); if (!s.live || s.gone) { s.aim = null; missed(s.p, (s.nm ?? 9) < .75 ? 'قريبة جدًا!' : 'ماجاتش'); } }
    if (s.gone) { scene.remove(s.m); shots.splice(i, 1); continue; }
    if (it.brk && s.live && s.age > .05 && (s.drip -= dt) < 0) { s.drip = .035; FX.drop(s.p, s.v); }
    if (it.pages && s.live && (s.drip -= dt) < 0) { s.drip = .13; if (s.age > .1) FX.burst(s.p, 0, 1); }
    s.m.position.copy(s.p); if (!s.rest) { s.m.rotation.x += s.av.x * dt; s.m.rotation.y += s.av.y * dt; s.m.rotation.z += s.av.z * dt; if (!s.live && s.p.y < (it.big ? .5 : .2)) { const k = Math.min(1, dt * 10); s.m.rotation.x += (Math.round(s.m.rotation.x / Math.PI) * Math.PI - s.m.rotation.x) * k; s.m.rotation.z += ((it.big ? (Math.floor(s.m.rotation.z / Math.PI) + .5) * Math.PI : Math.round(s.m.rotation.z / Math.PI) * Math.PI) - s.m.rotation.z) * k; } }
    if (s.age > 9) { s.m.scale.multiplyScalar(1 - Math.min(.9, dt * 6)); if (s.age > 9.7) { scene.remove(s.m); shots.splice(i, 1); } }
  }
}
function smash(s) { s.gone = true; s.live = false; s.rest = true; Snd.land('glass', s.p, 1.4); FX.burst(s.p, 11, 14); FX.burst(s.p, 2, 12); FX.stain(s.p); }
function takeHit(e, by, item, imp, close = 0) {
  const M = close > 1 ? MOVES[close - 1] : null, dmg = M ? M.dmg : ITEMS[item].dmg || 1, down = M ? M.down : ITEMS[item].down; e.lives = Math.max(0, e.lives - dmg); e.safe = down ? 1.9 : M && M.dmg < 1 ? .22 : close == 4 ? .3 : close ? .6 : .9; if (e.lives <= 0) e.alive = false; events.h.push([seq++, e.kind == 'me' ? '' : e.id, by === Net.id ? '' : by, item, close, e.alive ? 0 : 1, G.r]); if (events.h.length > 6) events.h.shift(); spilled(e); if (e === me) stat.taken += dmg; e.dieT = 0;
  const m = ITEMS[item].mass, l = Math.hypot(imp.x, imp.z) || 1; pushed(e, imp.x / l, imp.z / l, M ? M.push : .25 + m * .8, down ? .3 : .18); if (down && e.alive) { e.down = 1.15; e.stun = 1.5; e.charge = 0; } const fw = -Math.sin(e.yaw) * imp.x - Math.cos(e.yaw) * imp.z; e.person.fallDir = fw > 0 ? -1 : 1; showHit(e, ents.get(by), item, close, !e.alive);
}
// heard once per hit, whether this page saw the contact or only learned of it from the other player's page
function hitSound(e, by, item, p) { const t = performance.now(); if (e.heard && t - e.heard < 600) return; e.heard = t; Snd.hit(p || { x: e.x, z: e.z }, item, { f: e.av ? e.av[0] === 1 : CHARS[e.char]?.g == 'f', k: hash(e.id) }, e.kind == 'me' || by?.kind == 'me'); }
function showHit(e, by, item, close = 0, dead = false) {
  if (!e) return; if (close == 1 && by?.kind == 'me') usedUp(item); /* what you hit them with stays behind */ const M = close > 1 ? MOVES[close - 1] : null, mass = M ? .25 + M.dmg * .4 : ITEMS[item].mass, dmg = M ? M.dmg : ITEMS[item].dmg || 1, near2 = e.kind == 'me' || by?.kind == 'me'; if (M) Snd.blow(e, close - 1, { f: e.av ? e.av[0] === 1 : CHARS[e.char]?.g == 'f', k: hash(e.id) }, near2); else hitSound(e, by, item); e.person.flinch = .55 + Math.min(1, mass) * .45; e.person.hs = close == 4 ? 1 : close == 2 ? -.6 : Math.random() < .5 ? .5 : -.5; e.person.flash = .13; if (dead) registerKill(by, e, item, close); else UI.feed(by, e, item, false, close); if (by?.kind == 'me' && e !== by) stat.dealt += dmg; const at = { x: e.x + (by ? (by.x - e.x) * .2 / Math.max(.3, Math.hypot(by.x - e.x, by.z - e.z)) : 0), y: close == 5 ? 1.05 : e.crouch ? .9 : 1.45, z: e.z + (by ? (by.z - e.z) * .2 / Math.max(.3, Math.hypot(by.x - e.x, by.z - e.z)) : 0) }; FX.star(at, .5 + dmg * .28); if (near2) { UI.pop({ x: e.x, y: 1.95, z: e.z }, dead ? 'برّه!' : '-' + hpFor(dmg), e.kind == 'me' ? 'ouch' : 'hit'); hold = .055 + dmg * .02; } if (by?.kind == 'me') settled(e.id); if (e.kind == 'me') { UI.hurt(by, item, M); shake = .18 + Math.min(1.2, mass) * .4; buzz(60 + mass * 160); if (dead) Snd.lose(.35); if (dead) document.body.classList.add('out'); } else if (by && by.kind == 'me') { UI.scored(e, dead); buzz(25 + mass * 45); } UI.dirty = true;
}

/* pick-ups */
let spotMesh = [];
function buildSpots() { let n = 0; for (const s of spots) if (s.item == 4 && n++ % 2 == 0) { s.y += ITEMS[9].lift - ITEMS[4].lift; s.item = 9; } // every other folder makes way for a tea tray
  ITEMS.forEach((it, i) => { const l = spots.filter(s => s.item === i); const m = new THREE.InstancedMesh(it.geo, it.mat, Math.max(1, l.length)); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.count = l.length; l.forEach((s, k) => { s.k = k; place(m, s); }); spotMesh[i] = m; scene.add(m); }); }
const _m = new THREE.Matrix4(), _e = new THREE.Euler(), _s = new THREE.Vector3();
function place(m, s) { _m.compose(tmp.set(s.x, s.y, s.z), _q.setFromEuler(_e.set(0, s.rot, 0)), _s.setScalar(s.back > 0 ? 0.0001 : 1)); m.setMatrixAt(s.k, _m); m.instanceMatrix.needsUpdate = true; }
function takeSpot(i, own) { const s = spots[i]; if (!s || s.back > 0) return false; s.back = ITEMS[s.item].big ? 26 : 13; if (s.col) { s.col.off = true; shadowJob = Math.max(shadowJob, 2); } place(spotMesh[s.item], s); if (own) { events.p.push([seq++, i]); if (events.p.length > 6) events.p.shift(); } return true; }
function stepSpots(dt) { for (const s of spots) if (s.back > 0 && (s.back -= dt) <= 0) { if (s.col) { s.col.off = false; shadowJob = Math.max(shadowJob, 2); } place(spotMesh[s.item], s); } }

/* flying scraps */
const FX = {
  n: 0, l: [], init() { this.m = new THREE.InstancedMesh(new THREE.PlaneGeometry(.05, .07), new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: .9 }), 320); this.m.frustumCulled = false; for (let i = 0; i < 320; i++) { this.l.push({ t: 9, p: new THREE.Vector3(0, -5, 0), v: new THREE.Vector3(), a: new THREE.Euler(), s: 1 }); this.m.setColorAt(i, new THREE.Color('#fff')); } scene.add(this.m); },
  burst(p, item, n) { const c = new THREE.Color(['#f4f2ea', '#b3202a', '#8a3a12', '#3a3e45', '#f3f0e6', '#eceef0', '#2a2d33', '#e6cf9a', '#2a2d33', '#cdd2d6', '#f1efe8', '#dff0ee', '#8fc4e6', '#3f7a3a'][item]); for (let i = 0; i < n; i++) { const k = this.n++ % 320, q = this.l[k]; q.t = 0; q.p.copy(p); q.v.set((Math.random() - .5) * 4.4, Math.random() * 3.2, (Math.random() - .5) * 4.4); q.a.set(Math.random() * 6, Math.random() * 6, 0); q.s = item == 4 || item == 0 ? .8 + Math.random() : .25 + Math.random() * .3; this.m.setColorAt(k, i % 3 == 0 && item == 4 ? new THREE.Color('#15396e') : c); } this.m.instanceColor.needsUpdate = true; },
  shatter(b, n, item) { const p = new THREE.Vector3(); for (let i = 0; i < n; i++) { const k = this.n % 320; p.set(b.x0 + Math.random() * (b.x1 - b.x0), b.y0 + Math.random() * (b.y1 - b.y0), b.z0 + Math.random() * (b.z1 - b.z0)); this.burst(p, item, 1); const q = this.l[k]; q.s = .5 + Math.random() * 1.5; q.v.multiplyScalar(.6); q.t = -1.5; } },
  stars: [], star(p, s) { // a bright burst exactly where it landed
    if (!this.sm) this.sm = tex(canvas(128, 128, g => { g.translate(64, 64); for (const [r, c] of [[62, '#ff5a2a'], [48, '#ffd23d'], [30, '#fff']]) { g.fillStyle = c; g.beginPath(); for (let i = 0; i < 18; i++) { const a = i * Math.PI / 9, q = i % 2 ? r * .45 : r * (i % 4 ? .8 : 1); g.lineTo(Math.cos(a) * q, Math.sin(a) * q); } g.fill(); } }), { repeat: false });
    let o = this.stars.find(o => o.t <= 0); if (!o) { if (this.stars.length > 7) return; o = { m: new THREE.Sprite(new THREE.SpriteMaterial({ map: this.sm, depthTest: false, depthWrite: false, transparent: true, toneMapped: false })) }; o.m.renderOrder = 8; o.m.userData.noAO = true; scene.add(o.m); this.stars.push(o); } o.t = .2; o.s = s; o.m.position.copy(p); o.m.material.rotation = Math.random() * 3; o.m.visible = true;
  },
  drop(p, v) { const k = this.n++ % 320, q = this.l[k]; q.t = 1.6; q.p.copy(p); q.v.copy(v).multiplyScalar(.45); q.v.y += .4; q.s = .16 + Math.random() * .14; this.m.setColorAt(k, new THREE.Color('#7a2a08')); this.m.instanceColor.needsUpdate = true; },
  stains: [], stain(p) { if (!this.sg) { this.sg = new THREE.CircleGeometry(.24, 20); const a = this.sg.attributes.position; for (let i = 1; i < a.count - 1; i++) { const k = .65 + Math.abs(Math.sin(i * 2.7)) * .5; a.setXY(i, a.getX(i) * k, a.getY(i) * k); } } let m = this.stains.length > 5 ? this.stains.shift() : null; if (!m) { m = new THREE.Mesh(this.sg, new THREE.MeshStandardMaterial({ color: '#4a1c08', roughness: .12, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })); m.rotation.x = -Math.PI / 2; m.userData.noAO = true; scene.add(m); } m.position.set(p.x, .012, p.z); m.rotation.z = Math.random() * 6; m.t = 9; this.stains.push(m); },
  step(dt) { for (const o of this.stars) if (o.m.visible) { o.t -= dt; o.m.visible = o.t > 0; const k = 1 - o.t / .2; o.m.scale.setScalar(o.s * (.55 + .7 * Math.sqrt(Math.max(0, k)))); o.m.material.opacity = Math.min(1, o.t * 12); } for (const m of this.stains) { m.t -= dt; m.material.opacity = Math.max(0, Math.min(.7, m.t * .35)); m.visible = m.t > 0; } this.l.forEach((q, i) => { if (q.t < 3) { q.t += dt; q.v.y -= (q.s > .7 ? 4 : 9.8) * dt; q.v.multiplyScalar(1 - (q.s > .7 ? 2.4 : .6) * dt); q.p.addScaledVector(q.v, dt); if (q.p.y < .012) { q.p.y = .012; q.v.set(0, 0, 0); q.a.x = Math.PI / 2; } else { q.a.x += dt * 7; q.a.y += dt * 5; } } const s = q.t < 2.4 ? q.s : q.t < 3 ? q.s * (3 - q.t) / .6 : 0.0001; _m.compose(q.p, _q.setFromEuler(q.a), _s.setScalar(Math.max(s, .0001))); this.m.setMatrixAt(i, _m); }); this.m.instanceMatrix.needsUpdate = true; },
};

/* rounds: run only by the host page */
function living() { return [...ents.values()].filter(alive); }
function hostTick(dt) {
  syncBots(); const all = [...ents.values()]; G.L = opt.lives; G.u -= dt;
  if (G.ph == 'w') { if (all.length >= 2) begin(); return; }
  if (all.length < 2) { G.ph = 'w'; G.u = 0; return; }
  if (G.ph == 'c' && G.u <= 0) { G.ph = 'p'; G.u = PLAY; }
  else if (G.ph == 'p') { const l = living(); if (G.tm) { const c = [0, 1].map(i => l.filter(e => side(e) === i).length); if (G.u < PLAY - 1.2 && (!c[0] || !c[1] || G.u <= 0)) { G.ph = 'e'; G.u = 6; const p = [0, 1].map(i => l.reduce((n, e) => n + (side(e) === i ? e.lives : 0), 0)), w = p[0] == p[1] ? -1 : p[0] > p[1] ? 0 : 1; /* out of time: whoever took fewer hits */ G.win = w < 0 ? null : 't' + w; if (w >= 0 && ++G.tw[w] >= GOAL) G.u = 9; } } else if (G.u < PLAY - 1.2 && (l.length <= 1 || G.u <= 0)) { G.ph = 'e'; G.u = 6; l.sort((a, b) => b.lives - a.lives); G.win = l.length && l[0].lives > (l[1]?.lives || 0) ? l[0].id : null; if (G.win) { G.w[G.win] = (G.w[G.win] || 0) + 1; if (G.w[G.win] >= GOAL) G.u = 9; } } }
  else if (G.ph == 'e' && G.u <= 0) { if (Object.values(G.w).some(v => v >= GOAL)) G.w = {}; if (G.tw.some(v => v >= GOAL)) G.tw = [0, 0]; for (const k in G.w) if (!ents.has(k)) delete G.w[k]; begin(); }
}
function begin() { G.r++; G.ph = 'c'; G.u = 4; G.win = null; drawSides(); for (const e of ents.values()) { label(e); if (e.kind == 'bot') respawn(e); } }
function respawn(e) {
  const ids = [...ents.keys()].sort(), i = Math.max(0, ids.indexOf(e.id)), t = side(e), half = spawns.filter(q => (q[0] < 0 ? 0 : 1) === t), mates = ids.filter(k => side(ents.get(k)) === t).indexOf(e.id), s = t < 0 ? spawns[(i * 5 + G.r * 3) % spawns.length] : half[(mates + G.r) % half.length]; e.grab = e.counter = e.stun = e.guardT = 0; e.guard = false; e.down = 0; e.ghost = false; e.y = e.vy = e.dieT = e.drink = e.dcd = e.slow = e.imm = e.immP = 0; e.thirst = null; e.gth = 0; e.push = null; e.wreck = []; e.inc = []; if (e === me) me.gp = {}; e.x = s[0]; e.z = s[1]; pushOut(e, .32); e.yaw = Math.atan2(e.x, e.z); e.vx = e.vz = 0; e.alive = true; e.lives = G.L; e.active = G.r; e.crouch = false; e.charge = 0; e.held = 0; e.want = -1; e.person.fall = 0; e.path = null; e.goal = null; e.cool = 1 + Math.random() * 1.5; e.safe = 0;
}
let phaseSeen = '';
function onPhase() { // every page, whenever the round or phase changes
  const k = G.r + G.ph; if (k === phaseSeen) return; phaseSeen = k; UI.dirty = true;
  if (G.ph == 'c') { mendAll(); freshMatch(); } if (G.ph == 'c' && me) { me.late = false; claims.length = 0; combo = 0; respawn(me); me.pitch = 0; inv.length = 0; sel = 0; spectate = null; document.body.classList.remove('out'); for (const s of spots) if (s.back > 0) { s.back = 0; if (s.col) s.col.off = false; place(spotMesh[s.item], s); } UI.inv(); }
  if (G.ph == 'e') { const w = G.win ? winner() : null; UI.end(w); if (me) self.__count?.('rounds'); if (me && G.win && won(me)) Snd.win(); }
  else UI.end(undefined);
}

/* bots */
const BN = 5; let nav = null; const NX = 88, NZ = 60;
function buildNav() { nav = new Uint8Array(NX * NZ); for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const p = { x: -W2 + (i + .5) * .5, z: -D2 + (j + .5) * .5 }, q = { ...p }; pushOut(q, .3); nav[j * NX + i] = Math.hypot(p.x - q.x, p.z - q.z) < .12 ? 1 : 0; } }
const cellOf = p => Math.max(0, Math.min(NZ - 1, Math.floor((p.z + D2) * 2))) * NX + Math.max(0, Math.min(NX - 1, Math.floor((p.x + W2) * 2)));
function openCell(c) { if (nav[c]) return c; for (let r = 1; r < 6; r++) for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) { const k = c + a * NX + b; if (nav[k]) return k; } return c; }
const from = new Int32Array(NX * NZ);
function findPath(a, b) {
  const s = openCell(cellOf(b)), g = openCell(cellOf(a)); from.fill(-1); from[s] = s; const q = [s];
  for (let h = 0; h < q.length; h++) { const c = q[h]; if (c === g) break; const x = c % NX; for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) { if (x + dx < 0 || x + dx >= NX) continue; const n = c + dx + dz * NX; if (n < 0 || n >= NX * NZ || !nav[n] || from[n] >= 0) continue; if (dx && dz && (!nav[c + dx] || !nav[c + dz * NX])) continue; from[n] = c; q.push(n); } }
  if (from[g] < 0) return null; const out = []; for (let c = g, i = 0; i < 400; i++) { out.push({ x: -W2 + (c % NX + .5) * .5, z: -D2 + ((c / NX | 0) + .5) * .5 }); if (c === s) break; c = from[c]; } return out;
}
function syncBots() {
  const want = Math.min(BN, opt.bots), free = CHARS.map((_, i) => i);
  for (let i = 0; i < BN; i++) { const id = 'b' + i; if (i < want) { if (!ents.has(id)) { const e = ent(id, 'bot'); e.char = free[i % free.length]; setName(e, CHARS[e.char].ar); e.active = -1; const s = spawns[(i * 5 + 2) % spawns.length]; e.x = s[0]; e.z = s[1]; e.skill = .75 + (i * .37 % 1) * .5; e.cool = 2; } } else drop(id); }
}
const eye = (e, h = 1.5) => ({ x: e.x, y: e.crouch ? Math.min(h, .95) : h, z: e.z });
const sees = (a, b) => segHit(eye(a, 1.6), eye(b, 1.45)) >= .999;
function botTick(e, dt) {
  if (!e.skill) e.skill = 1; e.grab = Math.max(0, (e.grab || 0) - dt); e.counter = Math.max(0, (e.counter || 0) - dt); e.guardT = Math.max(0, (e.guardT || 0) - dt); e.guard = e.guardT > 0 && alive(e); e.mcd = (e.mcd ?? 1) - dt; e.stun = Math.max(0, (e.stun || 0) - dt); stepSwings(e, dt); if (G.ph != 'p') e.cool = 1.8 + (e.skill * 7 % 1) * 1.8; e.cool = (e.cool ?? 2) - dt; e.think = (e.think || 0) - dt; e.dash = Math.max(0, (e.dash || 0) - dt); e.duck = Math.max(0, (e.duck || 0) - dt); e.safe -= dt; stepDeath(e, dt); stepDrink(e, dt);
  if (e.ghost) { e.charge = 0; return botGhost(e, dt); } if (!alive(e)) { e.vx = e.vz = 0; e.charge = 0; return; }
  if (e.drink > 0 && !e.push) { e.vx = e.vz = 0; return; }
  if (e.think <= 0) {
    e.think = .35 + Math.random() * .3; let best = null, bd = 1e9; for (const o of ents.values()) { if (o === e || !alive(o) || !foes(e, o)) continue; const d = Math.hypot(o.x - e.x, o.z - e.z) * (sees(e, o) ? 1 : 1.8) * (o.id === e.tid ? .8 : 1); if (d < bd) { bd = d; best = o; } } e.tid = best?.id; e.see = best ? sees(e, best) : false;
    if (e.thirst && (!e.thirst.b.on || e.dcd > 0 || e.lives > G.L * .6 || !e.path)) { e.thirst = null; e.goal = null; e.path = null; }
    if (!e.thirst && e.lives <= G.L * .5 && !(e.dcd > 0) && Math.random() < .3) { const t = tapNear(e, 16), p = t && findPath(e, t); if (p) { e.thirst = t; e.path = p; e.pi = 0; e.goal = t; } } // hurt: a glass of water first
    if (e.thirst) { if (Math.hypot(e.thirst.x - e.x, e.thirst.z - e.z) < 1.3 && G.ph == 'p') sip(e); else if (e.pi >= e.path.length) { e.thirst = null; e.goal = null; e.dcd = 4; } }
    else if (!e.held) { // nothing to throw: go and fetch something, like everybody else
      if (!e.goal || !(spots[e.want]?.back <= 0) || !e.path || e.pi >= e.path.length) { const l = spots.map((s, i) => [s.back > 0 ? 1e9 : Math.hypot(s.x - e.x, s.z - e.z) + (ITEMS[s.item].big && Math.random() > .12 ? 50 : 0), i]).sort((a, b) => a[0] - b[0]); e.want = l[Math.random() * 6 | 0][1]; e.goal = spots[e.want]; e.path = findPath(e, e.goal); e.pi = 0; }
    } else if (best && (!e.goal || e.want >= 0 && (e.want = -1) || Math.hypot(e.goal.x - e.x, e.goal.z - e.z) < .8 || Math.random() < .16)) { const a = Math.random() * 6.28, r = 4 + Math.random() * 5; e.goal = { x: Math.max(-21, Math.min(21, best.x + Math.cos(a) * r)), z: Math.max(-14, Math.min(14, best.z + Math.sin(a) * r)) }; e.path = findPath(e, e.goal); e.pi = 0; }
  }
  if (e.stun > 0) { e.charge = 0; e.crouch = false; if (!stepPush(e, dt)) e.vx = e.vz = 0; e.x += e.vx * dt; e.z += e.vz * dt; pushOut(e); return; }
  // dodge what is about to land
  if (e.dash <= 0) for (const s of shots) { if (!s.live || s.owner === e.id || s.seenBy === e.id || !foes(ents.get(s.owner), e)) continue; const dx = e.x - s.p.x, dz = e.z - s.p.z, v2 = s.v.x ** 2 + s.v.z ** 2, t = (dx * s.v.x + dz * s.v.z) / Math.max(v2, 1); if (t < 0 || t > .5) continue; const mx = dx - s.v.x * t, mz = dz - s.v.z * t; if (Math.hypot(mx, mz) > .75) continue; s.seenBy = e.id; if (ITEMS[e.held]?.guard && Math.random() < .7) { e.guardT = .75; e.charge = 0; } else if (Math.random() < .09 * e.skill && facing(e, s)) { e.grab = t + .15; e.charge = 0; } else if (Math.random() < .42 * e.skill) { if (Math.random() < .35) e.duck = .7; else { const l = Math.hypot(s.v.x, s.v.z), k = mx * -s.v.z + mz * s.v.x > 0 ? 1 : -1; e.dash = .9; e.dx = -s.v.z / l * k; e.dz = s.v.x / l * k; } } }
  if (!e.held && G.ph == 'p') { const i = spots.findIndex((s, i) => s.back <= 0 && (!ITEMS[s.item].big || i === e.want) && Math.hypot(s.x - e.x, s.z - e.z) < 1.2); if (i >= 0 && takeSpot(i, true)) { e.held = spots[i].item; e.gp = undefined; e.goal = null; e.cool = Math.max(e.cool, .6 + Math.random() * .6); } }
  let wx = 0, wz = 0; if (e.path && e.pi < e.path.length) { const p = e.path[e.pi]; const dx = p.x - e.x, dz = p.z - e.z, d = Math.hypot(dx, dz); if (d < .4) e.pi++; else { wx = dx / d; wz = dz / d; } }
  const tgt = ents.get(e.tid); let sp = e.see ? 2.3 : 3.5; if (e.charge > 0) sp = 1.3; if (e.duck > 0) sp = .8; if (e.guard) sp = 1.4; if (e.dash > .62) { wx = e.dx; wz = e.dz; sp = 8; } if (e.slow > 0) sp *= .45;
  const k = Math.min(1, dt * 9); e.vx += (wx * sp - e.vx) * k; e.vz += (wz * sp - e.vz) * k; stepPush(e, dt); e.crouch = e.duck > 0; const ox = e.x, oz = e.z; e.x += e.vx * dt; e.z += e.vz * dt; pushOut(e); e.stuck = Math.hypot(e.x - ox, e.z - oz) < sp * dt * .25 && (wx || wz) ? (e.stuck || 0) + dt : 0; if (e.stuck > .7) { e.goal = null; e.path = null; e.stuck = 0; }
  let yaw = e.yaw; if (tgt && e.see) yaw = Math.atan2(-(tgt.x - e.x), -(tgt.z - e.z)); else if (wx || wz) yaw = Math.atan2(-wx, -wz); let dy = ((yaw - e.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI; e.yaw += dy * Math.min(1, dt * 7); e.pitch = 0;
  if (G.ph == 'p' && e.mcd <= 0 && !e.guard) { // hand to hand: short flurries, then a breather
    const v = inReach(e, e.held ? 1.5 : 3.2), d = v ? Math.hypot(v.x - e.x, v.z - e.z) : 9;
    if (v && e.held) { swing(e, v); e.mcd = 1.6 + Math.random() * 1.6; }
    else if (v && d < 2) { const n = e.combo = (e.combo || 0) + 1; swing(e, v, d > 1.5 ? 4 : Math.min(4, n)); if (d > 1.5 || n > 3 || Math.random() < .4) { e.combo = 0; e.mcd = 1.3 + Math.random() * 1.6; } else e.mcd += .16; }
    else if (v && Math.random() < .12) { swing(e, v, 5); e.mcd = 2.5; } else e.mcd = .3;
  }
  if (G.ph == 'p' && e.held && tgt && alive(tgt) && e.see && e.cool <= 0 && !e.guard) { e.charge = Math.min(1, e.charge + dt / (e.counter > 0 ? .25 : .6)); if (e.charge >= .95 && Math.abs(dy) < .25) { const it = ITEMS[e.held], o = handPos(e), d = Math.hypot(tgt.x - e.x, tgt.z - e.z), v = it.v * .95, t = d / (v * Math.max(.45, 1 - it.k * d * .5)), err = (.22 + d * .045) / e.skill, lead = .35 + Math.random() * .65; const aim = { x: tgt.x + tgt.vx * t * lead + (Math.random() - .5) * err * 2.4, y: (tgt.crouch ? .8 : 1.25) + (Math.random() - .5) * err, z: tgt.z + tgt.vz * t * lead + (Math.random() - .5) * err * 2.4 }; launch(e, e.held, o, aimVelocity(o, aim, v, it), true); e.charge = 0; e.cool = (1.5 + Math.random() * 1.7) / e.skill; e.held = 0; } } else e.charge = Math.max(0, e.charge - dt * 3);
}

/* what we publish, and what we take in */
function makeState() {
  const s = { v: 1, f: Net.floor, n: opt.name.slice(0, 18), a: opt.av, d: opt.dept, j: Net.joined, s: [r2(me.x), r2(me.z), r2(me.yaw % 6.2832), r2(me.pitch), (me.alive ? 1 : 0) | (me.crouch ? 2 : 0) | (me.grab > 0 ? 4 : 0) | (me.guard ? 8 : 0) | (me.down > 0 ? 16 : 0) | (me.drink > 0 ? 32 : 0) | (me.ghost ? 64 : 0) | (me.armed > 0 ? 128 : 0), me.lives, me.active, r2(me.charge), me.held, r2(me.vx), r2(me.vz), 0, r2(me.y || 0)], t: events.t, h: events.h, p: events.p, c: events.c, m: events.m, k: events.k, z: events.z, g: null, b: null };
  if (isHost()) { s.g = { r: G.r, ph: G.ph, u: Math.round(G.u * 10) / 10, w: G.w, win: G.win === Net.id ? '' : G.win, L: G.L, tm: G.tm, tw: G.tw, hw: 1, kl: kills, bk: breaks.flatMap((b, i) => b.on ? [] : [i]) }; s.b = [...ents.values()].filter(e => e.kind == 'bot').map(e => [e.id, r2(e.x), r2(e.z), r2(e.yaw % 6.2832), 0, (e.alive ? 1 : 0) | (e.crouch ? 2 : 0) | (e.grab > 0 ? 4 : 0) | (e.guard ? 8 : 0) | (e.down > 0 ? 16 : 0) | (e.drink > 0 ? 32 : 0) | (e.ghost ? 64 : 0), e.lives, e.active, r2(e.charge), e.held, r2(e.vx), r2(e.vz), e.char, r2(e.y || 0)]); }
  return s;
}
function takeS(e, a) { e.lag = 0; e.tx = num(a[0], -W2, W2); e.tz = num(a[1], -D2, D2); e.tyaw = num(a[2], -7, 7); e.tpitch = num(a[3], -1.5, 1.5); const f = num(a[4], 0, 255) | 0, was = e.alive; e.alive = !!(f & 1); e.crouch = !!(f & 2); e.grab = f & 4 ? .3 : 0; e.guard = !!(f & 8); e.down = f & 16 ? .3 : 0; e.drink = f & 32 ? .5 : 0; e.ghost = !e.alive && !!(f & 64); e.armed = f & 128 ? .3 : 0; e.ty = num(a[12], 0, GHOST_TOP); e.lives = num(a[5], 0, 9); e.active = num(a[6], -1, 1e9, -1) | 0; e.charge = num(a[7], 0, 1); e.held = num(a[8], -1, ITEMS.length - 1) | 0; e.tvx = num(a[9], -9, 9); e.tvz = num(a[10], -9, 9); if (was !== e.alive) UI.dirty = true; if (e.x === 0 && e.z === 0 || Math.hypot(e.tx - e.x, e.tz - e.z) > 4) { e.x = e.tx; e.z = e.tz; e.yaw = e.tyaw; } }
function readPeers() {
  const hostId = Net.host();
  if (hostId !== lastHost) { lastHost = hostId; hostSince = performance.now(); if (hostId === Net.id) for (const e of ents.values()) if (e.kind == 'bot') { e.goal = null; e.path = null; } }
  for (const [id, d] of Net.peers) {
    const e = ent(id, 'peer'); if (e.src !== d && (!e.av || performance.now() - e.avAt > 3000)) { const a = avClean(d.a); if (e.av?.join() !== a.join()) { e.av = a; e.avAt = performance.now(); } } setName(e, (typeof d.n == 'string' && d.n.trim().slice(0, 18)) || 'زميل', num(d.d, 0, DEPTS.length - 1) | 0); if (e.src !== d) { e.src = d; takeS(e, d.s); }
    const idOf = k => k === '' ? id : k === Net.id ? me?.id : k, first = !seen.has(id); if (first) { seen.set(id, 0); UI.dirty = true; } const mark = seen.get(id); let top = mark;
    const fresh = l => (Array.isArray(l) ? l : []).filter(a => Array.isArray(a) && num(a[0], 0, 1e9) > mark && (top = Math.max(top, a[0]), !first));
    for (const a of fresh(d.t)) { const o = new THREE.Vector3(num(a[3], -W2, W2), num(a[4], 0, CEIL), num(a[5], -D2, D2)), v = new THREE.Vector3(num(a[6], -25, 25), num(a[7], -25, 25), num(a[8], -25, 25)); const w = ents.get(idOf(a[2])); if (w && w.kind != 'me' && shots.length < 60) launch(w, num(a[1], 0, ITEMS.length - 1) | 0, o, v, false); }
    for (const a of fresh(d.h)) { const v = ents.get(idOf(a[1])); if (v && v.kind != 'me') showHit(v, ents.get(idOf(a[2])), num(a[3], 0, ITEMS.length - 1) | 0, num(a[4], 0, MOVES.length) | 0, a[5] === 1 && a[6] === G.r); }
    for (const a of fresh(d.z)) { const w = ents.get(idOf(a[1])), v = ents.get(idOf(a[2])); if (w && w.kind != 'me' && a[5] === G.r) spook(w, v, a[3] === 1 ? 1 : 0, num(a[4], 0, HAUNT.length - 1) | 0); }
    for (const a of fresh(d.k)) if (a[2] === G.r) breakIt(num(a[1], 0, 999) | 0, false);
    for (const a of fresh(d.m)) { const w = ents.get(idOf(a[1])), v = ents.get(idOf(a[2])), it = num(a[3], 0, ITEMS.length - 1) | 0; const mk = num(a[4], 0, MOVES.length - 1) | 0; if (!w || w.kind == 'me' || w === v) continue; w.person.swingAnim(it, mk); Snd.whoosh({ x: w.x, z: w.z }, .4); if (v && mine(v) && (v.inc ||= []).length < 4) v.inc.push({ t: Math.max(.03, MOVES[mk].hit - .05), by: w.id, item: it, k: mk }); }
    for (const a of fresh(d.c)) { const v = ents.get(idOf(a[1])), by = idOf(a[2]), it = num(a[3], 0, ITEMS.length - 1) | 0; if (!v || v.kind == 'me') continue; if (a[4] === 2) { continue; } let b = null, bd = 5; for (const s of shots) if (s.owner === by && s.item === it && s.age < 3) { const q = Math.hypot(s.p.x - v.x, s.p.z - v.z); if (q < bd) { bd = q; b = s; } } if (a[4] === 1) { if (b?.live) deflect(b); showBlock(v, ents.get(by), it); continue; } if (b) b.gone = true; showCatch(v, ents.get(by), it); }
    for (const a of fresh(d.p)) takeSpot(num(a[1], 0, 999) | 0, false); seen.set(id, top);
  }
  for (const e of [...ents.values()]) if (e.kind == 'peer' && !Net.peers.has(e.id)) { UI.note(e.name + ' خرج من المكتب'); seen.delete(e.id); drop(e.id); }
  if (hostId !== Net.id) { const d = Net.peers.get(hostId), g = d?.g; if (g && typeof g == 'object') { G.r = num(g.r, 0, 1e9) | 0; G.ph = ['w', 'c', 'p', 'e'].includes(g.ph) ? g.ph : 'w'; G.u = num(g.u, 0, 200); G.L = num(g.L, 1, 9, 5) | 0; if (Array.isArray(g.bk) && phaseSeen === G.r + G.ph && G.ph != 'c') for (const i of g.bk.slice(0, 300)) if (breaks[i | 0]?.on) breakIt(i | 0, false); readSides(g); const w = {}; if (g.w && typeof g.w == 'object') for (const k of Object.keys(g.w).slice(0, 20)) w[k] = num(g.w[k], 0, 99) | 0; if (JSON.stringify(w) != JSON.stringify(G.w)) { G.w = w; UI.dirty = true; } readKills(g); G.win = g.win === '' ? hostId : typeof g.win == 'string' ? g.win : null; }
    const have = new Set(); for (const a of Array.isArray(d?.b) ? d.b.slice(0, BN) : []) { if (!Array.isArray(a) || !/^b\d$/.test(a[0])) continue; have.add(a[0]); const e = ent(a[0], 'bot'); e.char = num(a[12], 0, CHARS.length - 1) | 0; setName(e, CHARS[e.char].ar); if (e.src !== d) { e.src = d; takeS(e, a.slice(1)); } } if (d) for (const e of [...ents.values()]) if (e.kind == 'bot' && !have.has(e.id)) drop(e.id); }
}
function follow(e, dt) { // smooth a remote body towards its last report
  if (e.tx === undefined) return; e.lag = (e.lag || 0) + dt; if (e.lag < .3) { e.tx += e.tvx * dt; e.tz += e.tvz * dt; } const k = 1 - Math.exp(-dt * 11); e.x += (e.tx - e.x) * k; e.z += (e.tz - e.z) * k; const d = ((e.tyaw - e.yaw + Math.PI * 5) % (Math.PI * 2)) - Math.PI; e.yaw += d * k; e.pitch += (e.tpitch - e.pitch) * k; e.vx += (e.tvx - e.vx) * k; e.vz += (e.tvz - e.vz) * k; e.y = (e.y || 0) + ((e.ghost ? e.ty || 0 : 0) - (e.y || 0)) * k;
}
