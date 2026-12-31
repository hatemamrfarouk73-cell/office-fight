/* ---------- build-your-own avatar ----------
   A head and an outfit from different bodies share one skeleton; colours, beard and glasses are made on the spot.
   An avatar is a short list of numbers, which is all that travels to the other players. */
const AV = {
  heads: [['bm06', 'm07', 'm08', 'bm01', 'bm03', 'm02', 'bm05', 'm16', 'm17', 'm13', 'm14', 'm03', 'bm07'], ['f06', 'bf04', 'f02', 'f07', 'f09', 'f14', 'f15', 'bf01', 'bf02', 'f11']],
  bodies: [['bm06', 'bm07', 'm08', 'm14', 'm02', 'm13', 'm07', 'm03', 'bm01', 'bm05', 'm16'], ['f06', 'bf01', 'f14', 'bf02', 'f09', 'bf04', 'f02', 'f15', 'f07', 'f11']],
  skin: ['#e0b496', '#d3a07c', '#c18b65', '#a97350', '#8d5b3c', '#74482f', '#4f3122'],
  hair: [null, '#15110f', '#35231a', '#5e3d26', '#81552f', '#a98a5e', '#8c8a88', '#dcdad6'],
  scarf: [null, '#1b1c20', '#22365c', '#7a2436', '#c9a27e', '#8fa9a0', '#c98f9b', '#5a4a78'],
  beard: ['من غير', 'خفيفة', 'شنب', 'سكسوكة', 'كاملة'], glasses: ['من غير', 'مستطيلة', 'مدوّرة', 'شمس'],
  cloth: [null, '#f3f3f0', '#1f2125', '#6f757b', '#23406f', '#6d9bc9', '#7a2230', '#2f6146', '#c9a66b', '#b5562f', '#6b5490', '#d58c9c'],
  height: [.93, .965, 1, 1.035, 1.07], build: [.91, 1, 1.09, 1.18],
};
const DEPTS = [['الحسابات', '#1f5a8c'], ['المبيعات', '#a5382b'], ['المشتريات', '#2c6b4f'], ['شئون العاملين', '#5b4a86'], ['الدعم الفني', '#1f7a8c'], ['التسويق', '#b3542a'], ['المتابعة', '#4f6b2c'], ['الأرشيف', '#6b5a3a'], ['البوفيه', '#8c3a5e'], ['الإدارة', '#24434d']];
// order: sex, head, skin, hair colour, beard, glasses, outfit, top colour, bottom colour, height, build
const avLimits = s => [2, AV.heads[s].length, AV.skin.length + 1, AV.hair.length, AV.beard.length, AV.glasses.length, AV.bodies[s].length, AV.cloth.length, AV.cloth.length, AV.height.length, AV.build.length];
function avClean(a) { a = Array.isArray(a) ? a : []; const s = a[0] === 1 ? 1 : 0, L = avLimits(s); const r = L.map((n, i) => { const v = Math.floor(typeof a[i] == 'number' && isFinite(a[i]) ? a[i] : i == 9 ? 2 : i == 10 ? 1 : 0); return Math.max(0, Math.min(n - 1, v)); }); if (s) { r[4] = 0; if (r[1] === 0 && AV.noScarf.includes(AV.bodies[1][r[6]])) r[6] = 0; if (r[1] !== 0 && r[6] === 0) r[6] = 1; } return r; }
AV.noScarf = [];
const avRandom = s => avClean(avLimits(s).map((n, i) => i == 0 ? s : i == 9 ? 1 + (Math.random() * 3 | 0) : i == 10 ? (Math.random() * 3 | 0) : i == 5 && Math.random() < .5 ? 0 : Math.random() * n | 0));

const partCache = new Map();
function loadPart(name) {
  if (!partCache.has(name)) partCache.set(name, (async () => {
    const j = await fetch('assets/parts/' + name + '.json').then(r => { if (!r.ok) throw Error(name + ' ' + r.status); return r.json(); }), keep = self.createImageBitmap; let p;
    try { self.createImageBitmap = undefined; } catch { } try { p = new GLTFLoader().parseAsync(Uint8Array.from(atob(j.glb), x => x.charCodeAt(0)).buffer, ''); } finally { self.createImageBitmap = keep; } return (await p).scene;
  })().catch(e => { partCache.delete(name); throw e; }));
  const hit = partCache.get(name); partCache.delete(name); partCache.set(name, hit); // newest last; forget the oldest so browsing every option does not fill a phone's memory
  while (partCache.size > (TOUCH ? 12 : 30)) { const [k, old] = partCache.entries().next().value; partCache.delete(k); old.then(g => g.traverse(o => { if (o.isMesh) { o.geometry.dispose(); o.material.map?.dispose(); o.material.normalMap?.dispose(); } })).catch(() => { }); }
  return hit;
}
const hexRGB = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), lumOf = (r, g, b) => r * .3 + g * .59 + b * .11, sm = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
function pixelsOf(img, max = 2048) { const k = Math.min(1, max / img.width), w = img.width * k | 0, h = img.height * k | 0, c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0, w, h); return { c, g, w, h, im: g.getImageData(0, 0, w, h) }; }
function median(P, u, v, r = .02) { const l = [[], [], []]; for (let y = Math.floor((v - r) * P.h); y < (v + r) * P.h; y += 2) for (let x = Math.floor((u - r) * P.w); x < (u + r) * P.w; x += 2) { const i = (y * P.w + x) * 4; for (let k = 0; k < 3; k++) l[k].push(P.im.data[i + k]); } return l.map(a => a.sort((x, y) => x - y)[a.length >> 1]); }
function finish(P, old) { P.g.putImageData(P.im, 0, 0); const t = new THREE.CanvasTexture(P.c); t.colorSpace = old.colorSpace; t.flipY = old.flipY; t.wrapS = old.wrapS; t.wrapT = old.wrapT; t.channel = old.channel; t.anisotropy = 4; return t; }

// what each outfit needs to know: a dark suit over a light shirt, an inner layer of another colour, bare forearms or legs, boots
const OUTFIT = { bm01: { suit: 1 }, bm03: { suit: 1 }, bm05: { suit: 1 }, bf01: { suit: 1 }, bf04: { suit: 1 }, f09: { suit: 1 }, m07: { inner: 1 }, m03: { inner: 1 }, f07: { inner: 1, boots: 1 }, m08: { arms: 1 }, m16: { arms: 1 }, f02: { legs: 1 }, f11: { legs: 1, boots: 1 }, f15: { legs: 1, boots: 1 } };
// which part of the body every spot of the outfit texture covers, read from the mesh: 1 hand, 2 foot, 3 leg, 4 arm, 5 trunk
const MAPN = 512, maps = new Map();
function bodyMap(id, mesh) {
  if (maps.has(id)) return maps.get(id); const g = mesh.geometry, uv = g.attributes.uv, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, ix = g.index, out = new Uint8Array(MAPN * MAPN), cls = mesh.skeleton.bones.map(b => /Hand|Finger/.test(b.name) ? 1 : /Foot|Toe/.test(b.name) ? 2 : /Thigh|Calf/.test(b.name) ? 3 : /UpperArm|Forearm/.test(b.name) ? 4 : 5);
  for (let t = 0; t < ix.count; t += 3) {
    const v = [0, 1, 2].map(k => ix.getX(t + k)), sum = [0, 0, 0, 0, 0, 0]; for (const q of v) for (let k = 0; k < 4; k++) sum[cls[si.getComponent(q, k)]] += sw.getComponent(q, k); const c = sum.indexOf(Math.max(...sum));
    const p = v.map(q => [uv.getX(q) * MAPN, uv.getY(q) * MAPN]), [A, B, C] = p, ar2 = (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]); if (Math.abs(ar2) < 1e-6) continue;
    const x0 = Math.max(0, Math.floor(Math.min(A[0], B[0], C[0]) - 1)), x1 = Math.min(MAPN - 1, Math.ceil(Math.max(A[0], B[0], C[0]) + 1)), y0 = Math.max(0, Math.floor(Math.min(A[1], B[1], C[1]) - 1)), y1 = Math.min(MAPN - 1, Math.ceil(Math.max(A[1], B[1], C[1]) + 1)), e = 1.2 * Math.max(x1 - x0, y1 - y0) / Math.abs(ar2);
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const X = x + .5, Y = y + .5, a = ((B[0] - X) * (C[1] - Y) - (B[1] - Y) * (C[0] - X)) / ar2, b = ((C[0] - X) * (A[1] - Y) - (C[1] - Y) * (A[0] - X)) / ar2, d = 1 - a - b; if (a > 0 && b > 0 && d > 0) out[y * MAPN + x] = c; else if (!out[y * MAPN + x] && a > -e && b > -e && d > -e) out[y * MAPN + x] = c; }
  }
  maps.set(id, out); return out;
}
function paintBody(img, id, sex, a, map) {
  const P = pixelsOf(img, TOUCH ? 512 : 1024), d = P.im.data, W = P.w, H = P.h, o = OUTFIT[id] || {}, top = AV.cloth[a[7]] && hexRGB(AV.cloth[a[7]]), bot = AV.cloth[a[8]] && hexRGB(AV.cloth[a[8]]), skin = a[2] ? hexRGB(AV.skin[a[2] - 1]) : null;
  const rs = sex ? median(P, .06, .1) : median(P, .08, .93), rt = sex ? median(P, .41, .62, .025) : median(P, .4, .63, .025), rb = id == 'f06' ? rt : sex ? median(P, .13, o.legs ? .66 : .74, .04) : median(P, .14, .25, .04);
  const norm = c => { const s = c[0] + c[1] + c[2] + 24; return [(c[0] + 8) / s, (c[1] + 8) / s]; }, ns = norm(rs), nt = norm(rt), ls = lumOf(...rs), lt = lumOf(...rt), lb = lumOf(...rb);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = (y * W + x) * 4, r = d[i], g = d[i + 1], b = d[i + 2]; const u = x / W, v = y / H; let part = map[(v * MAPN | 0) * MAPN + (u * MAPN | 0)]; if (!part) continue; if (part == 1 && (sex ? v > .3 : v < .82)) part = 4; // a cuff moves with the hand
    const side = u < .315 || u > .685, l = lumOf(r, g, b), n = norm([r, g, b]), cs = Math.abs(n[0] - ns[0]) + Math.abs(n[1] - ns[1]), column = side && (sex ? v > .5 : v < .436), chest = sex && id != 'f06' && Math.hypot((u - .5) / .085, (v - .53) / .1) < 1;
    let ws = 0; if (part == 1) ws = 1 - sm(.06, .11, cs) * .9; else if (part == 4 && o.arms && v > .55 || (part == 3 || part == 2) && o.legs && column || part == 2 && sex && !column) ws = (1 - sm(.05, .09, cs)) * sm(.42, .6, l / ls); else if (chest) ws = (1 - sm(.04, .07, cs)) * sm(.6, .75, l / ls);
    if (ws > .01 && skin) for (let k = 0; k < 3; k++) d[i + k] += (Math.min(255, [r, g, b][k] * skin[k] / rs[k]) - d[i + k]) * ws;
    if (ws > .6 || part == 1 || part == 2 && !column) continue; if (column && (part == 3 || part == 2) && o.boots && v > .86) continue; if (!sex && column && v < .028 || o.legs && column && v > .78) continue;
    const legs = column && (part == 3 || part == 2 || part == 5), t = legs ? bot : top, ref = legs ? lb : lt; if (!t || o.legs && o.boots && id == 'f11' && legs) continue;
    let w = 1 - ws; if (!legs) { if (o.suit) w *= 1 - sm(1.9, 2.8, (l + 14) / (lt + 14)); if (o.inner) w *= 1 - sm(.045, .1, Math.abs(n[0] - nt[0]) + Math.abs(n[1] - nt[1])); }
    const q = Math.max(.25, Math.min(1.6, Math.pow((l + 14) / (ref + 14), .85))); for (let k = 0; k < 3; k++) d[i + k] += (Math.min(255, t[k] * q) - d[i + k]) * w;
  }
  return P;
}
// face layout is the same on every head texture: eyes at v .275, mouth at v .39
function paintHead(img, id, sex, a) {
  const P = pixelsOf(img), d = P.im.data, W = P.w, H = P.h, scarf = id == 'f06', skin = a[2] ? hexRGB(AV.skin[a[2] - 1]) : null, rs = median(P, .5, .185, .012).map((v, k) => (v + median(P, .435, .35, .014)[k]) / 2), ls = lumOf(...rs);
  const pal = scarf ? AV.scarf : AV.hair, hc = pal[a[3]] && hexRGB(pal[a[3]]), rh = scarf ? [225, 225, 225] : id == 'bm07' ? null : median(P, .13, .17, .05), lh = rh ? lumOf(...rh) : 1;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = (y * W + x) * 4, r = d[i], g = d[i + 1], b = d[i + 2]; if (r + g + b < 4) continue; const u = x / W, v = y / H; if (v > .6 && (Math.hypot(u - .265, v - .935) < .095 || !scarf && (u < (id == 'm17' ? .3 : .215) || v > .82 && u < .37))) continue; // teeth and eyeball
    const l = lumOf(r, g, b), ex = (u - .5) / .155, ey = (v - .33) / .17, face = 1 - sm(.85, 1.15, Math.hypot(ex, ey)), low = sex && v > .64 && u > .72;
    if (scarf) { const grey = 1 - sm(.06, .13, (Math.max(r, g, b) - Math.min(r, g, b)) / Math.max(r, g, b, 1)); if (hc && grey > 0 && face < .6) for (let k = 0; k < 3; k++) d[i + k] += (Math.min(255, hc[k] * Math.pow(l / 225, .9) * 1.06) - d[i + k]) * grey; if (grey > .5 && face < .6) continue; }
    // skin against hair: hair is darker than the cheek, or (fair and grey hair) of another hue
    let ws = sm(.4, .68, l / ls); if (!scarf && rh && lh > ls * .6) { const hz = Math.max(sm(.22, .18, v) * (Math.abs(u - .5) > .14 ? 1 : sm(.17, .11, v)), Math.abs(u - .5) > .27 && v < .37 ? 1 : 0); ws *= 1 - hz * .9; } if (low) ws = 0; const brow = Math.abs(v - .243) < .022 && Math.abs(Math.abs(u - .5) - .075) < .06;
    const eye = Math.hypot((Math.abs(u - .5) - .075) / .042, (v - .285) / .02) < 1, lip = Math.hypot((u - .5) / .055, (v - .4) / .022) < 1;
    if (hc && rh && !scarf && !eye && (face < .5 || brow)) { const w = (1 - ws) * (brow ? .8 : 1), q = Math.max(.2, Math.min(1.45, Math.pow((l + 10) / (lh + 10), .75))); if (w > .02) for (let k = 0; k < 3; k++) d[i + k] += (Math.min(255, hc[k] * q) - d[i + k]) * w; }
    if (skin && !low) { const w = eye ? ws * .5 : lip ? .7 : Math.max(ws, face * .85 * (brow ? .3 : 1)); for (let k = 0; k < 3; k++) d[i + k] += (Math.min(255, r * 0 + [r, g, b][k] * skin[k] / rs[k]) - [r, g, b][k]) * w; }
  }
  P.g.putImageData(P.im, 0, 0); if (a[4]) beard(P, a[4], hc && !scarf ? hc : rh && lh < ls * .6 ? rh.map(v => v * .8) : [52, 38, 30]); P.im = P.g.getImageData(0, 0, W, H); return P;
}
function beard(P, kind, col) {
  const W = P.w, g = P.g, r = rngOf(17), jaw = new Path2D('M.352 .3 C.352 .39 .385 .455 .43 .49 C.465 .515 .535 .515 .57 .49 C.615 .455 .648 .39 .648 .3 L.632 .3 C.628 .345 .61 .37 .585 .378 C.56 .372 .535 .365 .5 .366 C.465 .365 .44 .372 .415 .378 C.39 .37 .372 .345 .368 .3 Z'), tash = new Path2D('M.5 .366 C.47 .362 .447 .378 .436 .4 C.455 .394 .478 .388 .5 .388 C.522 .388 .545 .394 .564 .4 C.553 .378 .53 .362 .5 .366 Z'), goat = new Path2D('M.436 .385 C.432 .43 .445 .485 .47 .497 C.49 .503 .51 .503 .53 .497 C.555 .485 .568 .43 .564 .385 C.555 .376 .53 .364 .5 .366 C.47 .364 .445 .376 .436 .385 Z');
  const m = canvas(256, 256, c => { c.filter = 'blur(3.2px)'; c.scale(256, 256); c.fillStyle = '#000'; c.fill(kind == 2 ? tash : kind == 3 ? goat : jaw); if (kind == 1 || kind == 4) c.fill(tash); c.filter = 'blur(1.6px)'; c.globalCompositeOperation = 'destination-out'; c.beginPath(); c.ellipse(.5, .403, .047, .0135, 0, 0, 7); c.fill(); if (kind == 3 || kind == 4) { c.beginPath(); c.ellipse(.462, .43, .01, .008, 0, 0, 7); c.ellipse(.538, .43, .01, .008, 0, 0, 7); c.fill(); } }), md = m.getContext('2d').getImageData(0, 0, 256, 256).data;
  const k = `${col.map(v => v | 0).join()}`, soft = kind == 1; g.save(); g.globalAlpha = soft ? .3 : .62; const tint = canvas(256, 256, c => { c.drawImage(m, 0, 0); c.globalCompositeOperation = 'source-in'; c.fillStyle = `rgb(${k})`; c.fillRect(0, 0, 256, 256); }); g.drawImage(tint, 0, 0, W, W); g.globalAlpha = 1; g.lineWidth = W / 1024 * (soft ? .8 : 1.1);
  for (let n = 0; n < (soft ? 5200 : 15000); n++) { const u = .34 + r() * .32, v = .28 + r() * .24, al = md[((v * 256 | 0) * 256 + (u * 256 | 0)) * 4 + 3] / 255; if (r() > al) continue; const len = (soft ? 2.2 : 7) * W / 1024, an = Math.PI / 2 + (u - .5) * 3 + (r() - .5) * .7, x = u * W, y = v * W, f = .55 + r() * .75; g.strokeStyle = `rgba(${col.map(c => Math.min(255, c * f) | 0).join()},${soft ? .5 : .6})`; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(an) * len, y + Math.sin(an) * len); g.stroke(); } g.restore();
}
function paintCards(img, a) { // loose hair strands and lashes, drawn with transparency
  const hc = AV.hair[a[3]]; if (!hc) return null; const P = pixelsOf(img), d = P.im.data, c = hexRGB(hc); let s = 0, n = 0; for (let i = 0; i < d.length; i += 16) if (d[i + 3] > 128) { s += lumOf(d[i], d[i + 1], d[i + 2]); n++; } const m = n ? s / n : 60;
  for (let i = 0; i < d.length; i += 4) { const q = Math.max(.2, Math.min(2, Math.pow((lumOf(d[i], d[i + 1], d[i + 2]) + 10) / (m + 10), .8))); for (let k = 0; k < 3; k++) d[i + k] = Math.min(255, c[k] * q); } return P;
}
function makeGlasses(kind) {
  const g = new THREE.Group(), frame = new THREE.MeshStandardMaterial({ color: kind == 2 ? '#b9a06a' : '#17181b', metalness: kind == 2 ? .9 : .1, roughness: .3 }), lens = new THREE.MeshPhysicalMaterial({ color: kind == 3 ? '#0e1114' : '#e9f3f5', transparent: true, opacity: kind == 3 ? .9 : .13, roughness: .04, depthWrite: false, side: THREE.DoubleSide }); lens.userData.own = frame.userData.own = true;
  const w = kind == 2 ? .021 : kind == 3 ? .027 : .0245, h = kind == 2 ? .021 : kind == 3 ? .021 : .0155, R = kind == 2 ? .021 : kind == 3 ? .012 : .006, th = kind == 2 ? .001 : .0018, X = .0315;
  const shape = k => { const s = new THREE.Shape(), a = w + k, b = h + k, r = Math.min(R + k, a, b); s.moveTo(-a + r, -b); s.lineTo(a - r, -b); s.absarc(a - r, -b + r, r, -Math.PI / 2, 0); s.lineTo(a, b - r); s.absarc(a - r, b - r, r, 0, Math.PI / 2); s.lineTo(-a + r, b); s.absarc(-a + r, b - r, r, Math.PI / 2, Math.PI); s.lineTo(-a, -b + r); s.absarc(-a + r, -b + r, r, Math.PI, Math.PI * 1.5); return s; };
  for (const s of [-1, 1]) { const o = shape(th); o.holes.push(shape(0)); const f = new THREE.Mesh(new THREE.ExtrudeGeometry(o, { depth: .0025, bevelEnabled: false, curveSegments: 10 }), frame), q = new THREE.Mesh(new THREE.ShapeGeometry(shape(0), 10), lens); f.position.x = q.position.x = s * X; q.position.z = .001; q.userData.noAO = true; g.add(f, q); const t = new THREE.Mesh(rb(.0022, .0035, .115, .001), frame); t.position.set(s * (X + w + .006), h * .45, -.055); t.rotation.y = s * .04; const j = new THREE.Mesh(rb(.008, .0035, .0025, .001), frame); j.position.set(s * (X + w + .002), h * .45, 0); g.add(t, j); }
  const br = new THREE.Mesh(rb(2 * (X - w) + .002, .0028, .0025, .001), frame); br.position.y = h * .3; g.add(br); return g;
}
/* one finished body, ready for Person */
async function buildAvatar(a) {
  a = avClean(a); const sex = a[0], hid = AV.heads[sex][a[1]], bid = AV.bodies[sex][a[6]], [hs, bs] = await Promise.all([loadPart(hid + '_head'), loadPart(bid + '_body')]), body = cloneSkinned(bs), own = [];
  const mats = (root, f) => root.traverse(o => { if (o.isSkinnedMesh) { o.material = o.material.clone(); own.push(o.material); f(o); o.material.normalScale?.set(.9, -.9); o.material.envMapIntensity = .9; o.castShadow = quality == 'high'; o.receiveShadow = true; o.frustumCulled = false; } });
  mats(body, o => { if (a[2] || a[7] || a[8]) { const old = o.material.map; o.material.map = finish(paintBody(old.image, bid, sex, a, bodyMap(bid, o)), old); own.push(o.material.map); } });
  body.updateMatrixWorld(true); const bones = {}; body.traverse(o => { if (/^Bip01/.test(o.name)) bones[o.name] = o; });
  // hang the other head on this skeleton; face joints follow the head bone, which is exact at rest
  const heads = []; hs.updateMatrixWorld(true); hs.traverse(o => { if (o.isSkinnedMesh) heads.push(o); });
  for (const h of heads) {
    const src = h.skeleton, iH = src.bones.findIndex(b => b.name == 'Bip01_Head'), nb = [], inv = []; const headInv = iH >= 0 ? src.boneInverses[iH] : null;
    src.bones.forEach((b, i) => { const face = !bones[b.name] || (() => { for (let p = b.parent; p; p = p.parent) if (p.name == 'Bip01_Head') return true; return false; })(); nb.push(face ? bones.Bip01_Head : bones[b.name]); inv.push((face && headInv ? headInv : src.boneInverses[i]).clone()); });
    const m = new THREE.SkinnedMesh(h.geometry, h.material); m.name = h.material.name; body.add(m); m.position.copy(h.position); m.quaternion.copy(h.quaternion); m.scale.copy(h.scale); m.bind(new THREE.Skeleton(nb, inv), h.bindMatrix);
  }
  mats(body, o => { const old = o.material.map; if (o.name == 'head' && (a[2] || a[3] || a[4])) o.material.map = finish(paintHead(old.image, hid, sex, a), old); else if (o.name == 'opacity' && hid != 'f06') { const P = paintCards(old.image, a); if (P) o.material.map = finish(P, old); } else if (o.name == 'opacity' && AV.scarf[a[3]]) o.material.color.set(AV.scarf[a[3]]); else if (o.name == 'glasses') { o.visible = !a[5]; return; } if (o.material.map !== old) own.push(o.material.map); });
  if (hid != 'f06') { // a plain neck and upper chest under the collar, so no gap shows between a head and another body's clothes
    const map = heads.length && body.getObjectByName('head').material.map.image, c = document.createElement('canvas'); c.width = c.height = 1; const g = c.getContext('2d'); g.drawImage(map, map.width * .47, map.height * .55, map.width * .06, map.height * .03, 0, 0, 1, 1); const [r, gg, b] = g.getImageData(0, 0, 1, 1).data;
    const geo = new THREE.LatheGeometry([[.001, .05], [.04, .045], [.045, 0], [.05, -.03], [.068, -.055], [.085, -.085], [.088, -.14], [.001, -.16]].map(q => new THREE.Vector2(...q)).reverse(), 24), m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: new THREE.Color().setRGB(r / 255, gg / 255, b / 255, THREE.SRGBColorSpace), roughness: .7 })); own.push(geo, m.material);
    const N = bones.Bip01_Neck, at = N.getWorldPosition(new THREE.Vector3()); at.z += AV.plug?.[1] ?? .006; at.y += AV.plug?.[0] ?? .02; m.scale.set(sex ? .95 : 1.13, 1, sex ? .78 : .92); m.position.copy(N.worldToLocal(at)); m.quaternion.copy(N.getWorldQuaternion(new THREE.Quaternion()).invert()); m.name = 'plug'; N.add(m);
  }
  if (a[5]) { const eyes = ['Bip01_LEye', 'Bip01_REye'].map(n => { const h = hs.getObjectByName(n), H = hs.getObjectByName('Bip01_Head'); return H.worldToLocal(h.getWorldPosition(new THREE.Vector3())); }), g = makeGlasses(a[5]), mid = eyes[0].clone().add(eyes[1]).multiplyScalar(.5); const inv = hs.getObjectByName('Bip01_Head').getWorldQuaternion(new THREE.Quaternion()).invert(); g.quaternion.copy(inv); g.position.copy(mid).add(new THREE.Vector3(0, -.004, .026).applyQuaternion(inv)); bones.Bip01_Head.add(g); g.traverse(o => { if (o.isMesh) { own.push(o.material, o.geometry); } }); }
  if (hid == 'f06' && bid != 'f06') for (const o of body.children) if (o.name == 'head' || o.name == 'opacity') { // the scarf was cut for one dress: give it room over the others, away from the face
    const g = o.geometry = o.geometry.clone(), p = g.attributes.position, n = g.attributes.normal, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, onHead = o.skeleton.bones.map(b => b === bones.Bip01_Head); own.push(g);
    for (let i = 0; i < p.count; i++) { let k = 0; for (let q = 0; q < 4; q++) if (!onHead[si.getComponent(i, q)]) k += sw.getComponent(i, q); k *= .02; p.setXYZ(i, p.getX(i) + n.getX(i) * k, p.getY(i) + n.getY(i) * k, p.getZ(i) + n.getZ(i) * k); }
  }
  const wide = AV.build[a[10]], tall = AV.height[a[9]]; body.scale.set(tall * wide, tall, tall * wide); bones.Bip01_Head.scale.set(1, 1 / wide, 1 / wide); body.userData.own = own; body.userData.sex = sex; body.userData.key = a.join(); return body;
}
function freeAvatar(b) { b.removeFromParent(); b.traverse(o => { if (o.isSkinnedMesh) o.skeleton.dispose(); }); for (const x of b.userData.own || []) x.dispose(); }
