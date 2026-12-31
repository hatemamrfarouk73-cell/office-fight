/* ---------- close quarters: swinging at somebody within reach, and shields ----------
   Whoever swings only announces it. The page that owns the target decides a moment later,
   so stepping back, or a raised tray, really does save you. */
const REACH = 1.75, inFront = (e, x, z, c = .35) => { const dx = x - e.x, dz = z - e.z, l = Math.hypot(dx, dz) || 1; return (-Math.sin(e.yaw) * dx - Math.cos(e.yaw) * dz) / l > c; };
const mine = e => e.kind == 'me' || e.kind == 'bot' && isHost(), clear = (a, b) => segHit({ x: a.x, y: 1.25, z: a.z }, { x: b.x, y: 1.25, z: b.z }) >= .999;
function inReach(e, r = REACH, c = .62) { let best = null, bd = r; for (const o of ents.values()) { if (o === e || !alive(o) || !foes(e, o)) continue; const d = Math.hypot(o.x - e.x, o.z - e.z); if (d < bd && inFront(e, o.x, o.z, c) && clear(e, o)) { bd = d; best = o; } } return best; }
const pushed = (e, x, z, m, t = .18) => { e.push = { x: x * m / t, z: z * m / t, t, T: t }; };
// shared by everybody this page moves; returns true while the shove lasts
function stepPush(e, dt) { const q = e.push; if (!q) return false; q.t -= dt; const k = .45 + 1.1 * Math.max(0, q.t) / q.T; e.vx = q.x * k; e.vz = q.z * k; if (q.t <= 0) { e.push = null; e.vx *= .2; e.vz *= .2; } plough(e, e.vx, e.vz); return true; }
function swing(a, v, k = 0) { // v may be missing: a swing at the air, or at the furniture
  const item = k ? 0 : Math.max(0, a.held), M = MOVES[k]; a.person.swingAnim(item, k); a.mcd = M.cd + (k ? 0 : ITEMS[item].mass * .15); a.charge = 0; Snd.whoosh({ x: a.x, z: a.z }, .25 + (k ? k * .12 : ITEMS[item].mass * .5));
  const dx = v ? v.x - a.x : -Math.sin(a.yaw), dz = v ? v.z - a.z : -Math.cos(a.yaw), d = Math.hypot(dx, dz) || 1, go = k == 5 ? Math.max(.8, Math.min(3.3, (v ? d : 3) - .75)) : Math.min(M.lunge, Math.max(0, d - .7)); if (go > .05) pushed(a, dx / d, dz / d, go, k == 5 ? .4 : .14);
  events.m.push([seq++, a.kind == 'me' ? '' : a.id, v ? v.kind == 'me' ? '' : v.id : '-', item, k]); if (events.m.length > 6) events.m.shift();
  if (v) { if (mine(v)) (v.inc ||= []).push({ t: M.hit, by: a.id, item, k }); if (a.kind == 'me') claims.push({ id: v.id, t: M.hit + (v.kind == 'peer' ? .7 : .12), text: 'في الهوا' }); }
  else { const b = breakNear(a); if (b >= 0 && (k || item && ITEMS[item].mass > .3)) (a.wreck ||= []).push({ t: M.hit, i: b }); }
}
function stepSwings(e, dt) {
  if (e.down > 0) e.down -= dt; if (e.wreck?.length) e.wreck = e.wreck.filter(q => { if ((q.t -= dt) > 0) return true; breakIt(q.i, true, -Math.sin(e.yaw), -Math.cos(e.yaw)); return false; });
  if (!e.inc?.length) return; for (const q of e.inc) q.t -= dt; const due = e.inc.filter(q => q.t <= 0); e.inc = e.inc.filter(q => q.t > 0); for (const q of due) landed(e, q);
}
function landed(e, q) {
  const a = ents.get(q.by), M = MOVES[q.k]; if (!a || G.ph != 'p' || !alive(a) || !alive(e) || e.safe > 0 || !foes(a, e)) return; const dx = e.x - a.x, dz = e.z - a.z, d = Math.hypot(dx, dz) || .01; if (d > M.r + .3 || !clear(a, e)) return; const x = dx / d, z = dz / d;
  if (shielded(e) && inFront(e, a.x, a.z)) return blocked(e, q.by, q.item);
  const p = new THREE.Vector3(e.x - x * .25, q.k == 4 ? 1.05 : 1.45, e.z - z * .25); if (q.item) FX.burst(p, q.item, ITEMS[q.item].pages ? 26 : 8); if (ITEMS[q.item].brk) { FX.burst(p, 11, 14); FX.stain(p); } takeHit(e, q.by, q.item, { x: x * 9, z: z * 9 }, q.k + 1);
}
/* what I threw or swung and still wait to hear about: no word in time means it did not land */
const claims = []; const settled = id => { for (let i = claims.length - 1; i >= 0; i--) if (claims[i].id === id) claims.splice(i, 1); };
function stepClaims(dt) { for (let i = claims.length - 1; i >= 0; i--) { const c = claims[i]; if ((c.t -= dt) > 0) continue; claims.splice(i, 1); const e = ents.get(c.id); if (e) missed({ x: e.x, y: 1.5, z: e.z }, c.text); } }
function missed(p, text) { UI.pop(p, text, 'miss'); Snd.tone(null, { f: 300, to: 190, a: .1, d: .12, type: 'triangle' }); }
const note = (e, by, item, kind) => { events.c.push([seq++, e.kind == 'me' ? '' : e.id, by === Net.id ? '' : by, item, kind]); if (events.c.length > 6) events.c.shift(); };
function usedUp(item) { const i = inv.indexOf(item); if (i < 0) return; inv.splice(i, 1); if (sel > i) sel--; if (sel == 0 && inv.length) sel = inv.length; UI.inv(); }

/* shields */
const shielded = e => !!e.guard && !!ITEMS[e.held]?.guard;
const covers = (e, s) => shielded(e) && inFront(e, s.p.x, s.p.z) && Math.hypot(s.p.x - e.x, s.p.z - e.z) < .62 && s.p.y < height(e) + .2 && s.p.y > .15;
function deflect(s) { const it = ITEMS[s.item]; s.live = false; if (it.brk) { smash(s); return; } s.v.multiplyScalar(-.3); s.v.x += (Math.random() - .5) * 3; s.v.z += (Math.random() - .5) * 3; s.v.y = 1.6 + Math.random() * 1.4; s.av.multiplyScalar(-.8); FX.burst(s.p, s.item, it.pages ? 14 : 3); }
function blocked(e, by, item) { // one knock off the shield's life
  note(e, by, item, 1); const g = e.held; let gone = false; if (e.kind == 'me') { me.gp[g] = (me.gp[g] ?? ITEMS[g].guard) - 1; gone = me.gp[g] <= 0; if (gone) { delete me.gp[g]; usedUp(g); FX.burst({ x: e.x, y: 1.3, z: e.z }, g, 14); } UI.inv(); buzz(20 + ITEMS[item].mass * 40); shake = Math.max(shake, .06 + ITEMS[item].mass * .14); } else { e.gp = (e.gp ?? 2) - 1; if (e.gp <= 0) { e.held = 0; e.gp = undefined; e.guardT = 0; } }
  showBlock(e, ents.get(by), item, gone);
}
function showBlock(e, by, item, gone) { if (!e) return; if (by?.kind == 'me') { settled(e.id); UI.pop({ x: e.x, y: 1.6, z: e.z }, 'اتصدّت', 'miss'); } Snd.clang({ x: e.x, z: e.z }, ITEMS[item].mass, e.kind == 'me' || by?.kind == 'me'); if (e.kind == 'me') UI.say(gone ? 'صدّيتها، بس الدرع راح' : 'صدّيتها!', '', 900); else if (by?.kind == 'me') UI.say(e.name + ' صدّها', '', 900); }
