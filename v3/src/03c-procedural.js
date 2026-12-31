/* ---------- things grown from a formula, and things that glow ----------
   Called by buildOffice before everything is baked, with its own little toolbox. */
const GLOW = ['exit', 'lift', 'rack', 'copier', 'phone', 'vend']; // cells of the glow atlas, 3 across
function glowAtlas() { // two pictures of the same things: the surface itself, and only the light that comes out of it
  const S = 512, W = S * 3, H = S * 2, base = canvas(W, H, g => { g.fillStyle = '#0c0f12'; g.fillRect(0, 0, W, H); }), lit = canvas(W, H, g => { g.fillStyle = '#000'; g.fillRect(0, 0, W, H); }), b = base.getContext('2d'), e = lit.getContext('2d'), r = rngOf(61);
  const cell = (i, f) => { for (const g of [b, e]) { g.save(); g.translate(i % 3 * S, (i / 3 | 0) * S); g.beginPath(); g.rect(0, 0, S, S); g.clip(); } f(); b.restore(); e.restore(); };
  const both = (c, x, y, w, h) => { b.fillStyle = e.fillStyle = c; b.fillRect(x, y, w, h); e.fillRect(x, y, w, h); }, solid = (c, x, y, w, h) => { b.fillStyle = c; b.fillRect(x, y, w, h); e.fillStyle = '#000'; e.fillRect(x, y, w, h); };
  const text = (s, x, y, z, c) => { for (const g of [b, e]) { g.font = `800 ${z}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl'; g.fillStyle = c; g.fillText(s, x, y); } };
  cell(0, () => { both('#0a7a3c', 0, 0, S, S); text('خروج', S * .4, S * .54, 170, '#eafff2'); text('←', S * .83, S * .52, 150, '#eafff2'); });
  cell(1, () => { text('٨', S * .66, S * .56, 420, '#ff5a2a'); for (const g of [b, e]) { g.fillStyle = '#ff5a2a'; g.beginPath(); g.moveTo(60, 330); g.lineTo(230, 330); g.lineTo(145, 180); g.fill(); } });
  cell(2, () => { for (let u = 0; u < 12; u++) { const y = 10 + u * 42; solid(u % 3 == 2 ? '#22272c' : '#161a1e', 12, y, S - 24, 37); for (let k = 0; k < 30; k++) solid('#0a0c0e', 150 + k * 9, y + 8, 5, 21); if (u % 4 == 1) { both('#0d3b52', 28, y + 8, 100, 21); text((20 + (r() * 9 | 0)) + '°C', 78, y + 20, 18, '#7fe3ff'); } else for (let k = 0; k < 9; k++) if (r() < .82) both(r() < .72 ? '#39ff7a' : r() < .6 ? '#ffb02e' : '#39b7ff', 28 + k * 12, y + 9 + (k % 2) * 11, 7, 7); if (u % 3 == 0) for (let k = 0; k < 6; k++) both('#2f9dff', 440 + k * 9, y + 13, 5, 10); } });
  cell(3, () => { both('#0f5fa8', 0, 0, S, S); both('#e8f4ff', 30, 30, S - 60, 110); text('جاهز للطباعة', S / 2, 88, 62, '#0b3f73'); ['#39d97a', '#ffb02e', '#e8f4ff'].forEach((c, i) => both(c, 40 + i * 150, 200, 130, 130)); text('ابدأ', S / 2, 425, 84, '#fff'); });
  cell(4, () => { both('#9fd8c0', 0, 0, S, S); text('١١:٤٥', S / 2, S * .36, 150, '#0d2b22'); text('٣ مكالمات', S / 2, S * .72, 88, '#0d2b22'); });
  cell(5, () => { // a drinks machine: tall cell, five shelves of cans behind lit glass
    const bg = e.createLinearGradient(0, 0, S, 0); bg.addColorStop(0, '#9fb9c9'); bg.addColorStop(.5, '#dcecf5'); bg.addColorStop(1, '#9fb9c9'); for (const g of [b, e]) { g.fillStyle = bg; g.fillRect(0, 0, S, S); } both('#c0202b', 0, 0, S, 62); text('مشروبات ساقعة', S / 2, 33, 46, '#fff');
    for (let y = 0; y < 5; y++) { for (let x = 0; x < 9; x++) { const c = ['#c0202b', '#1f7a5c', '#e08a1e', '#2359a8', '#7a3f98'][(y * 2 + (x / 3 | 0)) % 5], X = 14 + x * 55, Y = 74 + y * 87; for (const g of [b, e]) { const q = g.createLinearGradient(X, 0, X + 42, 0); q.addColorStop(0, '#0007'); q.addColorStop(.35, '#fff5'); q.addColorStop(1, '#0009'); g.fillStyle = c; g.beginPath(); g.roundRect(X, Y, 42, 66, 7); g.fill(); g.fillStyle = q; g.fill(); g.fillStyle = '#fffc'; g.fillRect(X + 8, Y + 26, 26, 12); } } solid('#20262b', 0, 143 + y * 87, S, 12); } });
  return { map: tex(base, { repeat: false }), lit: tex(lit, { repeat: false }) };
}
function dressOffice({ at, add, box, tube, col, rnd, M }) {
  const glow = (name, w, h, x, y, z) => { const i = GLOW.indexOf(name), g = new THREE.PlaneGeometry(w, h), u = g.attributes.uv; for (let k = 0; k < 4; k++) u.setXY(k, (i % 3 + u.getX(k)) / 3, 1 - ((i / 3 | 0) + 1 - u.getY(k)) / 2); add('glow', mv(g, x, y, z)); };
  /* a wall of timber fins behind the company sign; each fin's front edge follows two crossing waves */
  at(0, D2 - .07, 2, () => {
    for (let i = 0, n = TOUCH ? 58 : 92; i < n; i++) {
      const x = -4.6 + 9.2 * i / (n - 1), g = new THREE.BoxGeometry(.038, 2.94, .05, 1, TOUCH ? 12 : 28, 1), p = g.attributes.position;
      for (let k = 0; k < p.count; k++) if (p.getZ(k) > 0) { const y = p.getY(k); p.setZ(k, .045 + .055 * (1 + Math.sin(x * 1.35 + y * 1.1)) * (.75 + .25 * Math.sin(x * .55 - y * 2.1))); }
      g.computeVertexNormals(); add('walnut', mv(g, x, 1.56, .025));
    }
    box('strip', 0, .86, .175, 5.5, .02, .02); box('strip', 0, 2.62, .175, 5.5, .02, .02); // light that spills out from behind the sign
    box('dark', 0, .9, .15, 5.4, 1.7, .03);
  });
  /* pendant lamps: a turned profile, a bulb inside */
  const lamp = (x, y, z, s, k) => {
    const pts = []; for (let i = 0; i <= 22; i++) { const t = i / 22; pts.push(new THREE.Vector2((.035 + .19 * Math.pow(Math.sin(t * Math.PI / 2), 1.7) + .012 * Math.sin(t * 19) * t) * s, .23 * s * (1 - t))); }
    add(k, mv(new THREE.LatheGeometry(pts, TOUCH ? 24 : 44), x, y, z)); add('lampIn', mv(new THREE.LatheGeometry(pts.map(q => new THREE.Vector2(q.x - .004, q.y - .002)), 24), x, y, z));
    add('bulb', mv(new THREE.SphereGeometry(.05 * s, 16, 12), x, y + .07 * s, z)); tube('dark', x, y + .22 * s, z, .006, .006, CEIL - y - .22 * s, 6); tube('dark', x, CEIL - .03, z, .05, .05, .03, 16);
  };
  for (const x of [-1.5, 0, 1.5]) lamp(x, 2.2, 11.65, 1, 'brass'); lamp(18.2, 1.95, 4.1, 1.35, 'shade'); lamp(-18.4, 1.95, 10.7, 1.2, 'shade'); for (const x of [15.6, 17, 18.4]) lamp(x, 2.05, -10.8, 1, 'shade');
  /* a tree: every branch splits in two or three, thinner and shorter, until it carries leaves */
  const tree = (x, z, s, seed) => {
    const r = rngOf(seed), leaf = (p, d) => { const L = (.15 + r() * .07) * s, g = new THREE.PlaneGeometry(L * .56, L, 2, 4), q = g.attributes.position; for (let i = 0; i < q.count; i++) { const v = q.getY(i) / L + .5, a = q.getX(i); q.setXYZ(i, a * Math.pow(Math.sin(Math.PI * (.05 + v * .92)), .7) * 1.15, v * L, Math.abs(a) * .45 - v * v * L * .4); } g.computeVertexNormals(); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d)); add('leaf2', g.translate(p.x, p.y, p.z)); };
    const grow = (p, d, len, rad, depth) => {
      const q = p.clone().addScaledVector(d, len), c = new THREE.QuadraticBezierCurve3(p, p.clone().addScaledVector(d, len * .5).add(new THREE.Vector3((r() - .5) * len * .25, 0, (r() - .5) * len * .25)), q); add('bark', new THREE.TubeGeometry(c, 4, rad, 6)); const end = c.getTangent(1);
      if (depth < 2) for (let i = 0, n = TOUCH ? 4 : 7; i < n; i++) { const a = i * 2.4 + r(), t = c.getPoint(.25 + .75 * i / n); leaf(t, new THREE.Vector3(Math.cos(a), .35 + r() * .5, Math.sin(a)).normalize()); }
      if (!depth) return; const n = 2 + (r() < .45), a0 = r() * 6.3; for (let i = 0; i < n; i++) { const a = a0 + i / n * Math.PI * 2, tilt = .42 + r() * .25; grow(q, end.clone().add(new THREE.Vector3(Math.cos(a) * tilt, .12, Math.sin(a) * tilt)).normalize(), len * (.66 + r() * .12), rad * .66, depth - 1); }
    };
    add('clay', mv(new THREE.LatheGeometry([[.001, 0], [.17, 0], [.2, .1], [.215, .27], [.235, .38], [.235, .41], [.21, .41], [.2, .35], [.001, .35]].map(q => new THREE.Vector2(q[0] * s, q[1] * s)), 36), x, 0, z)); grow(new THREE.Vector3(x, .33 * s, z), new THREE.Vector3(.04, 1, .02).normalize(), .52 * s, .024 * s, 3); col(x, 0, z, .42 * s, .9 * s, .42 * s, 'soft');
  };
  tree(-11.7, 13.9, 1.18, 5); tree(10.1, 13.95, 1.12, 9); tree(-3.6, 14.2, .98, 14); tree(20.9, 1.35, 1.1, 21);
  /* glowing things */
  at(12.35, 14.45, 2, () => { box('red', 0, 0, 0, .98, 1.95, .74, { r: .02, c: 'solid' }); box('dark', 0, .32, .366, .9, 1.55, .02, { r: .006 }); glow('vend', .84, 1.36, 0, 1.13, .379); box('dark', 0, .1, .366, .7, .17, .02); });
  for (const z of [5.92, 6.62]) at(21.58, z, 3, () => { box('dark', 0, 0, 0, .66, 2.05, .62, { r: .008, c: 'solid' }); for (let i = 0; i < 2; i++) glow('rack', .56, .94, 0, .54 + i * .97, .313); });
  for (const x of [-5.6, 5.6]) at(x, D2 - .1, 2, () => glow('lift', .13, .1, 0, 2.405, .037));
  for (const [x, z, r] of [[-12.9, 11.2, 1], [12.9, 11.2, 3], [-20.15, 7.88, 2], [-12.9, -12.8, 1]]) at(x, z, r, () => { box('dark', 0, 2.24, .02, .5, .2, .03, { r: .005 }); glow('exit', .47, .175, 0, 2.34, .037); });
  at(21.4, 11, 3, () => { const g = new THREE.PlaneGeometry(.16, .085); const i = 3, u = g.attributes.uv; for (let k = 0; k < 4; k++) u.setXY(k, (i % 3 + u.getX(k)) / 3, 1 - (1 + 1 - u.getY(k)) / 2); add('glow', mv(g, .2, 1.026, .24, -Math.PI / 2 + .4)); });
}
