/* ---------- wrecking the place ----------
   Breakable things stay part of the big baked meshes, so they cost nothing until hit. Breaking one
   pulls its triangles out of the mesh; what can fall over tumbles away as a loose copy.
   Whoever broke it announces it, and the host repeats the full list for anybody who missed that. */
const KIND = { glass: { need: 6, le: 350 }, monitor: { need: 3, le: 4200 }, plant: { need: 3.5, le: 600 }, cooler: { need: 5, le: 2500 } };
const debris = []; let navOld = false;
const centre = b => { const c = b.cols[0]; return new THREE.Vector3((c.x0 + c.x1) / 2, (c.y0 + c.y1) / 2, (c.z0 + c.z1) / 2); };
function breakIt(i, own, dx = 0, dz = 0) {
  const b = breaks[i]; if (!b || !b.on) return false; b.on = false; const c = centre(b), glass = b.type == 'glass'; for (const q of b.cols) q.off = true; navOld = navOld || glass || b.type != 'monitor'; shadowJob = Math.max(shadowJob, 2);
  let g = null; if (!glass) { g = new THREE.Group(); if (debris.length > (TOUCH ? 9 : 24)) scene.remove(debris.shift().g); }
  for (const p of b.parts) {
    const a = p.mesh.geometry.attributes; if (g) { const n = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'uv', 'color']) if (a[k]) { const z = a[k].itemSize; n.setAttribute(k, new THREE.BufferAttribute(a[k].array.slice(p.start * z, (p.start + p.count) * z), z)); } n.translate(-c.x, -c.y, -c.z); const m = new THREE.Mesh(n, p.k == 'screen' ? deadScreen() : p.mesh.material); m.castShadow = quality == 'high'; g.add(m); }
    p.keep = a.position.array.slice(p.start * 3, (p.start + p.count) * 3); for (let k = p.start; k < p.start + p.count; k++) a.position.array[k * 3 + 1] = -60; a.position.addUpdateRange(p.start * 3, p.count * 3); a.position.needsUpdate = true;
  }
  if (g) { g.position.copy(c); scene.add(g); const l = Math.hypot(dx, dz) || 1; debris.push({ g, v: new THREE.Vector3(dx / l * 2.2, 1.6, dz / l * 2.2), ax: dz / l * 5, az: -dx / l * 5, low: b.type == 'monitor' ? .06 : .17, spin: Math.random() * 3 - 1.5 }); }
  FX.shatter(b.cols[0], glass ? 70 : b.type == 'monitor' ? 18 : 12, glass || b.type == 'monitor' ? 11 : b.type == 'cooler' ? 12 : 13); if (b.type == 'cooler') for (let k = 0; k < 14; k++) FX.burst(c, 12, 2); Snd.crash(c, b.type);
  if (own) { events.k.push([seq++, i, G.r]); if (events.k.length > 8) events.k.shift(); } return true;
}
let dead = null; const deadScreen = () => dead ||= new THREE.MeshStandardMaterial({ roughness: .2, map: tex(canvas(128, 128, g => { g.fillStyle = '#0b0d10'; g.fillRect(0, 0, 128, 128); g.strokeStyle = '#9fb4c0'; for (let i = 0; i < 26; i++) { g.lineWidth = .6 + Math.random(); g.beginPath(); g.moveTo(64, 60); const a = i * .242, r = 20 + Math.random() * 70; g.lineTo(64 + Math.cos(a) * r * .5, 60 + Math.sin(a + .1) * r * .5); g.lineTo(64 + Math.cos(a) * r, 60 + Math.sin(a) * r); g.stroke(); } })) });
function mendAll() { // a clean office for every round
  let any = false; for (const b of breaks) if (!b.on) { any = b.on = true; for (const q of b.cols) q.off = false; for (const p of b.parts) { const a = p.mesh.geometry.attributes.position; a.array.set(p.keep, p.start * 3); a.addUpdateRange(p.start * 3, p.count * 3); a.needsUpdate = true; p.keep = null; } }
  for (const d of debris) scene.remove(d.g); debris.length = 0; if (any) { navOld = true; shadowJob = Math.max(shadowJob, 2); }
}
const bill = () => breaks.reduce((n, b) => n + (b.on ? 0 : KIND[b.type].le), 0);
function stepDebris(dt) {
  if (navOld) { navOld = false; buildNav(); }
  for (const d of debris) { if (d.rest) continue; const p = d.g.position; d.v.y -= 9.8 * dt; p.addScaledVector(d.v, dt); d.g.rotation.x += d.ax * dt; d.g.rotation.z += d.az * dt; d.g.rotation.y += d.spin * dt; const q = { x: p.x, z: p.z }; if (p.y < .7) { pushOut(q, .12); p.x = q.x; p.z = q.z; }
    if (p.y < d.low + .05) { p.y = d.low + .05; if (d.v.y < -2) Snd.land(d.low < .1 ? 'plastic' : 'wood', p, 1); d.v.set(d.v.x * .5, Math.abs(d.v.y) * .22, d.v.z * .5); d.ax *= .4; d.az *= .4; d.spin *= .4; if (d.v.length() < .5) { d.rest = true; d.g.rotation.x = Math.round(d.g.rotation.x / (Math.PI / 2)) * Math.PI / 2; d.g.rotation.z = Math.round(d.g.rotation.z / (Math.PI / 2)) * Math.PI / 2; if (!(Math.round(d.g.rotation.x / (Math.PI / 2)) % 2) && !(Math.round(d.g.rotation.z / (Math.PI / 2)) % 2)) d.g.rotation.x += Math.PI / 2; } } }
}
// the nearest breakable within arm's or leg's reach
function breakNear(e, r = 1.15) { let best = -1, bd = r; for (const c of colliders) { if (c.br === undefined || c.off || c.x0 - e.x > r || e.x - c.x1 > r || c.z0 - e.z > r || e.z - c.z1 > r) continue; const x = Math.max(c.x0, Math.min(e.x, c.x1)), z = Math.max(c.z0, Math.min(e.z, c.z1)), d = Math.hypot(x - e.x, z - e.z); if (d < bd && (d < .2 || inFront(e, x, z, .5))) { bd = d; best = c.br; } } return best; }
// somebody flying through the air takes the glass with them
function plough(e, vx, vz) { if (Math.hypot(vx, vz) < 5) return; for (const c of near(e.x, e.z)) { if (c.br === undefined || c.off || c.y0 > 1.3) continue; const x = Math.max(c.x0, Math.min(e.x, c.x1)) - e.x, z = Math.max(c.z0, Math.min(e.z, c.z1)) - e.z; if (Math.hypot(x, z) < .5 && x * vx + z * vz >= 0) breakIt(c.br, true, vx, vz); } }
