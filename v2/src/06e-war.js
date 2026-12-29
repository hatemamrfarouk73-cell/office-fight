/* ---------- office war: kills, the water dispenser, and life after death ----------
   Same rule as everywhere else: the page that owns a body decides what happens to it. A hit that
   ends somebody carries a flag and the round number, so every page counts that kill exactly once. */
const kills = {}, fallen = new Set(), stat = { dealt: 0, taken: 0, healed: 0, haunts: 0, place: 0 };
const hpOf = e => Math.max(0, Math.round(e.lives / Math.max(1, G.L) * 100)), hpFor = d => Math.round(d / Math.max(1, G.L) * 100);
function freshMatch() { for (const k in kills) delete kills[k]; fallen.clear(); for (const k in stat) stat[k] = 0; UI.kills(true); }
function registerKill(by, e, item, close) {
  const k = keyOf(e); if (fallen.has(k)) return; fallen.add(k); if (e.kind == 'me') stat.place = living().length + 1;
  if (by && by !== e) { const b = keyOf(by); kills[b] = (kills[b] || 0) + 1; if (by.kind == 'me') UI.killed(e); } UI.feed(by, e, item, false, close, true); UI.kills(); UI.dirty = true;
}
function readKills(g) { if (!g.kl || typeof g.kl != 'object') return; for (const k of Object.keys(g.kl).slice(0, 20)) { const v = num(g.kl[k], 0, 99) | 0; if (v > (kills[k] || 0)) { kills[k] = v; UI.kills(); UI.dirty = true; } } } // for whoever came late or missed a message

/* the dispenser */
const SIP = 1.25, DRINK_CD = 15, HEAL = .25; let taps = null;
const LINES = [['رجعت للشغل!', 'Back to Work!'], ['المياه هي قوتك الخارقة!', 'Water is your new superpower!'], ['المدير ماشافكش', 'Hydration break approved'], ['اشرب وارجع مكتبك', 'Stay hydrated, stay employed']];
const allTaps = () => taps ||= breaks.map((b, i) => ({ b, i })).filter(q => q.b.type == 'cooler').map(q => { const c = centre(q.b); return { ...q, x: c.x, z: c.z }; });
function tapNear(e, r = 1.45) { let best = null, bd = r; for (const t of allTaps()) { if (!t.b.on) continue; const d = Math.hypot(t.x - e.x, t.z - e.z); if (d < bd) { bd = d; best = t; } } return best; }
const canDrink = e => alive(e) && G.ph == 'p' && !(e.drink > 0) && !(e.dcd > 0) && !(e.stun > 0) && e.lives < G.L;
function sip(e = me) { if (!e || !canDrink(e)) return false; const t = tapNear(e); if (!t || e === me && paused) return false; e.drink = SIP; e.tap = t; e.charge = 0; e.yaw = Math.atan2(e.x - t.x, e.z - t.z); return true; }
function stepDrink(e, dt) { // only on the page that owns the body
  e.dcd = Math.max(0, (e.dcd || 0) - dt); if (!(e.drink > 0)) return;
  if (!alive(e) || !e.tap?.b.on || Math.hypot(e.tap.x - e.x, e.tap.z - e.z) > 1.9) { e.drink = 0; return; } if ((e.drink -= dt) > 0) return;
  e.drink = 0; const add = Math.min(G.L - e.lives, G.L * HEAL); if (add <= 0) return; e.lives += add; e.dcd = DRINK_CD; UI.dirty = true;
  if (e === me) { stat.healed += add; const l = LINES[Math.random() * LINES.length | 0]; UI.pop({ x: e.x, y: 2, z: e.z }, 'Hydration +' + hpFor(add) + ' HP', 'heal'); UI.say(l[0], l[1], 1500); Snd.healed(); buzz(30); document.body.classList.remove('wet'); void document.body.offsetWidth; document.body.classList.add('wet'); }
}
function spilled(e) { if (!(e.drink > 0)) return; e.drink = 0; FX.burst({ x: e.x, y: 1.4, z: e.z }, 12, 16); if (e === me) UI.pop({ x: e.x, y: 1.7, z: e.z }, 'الكوباية وقعت!', 'miss'); }
function drinkFx(e, dt) { // seen and heard by everybody
  if (!(e.drink > 0)) { e.gulp = 0; return; } if ((e.gulp = (e.gulp || 0) - dt) > 0) return; e.gulp = .3; Snd.gulp(e); const s = Math.sin(e.yaw), c = Math.cos(e.yaw);
  FX.burst({ x: e.x - s * .2, y: 1.5, z: e.z - c * .2 }, 12, 3); for (let i = 0; i < 3; i++) Wisp.emit({ x: e.x + (Math.random() - .5) * .5, y: 1.3 + Math.random() * .5, z: e.z + (Math.random() - .5) * .5 }, '#7cc8ff', .1 + Math.random() * .1, .7, .9);
}
const Drops = { // a drop hangs over every dispenser that still works
  l: null, tick(now) {
    if (!this.l) { const m = tex(canvas(96, 128, g => { g.fillStyle = '#fff'; const d = k => { g.beginPath(); g.moveTo(48, 6 + 6 * k); g.bezierCurveTo(58, 34, 88 - k * 8, 58, 88 - k * 8, 84); g.arc(48, 84, 40 - k * 8, 0, Math.PI); g.bezierCurveTo(8 + k * 8, 58, 38, 34, 48, 6 + 6 * k); g.fill(); }; d(0); g.fillStyle = '#2b8fe0'; d(1); g.fillStyle = '#fff'; g.fillRect(42, 66, 12, 38); g.fillRect(29, 79, 38, 12); }), { repeat: false }); this.l = allTaps().map(t => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: m, transparent: true, depthWrite: false, toneMapped: false })); s.userData.noAO = true; s.renderOrder = 5; scene.add(s); return { t, s }; }); }
    const on = playing && me && alive(me) && G.ph != 'w', low = on && me.lives < G.L; for (const { t, s } of this.l) { s.visible = on && t.b.on; if (!s.visible) continue; const k = low && !(me.dcd > 0), z = (k ? 1 + Math.sin(now / 170) * .08 : .8) * .34; s.scale.set(z * .75, z, 1); s.position.set(t.x, 1.68 + Math.sin(now / 420 + t.x) * .05, t.z); s.material.opacity = k ? 1 : .4; }
  },
};

/* soft glowing puffs */
const Wisp = {
  l: [], n: 0, map() { return this.m ||= tex(canvas(64, 64, g => { const r = g.createRadialGradient(32, 32, 1, 32, 32, 31); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.35, 'rgba(255,255,255,.45)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); }), { repeat: false }); },
  emit(p, col, s = .2, life = 1, up = .5) { let o = this.l.length < 44 ? null : this.l[this.n++ % 44]; if (!o) { o = { m: new THREE.Sprite(new THREE.SpriteMaterial({ map: this.map(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })) }; o.m.userData.noAO = true; o.m.renderOrder = 7; scene.add(o.m); this.l.push(o); } o.t = 0; o.T = life; o.s = s; o.up = up; o.w = Math.random() * 6; o.m.position.set(p.x, p.y, p.z); o.m.material.color.set(col); o.m.visible = true; },
  step(dt) { for (const o of this.l) { if (!o.m.visible) continue; o.t += dt; const k = o.t / o.T; if (k >= 1) { o.m.visible = false; continue; } o.m.position.y += o.up * dt; o.m.position.x += Math.sin(o.t * 4 + o.w) * .25 * dt; o.m.scale.setScalar(o.s * (.6 + k)); o.m.material.opacity = (1 - k) * .8; } },
};

/* ghosts */
const TOUCH_CD = 8, GHOST_TOP = 1.2, RISE = 1.5, GCOL = '#8fe3ff';
const HAUNT = ['ششش...', 'هيهيهي', 'بووو!', 'بووو!', 'فيه حد بيبص عليك من السقف', 'فين التقرير؟!', 'المدير جاي!', 'إنت لسه مخلصتش الشغل؟!', 'ارجع مكتبك!'];
function stepDeath(e, dt) { // a dead body gets back up without its body, on the page that owns it
  if (G.ph != 'p' || !inRound(e) || e.alive) { e.ghost = false; return; } if (e.ghost) return; if ((e.dieT = (e.dieT || 0) + dt) > RISE) { e.ghost = true; e.y = 0; e.vy = 0; e.tcd = 2; e.armed = 0; e.hcd = 1.5; }
}
function ghostLook(e, dt) { // every page: the change of look, the trail, the timers
  e.imm = Math.max(0, (e.imm || 0) - dt); e.immP = Math.max(0, (e.immP || 0) - dt); e.slow = Math.max(0, (e.slow || 0) - dt);
  const on = !!e.ghost && G.ph == 'p'; if (on !== !!e.gl) { e.gl = on; if (on) { for (let i = 0; i < 16; i++) Wisp.emit({ x: e.x + (Math.random() - .5) * .8, y: Math.random() * 1.8, z: e.z + (Math.random() - .5) * .8 }, GCOL, .25 + Math.random() * .35, 1.2, 1.1); Snd.rise(e, e.kind == 'me'); } if (e.kind == 'me') UI.ghost(on); }
  if ((e.tr = (e.tr || 0) - dt) > 0) return; e.tr = on ? .16 : .12; if (on) Wisp.emit({ x: e.x + (Math.random() - .5) * .4, y: (e.y || 0) + .25 + Math.random() * .5, z: e.z + (Math.random() - .5) * .4 }, e.armed > 0 ? '#c6ff9a' : GCOL, .16 + Math.random() * .16, .9, -.25);
  else if (e.slow > 0 && alive(e)) Wisp.emit({ x: e.x + (Math.random() - .5) * .7, y: .3 + Math.random() * 1.3, z: e.z + (Math.random() - .5) * .7 }, '#b6ff8f', .18, .6, .5);
}
function flyTo(e, wx, wy, wz, sp, dt, k = 6) { const q = 1 - Math.exp(-dt * k); e.vx += (wx * sp - e.vx) * q; e.vz += (wz * sp - e.vz) * q; e.vy = (e.vy || 0) + (wy * sp * .6 - (e.vy || 0)) * q; e.x = Math.max(-W2 + .4, Math.min(W2 - .4, e.x + e.vx * dt)); e.z = Math.max(-D2 + .4, Math.min(D2 - .4, e.z + e.vz * dt)); e.y = Math.max(0, Math.min(GHOST_TOP, (e.y || 0) + e.vy * dt)); }
const lift3 = { up: false, down: false };
function ghostTick(dt) { // my own ghost: no walls, no furniture, no gravity
  me.tcd = Math.max(0, me.tcd - dt); me.armed = Math.max(0, me.armed - dt); me.hcd -= dt; me.held = 0; me.guard = me.crouch = false; me.charge = 0; me.down = 0; me.push = null; lockT = null; closeT = null; chairAt = -1;
  if (firing || tapped) { firing = tapped = false; ghostTouch(); } const w = paused ? { x: 0, z: 0, l: 0 } : wish(); let up = paused ? 0 : (keys.Space || lift3.up ? 1 : 0) - (keys.KeyC || keys.ControlLeft || lift3.down ? 1 : 0), sp = keys.ShiftLeft ? 3 : 5.6;
  if (me.armed > 0) { sp = 8.6; if (w.l < .2) { w.x = -Math.sin(me.yaw); w.z = -Math.cos(me.yaw); if (!up) up = me.pitch * 1.2; } } flyTo(me, w.x, up, w.z, sp, dt);
  for (const v of ents.values()) { if (v === me || !alive(v) || !foes(me, v) || Math.hypot(v.x - me.x, v.z - me.z) > (me.armed > 0 ? 1.15 : 1) || Math.abs((me.y || 0) - .1) > 1.25) continue; if (me.armed > 0) { if (haunt(me, v, 1)) { me.armed = 0; me.tcd = TOUCH_CD; break; } } else if (me.hcd <= 0 && haunt(me, v, 0)) me.hcd = 3; }
  if (me.missT > 0 && (me.missT -= dt) <= 0 && me.armed <= 0 && me.tcd > TOUCH_CD - 2) me.tcd = 3.5; UI.ghostTick();
}
function ghostTouch() { if (!me?.ghost || me.tcd > 0 || G.ph != 'p' || paused) return; me.armed = 1.1; me.tcd = TOUCH_CD; me.missT = 1.15; Snd.swish(me); buzz(15); }
/* kind 1 is Ghost Touch: slows and trips. kind 0 is only noise and nonsense. Neither ever takes health. */
function haunt(g, v, kind, fx = Math.random() * HAUNT.length | 0) { if (!spook(g, v, kind, fx)) return false; if (g.kind == 'me') { me.missT = 0; stat.haunts++; } events.z.push([seq++, g.kind == 'me' ? '' : g.id, v.kind == 'me' ? '' : v.id, kind, fx, G.r]); if (events.z.length > 6) events.z.shift(); return true; }
function spook(g, v, kind, fx) { // runs on every page, so all of them know who has just been bothered enough
  if (!g || !v || g === v || G.ph != 'p' || !alive(v) || g.alive || (kind ? v.imm : v.immP) > 0 || Math.hypot(g.x - v.x, g.z - v.z) > 4) return false; if (kind) v.imm = TOUCH_CD; v.immP = 7;
  if (kind) { v.slow = 2; if (mine(v)) { v.stun = Math.max(v.stun || 0, .45); v.charge = 0; } v.person.flinch = .5; } for (let i = 0; i < 6; i++) Wisp.emit({ x: v.x + (Math.random() - .5), y: .6 + Math.random() * 1.2, z: v.z + (Math.random() - .5) }, kind ? '#b6ff8f' : GCOL, .3, .8, .6);
  if (v.kind == 'me') UI.spooked(g, kind, fx); else { UI.pop({ x: v.x, y: 1.9, z: v.z }, kind ? 'بووو!' : HAUNT[fx], 'boo'); if (g.kind == 'me' || !kind) Snd.boo(v, kind, fx); if (g.kind == 'me') { buzz(25); if (fx > 4 && !kind) Snd.speak(HAUNT[fx]); } } return true;
}
function botGhost(e, dt) { // the computer's ghosts drift about and pick on somebody now and then
  e.tcd = (e.tcd || 0) - dt; if ((e.gth = (e.gth || 0) - dt) <= 0) { e.gth = 2.5 + Math.random() * 3; const l = living().filter(v => foes(e, v) && !(v.immP > 0)); e.gt = e.tcd <= 0 && l.length ? l[Math.random() * l.length | 0].id : null; e.gx = (Math.random() - .5) * 38; e.gz = (Math.random() - .5) * 25; }
  const v = e.gt && ents.get(e.gt), t = v && alive(v) ? v : { x: e.gx, z: e.gz }, dx = t.x - e.x, dz = t.z - e.z, d = Math.hypot(dx, dz) || 1, go = d > .5 ? 1 : 0; flyTo(e, dx / d * go, Math.sin(performance.now() / 900 + hash(e.id)) * .5, dz / d * go, v ? 3.4 : 2, dt, 3); const a = Math.atan2(-dx, -dz), dy = ((a - e.yaw + Math.PI * 5) % (Math.PI * 2)) - Math.PI; e.yaw += dy * Math.min(1, dt * 4);
  if (v && alive(v) && d < .9 && e.tcd <= 0) { haunt(e, v, Math.random() < .4 ? 1 : 0); e.tcd = 9 + Math.random() * 9; e.gth = 0; }
}
function lateGhost() { // walked in while a round is running: haunt it until the next one starts
  if (me.active === G.r || G.ph != 'p' || G.r < 1) return; me.active = G.r; me.alive = false; me.lives = 0; me.ghost = true; me.y = .4; me.vy = 0; me.tcd = 2; me.armed = 0; me.hcd = 1; me.late = true; document.body.classList.add('out');
}
