/* ---------- player, camera, loop ---------- */
const TOUCH = matchMedia('(pointer: coarse)').matches; if (TOUCH) document.body.classList.add('touch');
const store = { get() { try { return JSON.parse(localStorage.getItem('office-fight') || '{}'); } catch { return {}; } }, set(o) { try { localStorage.setItem('office-fight', JSON.stringify(o)); } catch { } } };
const inv = []; let sel = 0, shake = 0, playing = false, renderer, camera, composer, gtao, sun, down, quality = 'high', fp = false, sens = 1, dashT = 0, dashCd = 0, stepAcc = 0, camPos = new THREE.Vector3(), locked = false, freeLook = false, paused = false;
const keys = {}, stick = { x: 0, y: 0, id: null }, look = { id: null, x: 0, y: 0 }; let tapped = false, tapAge = 0, lockT = null, firing = false, duckHold = false; const dashDir = { x: 0, z: 0 };
const dots = [];

function initScene() {
  renderer = new THREE.WebGLRenderer({ canvas: $('#view'), antialias: true, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = TOUCH ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = .9;
  scene = new THREE.Scene(); scene.background = new THREE.Color('#cfdbe4'); camera = new THREE.PerspectiveCamera(68, 1, .12, 150);
  const T = makeTextures(); buildItems(); const off = buildOffice(scene, T); indexColliders(); buildNav();
  // daylight through the north glazing
  sun = new THREE.DirectionalLight('#ffe6c2', 5.2); sun.position.set(-13, 15, -34); sun.target.position.set(0, 0, -7); sun.castShadow = true; Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 22, bottom: -22, near: 1, far: 85 }); sun.shadow.mapSize.set(TOUCH ? 1024 : 3072, TOUCH ? 1024 : 2048); sun.shadow.bias = -.0004; sun.shadow.normalBias = .03; scene.add(sun, sun.target);
  // the ceiling panels act as one broad soft source; its near plane starts under the ceiling
  down = new THREE.DirectionalLight('#fff6e8', 1.7); down.position.set(.5, 3.02, .35); down.target.position.set(0, 0, 0); down.castShadow = true; Object.assign(down.shadow.camera, { left: -22.5, right: 22.5, top: 15.5, bottom: -15.5, near: .01, far: 6 }); down.shadow.mapSize.set(TOUCH ? 1536 : 3072, TOUCH ? 1024 : 2048); down.shadow.bias = -.0006; down.shadow.normalBias = .02; down.shadow.radius = 5; scene.add(down, down.target);
  const hemi = new THREE.HemisphereLight('#f4f3ee', '#b5ada0', 1.6); scene.add(hemi);
  buildSpots(); FX.init(); for (let i = 0; i < 16; i++) { const d = new THREE.Mesh(new THREE.SphereGeometry(.017, 8, 6), new THREE.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: .85 - i * .045, depthWrite: false })); d.visible = false; d.userData.noAO = true; scene.add(d); dots.push(d); }
  // light the room with a capture of itself, twice for a second bounce
  const pm = new THREE.PMREMGenerator(renderer); for (let i = 0; i < 2; i++) { scene.position.set(4, -1.7, 2.6); scene.updateMatrixWorld(true); off.statics.forEach(m => { m.matrixAutoUpdate = true; m.updateMatrixWorld(true); }); const rt = pm.fromScene(scene, .02, .1, 200); scene.position.set(0, 0, 0); scene.updateMatrixWorld(true); scene.environment = rt.texture; scene.environmentIntensity = 1.25; hemi.intensity = .4; }
  off.statics.forEach(m => { m.matrixAutoUpdate = false; }); pm.dispose();
  const ao = new THREE.TextureLoader().load('assets/floor-ao.webp', t => { for (const k of ['carpet', 'marble']) { const m = off.M[k]; m.aoMap = t; m.aoMapIntensity = 1; t.channel = 1; m.needsUpdate = true; } }, undefined, () => { }); ao.flipY = false;
  off.statics.filter(m => m.name == 'carpet' || m.name == 'marble').forEach(m => { const p = m.geometry.attributes.position, u = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { u[i * 2] = (p.getX(i) + W2) / (W2 * 2); u[i * 2 + 1] = (p.getZ(i) + D2) / (D2 * 2); } m.geometry.setAttribute('uv1', new THREE.BufferAttribute(u, 2)); });
}
function initComposer() {
  const rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 }); composer = new EffectComposer(renderer, rt); composer.addPass(new RenderPass(scene, camera));
  gtao = new GTAOPass(scene, camera, 1, 1); gtao.updateGtaoMaterial({ radius: .55, distanceExponent: 1.4, thickness: 1.2, scale: 1.15, samples: 12, screenSpaceRadius: false }); gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 5, rings: 2, samples: 12 }); gtao.blendIntensity = .9;
  const ov = gtao.overrideVisibility.bind(gtao); gtao.overrideVisibility = function () { ov(); const c = this._visibilityCache; scene.traverse(o => { if (o.userData.noAO) { if (!c.has?.(o)) c.set?.(o, o.visible); o.visible = false; } }); };
  composer.addPass(gtao); composer.addPass(new OutputPass()); 
}
let sizeKey = '', wantSize = false;
function resize() { const w = innerWidth, h = innerHeight, pr = Math.min(devicePixelRatio || 1, quality == 'high' ? 1.5 : TOUCH ? 1.4 : 1) * dyn, key = [w, h, pr].join(); if (key === sizeKey) return; sizeKey = key; renderer.setPixelRatio(pr); renderer.setSize(w, h, false); if (composer) { composer.setPixelRatio(pr); composer.setSize(w, h); } camera.aspect = w / h; camera.fov = w < h ? 78 : 66; camera.updateProjectionMatrix(); }
let dyn = 1;
let shadowJob = 0; const plain = new Map();
function setQuality(q) { // 'low' keeps one still shadow map for the furniture and soft blobs under people
  quality = q; const hi = q == 'high'; if (hi && !composer) initComposer(); shadowJob = 4; wantSize = true;
  scene.traverse(o => { if (o.isSkinnedMesh) o.castShadow = hi; if (!o.userData.fixed || !o.material.normalMap && !plain.has(o.material)) return; const m = o.material; if (!plain.has(m)) plain.set(m, m.normalMap); m.normalMap = hi ? plain.get(m) : null; m.needsUpdate = true; }); $('#qual').textContent = 'الجرافيك: ' + (q == 'high' ? 'عالي' : 'سريع'); }

/* thumbnails for the item slots and the winner's portrait */
function thumbs() {
  const S = 160, s = new THREE.Scene(); s.environment = scene.environment; s.environmentIntensity = 1.5; const l = new THREE.DirectionalLight('#fff', 2.6); l.position.set(-1, 2, 3); s.add(l); const cam = new THREE.PerspectiveCamera(24, 1, .01, 20), out = canvas(S, S, () => { }), g = out.getContext('2d'); renderer.setPixelRatio(1); renderer.setSize(S, S, false); renderer.setClearColor(0, 0); 
  const shot = () => { renderer.setRenderTarget(null); renderer.clear(); renderer.render(s, cam); g.clearRect(0, 0, S, S); g.drawImage(renderer.domElement, 0, 0); return out.toDataURL('image/png'); };
  if (!UI.icons.length) ITEMS.forEach(it => { const m = new THREE.Mesh(it.geo, it.mat), r = it.geo.boundingSphere.radius, c = it.geo.boundingSphere.center; m.position.copy(c).negate(); const h = new THREE.Group(); h.add(m); h.rotation.set(.75, -.6, 0); s.add(h); cam.position.set(0, 0, r / Math.sin(.21) * 1.02); cam.lookAt(0, 0, 0); UI.icons.push(shot()); s.remove(h); });
  sizeKey = ''; resize();
}
function portrait(e) { // a photo of whoever is standing there now
  if (!e.person.b) return ''; const S = 200, s = new THREE.Scene(), p = e.person, r = p.root; s.environment = scene.environment; s.environmentIntensity = 1.5; const l = new THREE.DirectionalLight('#fff', 2.6), cam = new THREE.PerspectiveCamera(24, 1, .01, 20), out = canvas(S, S, () => { }); const held = p.held?.visible; if (p.held) p.held.visible = false;
  try { s.add(r); r.updateWorldMatrix(true, true); p.b.Bip01_Head.getWorldPosition(_v); const f = e.yaw, fx = -Math.sin(f), fz = -Math.cos(f); l.position.set(_v.x + fx * 3 - fz, _v.y + 2, _v.z + fz * 3 + fx); l.target.position.copy(_v); s.add(l, l.target); cam.position.set(_v.x + fx * 1.2 + fz * .25, _v.y + .1, _v.z + fz * 1.2 - fx * .25); cam.lookAt(_v.x, _v.y + .035, _v.z); renderer.setPixelRatio(1); renderer.setSize(S, S, false); renderer.setRenderTarget(null); renderer.setClearColor(0, 0); renderer.clear(); renderer.render(s, cam); out.getContext('2d').drawImage(renderer.domElement, 0, 0); } finally { scene.add(r); if (p.held) p.held.visible = held; sizeKey = ''; resize(); } return out.toDataURL('image/png');
}
const save = () => store.set({ ...opt, quality, sens, muted: !Snd.on });

function play() {
  opt.name = $('#name').value.trim().slice(0, 18) || 'موظف جديد'; opt.av = avClean(opt.av); save(); camera.clearViewOffset(); sizeKey = ''; resize(); Snd.start(); Net.join(opt.floor); me = ent(Net.id, 'me'); me.av = opt.av; me.person.adopt(doll); doll.root.visible = false; setName(me, opt.name, opt.dept); me.active = -1; me.alive = true; me.x = 0; me.z = 7.6; G.r = 0; G.ph = 'w'; G.w = {}; G.u = 0; phaseSeen = ''; startAt = performance.now(); playing = true; document.body.classList.add('playing'); if (TOUCH) document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }).catch(() => { }); resumeLook(); UI.lp = ''; UI.inv(); UI.dirty = true;
}
function quit() { playing = false; paused = false; Net.leave(); for (const id of [...ents.keys()]) drop(id); shots.forEach(s => scene.remove(s.m)); shots.length = 0; seen.clear(); events.t.length = events.h.length = events.p.length = 0; me = null; sizeKey = ''; UI.say(''); UI.end(undefined); UI.threat(null); dots.forEach(d => d.visible = false); document.body.classList.remove('playing', 'out', 'paused'); document.exitPointerLock?.(); }
let startAt = 0;

/* input */
function resumeLook() { paused = false; document.body.classList.remove('paused'); if (TOUCH || freeLook) return; try { const p = $('#view').requestPointerLock?.(); p?.catch?.(() => { freeLook = true; }); } catch { freeLook = true; } setTimeout(() => { if (!document.pointerLockElement) freeLook = true; }, 900); }
document.addEventListener('pointerlockchange', () => { const l = !!document.pointerLockElement; if (l) freeLook = false; if (locked && !l && playing) { paused = true; firing = false; document.body.classList.add('paused'); } locked = l; });
document.addEventListener('pointerlockerror', () => { freeLook = true; });
const turn = (dx, dy, k) => { if (!me) return; me.yaw -= dx * k * sens; me.pitch = Math.max(-1.1, Math.min(1.0, me.pitch - dy * k * sens)); };
document.addEventListener('mousemove', e => { if (playing && !paused && !TOUCH && (locked || freeLook)) turn(e.movementX, e.movementY, .0023); });
// in the menu, dragging the scene turns the figure
{ let id = null, px = 0; const v = $('#view'); v.addEventListener('pointerdown', e => { if (!playing) { id = e.pointerId; px = e.clientX; } }); addEventListener('pointermove', e => { if (e.pointerId === id && !playing) { dollTurn += (e.clientX - px) * .011; px = e.clientX; } }); for (const n of ['pointerup', 'pointercancel']) addEventListener(n, e => { if (e.pointerId === id) id = null; }); }
$('#view').addEventListener('mousedown', e => { if (!playing || TOUCH) return; if (e.button == 0) { if (me && !alive(me)) nextSpec(); else firing = true; } if (e.button == 2) duckHold = true; }); addEventListener('mouseup', e => { if (e.button == 0 && !TOUCH) firing = false; if (e.button == 2) duckHold = false; }); addEventListener('contextmenu', e => { if (playing) e.preventDefault(); });
addEventListener('wheel', e => { if (playing && !paused) { sel = (sel + (e.deltaY > 0 ? 1 : inv.length)) % (inv.length + 1); UI.inv(); } }, { passive: true });
addEventListener('keydown', e => { if (!playing || /INPUT|SELECT/.test(e.target.tagName)) return; if (e.code == 'Escape' && !locked) { paused = !paused; document.body.classList.toggle('paused', paused); return; } keys[e.code] = true; if (e.repeat) return; if (e.code == 'Space') { e.preventDefault(); dash(); } if (e.code == 'KeyV') fp = !fp; if (/^Digit[1-4]$/.test(e.code)) { const i = +e.code[5] - 1; if (i <= inv.length) { sel = i; UI.inv(); } } if (e.code == 'KeyQ') { sel = (sel + 1) % (inv.length + 1); UI.inv(); } });
addEventListener('keyup', e => { keys[e.code] = false; }); addEventListener('blur', () => { for (const k in keys) keys[k] = false; firing = false; stick.x = stick.y = 0; });
$('#view').addEventListener('pointerdown', e => { if (!playing || e.pointerType == 'mouse' || paused) return; if (me && !alive(me)) { nextSpec(); return; } if (e.clientX < innerWidth * .42 && stick.id == null) { stick.id = e.pointerId; stick.ox = e.clientX; stick.oy = e.clientY; const s = $('#stick'); s.style.left = e.clientX + 'px'; s.style.top = e.clientY + 'px'; s.classList.add('on'); } else if (look.id == null) { look.id = e.pointerId; look.x = e.clientX; look.y = e.clientY; look.t = e.timeStamp; look.slop = 0; } });
addEventListener('pointermove', e => { if (e.pointerId === stick.id) { let x = (e.clientX - stick.ox) / 40, y = (e.clientY - stick.oy) / 40; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; stick.ox = e.clientX - x * 40; stick.oy = e.clientY - y * 40; $('#stick').style.left = stick.ox + 'px'; $('#stick').style.top = stick.oy + 'px'; } if (l < .18) x = y = 0; else if (l > .7) { const m = Math.hypot(x, y); x /= m; y /= m; } stick.x = x; stick.y = y; $('#stick i').style.transform = `translate(${x * 34}px,${y * 34}px)`; } else if (e.pointerId === look.id) { const dx = e.clientX - look.x, dy = e.clientY - look.y, dt = Math.max(4, e.timeStamp - look.t); look.t = e.timeStamp; look.x = e.clientX; look.y = e.clientY; if (look.slop > 0) { look.slop -= Math.hypot(dx, dy); return; } turn(dx, dy * .75, .0066 + Math.min(.0062, Math.hypot(dx, dy) / dt * .0034)); look.at = performance.now(); } });
const up = e => { if (e.pointerId === stick.id) { stick.id = null; stick.x = stick.y = 0; $('#stick').classList.remove('on'); $('#stick i').style.transform = ''; } if (e.pointerId === look.id) look.id = null; }; addEventListener('pointerup', up); addEventListener('pointercancel', up);
{ const b = $('#fire'); b.addEventListener('pointerdown', e => { e.preventDefault(); firing = true; tapped = true; tapAge = 0; if (look.id == null) { look.id = e.pointerId; look.x = e.clientX; look.y = e.clientY; look.t = e.timeStamp; look.slop = 14; } try { b.setPointerCapture(e.pointerId); } catch { } }); const f = () => { firing = false; }; b.addEventListener('pointerup', f); b.addEventListener('pointercancel', () => { firing = false; if (me) me.charge = 0; }); $('#dash').addEventListener('pointerdown', e => { e.preventDefault(); dash(); }); const d = $('#duck'); d.addEventListener('pointerdown', e => { e.preventDefault(); duckHold = !duckHold; d.classList.toggle('on', duckHold); }); }
function wish() { let x = stick.x, y = stick.y; if (keys.KeyD || keys.ArrowRight) x += 1; if (keys.KeyA || keys.ArrowLeft) x -= 1; if (keys.KeyS || keys.ArrowDown) y += 1; if (keys.KeyW || keys.ArrowUp) y -= 1; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } const c = Math.cos(me.yaw), s = Math.sin(me.yaw); return { x: x * c + y * s, z: -x * s + y * c, l: Math.min(1, l) }; }
function dash() { if (!me || !alive(me) || dashCd > 0 || paused) return; const w = wish(); if (w.l < .2) { const k = Math.random() < .5 ? 1 : -1; w.x = Math.cos(me.yaw) * k; w.z = -Math.sin(me.yaw) * k; w.l = 1; } dashDir.x = w.x / w.l; dashDir.z = w.z / w.l; dashT = .24; dashCd = 1.3; Snd.noise(null, { f: 420, to: 1100, a: .2, d: .2 }); }
function nextSpec() { const l = living(); if (!l.length) { spectate = null; return; } spectate = l[(l.indexOf(spectate) + 1) % l.length]; }

/* player */
const fwd = new THREE.Vector3(), aimP = new THREE.Vector3(), hand = new THREE.Vector3();
function playerTick(dt) {
  dashCd = Math.max(0, dashCd - dt); me.safe -= dt; $('#dashbar').style.transform = `scaleX(${1 - dashCd / 1.3})`; const ok = me.alive && !paused, w = ok ? wish() : { x: 0, z: 0, l: 0 };
  me.crouch = ok && (duckHold || keys.ControlLeft || keys.KeyC); let sp = me.crouch ? 1.9 : keys.ShiftLeft ? 1.9 : 4.5; if (me.charge > 0) sp *= 1 - .3 * ITEMS[me.held].mass; if (dashT > 0) { dashT -= dt; me.vx = dashDir.x * 9; me.vz = dashDir.z * 9; } else { const k = 1 - Math.exp(-dt * (w.l > .1 ? 20 : 26)); me.vx += (w.x * sp - me.vx) * k; me.vz += (w.z * sp - me.vz) * k; } if (!me.alive) me.vx = me.vz = 0;
  const ox = me.x, oz = me.z; me.x += me.vx * dt; me.z += me.vz * dt; pushOut(me); if (dt > 0) { const rx = (me.x - ox) / dt, rz = (me.z - oz) / dt; if (Math.hypot(rx, rz) < Math.hypot(me.vx, me.vz)) { me.vx = rx; me.vz = rz; } }
  stepAcc += Math.hypot(me.vx, me.vz) * dt; if (stepAcc > 1.35) { stepAcc = 0; Snd.step(null, me.z > 8); }
  if (ok) for (let i = 0; i < spots.length && inv.length < 3; i++) { const s = spots[i]; if (s.back <= 0 && Math.abs(s.x - me.x) < 1.15 && Math.abs(s.z - me.z) < 1.15 && Math.hypot(s.x - me.x, s.z - me.z) < 1.15) { if (takeSpot(i, true)) { inv.push(s.item); if (sel == 0) sel = inv.length; Snd.pick(); UI.inv(); } } }
  me.held = sel ? inv[sel - 1] : 0; me.cool = Math.max(0, (me.cool || 0) - dt); const can = ok && alive(me) && G.ph == 'p' && me.cool <= 0;
  if (can && (firing || tapped)) { me.charge = Math.min(1, Math.max(.01, me.charge + dt / ITEMS[me.held].wind)); if (!firing) shoot(); } else if (can && me.charge > 0) shoot(); else if (!can) me.charge = 0; if (tapped && (tapAge += dt) > .4) tapped = false; // a tap during the arm's return still counts
  $('#cross').style.setProperty('--p', me.charge);
}
function aimAt(power) {
  camera.getWorldDirection(fwd); const o = camera.position, far = { x: o.x + fwd.x * 45, y: o.y + fwd.y * 45, z: o.z + fwd.z * 45 }; let t = segHit(o, far) * 45; const it = ITEMS[me.held];
  for (const e of ents.values()) { if (e === me || !alive(e)) continue; const cy = e.crouch ? .7 : 1.15, dx = e.x - o.x, dy = cy - o.y, dz = e.z - o.z, d = dx * fwd.x + dy * fwd.y + dz * fwd.z; if (d < 1 || d > t + .5) continue; const px = o.x + fwd.x * d - e.x, pz = o.z + fwd.z * d - e.z, py = o.y + fwd.y * d, off = Math.hypot(px, pz); if (off < .33 && py > 0 && py < height(e)) t = Math.min(t, d); }
  t = Math.min(t, 9.5); // never lob at the far wall when the shot is meant for someone nearer
  aimP.set(o.x + fwd.x * t, o.y + fwd.y * t, o.z + fwd.z * t); handPos(me, hand); const v = it.v * (.78 + .22 * power); if (!lockT) return aimVelocity(hand, aimP, v, it); const y = lockT.crouch ? .72 : 1.2; aimP.set(lockT.x, y, lockT.z); aimVelocity(hand, aimP, v, it); const l = airTime * .97; aimP.set(lockT.x + lockT.vx * l, y, lockT.z + lockT.vz * l); return aimVelocity(hand, aimP, v, it);
}
// touch screens: the enemy nearest the middle of the view is marked, thrown at with lead, and the view leans gently towards them
function lockOn(dt) {
  const mk = $('#lock'); let best = null; if (alive(me) && !paused && G.ph != 'e') { let bs = 1e9; for (const e of ents.values()) { if (e === me || !alive(e)) continue; const dx = e.x - camera.position.x, dz = e.z - camera.position.z, d = Math.hypot(dx, dz); if (d > 17) continue; const a = Math.abs(((Math.atan2(-dx, -dz) - me.yaw + Math.PI * 5) % (Math.PI * 2)) - Math.PI); if (TOUCH ? a > (e === lockT ? .5 : .38) : a > .05 + .3 / d || Math.abs(Math.atan2(1.1 - camera.position.y, d) - me.pitch) > .06 + .75 / d) /* a mouse only gets help when it is practically on the body */ continue; const s = a * 9 + d * .22 - (e === lockT ? 1 : 0); if (s < bs && segHit({ x: me.x, y: 1.6, z: me.z }, { x: e.x, y: e.crouch ? .95 : 1.45, z: e.z }) >= .999 && segHit(camera.position, { x: e.x, y: 1.4, z: e.z }) >= .999) { bs = s; best = e; } } }
  lockT = best; if (!best) { mk.style.opacity = 0; return; }
  if (TOUCH && performance.now() - (look.at || 0) > 220) { const dx = best.x - camera.position.x, dz = best.z - camera.position.z, da = ((Math.atan2(-dx, -dz) - me.yaw + Math.PI * 5) % (Math.PI * 2)) - Math.PI, k = 1 - Math.exp(-dt * (firing ? 5 : 2.4)); me.yaw += da * k; const tp = Math.atan2((best.crouch ? .8 : 1.2) - camera.position.y, Math.hypot(dx, dz)); me.pitch += (tp - me.pitch) * k * .7; }
}
function drawLock() { if (!lockT) return; const mk = $('#lock'); _v.set(lockT.x, lockT.crouch ? .72 : 1.2, lockT.z).project(camera); if (_v.z > 1) { mk.style.opacity = 0; return; } const d = Math.hypot(lockT.x - camera.position.x, lockT.z - camera.position.z), s = Math.max(.45, Math.min(1.5, 5 / d)); mk.style.opacity = 1; mk.style.transform = `translate(${(_v.x * .5 + .5) * innerWidth}px,${(.5 - _v.y * .5) * innerHeight}px) translate(-50%,-50%) scale(${s})`; }
const buzz = ms => { try { navigator.vibrate?.(ms); } catch { } };
function shoot() { tapped = false; const mass = ITEMS[me.held].mass; buzz(8 + mass * 22); const p = me.charge; me.charge = 0; const v = aimAt(p); launch(me, me.held, hand, v, true); me.cool = ITEMS[me.held].cool; shake = Math.max(shake, mass * .09); if (sel) { inv.splice(sel - 1, 1); sel = Math.min(sel, inv.length); } UI.inv(); }
function arc() { const on = me && me.charge > .35 && alive(me); if (!on) { if (dots[0].visible) dots.forEach(d => d.visible = false); return; } const v = aimAt(me.charge), p = hand.clone(), it = ITEMS[me.held]; for (const d of dots) { for (let j = 0; j < 5; j++) { const sp = v.length(); v.y -= pull(it, sp) * .009; v.multiplyScalar(1 - it.k * sp * .009); p.addScaledVector(v, .009); } d.position.copy(p); d.visible = p.y > .02; } }
const piv = new THREE.Vector3(), want = new THREE.Vector3(); let camH = 1.55;
function cameraTick(dt) {
  let t = me, yaw = me.yaw, pitch = me.pitch; if (!alive(me) && G.ph != 'w') { if (me.person.fall >= 1 && inRound(me) === false || !me.alive && me.person.fall >= 1) { if (!spectate || !alive(spectate)) { spectate = null; nextSpec(); } if (spectate) t = spectate; } }
  const w = G.ph == 'e' ? ents.get(G.win) : null; if (w) { t = w; yaw = w.yaw + Math.PI + Math.sin(performance.now() / 2600) * .35; pitch = -.06; } // turn round to the winner's face
  const own = !w && t === me && me.alive; camH += ((t.crouch ? 1.12 : 1.58) - camH) * Math.min(1, dt * 11); const c = Math.cos(yaw), s = Math.sin(yaw), cp = Math.cos(pitch); fwd.set(-s * cp, Math.sin(pitch), -c * cp); const first = fp && own; if (t.person) t.person.root.visible = !first;
  if (Math.hypot(t.x - camX, t.z - camZ) > 3) { camX = t.x; camZ = t.z; } const ck = 1 - Math.exp(-dt * 24); camX += (t.x - camX) * ck; camZ += (t.z - camZ) * ck; piv.set(camX, camH, camZ); if (first) { camera.position.set(t.x - s * .05, camH + .06, t.z - c * .05); } else { const sh = innerWidth < innerHeight ? .34 : .52, back = own ? (me.charge > 0 ? 1.75 : 2.15) + (innerWidth < innerHeight ? .8 : 0) : 2.9; let u = segHit(piv, want.set(piv.x + c * sh, piv.y + .12, piv.z - s * sh)); camS += (u - camS) * (1 - Math.exp(-dt * 14)); u = Math.min(camS, u + .25); piv.set(piv.x + c * sh * u * .9, piv.y + .12 * u, piv.z - s * sh * u * .9); want.set(piv.x - fwd.x * back, Math.min(CEIL - .15, Math.max(.2, piv.y - fwd.y * back)), piv.z - fwd.z * back); u = segHit(piv, want, 'soft'); const goal = Math.max(.25, Math.hypot(want.x - piv.x, want.y - piv.y, want.z - piv.z) * u - .14); camD += (goal - camD) * (1 - Math.exp(-dt * (goal < camD ? 22 : 5))); const L = Math.hypot(want.x - piv.x, want.y - piv.y, want.z - piv.z); camera.position.lerpVectors(piv, want, Math.min(1, camD / L)); if (t.person && camD < .75) t.person.root.visible = false; }
  shake = Math.max(0, shake - dt); const k = shake * .08; camera.position.x += (Math.random() - .5) * k; camera.position.y += (Math.random() - .5) * k; camera.rotation.set(pitch, yaw, 0, 'YXZ'); Snd.ear = { x: camera.position.x, z: camera.position.z, yaw };
}
let camD = 2, camX = 0, camZ = 0, camS = 1;
function threat() { if (!me || !alive(me)) return UI.threat(null); let b = null, bt = .8; for (const s of shots) { if (!s.live || s.owner === me.id) continue; const dx = me.x - s.p.x, dz = me.z - s.p.z, v2 = s.v.x ** 2 + s.v.z ** 2, t = (dx * s.v.x + dz * s.v.z) / Math.max(v2, 1); if (t < 0 || t > bt) continue; if (Math.hypot(dx - s.v.x * t, dz - s.v.z * t) < 1) { b = s; bt = t; } } if (!b) return UI.threat(null); if (!b.warn) { b.warn = true; Snd.noise(b.p, { f: 900, to: 2300, a: .3, d: .25, q: 2 }); } const dx = b.p.x - me.x, dz = b.p.z - me.z; UI.threat(me.yaw + Math.atan2(dx, -dz)); }

let last = 0, slow = 0, fast = 0, frame = 0, menuT = 0;
function loop(now) { requestAnimationFrame(loop); const raw = (now - last) / 1000; last = now; soft += (Math.min(.05, raw) - soft) * .35; tick(soft, now, raw); } // evened-out step hides uneven frame pacing
let soft = 1 / 60;
function tick(dt, now, raw = dt) {
  frame++; if (wantSize) { wantSize = false; resize(); } // resizing blanks the canvas, so only right before a draw
  if (playing) {
    if (me.id !== Net.id) { ents.delete(me.id); for (const k in G.w) if (k === me.id) { G.w[Net.id] = G.w[k]; delete G.w[k]; } if (G.win === me.id) G.win = Net.id; me.id = Net.id; ents.set(me.id, me); }
    const humans = Net.peers.size; readPeers(); const host = isHost() && (!Net.room || now - startAt > 1600);
    if (host) { if (humans && !tick.h && G.ph == 'p' && G.r) begin(); hostTick(dt); } else if (!isHost()) G.u -= dt; tick.h = humans; onPhase();
    playerTick(dt); for (const e of ents.values()) { if (e === me) continue; if (e.kind == 'bot' && isHost()) botTick(e, dt); else follow(e, dt); }
    lockOn(dt); cameraTick(dt); camera.updateMatrixWorld(); drawLock(); stepShots(dt); stepSpots(dt); arc(); threat(); UI.tick(); Net.send(now, makeState);
    for (const e of ents.values()) { const show = inRound(e) || G.ph == 'w'; if (e !== me && e !== spectate) e.person.root.visible = show; if (e === me && !inRound(me) && G.ph != 'w') e.person.root.visible = false; e.person.hold(alive(e) && G.ph != 'e' ? e.held : -1); e.person.update(dt, { ...e, alive: e.alive, cheer: G.ph == 'e' && G.win === e.id }); if (e.tag) { const d = Math.hypot(e.x - camera.position.x, e.z - camera.position.z); e.tag.visible = show && e.alive && d > 1.4; e.tag.position.set(e.x, height(e) + .24, e.z); const k = Math.max(.75, Math.min(2.2, d / 6)); e.tag.scale.set(.92 * k, .2 * k, 1); } }
  } else menuView(dt);
  FX.step(dt); const hi = quality == 'high'; renderer.shadowMap.autoUpdate = false; sun.shadow.autoUpdate = false; down.shadow.autoUpdate = false; if (hi || shadowJob > 0) { shadowJob--; renderer.shadowMap.needsUpdate = true; down.shadow.needsUpdate = true; if (!hi || frame < 4 || frame % 3 == 0) sun.shadow.needsUpdate = true; }
  if (hi && composer) composer.render(dt); else renderer.render(scene, camera);
  // step the picture quality down when the machine cannot keep up
  if (raw < .5 && !document.hidden && !self.__still) { if (raw > 1 / 38) slow += raw; else slow = Math.max(0, slow - raw * .7); if (slow > 2.2) { slow = 0; if (quality == 'high') setQuality('low'); else if (dyn > .75) { dyn -= .12; wantSize = true; } } }
}
const extras = [];
function menuDoll() { doll = new Person(scene); }

async function boot() {
  const o = store.get(); Object.assign(opt, { name: typeof o.name == 'string' ? o.name.slice(0, 18) : '', dept: num(o.dept, 0, DEPTS.length - 1) | 0, av: Array.isArray(o.av) ? avClean(o.av) : null, floor: num(o.floor, 1, 5, 1) | 0, bots: num(o.bots, 0, 5, 4) | 0, lives: num(o.lives, 1, 3, 1) | 0 }); sens = num(o.sens, .3, 2.5, 1); if (o.muted) Snd.mute(true);
  $('#name').value = opt.name; $('#name').oninput = () => { opt.name = $('#name').value; save(); }; $('#sens').value = sens; $('#sens').oninput = e => { sens = +e.target.value; save(); };
  const group = (id, key, list, label) => { const f = $(id); f.replaceChildren(...list.map(v => { const l = el('label'), r = el('input'); r.type = 'radio'; r.name = key; r.id = key + v; r.checked = opt[key] === v; r.onchange = () => { opt[key] = v; save(); }; l.append(r, el('span', '', label(v))); return l; })); };
  const floors = () => group('#floors', 'floor', [1, 2, 3, 4, 5], v => ar(v) + (Net.counts[v] ? ` (${ar(Net.counts[v])})` : '')); floors(); group('#bots', 'bots', [0, 2, 4, 5], v => ar(v)); group('#lives', 'lives', [1, 2, 3], v => ar(v)); editor(!!opt.av && !!opt.name.trim()); let cs = '';
  if (self.__public) { opt.floor = 1; const inv = async e => { const b = e.currentTarget, u = location.href, t = b.textContent; try { if (TOUCH && navigator.share) { await navigator.share({ title: 'حرب المكتب', text: 'تعالى العب معايا حرب المكتب', url: u }); return; } await navigator.clipboard.writeText(u); b.textContent = 'اتنسخ، ابعته لصحابك'; } catch (x) { if (x.name == 'AbortError') return; b.textContent = u; b.style.userSelect = 'text'; return; } setTimeout(() => b.textContent = t, 2500); }; $('#invite').onclick = inv; $('#invite2').onclick = inv; }
  // a page in the background stops drawing, so it steps out and lets someone else run the round
  document.addEventListener('visibilitychange', () => { if (!playing) return; if (document.hidden) { firing = false; Net.leave(); } else { Net.join(opt.floor); startAt = performance.now(); } });
  Net.connect(() => { if (self.__public) { $('#live').textContent = Net.status != 'live' ? 'بيوصّل بالغرفة...' : Net.names?.length ? 'في المكتب دلوقتي: ' + Net.names.join('، ') : 'ابعت اللينك لصحابك، وأي حد يفتحه هيدخل معاك هنا'; return; } const k = JSON.stringify(Net.counts); if (k !== cs) { cs = k; floors(); } $('#live').textContent = Net.status == 'live' ? 'متصل: أي حد يفتح اللينك ويختار نفس الدور هيلعب معاك' : 'اللعب الأونلاين بيشتغل لما تفتح اللعبة من لينك claude.ai'; });
  $('#menu form').onsubmit = e => { e.preventDefault(); if ($('#lobby').hidden) finishCard(); else if (ready) play(); }; $('#resume').onclick = resumeLook; $('#quit').onclick = quit; $('#menuBtn').onclick = () => { paused = true; document.body.classList.add('paused'); }; const mu = $('#mute'), ml = () => mu.textContent = 'الصوت: ' + (Snd.on ? 'شغال' : 'مقفول'); ml(); mu.onclick = () => { Snd.mute(Snd.on); ml(); save(); }; $('#qual').onclick = () => { dyn = 1; slow = 0; setQuality(quality == 'high' ? 'low' : 'high'); save(); };
  await Promise.race([Promise.all(['500', '700', '800'].map(w => document.fonts.load(`${w} 40px Alexandria`, 'مكتب'))), new Promise(r => setTimeout(r, 2500))]).catch(() => { });
  await new Promise(r => setTimeout(r, 30)); const go = $('#go'); let ready = false;
  try { initScene(); } catch (e) { console.error(e); go.textContent = 'المتصفح ده مش بيدعم الـ 3D'; return; }
  setQuality(o.quality || (TOUCH ? 'low' : 'high')); thumbs(); addEventListener('resize', () => { wantSize = true; }); if (!self.__still) requestAnimationFrame(t => { last = t; loop(t); });
  const good = await loadPeople(p => { go.textContent = 'الموظفين في الطريق ' + ar(Math.round(p * 100)) + '٪'; }); if (!Object.keys(models).length || !clips) { go.textContent = 'تعذر تحميل الشخصيات، حدّث الصفحة'; return; }
  menuDoll(); ready = true; go.disabled = false; go.textContent = 'ادخل المكتب'; self.__ready = good;
}
self.__game = { Snd, G, ents, shots, opt, Net, get me() { return me; }, tick, play, quit, spots, colliders, UI, inv, get camera() { return camera; }, get renderer() { return renderer; }, get scene() { return scene; }, setFire: v => firing = v, near, extras };
boot();
