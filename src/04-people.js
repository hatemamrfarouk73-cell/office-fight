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
class Person {
  constructor(scene) { this.root = new THREE.Group(); scene.add(this.root); this.scene = scene; this.char = -1; this.w = { move: 0, run: 0, crouch: 0, cheer: 0 }; this.phase = Math.random(); this.blob = blobShadow(); this.root.add(this.blob); this.t = Math.random() * 3; this.legYaw = 0; this.arm = 0; this.rel = 9; this.fall = 0; this.fallDir = 1; this.flinch = 0; this.heldId = -1; this.tok = 0; this.key = ''; }
  setAvatar(av) { // builds in the background and swaps when ready, so the old look stays until then
    if (this.av === av) return; this.av = av; const key = av.join(); if (this.key === key) return; this.key = key; const n = ++this.tok; this.char = -1;
    this.wait = buildAvatar(av).then(b => { if (n !== this.tok || this.gone) { freeAvatar(b); return; } this.setBody(b, av[0] ? 'f' : 'm'); }).catch(e => { console.warn('avatar', e); if (n === this.tok && !this.body && !this.gone) { this.setChar(av[0] ? 1 : 0); this.key = ''; } });
  }
  setBody(b, g) {
    if (this.body) { this.body.removeFromParent(); if (this.body.userData.own) freeAvatar(this.body); } this.body = b; this.root.add(b); this.b = {}; b.traverse(o => { if (o.isMesh) o.castShadow = quality == 'high'; if (o.isBone || /^Bip01/.test(o.name)) this.b[o.name] = o; });
    this.g = g; this.hip = this.b.Bip01; this.restY = this.hip.position.y; this.heldId = -1; this.held = null;
    const c = clips[g + '_idle']; this.list = c.bones.filter(n => this.b[n]).map(n => ({ o: this.b[n], i: c.idx[n], run: clips[g + '_run'].idx[n], walk: clips[g + '_walk'].idx[n], crouch: clips[g + '_crouch'].idx[n], cheer: clips[g + '_cheer'].idx[n] }));
  }
  adopt(o) { if (!o.body?.userData.own) return; const b = o.body; o.body = null; o.key = ''; o.av = null; o.tok++; this.setBody(b, b.userData.sex ? 'f' : 'm'); this.key = b.userData.key; }
  setChar(i) {
    i = models[i] ? i : +Object.keys(models)[0]; if (this.char === i || !models[i] || !clips) return; this.char = i; this.setBody(cloneSkinned(models[i]), CHARS[i].g);
  }
  mark(col) { if (!col) { if (this.ring) this.ring.visible = false; return; } if (!this.ring) { this.ring = new THREE.Mesh(Person.rg ||= new THREE.RingGeometry(.4, .5, 36).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, opacity: .85, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 })); this.ring.position.y = .014; this.ring.renderOrder = 2; this.ring.userData.noAO = true; this.root.add(this.ring); } this.ring.material.color.set(col); this.ring.visible = true; }
  hold(id) { if (this.heldId === id || !this.b) return; this.heldId = id; if (this.held) this.held.removeFromParent(); this.held = null; if (id <= 0) return; const it = ITEMS[id]; this.held = new THREE.Mesh(it.geo, it.mat); this.held.castShadow = quality == 'high'; this.held.position.set(.1, .035, 0); this.b.Bip01_R_Hand?.add(this.held); }
  worldRot(bone, axis, ang) { // rotate a bone about a direction given in body space
    if (!bone || !ang) return; bone.parent.updateWorldMatrix(true, false); bone.parent.getWorldQuaternion(_q); this.body.getWorldQuaternion(_q2); _v.copy(axis).applyQuaternion(_q2).applyQuaternion(_q.invert()); _q3.setFromAxisAngle(_v, ang); bone.quaternion.premultiply(_q3);
  }
  // s: {x,z,yaw,pitch,vx,vz,crouch,charge(0..1),alive,cheer}
  update(dt, s) {
    if (s.av && clips) this.setAvatar(s.av); else if (!s.av) this.setChar(s.char); this.root.position.set(s.x, 0, s.z); if (!this.body) return; this.t += dt; const W = this.w, ease = (k, v, r = 10) => W[k] += (v - W[k]) * Math.min(1, dt * r);
    const sp = Math.hypot(s.vx, s.vz), f = -Math.sin(s.yaw) * s.vx - Math.cos(s.yaw) * s.vz, side = -Math.cos(s.yaw) * s.vx + Math.sin(s.yaw) * s.vz; // side > 0 = left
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
    this.fall = s.alive ? 0 : Math.min(1, this.fall + dt * 1.9); const fe = this.fall < .75 ? Math.pow(this.fall / .75, 2) : 1 - Math.sin((this.fall - .75) * 4 * Math.PI) * .035;
    this.blob.visible = quality != 'high'; this.blob.scale.z = .95 + fe * 1.1; this.root.position.set(s.x, 0, s.z); this.root.rotation.set(0, s.yaw + Math.PI, 0); this.body.rotation.set(-fe * Math.PI / 2 * .985 * this.fallDir, this.legYaw * (s.alive ? .85 : 0), 0, 'XYZ'); this.body.position.set(0, fe * .13, this.fallDir * fe * .55);
    this.root.updateWorldMatrix(false, true);
    const b = this.b;
    if (s.alive) {
      const tw2 = -this.legYaw * .85; this.worldRot(b.Bip01_Spine, AY, tw2 * .5); this.worldRot(b.Bip01_Spine2, AY, tw2 * .5); const pt = -(s.pitch || 0) * (1 - W.cheer);
      this.worldRot(b.Bip01_Spine1, AX, pt * .35); this.worldRot(b.Bip01_Head, AX, pt * .4);
      if (this.flinch > 0) { this.flinch -= dt * 2.4; const k = Math.sin(Math.max(0, this.flinch) * Math.PI); this.worldRot(b.Bip01_Spine1, AX, -.5 * k); this.worldRot(b.Bip01_Head, AX, -.35 * k); }
      // throwing arm: wind up behind the head, then whip forward
      this.rel += dt; const side = (this.rel < .4 ? this.style : ITEMS[Math.max(0, this.heldId)].style) == 'side', dur = this.style == 'flick' ? .24 : side ? .42 : .34, thr = this.rel < dur ? this.rel / dur : 0; this.arm += ((s.charge > 0 ? .55 + .45 * s.charge : 0) - this.arm) * Math.min(1, dt * (s.charge > 0 ? 13 : 8));
      let up = this.arm * 2.75, fore = this.arm * 1.15, tws = -this.arm * .35; if (thr) { const k = thr < .4 ? thr / .4 : 1 - (thr - .4) / .6; up = thr < .4 ? 2.75 - 1.3 * k : 1.45 * k; fore = (1 - Math.min(1, thr / .35)) * 1.1; tws = .4 * k; }
      if (side && up > .01) { // sidearm, the whole trunk turns into it
        const a = thr ? 1 - Math.max(0, thr - .5) * 2 : this.arm, sw = thr ? Math.sin(Math.min(1, thr * 1.7) * Math.PI / 2) * a : -this.arm; this.worldRot(b.Bip01_Spine1, AY, sw * .75); this.worldRot(b.Bip01_R_UpperArm, AZ, -1.15 * a); this.worldRot(b.Bip01_R_UpperArm, AY, (thr ? 1.25 * sw : -.35 * this.arm)); this.worldRot(b.Bip01_R_Forearm, AY, thr ? 0 : .9 * this.arm);
      } else if (up > .01) { this.worldRot(b.Bip01_Spine1, AY, tws); this.worldRot(b.Bip01_R_UpperArm, AX, -up); this.worldRot(b.Bip01_R_Forearm, AX, fore); }
      else if (this.held && W.cheer < .3) { this.worldRot(b.Bip01_R_UpperArm, AX, -.3); this.worldRot(b.Bip01_R_Forearm, AX, -.75); }
      this.gotT = Math.max(0, (this.gotT || 0) - dt); this.gr = (this.gr || 0) + ((s.grab > 0 || this.gotT > 0 || s.guard ? 1 : 0) - (this.gr || 0)) * Math.min(1, dt * 22); // both hands out in front to catch
      if (this.gr > .02) for (const [S, k] of [['R', -1], ['L', 1]]) { this.worldRot(b[`Bip01_${S}_UpperArm`], AX, -1.05 * this.gr); this.worldRot(b[`Bip01_${S}_Forearm`], AX, -.55 * this.gr); this.worldRot(b[`Bip01_${S}_Forearm`], AY, k * -.3 * this.gr); }
      if (this.pu > 0) { this.pu -= dt * 3.4; const k = Math.sin(Math.max(0, this.pu) * Math.PI), S = this.lefty ? 'L' : 'R'; this.worldRot(b.Bip01_Spine1, AY, (this.lefty ? -.45 : .45) * k); this.worldRot(b[`Bip01_${S}_UpperArm`], AX, -1.5 * k); this.worldRot(b[`Bip01_${S}_Forearm`], AX, -.1 * k); } // a straight punch
    } else { this.worldRot(b.Bip01_R_UpperArm, AZ, -.9 * fe); this.worldRot(b.Bip01_L_UpperArm, AZ, .9 * fe); this.worldRot(b.Bip01_R_Thigh, AX, -.35 * fe); this.worldRot(b.Bip01_R_Calf, AX, .6 * fe); this.arm = 0; }
    if (this.held) { const sc = this.body.scale.x || 1; this.held.scale.setScalar(1 / sc); this.held.visible = s.alive && (this.rel > .3 || this.sw) && W.cheer < .4;
      const up = s.alive && s.guard && ITEMS[this.heldId]?.guard; if (up) { if (this.held.parent !== this.root) this.root.add(this.held); this.held.position.set(0, s.crouch ? .92 : 1.3, .44); this.held.rotation.set(Math.PI / 2, 0, 0); this.held.scale.setScalar(1.3); } else if (this.held.parent === this.root) { this.held.position.set(.1, .035, 0); this.held.rotation.set(0, 0, 0); b.Bip01_R_Hand?.add(this.held); } }
  }
  swingAnim(item) { if (!item) { this.pu = 1; this.lefty = !this.lefty; return; } this.throwAnim('side'); this.sw = true; }
  throwAnim(st = 'over') { this.sw = false; this.rel = 0; this.arm = 0; this.style = st; }
  dispose() { this.gone = true; this.ring?.material.dispose(); if (this.body?.userData.own) freeAvatar(this.body); this.scene.remove(this.root); this.tag?.removeFromParent(); }
}
function nameTag(name, color, dept) {
  const c = canvas(512, dept ? 164 : 112, (g, w, h) => { g.font = `700 46px ${FONT}`; g.direction = 'rtl'; const tw = Math.min(480, g.measureText(name).width + 48); g.fillStyle = 'rgba(16,28,34,.72)'; g.beginPath(); g.roundRect((w - tw) / 2, 14, tw, 84, 14); g.fill(); g.fillStyle = color; g.fillRect((w - tw) / 2 + 18, 88, tw - 36, 5); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(name, w / 2, 56, 440); if (dept) { g.font = `500 32px ${FONT}`; const dw = g.measureText(dept[0]).width + 36; g.fillStyle = dept[1]; g.beginPath(); g.roundRect((w - dw) / 2, 104, dw, 50, 8); g.fill(); g.fillStyle = '#fff'; g.fillText(dept[0], w / 2, 130, 420); } });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex(c, { repeat: false }), depthWrite: false, toneMapped: false })); s.scale.set(.92, dept ? .295 : .2, 1); if (dept) s.center.set(.5, .34); s.renderOrder = 6; s.userData.noAO = true; return s;
}
