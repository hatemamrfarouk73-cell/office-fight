/* ---------- things you can throw ---------- */
function paint(geo, hex, rough) {
  const g = geo.index ? geo.toNonIndexed() : geo, c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); g.deleteAttribute('uv1'); return g;
}
const rb = (w, h, d, r = .004, s = 2) => new RoundedBoxGeometry(w, h, d, s, Math.min(r, w / 2.01, h / 2.01, d / 2.01));
const cyl = (a, b, h, s = 24, open = false) => new THREE.CylinderGeometry(a, b, h, s, 1, open);
const mv = (g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1)));
const merge = l => mergeGeometries(l.map(g => g.index ? g.toNonIndexed() : g), false);

// lift = distance from the centre to the resting face; r = collision radius
const ITEMS = [
  { ar: 'كورة ورق', v: 17, r: .07, drag: .32, lift: .05, snd: 'paper', cool: .55 },
  { ar: 'دباسة', v: 20, r: .08, drag: .05, lift: .035, snd: 'metal', cool: .7 },
  { ar: 'كوباية شاي', v: 18, r: .08, drag: .07, lift: .055, snd: 'glass', cool: .7 },
  { ar: 'كيبورد', v: 17, r: .16, drag: .12, lift: .014, snd: 'plastic', cool: .9 },
  { ar: 'دوسيه', v: 16, r: .17, drag: .12, lift: .04, snd: 'wood', cool: .9 },
  { ar: 'آلة حاسبة', v: 20, r: .09, drag: .06, lift: .013, snd: 'plastic', cool: .7 },
  { ar: 'ماوس', v: 21, r: .07, drag: .05, lift: .018, snd: 'plastic', cool: .6 },
  { ar: 'بكرة لزق', v: 20, r: .08, drag: .06, lift: .037, snd: 'plastic', cool: .7 },
  { ar: 'سماعة التليفون', v: 19, r: .1, drag: .05, lift: .025, snd: 'plastic', cool: .8 },
];
function buildItems() {
  const std = (rough, metal = 0, o = {}) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: rough, metalness: metal, ...o });
  const make = [
    () => { // crumpled paper
      const g = new THREE.IcosahedronGeometry(.052, 4), p = g.attributes.position, v = new THREE.Vector3();
      const f = (x, y, z) => Math.abs(Math.sin(x * 71 + Math.sin(y * 53) * 2.1)) * Math.abs(Math.sin(y * 67 + Math.sin(z * 59) * 2.3)) + .6 * Math.abs(Math.sin(z * 123 + x * 97));
      for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); v.multiplyScalar(.82 + .27 * f(v.x, v.y, v.z)); p.setXYZ(i, v.x, v.y, v.z); }
      g.computeVertexNormals(); return [paint(g, '#f1efe8'), std(.95, 0, { flatShading: true })];
    },
    () => [merge([paint(mv(rb(.15, .012, .036, .004), 0, -.027), '#23262b'), paint(mv(rb(.135, .02, .03, .006), .002, -.006, 0, 0, 0, .06), '#c9ccd1'), paint(mv(rb(.148, .022, .034, .009), .002, .014, 0, 0, 0, .1), '#b3202a'), paint(mv(cyl(.012, .012, .036), -.066, -.008, 0, Math.PI / 2), '#23262b')]), std(.32)],
    () => { // tea in a glass
      const pts = [[0, -.052], [.026, -.052], [.029, -.046], [.027, -.02], [.031, .02], [.035, .052], [.033, .052], [.029, .02]].map(p => new THREE.Vector2(...p));
      const pr = [[0, -.047], [.0265, -.046], [.0252, -.02], [.029, .02], [.0305, .034], [0, .034]].map(p => new THREE.Vector2(...p));
      return [merge([paint(new THREE.LatheGeometry(pr, 28), '#6e1c06'), paint(new THREE.LatheGeometry(pts, 28), '#c98a5c')]), new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .06, clearcoat: 1, transparent: true, opacity: .88, side: THREE.DoubleSide })];
    },
    () => { const l = [paint(rb(.44, .02, .14, .007), '#22252a')]; const key = (x, z, w) => l.push(paint(mv(new THREE.BoxGeometry(w, .008, .0155), x, .013, z), '#3a3e45')); for (let r = 0; r < 5; r++) for (let c = 0; c < 15; c++) key(-.2 + c * .0195, -.05 + r * .0195, .0165); key(-.06, .0485, .11); key(-.18, .0485, .05); key(.04, .0485, .05); for (let r = 0; r < 5; r++) for (let c = 0; c < 4; c++) key(.125 + c * .0195, -.05 + r * .0195, .0165); return [merge(l), std(.55)]; },
    () => { const l = [paint(rb(.075, .31, .27, .003), '#15396e'), paint(mv(rb(.06, .295, .262, .002), 0, 0, .008), '#f3f0e6'), paint(mv(rb(.05, .13, .002, .001), 0, .04, -.1362), '#f7f5ee'), paint(mv(new THREE.BoxGeometry(.036, .008, .003), 0, .07, -.1372), '#333'), paint(mv(new THREE.BoxGeometry(.03, .006, .003), 0, .05, -.1372), '#777'), paint(mv(new THREE.TorusGeometry(.011, .003, 8, 18), 0, -.1, -.137), '#c8ccd0')]; return [mv(merge(l), 0, 0, 0, 0, 0, Math.PI / 2), std(.55)]; },
    () => { const l = [paint(rb(.1, .02, .155, .007), '#2d3036'), paint(mv(rb(.082, .004, .034, .002), 0, .011, -.05), '#a9b8a2')]; for (let r = 0; r < 5; r++) for (let c = 0; c < 4; c++) l.push(paint(mv(rb(.016, .008, .013, .003), -.031 + c * .0207, .012, -.015 + r * .0195), c == 3 ? '#d9772c' : r == 0 ? '#8d939b' : '#eceef0')); return [merge(l), std(.45)]; },
    () => { const g = new THREE.SphereGeometry(1, 28, 18); g.scale(.031, .021, .056); const p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) < -.012) p.setY(i, -.012); g.computeVertexNormals(); return [merge([paint(g, '#1d1f23'), paint(mv(cyl(.008, .008, .006, 16), 0, .0185, -.03, 0, 0, Math.PI / 2), '#8d939b')]), std(.35)]; },
    () => { const l = [paint(mv(rb(.13, .03, .055, .01), 0, -.022), '#1f2226'), paint(mv(rb(.026, .05, .05, .008), -.05, .004), '#1f2226'), paint(mv(cyl(.036, .036, .02, 32), .016, .008, 0, Math.PI / 2), '#e6cf9a'), paint(mv(cyl(.018, .018, .03, 24), .016, .008, 0, Math.PI / 2), '#f3f3f1')]; return [merge(l), std(.3)]; },
    () => { const l = [paint(rb(.19, .024, .034, .011), '#2a2d33'), paint(mv(cyl(.027, .025, .03, 24), -.08, -.012), '#2a2d33'), paint(mv(cyl(.027, .025, .03, 24), .08, -.012), '#2a2d33')]; return [merge(l), std(.38)]; },
  ];
  make.forEach((f, i) => { const [g, m] = f(); g.computeBoundingSphere(); ITEMS[i].geo = g; ITEMS[i].mat = m; });
}
