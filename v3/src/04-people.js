/* ---------- people: skinned models with a small pose blender ---------- */
const CHARS = [
  { id: 'accountant', ar: 'سيد من الحسابات', g: 'm' }, { id: 'hr', ar: 'هبة شئون العاملين', g: 'f' }, { id: 'manager', ar: 'الأستاذ رفعت المدير', g: 'm' },
  { id: 'sales', ar: 'كريم المبيعات', g: 'm' }, { id: 'marketing', ar: 'رانيا التسويق', g: 'f' }, { id: 'engineer', ar: 'مصطفى الدعم الفني', g: 'm' },
];
const models = {}; let clips = null;
async function loadPeople(progress) {
  const keep = self.createImageBitmap; let done = 0; const step = () => progress(++done / (CHARS.length + 1));
  try { self.createImageBitmap = undefined; } catch { } // image decoding through <img>, which the page's policy allows
  const L = new GLTFLoader();
  const jobs = CHARS.map(async (c, i) => {
    const j = await fetch('assets/' + c.id + '.json').then(r => r.json()), g = await L.parseAsync(Uint8Array.from(atob(j.glb), x => x.charCodeAt(0)).buffer, ''); // GLB kept as base64 JSON so every invited viewer can load it
    g.scene.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; const m = o.material; m.envMapIntensity = .9; if (m.map) m.map.anisotropy = 4; if (m.normalScale) m.normalScale.set(.9, -.9); } });
    models[i] = g.scene; step();
  });
  jobs.push(fetch('assets/anims.json').then(r => r.json()).then(j => { clips = {}; for (const k in j) { const c = j[k], b = Uint8Array.from(atob(c.q), x => x.charCodeAt(0)); clips[k] = { ...c, q: new Int16Array(b.buffer), idx: Object.fromEntries(c.bones.map((n, i) => [n, i])) }; } step(); }));
  const r = await Promise.allSettled(jobs); self.createImageBitmap = keep;
  const bad = r.find(x => x.status == 'rejected'); if (bad) console.warn('model load', bad.reason);
  return !bad;
}
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _q3 = new THREE.Quaternion(), _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), AX = new THREE.Vector3(1, 0, 0), AY = new THREE.Vector3(0, 1, 0), AZ = new THREE.Vector3(0, 0, 1);
function sample(c, bi, t, out) {
  const f = (t * c.fps) % c.n, a = Math.floor(f), b = (a + 1) % c.n, k = (bi * c.n + a) * 4, l = (bi * c.n + b) * 4, u = f - a, q = c.q;
  out.set(q[k], q[k + 1], q[k + 2], q[k + 3]).normalize(); _q3.set(q[l], q[l + 1], q[l + 2], q[l + 3]).normalize(); return out.slerp(_q3, u);
}
const sampleY = (c, t) => { const f = (t * c.fps) % c.n, a = Math.floor(f); return c.y[a] + (c.y[(a + 1) % c.n] - c.y[a]) * (f - a); };

// soft contact shadow used when live shadows are off
let blobGeo, blobMat;
function blobShadow(w = .95) { if (!blobGeo) { blobGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2); blobMat = new THREE.MeshBasicMaterial({ map: tex(canvas(64, 64, g => { const r = g.createRadialGradient(32, 32, 2, 32, 32, 31); r.addColorStop(0, 'rgba(0,0,0,.62)'); r.addColorStop(.5, 'rgba(0,0,0,.3)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); }), { repeat: false }), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }); } const m = new THREE.Mesh(blobGeo, blobMat); m.scale.set(w, 1, w); m.position.y = .01; m.renderOrder = 1; m.userData.noAO = true; m.userData.blob = true; return m; }
// t = whole move, hit = moment of contact, cd = until the next one, r = reach, lunge = metres the attacker travels, push = metres the victim does
const MOVES = [
  { ar: 'ضربة', t: .4, hit: .15, cd: .6, r: 1.75, dmg: 1, lunge: .2, push: .5 },
  { ar: 'بوكس شمال', t: .3, hit: .1, cd: .27, r: 1.6, dmg: .5, lunge: .25, push: .2 },
  { ar: 'بوكس يمين', t: .36, hit: .12, cd: .33, r: 1.6, dmg: .5, lunge: .3, push: .3 },
  { ar: 'خطافية', t: .46, hit: .18, cd: .46, r: 1.55, dmg: 1, lunge: .25, push: .8 },
  { ar: 'شلوت', t: .58, hit: .21, cd: .62, r: 2.1, dmg: 1, lunge: .4, push: 1.9 },
  { ar: 'نطة', t: .72, hit: .4, cd: 1.7, r: 1.7, dmg: 2, lunge: 0, push: 1.8, down: true },
];
class Person {
  constructor(scene) { this.root = new THREE.Group(); scene.add(this.root); this.scene = scene; this.char = -1; this.w = { move: 0, run: 0, crouch: 0, cheer: 0 }; this.phase = Math.random(); this.blob = blobShadow(); this.root.add(this.blob); this.t = Math.random() * 3; this.legYaw = 0; this.arm = 0; this.rel = 9; this.fall = 0; this.fallDir = 1; this.flinch = 0; this.heldId = -1; this.tok = 0; this.key = ''; }
  setAvatar(av) { // builds in the background and swaps when ready, so the old look stays until then
    if (this.av === av) return; this.av = av; const key = av.join(); if (this.key === key) return; this.key = key; const n = ++this.tok; this.char = -1;
    this.wait = buildAvatar(av).then(b => { if (n !== this.tok || this.gone) { freeAvatar(b); return; } this.setBody(b, av[0] ? 'f' : 'm'); }).catch(e => { console.warn('avatar', e); if (n === this.tok && !this.body && !this.gone) { this.setChar(av[0] ? 1 : 0); this.key = ''; } });
  }
  setBody(b, g) {
    if (this.body) { this.body.removeFromParent(); if (this.body.userData.own) freeAvatar(this.body); } this.body = b; this.root.add(b); this.b = {}; b.traverse(o => { if (o.isMesh) o.castShadow = quality == 'high'; if (o.isBone || /^Bip01/.test(o.name)) this.b[o.name] = o; }); this.solid = null;
    this.g = g; this.hip = this.b.Bip01; this.restY = this.hip.position.y; this.heldId = -1; this.held = null;
    const c = clips[g + '_idle']; this.list = c.bones.filter(n => this.b[n]).map(n => ({ o: this.b[n], i: c.idx[n], run: clips[g + '_run'].idx[n], walk: clips[g + '_walk'].idx[n], crouch: clips[g + '_crouch'].idx[n], cheer: clips[g + '_cheer'].idx[n] }));
  }
  adopt(o) { if (!o.body?.userData.own) return; const b = o.body; o.body = null; o.key = ''; o.av = null; o.tok++; this.setBody(b, b.userData.sex ? 'f' : 'm'); this.key = b.userData.key; }
  setChar(i) {
    i = models[i] ? i : +Object.keys(models)[0]; if (this.char === i || !models[i] || !clips) return; this.char = i; this.setBody(cloneSkinned(models[i]), CHARS[i].g);
  }
  mark(col) { if (!col) { if (this.ring) this.ring.visible = false; return; } if (!this.ring) { this.ring = new THREE.Mesh(Person.rg ||= new THREE.RingGeometry(.4, .5, 36).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, opacity: .85, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 })); this.ring.position.y = .014; this.ring.renderOrder = 2; this.ring.userData.noAO = true; this.root.add(this.ring); } this.ring.material.color.set(col); this.ring.visible = true; }
  // a see-through copy of every material while haunting; the real ones come straight back afterwards
  setGhost(on) {
    if (!this.body || !!this.solid === on) return; if (!on) { for (const [o, m] of this.solid) { o.material.dispose(); o.material = m; o.castShadow = quality == 'high'; o.userData.noAO = false; } this.solid = null; if (this.glow) this.glow.visible = false; return; }
    this.solid = []; this.body.traverse(o => { if (!o.isMesh || !o.material?.isMaterial) return; this.solid.push([o, o.material]); const m = o.material.clone(); m.transparent = true; m.opacity = .6; if (m.emissive) { m.emissive.set('#8fe3ff'); m.emissiveIntensity = .3; } o.material = m; o.castShadow = false; o.userData.noAO = true; });
    if (!this.glow) { this.glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: Wisp.map(), color: '#5fcfff', transparent: true, opacity: .16, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); this.glow.userData.noAO = true; this.glow.scale.set(1.7, 2.6, 1); this.glow.position.y = 1.1; this.root.add(this.glow); } this.glow.visible = true;
  }
  sipCup(on) { if (on && !this.cup) { this.cup = new THREE.Mesh(Person.cg ||= new THREE.CylinderGeometry(.036, .027, .1, 14), Person.cm ||= new THREE.MeshStandardMaterial({ color: '#f7f7f4', roughness: .7 })); this.cup.position.set(.09, .03, 0); } if (!this.cup) return; if (on && this.cup.parent !== this.b.Bip01_R_Hand) this.b.Bip01_R_Hand?.add(this.cup); this.cup.visible = on; this.cup.scale.setScalar(1 / (this.body.scale.x || 1)); }
  hold(id) { if (this.heldId === id || !this.b) return; this.heldId = id; if (this.held) this.held.removeFromParent(); this.held = null; if (id <= 0) return; const it = ITEMS[id]; this.held = new THREE.Mesh(it.geo, it.mat); this.held.castShadow = quality == 'high'; this.held.position.set(.1, .035, 0); this.b.Bip01_R_Hand?.add(this.held); }
  worldRot(bone, axis, ang) { // rotate a bone about a direction given in body space
    if (!bone || !ang) return; bone.parent.updateWorldMatrix(true, false); bone.parent.getWorldQuaternion(_q); this.body.getWorldQuaternion(_q2); _v.copy(axis).applyQuaternion(_q2).applyQuaternion(_q.invert()); _q3.setFromAxisAngle(_v, ang); bone.quaternion.premultiply(_q3);
  }
  // s: {x,z,yaw,pitch,vx,vz,crouch,charge(0..1),alive,cheer}
  update(dt, s) { this.pose(dt, s); if (this.body) (this.tie ||= new Lanyard(this)).tick(dt, s); }
  pose(dt, s) {
    if (s.av && clips) this.setAvatar(s.av); else if (!s.av) this.setChar(s.char); this.root.position.set(s.x, s.y || 0, s.z); if (!this.body) return; this.setGhost(!!s.ghost); this.sipCup(s.drink > 0 && s.alive); this.dieT = s.alive ? 0 : (this.dieT || 0) + dt; this.t += dt; const W = this.w, ease = (k, v, r = 10) => W[k] += (v - W[k]) * Math.min(1, dt * r);
    const sp = this.mv?.k > 3 || s.down > 0 || s.ghost ? 0 : Math.hypot(s.vx, s.vz), f = -Math.sin(s.yaw) * s.vx - Math.cos(s.yaw) * s.vz, side = -Math.cos(s.yaw) * s.vx + Math.sin(s.yaw) * s.vz; // side > 0 = left
    ease('move', s.alive ? Math.min(1, sp / 1.1) : 0); ease('run', sp > 2.4 ? 1 : 0, 7); ease('crouch', s.crouch && s.alive ? 1 : 0, 12); ease('cheer', s.cheer && s.alive ? 1 : 0, 5);
    let ang = 0, dir = 1; if (sp > .4) { ang = Math.atan2(side, f); if (Math.abs(ang) > 1.9) { dir = -1; ang = ang > 0 ? ang - Math.PI : ang + Math.PI; } } this.legYaw += (ang - this.legYaw) * Math.min(1, dt * 9);
    const G = this.g, idle = clips[G + '_idle'], run = clips[G + '_run'], walk = clips[G + '_walk'], cr = clips[G + '_crouch'], ch = clips[G + '_cheer'];
    const stride = W.run > .5 ? run.speed * run.n / run.fps : walk.speed * walk.n / walk.fps; this.phase = (this.phase + dir * dt * sp / Math.max(stride, .5) + 1) % 1;
    const tr = this.phase * run.n / run.fps, tw = this.phase * walk.n / walk.fps;
    for (const e of this.list) {
      sample(idle, e.i, this.t, e.o.quaternion); const q = e.o.quaternion;
      if (W.move > .01) { if (W.run < .99 && e.walk !== undefined) q.slerp(sample(walk, e.walk, tw, _q), W.move * (1 - W.run)); if (W.run > .01 && e.run !== undefined) q.slerp(sample(run, e.run, tr, _q), W.move * W.run); }
      if (W.crouch > .01 && e.crouch !== undefined) q.slerp(sample(cr, e.crouch, this.t, _q), W.crouch * (1 - W.move * .35));
      if (W.cheer > .01 && e.cheer !== undefined) q.slerp(sample(ch, e.cheer, this.t, _q), W.cheer);
    }
    const yi = sampleY(idle, this.t), ym = yi + (sampleY(run, tr) * W.run + sampleY(walk, tw) * (1 - W.run) - yi) * W.move, yc = sampleY(cr, this.t) + W.move * .1;
    this.hip.position.y = this.restY / idle.y[0] * (ym + (yc - ym) * W.crouch);
    // fall
    this.fall = s.alive && !(s.down > 0) ? Math.max(0, this.fall - dt * 2.4) : Math.min(1, this.fall + dt * (s.alive ? 2.8 : this.dieT < .5 ? 0 : 2.4)); const fe = this.fall < .75 ? Math.pow(this.fall / .75, 2) : 1 - Math.sin((this.fall - .75) * 4 * Math.PI) * .035;
    this.blob.visible = quality != 'high' && !s.ghost; this.blob.scale.z = .95 + fe * 1.1; this.root.position.set(s.x, s.y || 0, s.z); const reel = !s.alive && this.dieT < .75 ? this.dieT / .75 : 0; this.root.rotation.set(0, s.yaw + Math.PI + reel * reel * Math.PI * 4, 0); this.body.rotation.set(-fe * Math.PI / 2 * .985 * this.fallDir, this.legYaw * (s.alive ? .85 : 0), 0, 'XYZ'); this.body.position.set(0, fe * .13 + (reel ? Math.sin(reel * Math.PI) * .22 : 0), this.fallDir * fe * .55); if (s.ghost) { this.body.position.y += .16 + Math.sin(this.t * 2.3) * .06; this.lean = (this.lean || 0) + (Math.max(-.35, Math.min(.6, (-Math.sin(s.yaw) * s.vx - Math.cos(s.yaw) * s.vz) * .085)) - (this.lean || 0)) * Math.min(1, dt * 6); this.body.rotation.x += this.lean; this.body.rotation.z = Math.sin(this.t * 1.7) * .06; }
    this.root.updateWorldMatrix(false, true);
    const b = this.b; if (this.flash > 0 || this.lit) { this.flash -= dt; const on = this.flash > 0; if (on !== this.lit) { this.lit = on; this.body.traverse(o => { if (o.isMesh && o.material.emissive && o !== this.held) { o.material.emissive.set(on ? '#ff3a24' : '#000'); o.material.emissiveIntensity = on ? .4 : 1; } }); } }
    if (s.alive && fe < .35) {
      const tw2 = -this.legYaw * .85; this.worldRot(b.Bip01_Spine, AY, tw2 * .5); this.worldRot(b.Bip01_Spine2, AY, tw2 * .5); const pt = -(s.pitch || 0) * (1 - W.cheer);
      this.worldRot(b.Bip01_Spine1, AX, pt * .35); this.worldRot(b.Bip01_Head, AX, pt * .4);
      this.gz = (this.gz || 0) + ((W.cheer > .3 ? 0 : s.look || 0) - (this.gz || 0)) * Math.min(1, dt * 5); this.worldRot(b.Bip01_Neck, AY, this.gz * .35); this.worldRot(b.Bip01_Head, AY, this.gz * .5); const br = Math.sin(this.t * 1.7) * (1 + W.run); this.worldRot(b.Bip01_Spine2, AX, -.012 * br); this.worldRot(b.Bip01_L_Clavicle, AZ, .018 * br); this.worldRot(b.Bip01_R_Clavicle, AZ, -.018 * br); // eyes on the nearest one, and breathing
      if (this.flinch > 0) { this.flinch -= dt * 2.4; const k = Math.sin(Math.max(0, this.flinch) * Math.PI); this.worldRot(b.Bip01_Spine1, AX, -.6 * k); this.worldRot(b.Bip01_Spine1, AY, (this.hs || 0) * .55 * k); this.worldRot(b.Bip01_Head, AX, -.5 * k); this.worldRot(b.Bip01_Head, AY, (this.hs || 0) * .7 * k); }
      // throwing arm: wind up behind the head, then whip forward
      this.rel += dt; const side = (this.rel < .4 ? this.style : ITEMS[Math.max(0, this.heldId)].style) == 'side', dur = this.style == 'flick' ? .24 : side ? .42 : .34, thr = this.rel < dur ? this.rel / dur : 0; this.arm += ((s.charge > 0 ? .55 + .45 * s.charge : 0) - this.arm) * Math.min(1, dt * (s.charge > 0 ? 13 : 8));
      let up = this.arm * 2.75, fore = this.arm * 1.15, tws = -this.arm * .35; if (thr) { const k = thr < .4 ? thr / .4 : 1 - (thr - .4) / .6; up = thr < .4 ? 2.75 - 1.3 * k : 1.45 * k; fore = (1 - Math.min(1, thr / .35)) * 1.1; tws = .4 * k; }
      if ((this.rel < .4 ? this.style : ITEMS[Math.max(0, this.heldId)].style) == 'both') { // a chair takes two hands: carried at the chest, heaved from overhead
        const u = thr ? 2.7 - 1.9 * Math.min(1, thr * 1.6) : 1.05 + 1.65 * this.arm, f = thr ? .15 : .55 - .25 * this.arm; this.worldRot(b.Bip01_Spine1, AX, thr ? .35 * Math.sin(thr * Math.PI) : -.2 * this.arm); for (const [S, k] of [['R', 1], ['L', -1]]) { this.worldRot(b[`Bip01_${S}_UpperArm`], AX, -u); this.worldRot(b[`Bip01_${S}_Forearm`], AX, -f); this.worldRot(b[`Bip01_${S}_Forearm`], AY, k * .15); }
      } else if (side && up > .01) { // sidearm, the whole trunk turns into it
        const a = thr ? 1 - Math.max(0, thr - .5) * 2 : this.arm, sw = thr ? Math.sin(Math.min(1, thr * 1.7) * Math.PI / 2) * a : -this.arm; this.worldRot(b.Bip01_Spine1, AY, sw * .75); this.worldRot(b.Bip01_R_UpperArm, AZ, -1.15 * a); this.worldRot(b.Bip01_R_UpperArm, AY, (thr ? 1.25 * sw : -.35 * this.arm)); this.worldRot(b.Bip01_R_Forearm, AY, thr ? 0 : .9 * this.arm);
      } else if (up > .01) { this.worldRot(b.Bip01_Spine1, AY, tws); this.worldRot(b.Bip01_R_UpperArm, AX, -up); this.worldRot(b.Bip01_R_Forearm, AX, fore); }
      else if (this.held && W.cheer < .3) { this.worldRot(b.Bip01_R_UpperArm, AX, -.3); this.worldRot(b.Bip01_R_Forearm, AX, -.75); }
      this.gotT = Math.max(0, (this.gotT || 0) - dt); this.gr = (this.gr || 0) + ((s.grab > 0 || this.gotT > 0 || s.guard ? 1 : 0) - (this.gr || 0)) * Math.min(1, dt * 22); // both hands out in front to catch
      if (this.gr > .02) for (const [S, k] of [['R', -1], ['L', 1]]) { this.worldRot(b[`Bip01_${S}_UpperArm`], AX, -1.05 * this.gr); this.worldRot(b[`Bip01_${S}_Forearm`], AX, -.55 * this.gr); this.worldRot(b[`Bip01_${S}_Forearm`], AY, k * -.3 * this.gr); }
      if (s.ghost) { // arms out, hands and feet hanging
        const sw = Math.sin(this.t * 2.6) * .1, r = s.armed > 0 ? .25 : 0; for (const [S, k] of [['R', 1], ['L', -1]]) { this.worldRot(b[`Bip01_${S}_UpperArm`], AX, -1.4 - r + sw * k); this.worldRot(b[`Bip01_${S}_Forearm`], AX, -.12); this.worldRot(b[`Bip01_${S}_Hand`], AX, .95 - r * 3); this.worldRot(b[`Bip01_${S}_Thigh`], AX, .18 + sw * k); this.worldRot(b[`Bip01_${S}_Calf`], AX, .75 - sw * k); this.worldRot(b[`Bip01_${S}_Foot`], AX, .7); }
      } else if (s.drink > 0) { const k = this.sipK = Math.min(1, (this.sipK || 0) + dt * 5), q = Math.sin(this.t * 9) * .05; this.worldRot(b.Bip01_R_UpperArm, AX, -.95 * k); this.worldRot(b.Bip01_R_Forearm, AX, (-1.7 + q) * k); this.worldRot(b.Bip01_R_Forearm, AY, .45 * k); this.worldRot(b.Bip01_Head, AX, (-.38 + q) * k); this.worldRot(b.Bip01_Spine1, AX, -.12 * k); } else { this.sipK = 0; this.fight(dt, s); }
    } else { this.worldRot(b.Bip01_R_UpperArm, AZ, -.9 * fe); this.worldRot(b.Bip01_L_UpperArm, AZ, .9 * fe); this.worldRot(b.Bip01_R_Thigh, AX, -.35 * fe); this.worldRot(b.Bip01_R_Calf, AX, .6 * fe); this.arm = 0; }
    if (this.held) { const sc = this.body.scale.x || 1; this.held.scale.setScalar(1 / sc); this.held.visible = s.alive && (this.rel > .3 || this.sw) && W.cheer < .4;
      if (ITEMS[this.heldId]?.big) { if (this.held.parent !== this.root) this.root.add(this.held); const a = this.arm; this.held.scale.setScalar(1); this.held.visible &&= !(s.down > 0); this.held.position.set(0, 1.12 + .98 * a, .52 - .45 * a); this.held.rotation.set(-.35 - 2.2 * a, 0, 0); return; }
      const up = s.alive && s.guard && ITEMS[this.heldId]?.guard; if (up) { if (this.held.parent !== this.root) this.root.add(this.held); this.held.position.set(0, s.crouch ? .92 : 1.3, .44); this.held.rotation.set(Math.PI / 2, 0, 0); this.held.scale.setScalar(1.3); } else if (this.held.parent === this.root) { this.held.position.set(.1, .035, 0); this.held.rotation.set(0, 0, 0); b.Bip01_R_Hand?.add(this.held); } }
  }
  swingAnim(item, k = 0) { if (k) { this.mv = { k, t: 0 }; return; } this.throwAnim(ITEMS[item].big ? 'both' : 'side'); this.sw = true; }
  // unarmed moves: 1 jab, 2 cross, 3 hook, 4 front kick, 5 flying kick. Angles are in body space, on top of the walk
  fight(dt, s) {
    const b = this.b, m = this.mv; let p = 0; if (m) { m.t += dt; p = m.t / MOVES[m.k].t; if (p >= 1) { this.mv = null; p = 0; } } const k = p ? m.k : 0;
    this.st = (this.st || 0) + ((s.fight || k ? 1 : 0) - (this.st || 0)) * Math.min(1, dt * 14); const w = this.st * (this.held ? 0 : 1), hit = p ? MOVES[k].hit / MOVES[k].t : 1;
    const e = !p ? 0 : p < hit ? Math.pow(p / hit, 2.2) : Math.max(0, 1 - (p - hit) / (1 - hit) * 1.15), pre = p && p < hit ? Math.sin(p / hit * Math.PI) : 0; // snaps out, comes back slower
    if (w > .02) { const L = k == 1 ? e : 0, R = k == 2 ? e : 0, H = k == 3 ? Math.min(1, e + pre * .8) : 0, open = k == 5 ? e : 0;
      this.worldRot(b.Bip01_Spine1, AY, w * (-.28 - .3 * L + .75 * R + (k == 3 ? 1.05 * e - .5 * pre : 0))); this.worldRot(b.Bip01_Spine1, AX, w * (.1 + .16 * (L + R)));
      for (const [S, q, x, side] of [['L', L, 0, -1], ['R', R, H, 1]]) { this.worldRot(b[`Bip01_${S}_UpperArm`], AX, w * (-.72 - .84 * q + .55 * x)); this.worldRot(b[`Bip01_${S}_UpperArm`], AZ, w * side * (-1.15 * x - .8 * open)); if (x) this.worldRot(b[`Bip01_${S}_UpperArm`], AY, w * .75 * e); this.worldRot(b[`Bip01_${S}_Forearm`], AX, w * (-1.75 + 1.7 * q + 1.75 * x + .9 * open)); this.worldRot(b[`Bip01_${S}_Forearm`], AY, w * side * (.4 * (1 - q) + 1.25 * x)); }
      if (!s.crouch && this.w.move < .5) { const g = w * (1 - this.w.move * 2); this.worldRot(b.Bip01_L_Thigh, AX, -.3 * g); this.worldRot(b.Bip01_L_Calf, AX, .32 * g); this.worldRot(b.Bip01_R_Thigh, AX, .2 * g); this.worldRot(b.Bip01_R_Calf, AX, .25 * g); this.body.position.y -= .035 * g; } }
    if (k == 4) { const c = p < hit ? Math.min(1, p / hit * 1.7) : Math.max(0, 1 - (p - hit) / (1 - hit)); this.worldRot(b.Bip01_Spine1, AX, -.32 * c); this.worldRot(b.Bip01_R_Thigh, AX, -1.55 * c - .1 * e); this.worldRot(b.Bip01_R_Calf, AX, 1.5 * Math.max(0, c - e)); this.worldRot(b.Bip01_R_Foot, AX, -.35 * c); this.worldRot(b.Bip01_L_Calf, AX, .2 * c); }
    if (k == 5) { const a = Math.sin(Math.min(1, p / .8) * Math.PI); this.body.position.y += .62 * a; this.body.rotation.x -= .42 * a; this.worldRot(b.Bip01_R_Thigh, AX, -1.35 * a); this.worldRot(b.Bip01_R_Calf, AX, 1.2 * Math.max(0, a - e)); this.worldRot(b.Bip01_L_Thigh, AX, -.9 * a); this.worldRot(b.Bip01_L_Calf, AX, 1.75 * a); }
  }
  throwAnim(st = 'over') { this.sw = false; this.rel = 0; this.arm = 0; this.style = st; }
  dispose() { this.gone = true; this.tie?.dispose(); this.ring?.material.dispose(); if (this.body?.userData.own) freeAvatar(this.body); this.scene.remove(this.root); this.tag?.removeFromParent(); }
}
function nameTag(name, color, dept) {
  const c = canvas(512, dept ? 164 : 112, (g, w, h) => { g.font = `700 46px ${FONT}`; g.direction = 'rtl'; const tw = Math.min(480, g.measureText(name).width + 48); g.fillStyle = 'rgba(16,28,34,.72)'; g.beginPath(); g.roundRect((w - tw) / 2, 14, tw, 84, 14); g.fill(); g.fillStyle = color; g.fillRect((w - tw) / 2 + 18, 88, tw - 36, 5); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(name, w / 2, 56, 440); if (dept) { g.font = `500 32px ${FONT}`; const dw = g.measureText(dept[0]).width + 36; g.fillStyle = dept[1]; g.beginPath(); g.roundRect((w - dw) / 2, 104, dw, 50, 8); g.fill(); g.fillStyle = '#fff'; g.fillText(dept[0], w / 2, 130, 420); } });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex(c, { repeat: false }), depthWrite: false, toneMapped: false })); s.scale.set(.92, dept ? .295 : .2, 1); if (dept) s.center.set(.5, .34); s.renderOrder = 6; s.userData.noAO = true; return s;
}
