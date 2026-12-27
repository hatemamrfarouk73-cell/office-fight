/* ---------- close quarters: swinging at somebody within reach, and shields ----------
   Whoever swings only announces it. The page that owns the target decides a moment later,
   so stepping back, or a raised tray, really does save you. */
const REACH = 1.75, inFront = (e, x, z, c = .35) => { const dx = x - e.x, dz = z - e.z, l = Math.hypot(dx, dz) || 1; return (-Math.sin(e.yaw) * dx - Math.cos(e.yaw) * dz) / l > c; };
const mine = e => e.kind == 'me' || e.kind == 'bot' && isHost(), clear = (a, b) => segHit({ x: a.x, y: 1.25, z: a.z }, { x: b.x, y: 1.25, z: b.z }) >= .999;
function inReach(e, r = REACH) { let best = null, bd = r; for (const o of ents.values()) { if (o === e || !alive(o) || !foes(e, o)) continue; const d = Math.hypot(o.x - e.x, o.z - e.z); if (d < bd && inFront(e, o.x, o.z, .62) && clear(e, o)) { bd = d; best = o; } } return best; }
function swing(a, v) {
  const item = Math.max(0, a.held); a.person.swingAnim(item); Snd.whoosh({ x: a.x, z: a.z }, .3 + ITEMS[item].mass * .5); events.m.push([seq++, a.kind == 'me' ? '' : a.id, v.kind == 'me' ? '' : v.id, item]); if (events.m.length > 6) events.m.shift(); if (mine(v)) (v.inc ||= []).push({ t: .15, by: a.id, item });
}
function stepSwings(e, dt) { if (!e.inc?.length) return; for (const q of e.inc) q.t -= dt; const due = e.inc.filter(q => q.t <= 0); e.inc = e.inc.filter(q => q.t > 0); for (const q of due) landed(e, q); }
function landed(e, q) {
  const a = ents.get(q.by); if (!a || G.ph != 'p' || !alive(a) || !alive(e) || e.safe > 0 || !foes(a, e)) return; const dx = e.x - a.x, dz = e.z - a.z, d = Math.hypot(dx, dz) || .01; if (d > REACH + .4 || !clear(a, e)) return; const x = dx / d, z = dz / d;
  if (shielded(e) && inFront(e, a.x, a.z)) return blocked(e, q.by, q.item);
  if (!q.item) { // empty hands: a shove that costs what they were holding, not the round
    note(e, q.by, 0, 2); if (e.kind == 'me') { dashDir.x = x * .8; dashDir.z = z * .8; dashT = .22; me.stun = .6; me.charge = 0; if (sel) { inv.splice(sel - 1, 1); sel = Math.min(sel, inv.length); UI.inv(); } } else { e.dash = .9; e.dx = x; e.dz = z; e.held = 0; e.charge = 0; e.cool = Math.max(e.cool, 1.1); } showShove(e, a); return;
  }
  const p = new THREE.Vector3(e.x - x * .25, 1.35, e.z - z * .25); hitSound(e, a, q.item, p); FX.burst(p, q.item, ITEMS[q.item].pages ? 26 : 8); if (ITEMS[q.item].brk) { FX.burst(p, 10, 14); FX.stain(p); } takeHit(e, q.by, q.item, { x: x * 9, z: z * 9 }, 1);
}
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
function showBlock(e, by, item, gone) { if (!e) return; Snd.clang({ x: e.x, z: e.z }, ITEMS[item].mass, e.kind == 'me' || by?.kind == 'me'); if (e.kind == 'me') UI.say(gone ? 'صدّيتها، بس الدرع راح' : 'صدّيتها!', '', 900); else if (by?.kind == 'me') UI.say(e.name + ' صدّها', '', 900); }
function showShove(e, by) { if (!e) return; e.person.flinch = .8; Snd.shove(e, e.kind == 'me' || by?.kind == 'me'); if (e.kind == 'me') { UI.say('اتزقّيت!', (by?.name || 'حد') + ' وقّع اللي في إيدك', 1200); buzz(60); shake = .2; } else if (by?.kind == 'me') UI.say('زقّيته!', '', 800); }
