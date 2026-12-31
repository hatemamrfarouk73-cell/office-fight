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

// v launch speed (m/s), k air drag (1/m), glide share of gravity a flat object cancels at speed, wob flutter,
// spin rad/s, flat = spins like a frisbee, bounce, slide = speed kept per floor touch, mass 0..1 = how hard it lands,
// wind = seconds to full power, cool = seconds between throws, style = arm movement
const ITEMS = [
  { ar: 'إيدك', fist: true, v: 15, k: .075, glide: 0, wob: 1, spin: 9, bounce: .22, slide: .45, mass: .3, wind: .2, cool: .32, style: 'flick', r: .07, lift: .05, snd: 'paper' }, // 0 = nothing in hand, so a punch
  { ar: 'دباسة', v: 17.5, k: .006, glide: 0, wob: 0, spin: 15, bounce: .2, slide: .62, mass: .7, wind: .34, cool: .6, style: 'over', r: .08, lift: .035, snd: 'metal' },
  { ar: 'كوباية شاي', v: 14, k: .01, glide: 0, wob: 0, spin: 5, bounce: .1, slide: .4, mass: .6, wind: .4, cool: .7, style: 'over', brk: true, r: .08, lift: .055, snd: 'glass' },
  { ar: 'كيبورد', v: 13.5, k: .02, glide: .3, wob: 0, spin: 12, flat: true, bounce: .16, slide: .7, mass: 1, wind: .5, cool: .85, dmg: 2, style: 'side', r: .16, lift: .014, snd: 'plastic' },
  { ar: 'دوسيه', v: 12.5, k: .028, glide: .25, wob: .35, spin: 7, flat: true, bounce: .1, slide: .55, mass: .95, wind: .52, cool: .9, dmg: 2, style: 'side', pages: true, guard: 1, r: .17, lift: .04, snd: 'wood' },
  { ar: 'آلة حاسبة', v: 16.5, k: .012, glide: .12, wob: 0, spin: 17, flat: true, bounce: .24, slide: .72, mass: .45, wind: .3, cool: .55, style: 'side', r: .09, lift: .013, snd: 'plastic' },
  { ar: 'ماوس', v: 19, k: .008, glide: 0, wob: 0, spin: 18, bounce: .34, slide: .68, mass: .3, wind: .24, cool: .45, style: 'flick', r: .07, lift: .018, snd: 'plastic' },
  { ar: 'بكرة لزق', v: 16, k: .008, glide: 0, wob: 0, spin: 13, bounce: .42, slide: .86, mass: .5, wind: .32, cool: .6, style: 'over', r: .08, lift: .037, snd: 'plastic' },
  { ar: 'سماعة التليفون', v: 15.5, k: .012, glide: 0, wob: 0, spin: 11, bounce: .2, slide: .6, mass: .75, wind: .38, cool: .7, style: 'over', r: .1, lift: .025, snd: 'plastic' },
  { ar: 'صينية', v: 14.5, k: .018, glide: .45, wob: 0, spin: 16, flat: true, bounce: .34, slide: .8, mass: .8, wind: .45, cool: .8, style: 'side', guard: 3, r: .15, lift: .004, snd: 'metal' },
  { ar: 'كورة ورق', v: 15, k: .075, glide: 0, wob: 1, spin: 9, bounce: .22, slide: .45, mass: .08, wind: .2, cool: .32, style: 'flick', r: .07, lift: .05, snd: 'paper' },
  { ar: 'كرسي', big: true, v: 10.5, k: .012, glide: 0, wob: 0, spin: 5, bounce: .18, slide: .5, mass: 1.6, wind: .5, cool: 1, dmg: 3, down: true, style: 'both', r: .3, lift: .5, snd: 'plastic' },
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
    () => { const g = new THREE.LatheGeometry([[0, 0], [.165, 0], [.18, .014], [.2, .018], [.199, .022], [.177, .018], [.162, .005], [0, .004]].map(p => new THREE.Vector2(...p)), 48); g.scale(1, 1, .74); return [merge([paint(g, '#cdd2d6')]), std(.26, .8, { side: THREE.DoubleSide })]; },
  ];
  make.push(make[0], () => { // the office chair, its middle at the origin
    const l = [], a = (c, g) => l.push(paint(mv(g, 0, -.5, 0), c)), D = '#1d1f22', F = '#30363e';
    for (let i = 0; i < 5; i++) { const t = i * Math.PI * .4 + .3; a(D, mv(rb(.29, .022, .04, .009), Math.cos(t) * .15, .085, Math.sin(t) * .15, 0, -t, .08)); a(D, mv(cyl(.026, .026, .045, 12), Math.cos(t) * .29, .027, Math.sin(t) * .29, Math.PI / 2, t, 0)); }
    a('#c4c7ca', mv(cyl(.023, .026, .32, 14), 0, .26)); a(D, mv(rb(.2, .035, .2, .01), 0, .417)); a(F, mv(rb(.5, .075, .49, .034), 0, .472)); a(F, mv(rb(.46, .52, .055, .026), 0, .8, .235, .12)); a(D, mv(rb(.06, .32, .025, .008), 0, .63, .27, .1));
    for (const s of [-1, 1]) { a(D, mv(rb(.028, .17, .04, .008), s * .27, .585, .04)); a(D, mv(rb(.055, .025, .25, .012), s * .27, .677, .02)); } return [merge(l), std(.8)];
  });
  make.forEach((f, i) => { const [g, m] = f(); g.computeBoundingSphere(); ITEMS[i].geo = g; ITEMS[i].mat = m; });
}
