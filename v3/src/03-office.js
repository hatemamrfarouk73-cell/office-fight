/* ---------- the office: geometry, colliders, pick-up spots ---------- */
const W2 = 22, D2 = 15, CEIL = 3.1;
const colliders = [];   // {x0,y0,z0,x1,y1,z1}
const breaks = [];     // {type,on,cols,parts:[{k,mesh,start,count}]}
const spots = [];       // {x,y,z,rot,item,taken}
const spawns = [[-17, 5], [17, 5.5], [0, 7.6], [-4, -11.5], [4.5, -11.8], [-12, 5], [11, 5.5], [-17.5, -9], [17, -7.5], [4, -2.8], [-12, -11], [-6, 11.5]];
// every area owns a colour: its carpet, partitions, signs and its patch on the map
const ZONES = [ // name, colour, x0, z0, x1, z1, which edges carry the name on the floor (n, s)
  ['الإدارة', '#a8843f', -W2, -D2, -13, -7, ''], ['الاجتماعات', '#3f8f95', 12, -D2, W2, -6, ''],
  ['الحسابات', '#2f74b5', -11.2, -10.6, -4.8, -4, 'ns'], ['المبيعات', '#bf4334', -3.2, -10.6, 3.2, -4, 'ns'], ['المشتريات', '#3a8a62', 4.6, -10.6, 10.6, -4, 'ns'],
  ['المتابعة', '#76963a', -21.6, -2.4, -13.6, 4, 'ns'], ['شئون العاملين', '#7a62b5', -11.2, -1.2, -4.8, 5, 'ns'], ['الدعم الفني', '#249aaf', -3.2, -1.2, 3.2, 5, 'ns'], ['التسويق', '#d2743a', 4.8, -1.2, 11.2, 5, 'ns'],
  ['خدمة العملاء', '#b5517c', 14.8, -4.4, 21.6, -.6, 's'], ['الاستراحة', '#c79a3c', 14.2, .8, 21.6, 5.4, 's'],
  ['البوفيه', '#a35b45', -W2, 8, -13, D2, ''], ['الأرشيف', '#8d744a', 13, 8, W2, D2, ''], ['الاستقبال', '#cfc6b4', -13, 8, 13, D2, ''],
];
const calm = (c, k = .56) => '#' + new THREE.Color(c).lerp(new THREE.Color('#77787a'), k).getHexString(); // woven, not painted
const zoneAt = (x, z) => ZONES.find(q => x > q[2] && x < q[4] && z > q[3] && z < q[5]);
function buildOffice(scene, T) {
  // one surface: scanned normals and roughness when they loaded, a flat roughness when they did not
  const lux = TOUCH ? THREE.MeshStandardMaterial : THREE.MeshPhysicalMaterial, coat = (c, r) => TOUCH ? {} : { clearcoat: c, clearcoatRoughness: r }, nap = (c, s = .7) => TOUCH ? {} : { sheen: s, sheenRoughness: .5, sheenColor: new THREE.Color(c) }; // varnish on wood, soft nap on cloth
  const pbr = (k, n, rough, o) => new (o.clearcoat || o.sheen ? lux : THREE.MeshStandardMaterial)({ normalMap: T[k + 'N'] || null, normalScale: new THREE.Vector2(n, n), roughnessMap: T[k + 'R'] || null, roughness: T[k + 'R'] ? 1 : rough, ...o });
  const M = {
    carpet: pbr('carpet', 1.5, .97, { map: T.pile, color: '#c9c5bb' }),
    rug: pbr('carpet', 1.5, .97, { map: T.pile, vertexColors: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }),
    slab: pbr('marble', .8, .3, { map: T.marble, vertexColors: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }),
    names: new THREE.MeshStandardMaterial({ map: zoneNames(), roughness: .95, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }),
    fab: pbr('fabric', .9, .98, { map: T.fabric, vertexColors: true, ...nap('#8f9aa0', .5) }),
    tint: pbr('wall', .5, .88, { vertexColors: true }),
    marble: pbr('marble', .55, .16, { map: T.marble, color: '#d9d4cb' }),
    wall: pbr('wall', .5, .9, { color: '#efebe2' }),
    accent: pbr('wall', .5, .88, { color: '#2f5663' }),
    skirting: new THREE.MeshStandardMaterial({ color: '#d9d6ce', roughness: .5 }),
    ceiling: new THREE.MeshStandardMaterial({ map: T.ceiling, roughness: .95, emissive: '#fff', emissiveMap: T.ceiling, emissiveIntensity: .42 }),
    oak: pbr('oak', .8, .48, { map: T.oak, ...coat(.3, .32) }),
    walnut: pbr('walnut', .8, .4, { map: T.walnut, ...coat(.55, .16) }),
    white: new THREE.MeshStandardMaterial({ color: '#eeeeec', roughness: .42 }),
    grey: new THREE.MeshStandardMaterial({ color: '#8b9095', roughness: .5 }),
    alu: new THREE.MeshStandardMaterial({ color: '#c6c9cc', roughness: .32, metalness: .85 }),
    dark: new THREE.MeshStandardMaterial({ color: '#1d1f22', roughness: .45 }),
    chrome: new THREE.MeshStandardMaterial({ color: '#dfe1e3', roughness: .14, metalness: 1 }),
    fabric: pbr('fabric', .9, .98, { map: T.fabric, color: '#9fb0b8' }),
    fabric2: pbr('fabric', .9, .98, { map: T.fabric, color: '#3f7f86' }),
    chair: pbr('wool', .9, .95, { map: T.wool, color: '#30363e', ...nap('#7f8a96', .5) }),
    sofa: pbr('wool', .9, .98, { map: T.wool, color: '#b9683f', ...nap('#ffb892', .8) }),
    leather: pbr('leather', 1, .42, { color: '#2a211d' }),
    leaf: new THREE.MeshStandardMaterial({ color: '#3f7a3a', roughness: .6, side: THREE.DoubleSide }),
    soil: new THREE.MeshStandardMaterial({ color: '#3a2c22', roughness: 1 }),
    paper: new THREE.MeshStandardMaterial({ color: '#f6f5f0', roughness: .9 }),
    water: new THREE.MeshPhysicalMaterial({ color: '#8fc4e6', roughness: .05, transparent: true, opacity: .55 }),
    glass: new THREE.MeshPhysicalMaterial({ color: '#dff0ee', roughness: .03, transparent: true, opacity: .13, side: THREE.DoubleSide, depthWrite: false, envMapIntensity: 1.6 }),
    pane: new THREE.MeshPhysicalMaterial({ color: '#bcd6d6', roughness: .02, transparent: true, opacity: .07, depthWrite: false, envMapIntensity: .5 }),
    frost: new THREE.MeshStandardMaterial({ color: '#f3f8f8', roughness: .7, transparent: true, opacity: .62, side: THREE.DoubleSide, depthWrite: false }),
    light: new THREE.MeshBasicMaterial({ color: new THREE.Color(2.3, 2.26, 2.16) }),
    red: new THREE.MeshStandardMaterial({ color: '#b3202a', roughness: .35 }),
    folderB: new THREE.MeshStandardMaterial({ color: '#1f4a86', roughness: .55 }), folderR: new THREE.MeshStandardMaterial({ color: '#96303a', roughness: .55 }), folderG: new THREE.MeshStandardMaterial({ color: '#2d6e54', roughness: .55 }), folderK: new THREE.MeshStandardMaterial({ color: '#33363b', roughness: .55 }),
    screen: new THREE.MeshStandardMaterial({ color: '#07080a', roughness: .16, emissive: '#fff', emissiveMap: screenAtlas(), emissiveIntensity: .95 }), // dark glass; the picture is light, not paint
    glow: (g => new THREE.MeshStandardMaterial({ map: g.map, roughness: .22, emissive: '#fff', emissiveMap: g.lit, emissiveIntensity: 1.1 }))(glowAtlas()),
    strip: new THREE.MeshStandardMaterial({ color: '#000', emissive: '#ffc98a', emissiveIntensity: 2.4 }), bulb: new THREE.MeshStandardMaterial({ color: '#000', emissive: '#ffd9a0', emissiveIntensity: 5 }), lampIn: new THREE.MeshStandardMaterial({ color: '#f5e3c0', roughness: .6, side: THREE.BackSide, emissive: '#ffb968', emissiveIntensity: .5 }),
    brass: new THREE.MeshStandardMaterial({ color: '#c49a52', roughness: .24, metalness: 1 }), shade: new THREE.MeshStandardMaterial({ color: '#23282c', roughness: .38, metalness: .3 }), clay: new THREE.MeshStandardMaterial({ color: '#b8623e', roughness: .82 }), bark: new THREE.MeshStandardMaterial({ color: '#6b5a48', roughness: .95 }), leaf2: new THREE.MeshStandardMaterial({ color: '#356b2f', roughness: .42, side: THREE.DoubleSide }),
    vc: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .5 }),
  };
  const TILE = { slab: 1.5, carpet: 1, rug: 1, fab: .4, tint: 1.8, marble: 1.9, wall: 1.8, accent: 1.8, ceiling: 1.2, oak: .9, walnut: .9, fabric: .4, fabric2: .4, chair: .3, sofa: .35, leather: .5 };
  const NOSHADOW = new Set(['glass', 'pane', 'frost', 'light', 'screen', 'names', 'rug', 'slab', 'carpet', 'marble', 'water', 'glow', 'strip', 'bulb', 'lampIn']), NOAO = new Set(['names', 'glass', 'pane', 'frost', 'water']);
  const bag = {}, I = new THREE.Matrix4(); let mat = I.clone(), rq = 0;
  const rnd = rngOf(2024); let cur = -1; const breakable = (type, fn) => { cur = breaks.length; breaks.push({ type, on: true, cols: [], parts: [] }); fn(); cur = -1; };
  const at = (x, z, rot, fn, y = 0) => { const p = mat, q = rq; mat = mat.clone().multiply(new THREE.Matrix4().makeRotationY(rot * Math.PI / 2).setPosition(x, y, z)); rq += rot; fn(); mat = p; rq = q; };
  const add = (k, g) => {
    g = g.index ? g.toNonIndexed() : g; if (k.includes('#')) { const c = k.slice(k.indexOf('#')); k = k.slice(0, k.indexOf('#')); paint(g, k == 'fab' ? calm(c, .42) : c); } // 'fab#2f74b5': a painted material
    if (TILE[k]) { // project UVs so every surface keeps real-world texture scale
      const p = g.attributes.position, n = g.attributes.normal, u = new Float32Array(p.count * 2), s = TILE[k]; g.computeBoundingBox(); const b = g.boundingBox.getSize(new THREE.Vector3()), wood = k == 'oak' || k == 'walnut', o = wood ? rnd() : 0, swap = wood && b.z > b.x && b.z > b.y, up = wood && b.y > b.x && b.y > b.z;
      for (let i = 0; i < p.count; i++) { const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i)); let a, c; if (ay >= ax && ay >= az) { a = p.getX(i); c = p.getZ(i); if (swap) [a, c] = [c, a]; } else if (ax > az) { a = p.getZ(i); c = p.getY(i); if (up) [a, c] = [c, a]; } else { a = p.getX(i); c = p.getY(i); if (up) [a, c] = [c, a]; } u[i * 2] = a / s + o; u[i * 2 + 1] = c / s + o; }
      g.setAttribute('uv', new THREE.BufferAttribute(u, 2));
    } else if (k != 'screen' && k != 'names' && k != 'glow') g.deleteAttribute('uv');
    g.deleteAttribute('uv1'); g.applyMatrix4(mat); g.userData = { br: cur }; (bag[k] ||= []).push(g);
  };
  const col = (x, y, z, w, h, d, tag) => { const v = [new THREE.Vector3(x - w / 2, y, z - d / 2).applyMatrix4(mat), new THREE.Vector3(x + w / 2, y + h, z + d / 2).applyMatrix4(mat)]; const c = { x0: Math.min(v[0].x, v[1].x), x1: Math.max(v[0].x, v[1].x), z0: Math.min(v[0].z, v[1].z), z1: Math.max(v[0].z, v[1].z), y0: v[0].y, y1: v[1].y, tag }; if (cur >= 0) { c.br = cur; breaks[cur].cols.push(c); } colliders.push(c); };
  // box sitting on y; c = also collide; r = rounded edge
  const box = (k, x, y, z, w, h, d, { r = 0, c = false, rx = 0, ry = 0, rz = 0 } = {}) => { const g = r ? rb(w, h, d, r) : new THREE.BoxGeometry(w, h, d); mv(g, x, y + h / 2, z, rx, ry, rz); add(k, g); if (c) col(x, y, z, w, h, d, c); };
  const tube = (k, x, y, z, a, b, h, s = 20) => add(k, mv(cyl(a, b, h, s), x, y + h / 2, z));
  const spot = (item, x, y, z, rot = 0) => { const v = new THREE.Vector3(x, y + ITEMS[item].lift, z).applyMatrix4(mat); spots.push({ x: v.x, y: v.y, z: v.z, rot: rq * Math.PI / 2 + rot, item, back: 0 }); };
  const panel = (canvasEl, w, h, x, y, z, rot, rough = .7) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex(canvasEl, { repeat: false }), roughness: rough })); const p = new THREE.Vector3(x, y, z).applyMatrix4(mat); m.position.copy(p); m.rotation.y = (rq + rot) * Math.PI / 2; m.receiveShadow = true; scene.add(m); return m; };

  /* --- furniture --- */
  const monitor = (x, z, i, y) => breakable('monitor', () => monitorAt(x, z, i, y)), monitorAt = (x, z, i, y = .75) => {
    box('dark', x, y, z, .22, .012, .16, { r: .005 }); box('dark', x, y, z - .03, .045, .16, .018, { r: .004 });
    box('dark', x, y + .11, z - .005, .56, .335, .022, { r: .006 });
    const s = new THREE.PlaneGeometry(.54, .305), u = s.attributes.uv, cx = i % 3, cy = i / 3 | 0; for (let k = 0; k < 4; k++) u.setXY(k, (cx + u.getX(k)) / 3, 1 - (cy + 1 - u.getY(k)) / 2);
    add('screen', mv(s, x, y + .285, z + .0065)); col(x, y, z, .56, .45, .05, 'soft');
  };
  const chair = (x, z, yaw = 0) => {
    const v = new THREE.Vector3(x, 0, z).applyMatrix4(mat), c = { x0: v.x - .24, x1: v.x + .24, z0: v.z - .24, z1: v.z + .24, y0: 0, y1: .52, tag: 'soft' }; colliders.push(c); spot(11, x, 0, z, yaw); spots.at(-1).col = c;
  };
  const folderRow = (x, y, z, n) => { for (let i = 0; i < n; i++) { if (rnd() < .12) continue; const k = ['folderB', 'folderR', 'folderG', 'folderK', 'folderB'][rnd() * 5 | 0]; box(k, x + i * .082, y, z, .074, .31, .26, { r: .003 }); box('paper', x + i * .082, y + .14, z + .131, .05, .11, .002); } };
  const papers = (x, z, y = .75) => { for (let i = 0; i < 3; i++) box('paper', x + (rnd() - .5) * .02, y + i * .0022, z, .21, .002, .297, { ry: (rnd() - .5) * .22 }); };
  const pens = (x, z, y = .75) => { tube('dark', x, y, z, .036, .034, .095, 20); ['folderB', 'red', 'dark', 'folderG'].forEach((k, i) => add(k, mv(cyl(.004, .004, .15, 8), x + Math.cos(i * 1.7) * .016, y + .1, z + Math.sin(i * 1.7) * .016, Math.sin(i * 1.7) * .16, 0, -Math.cos(i * 1.7) * .16))); };
  const plant = (x, z, s, y) => s > .6 ? breakable('plant', () => plantAt(x, z, s, y)) : plantAt(x, z, s, y), plantAt = (x, z, s = 1, y = 0) => {
    tube('white', x, y, z, .17 * s, .13 * s, .34 * s, 28); tube('soil', x, y + .325 * s, z, .155 * s, .155 * s, .02 * s, 24);
    for (let i = 0; i < 26; i++) { const a = i * 2.4, t = .3 + rnd() * .7, len = (.42 + rnd() * .4) * s, g = new THREE.PlaneGeometry(.11 * s, len, 2, 5), p = g.attributes.position; for (let k = 0; k < p.count; k++) { const v = p.getY(k) / len + .5; p.setX(k, p.getX(k) * Math.sin(Math.min(1, v * 1.02 + .06) * Math.PI) * 1.1); p.setZ(k, -Math.pow(v, 2) * .3 * s * t + Math.abs(p.getX(k)) * .3); p.setY(k, v * len); } g.computeVertexNormals(); mv(g, 0, 0, 0, -t * .75, 0, 0); add('leaf', mv(g, x + Math.cos(a) * .03, y + (.34 + (i % 5) * .085) * s, z + Math.sin(a) * .03, 0, a, 0)); }
    if (s > .6) { tube('soil', x, y + .3 * s, z, .012, .016, .5 * s, 8); col(x, y, z, .34 * s, 1.1 * s, .34 * s, 'soft'); }
  };
  const phone = (x, z) => { box('dark', x, .75, z, .18, .035, .19, { r: .01, rx: .06 }); box('grey', x + .03, .787, z - .045, .07, .003, .04); for (let i = 0; i < 12; i++) box('white', x + .008 + (i % 3) * .024, .786, z + (i / 3 | 0) * .02, .016, .004, .012); };
  const desk = (o = {}) => { // worker sits at +z, facing -z
    const w = o.w || 1.6, top = o.top || 'oak';
    box(top, 0, .722, 0, w, .028, .76, { r: .004 }); col(0, .66, 0, w, .09, .76, 'desk');
    for (const s of [-1, 1]) { box('white', s * (w / 2 - .05), 0, -.3, .045, .722, .045); box('white', s * (w / 2 - .05), 0, .3, .045, .722, .045); box('white', s * (w / 2 - .05), .68, 0, .045, .042, .6); }
    box('white', 0, .3, -.33, w - .14, .36, .015); col(0, 0, 0, w - .1, .66, .6, 'desk');
    box('white', w / 2 - .32, .06, .02, .4, .58, .54, { r: .006 }); for (let i = 0; i < 3; i++) { box('white', w / 2 - .32, .075 + i * .19, .295, .385, .18, .012, { r: .003 }); box('alu', w / 2 - .32, .2 + i * .19, .306, .13, .01, .012); }
    if (o.bare) return;
    const i = rnd() * 6 | 0, f = rnd() < .5 ? -1 : 1; monitor(0, -.17, i); if (rnd() < .3) monitor(-.6, -.15, (i + 2) % 6);
    spot(3, 0, .75, .14, (rnd() - .5) * .08); spot(6, .32, .75, .15, .2); spot(10, -.3, .75, .27);
    papers(-.45, .13); pens(f * .66, -.24); if (rnd() < .5) phone(.6, .1); else { spot([1, 5, 7, 8][rnd() * 4 | 0], .58, .75, .1, rnd() * 3); }
    if (rnd() < .6) spot(2, -.68, .75, .06); if (rnd() < .45) spot(4, -f * .62, .75, -.2, rnd() * .5); else if (rnd() < .5) plant(-f * .64, -.22, .3, .75);
    if (!o.noChair) chair((rnd() - .5) * .3, .72, (rnd() - .5) * 1.1);
  };
  const partition = (x, z, w, h, k = 'fabric', glassTop = 0) => { // along x
    box('alu', x, 0, z, w, .06, .05); box(k, x, .06, z, w, h - .085, .045); box('alu', x, h - .025, z, w, .025, .055);
    for (const s of [-1, 1]) box('alu', x + s * (w / 2), 0, z, .035, h, .058); col(x, 0, z, w, h, .06, 'part');
    if (glassTop) { breakable('glass', () => { box('glass', x, h, z, w - .04, glassTop, .012); col(x, h, z, w, glassTop, .05, 'glass'); }); box('alu', x, h + glassTop, z, w, .025, .035); for (const s of [-1, 1]) box('alu', x + s * (w / 2), h, z, .035, glassTop + .025, .04); }
  };
  const cluster = (x, z, rot, k) => at(x, z, rot, () => {
    partition(0, 0, 3.4, 1.32, k); at(0, 0, 1, () => { partition(-.62, 0, 1.18, 1.32, k); partition(.62, 0, 1.18, 1.32, k); });
    for (const s of [-1, 1]) { at(s * .84, .42, 0, () => desk()); at(s * .84, -.42, 2, () => desk()); }
  });
  const cabinet = (x, z, rot, h = 1.3) => at(x, z, rot, () => { box('white', 0, 0, 0, .9, h, .42, { r: .005, c: 'solid' }); const n = Math.round(h / .33); for (let i = 0; i < n; i++) { box('white', 0, .03 + i * h / n, .214, .87, h / n - .025, .012, { r: .003 }); box('alu', 0, h / n * (i + .72), .225, .16, .014, .014); } });
  const shelves = (x, z, rot, w = 1.8) => at(x, z, rot, () => { for (const s of [-1, 1]) box('oak', s * w / 2, 0, 0, .03, 2.1, .34); for (let i = 0; i < 6; i++) box('oak', 0, .05 + i * .405, 0, w, .025, .34); box('white', 0, .05, -.165, w, 2.05, .01); for (let i = 0; i < 5; i++) folderRow(-w / 2 + .09, .075 + i * .405, .01, Math.floor((w - .1) / .082)); col(0, 0, 0, w, 2.1, .36, 'solid'); });
  const glassWall = (x0, x1, gaps, label) => { // along local x, z = 0
    let a = x0; for (const [g0, g1] of [...gaps, [x1, x1]]) {
      const w = g0 - a; if (w > .05) { const c = (a + g0) / 2; box('alu', c, 0, 0, w, .08, .07); box('alu', c, 2.6, 0, w, .06, .07); box('wall', c, 2.66, 0, w, CEIL - 2.66, .12); const n = Math.max(1, Math.round(w / 1.5)); for (let i = 0; i <= n; i++) box('alu', a + w * i / n, 0, 0, .05, 2.66, .07); for (let i = 0; i < n; i++) { const pw = w / n, px = a + pw * (i + .5); breakable('glass', () => { box('glass', px, .08, 0, pw, 2.52, .012); box('frost', px, .95, .009, pw, .42, .002); col(px, 0, 0, pw, 2.6, .1, 'glass'); }); } col(c, 2.6, 0, w, CEIL - 2.6, .1, 'solid'); }
      if (g1 > g0) { const c = (g0 + g1) / 2, gw = g1 - g0; box('alu', c, 2.2, 0, gw, .06, .09); box('glass', c, 2.26, 0, gw, .34, .012); box('alu', c, 2.6, 0, gw, .06, .07); box('wall', c, 2.66, 0, gw, CEIL - 2.66, .12); for (const s of [g0, g1]) box('alu', s, 0, 0, .06, 2.66, .09); }
      a = g1;
    }
  };
  const solidWall = (x0, x1, gaps, k = 'wall') => { let a = x0; for (const [g0, g1] of [...gaps, [x1, x1]]) { const w = g0 - a; if (w > .05) { const c = (a + g0) / 2; box(k, c, 0, 0, w, CEIL, .14); box('skirting', c, 0, 0, w, .09, .165); col(c, 0, 0, w, CEIL, .14, 'solid'); } if (g1 > g0) { const c = (g0 + g1) / 2, gw = g1 - g0; box(k, c, 2.2, 0, gw, CEIL - 2.2, .14); col(c, 2.2, 0, gw, CEIL - 2.2, .14, 'solid'); for (const s of [g0, g1]) box('walnut', s, 0, 0, .06, 2.24, .18); box('walnut', c, 2.18, 0, gw, .06, .18); } a = g1; } };
  const sofa = (x, z, rot, w = 1.9) => at(x, z, rot, () => { box('sofa', 0, .12, .02, w, .2, .78, { r: .03 }); const n = Math.round(w / .85); for (let i = 0; i < n; i++) { const cw = (w - .32) / n; box('sofa', -w / 2 + .16 + cw * (i + .5), .3, .08, cw - .012, .15, .64, { r: .05 }); add('sofa', mv(rb(cw - .015, .42, .17, .06), -w / 2 + .16 + cw * (i + .5), .62, -.24, -.14)); } for (const s of [-1, 1]) box('sofa', s * (w / 2 - .08), .12, .02, .17, .46, .8, { r: .05 }); box('sofa', 0, .12, -.34, w, .6, .12, { r: .04 }); for (const s of [-1, 1]) for (const t of [-.3, .33]) box('dark', s * (w / 2 - .1), 0, t, .04, .12, .04); col(0, 0, 0, w, .48, .82, 'soft'); col(0, .4, -.32, w, .4, .2, 'soft'); });

  /* --- shell --- */
  const floor = (k, x0, z0, x1, z1) => { const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0); mv(g, (x0 + x1) / 2, 0, (z0 + z1) / 2, -Math.PI / 2); add(k, g); };
  for (const [i, [name, c, x0, z0, x1, z1, edges]] of ZONES.entries()) {
    if (name == 'الاستقبال') continue; const cx = (x0 + x1) / 2; floor(name == 'البوفيه' ? 'slab#d9c3b6' : 'rug' + calm(c), x0, z0, x1, z1); if (!edges) continue;
    for (const [a, b, e, f] of [[x0, z0, x1, z0 + .1], [x0, z1 - .1, x1, z1], [x0, z0, x0 + .1, z1], [x1 - .1, z0, x1, z1]]) box('white', (a + e) / 2, 0, (b + f) / 2, e - a, .005, f - b);
    for (const s of edges) { const g = new THREE.PlaneGeometry(4, .8), u = g.attributes.uv; for (let k = 0; k < 4; k++) u.setY(k, 1 - (i + 1 - u.getY(k)) / ZONES.length); mv(g, 0, 0, 0, -Math.PI / 2); if (s == 'n') g.rotateY(Math.PI); g.translate(cx, .007, s == 'n' ? z0 + .62 : z1 - .62); add('names', g); }
  }
  floor('carpet', -W2, -D2, W2, 8); floor('marble', -W2, 8, W2, D2); box('alu', 0, 0, 8, W2 * 2, .006, .04);
  { const g = new THREE.PlaneGeometry(W2 * 2, D2 * 2); mv(g, 0, CEIL, 0, Math.PI / 2); add('ceiling', g); }
  const windowsWall = (len) => { // glazing along x at z=0, room towards +z
    box('wall', 0, 0, 0, len, .82, .2); box('white', 0, .82, .07, len, .035, .3, { r: .008 }); box('wall', 0, 2.72, 0, len, CEIL - 2.72, .2); box('skirting', 0, 0, .03, len, .09, .2); col(0, 0, -.1, len, CEIL, .4, 'solid');
    const n = Math.round(len / 1.6); for (let i = 0; i <= n; i++) box('alu', -len / 2 + len * i / n, .85, -.02, .06, 1.87, .09); box('alu', 0, .85, -.02, len, .05, .09); box('alu', 0, 2.67, -.02, len, .05, .09); box('alu', 0, 2.1, -.02, len, .04, .07); box('pane', 0, .85, -.03, len, 1.87, .01);
    for (let i = 0; i < n; i++) if (rnd() < .5) { const h = .25 + rnd() * .5; for (let k = 0; k < h / .045; k++) box('white', -len / 2 + len * (i + .5) / n, 2.66 - k * .045, .05, len / n - .09, .003, .036, { rx: .5 }); }
  };
  at(0, -D2, 0, () => windowsWall(W2 * 2)); at(-W2, -3.5, 1, () => windowsWall(D2 * 2 - 7));
  at(-W2, 11.5, 1, () => solidWall(-3.5, 3.5, [])); at(W2, 0, 3, () => solidWall(-D2, D2, [], 'wall')); at(0, D2, 2, () => solidWall(-W2, W2, []));
  for (const x of [-12, -4, 4, 12]) for (const z of [-2.6, 6.6]) { box('wall', x, 0, z, .56, CEIL, .56, { c: 'solid' }); box('skirting', x, 0, z, .59, .09, .59); }
  // light panels, sprinklers, AC cassettes
  for (let x = -19.2; x < 21; x += 4.8) for (let z = -12.6; z < 14; z += 3.6) { box('light', x, CEIL - .012, z, 1.18, .01, .58); box('alu', x, CEIL - .014, z - .3, 1.22, .012, .02); box('alu', x, CEIL - .014, z + .3, 1.22, .012, .02); for (const s of [-1, 1]) box('alu', x + s * .6, CEIL - .014, z, .02, .012, .62); }
  for (const [x, z] of [[-9.6, -4.2], [4.8, -4.2], [14.4, 1.2], [-14.4, 1.2], [0, 9.6]]) { box('white', x, CEIL - .03, z, .84, .028, .84, { r: .01 }); for (const s of [-1, 1]) { box('dark', x + s * .32, CEIL - .034, z, .04, .006, .5); box('dark', x, CEIL - .034, z + s * .32, .5, .006, .04); } for (let i = 0; i < 9; i++) box('grey', x, CEIL - .035, z - .2 + i * .05, .44, .006, .012); }

  /* --- open plan --- */
  cluster(-8, -7.2, 0, 'fab#2f74b5'); cluster(0, -7.2, 0, 'fab#bf4334'); cluster(7.4, -7.2, 0, 'fab#3a8a62');
  cluster(-8, 1.8, 1, 'fab#7a62b5'); cluster(0, 1.8, 1, 'fab#249aaf'); cluster(8, 1.8, 1, 'fab#d2743a');
  for (const x of [-4, 4]) at(x, 1.9, 1, () => { box('white', 0, 0, 0, 3.4, .62, .42, { r: .012, c: 'solid' }); box('soil', 0, .6, 0, 3.3, .03, .32); for (let i = 0; i < 5; i++) plant(-1.32 + i * .66, 0, .42, .6); }); // planters part the neighbours
  cluster(-17, .6, 1, 'fab#76963a');
  cabinet(-4, -7.2, 1); cabinet(-4, -6.2, 1); cabinet(3.8, -7.2, 1); plant(-4, -5.35, 1.1); plant(3.8, -6.3, 1.1);
  for (const [x, z] of [[-4.6, -1.9], [12.7, 7.3], [-12.7, 7.3], [21.4, -5.4], [-21.3, 7.3], [10.9, -14.3], [-11.9, -14.3], [0, -14.3]]) plant(x, z, 1.25);
  // high cubicles on the east side
  at(18.4, -2.6, 0, () => { partition(0, -1.6, 4.6, 1.32, 'fab#b5517c', .45); at(-2.3, -.55, 1, () => partition(0, 0, 2.1, 1.32, 'fab#b5517c', .45)); at(0, -.55, 1, () => partition(0, 0, 2.1, 1.32, 'fab#b5517c', .45)); at(-1.15, -1.17, 0, () => desk()); at(1.15, -1.17, 0, () => desk()); });
  // lounge
  sofa(18.2, 2.2, 0, 2.6); sofa(15.6, 4.2, 1, 1.9); at(18.2, 4.1, 0, () => { box('walnut', 0, .34, 0, 1.2, .04, .65, { r: .01 }); for (const a of [-1, 1]) for (const b of [-1, 1]) box('dark', a * .52, 0, b * .26, .035, .34, .035); col(0, 0, 0, 1.2, .38, .65, 'desk'); spot(2, -.3, .38, .1); spot(4, .3, .38, -.05, .4); spot(2, .05, .38, -.18); });
  // manager
  at(-13, -11, 1, () => glassWall(-4, 4, [[-2.6, -1.1]])); at(-17.5, -7, 0, () => solidWall(-4.5, 4.5, [[-3.4, -1.9]], 'tint#8a6a30'));
  at(-17.6, -11.3, 0, () => { desk({ w: 2.2, top: 'walnut', bare: true }); monitor(-.55, -.1, 1); papers(.1, .1); pens(.8, -.24); phone(.72, .08); spot(3, -.55, .75, .2); spot(1, .4, .75, .12, .5); spot(2, .15, .75, -.2); spot(5, -.95, .75, .1, .2); chair(0, .85, .15); chair(-.55, -1.0, Math.PI); chair(.6, -1.0, Math.PI - .3); });
  shelves(-20.4, -7.3, 2, 2.2); sofa(-21.2, -11.5, 1, 1.7); plant(-13.8, -14.2, 1.3);
  // meeting room
  at(12, -10.5, 1, () => glassWall(-4.5, 4.5, [[-3.6, -2.1]])); at(17, -6, 0, () => glassWall(-5, 5, [[2.4, 3.9]]));
  at(17, -10.8, 0, () => { box('walnut', 0, .72, 0, 4.6, .04, 1.4, { r: .015 }); col(0, .66, 0, 4.6, .1, 1.4, 'desk'); for (const s of [-1, 1]) { box('dark', s * 1.5, 0, 0, .1, .72, .7); box('dark', s * 1.5, 0, 0, .7, .03, .9, { r: .01 }); col(s * 1.5, 0, 0, .7, .7, .8, 'desk'); } for (let i = 0; i < 4; i++) { chair(-1.65 + i * 1.1, 1.05, (rnd() - .5) * .5); chair(-1.65 + i * 1.1, -1.05, Math.PI + (rnd() - .5) * .5); papers(-1.65 + i * 1.1, .42, .76); spot([2, 5, 4, 1][i], -1.35 + i * 1.1, .76, .3, rnd()); spot([1, 2, 7, 2][i], -1.4 + i * 1.1, .76, -.36, rnd()); } box('dark', 0, .76, 0, .16, .04, .16, { r: .015 }); });
  at(W2 - .09, -10.8, 3, () => { box('dark', 0, 1.1, 0, 1.9, 1.08, .05, { r: .01 }); const s = new THREE.PlaneGeometry(1.86, 1.03), u = s.attributes.uv; for (let k = 0; k < 4; k++) u.setXY(k, (1 + u.getX(k)) / 3, 1 - (1 - u.getY(k)) / 2); add('screen', mv(s, 0, 1.64, .027)); });
  // buffet
  at(-13, 11.5, 1, () => solidWall(-3.5, 3.5, [[-1.1, .5]])); at(-17.5, 8, 0, () => solidWall(-4.5, 4.5, [[-3.6, -2]], 'tint#8d5443'));
  at(-17.3, 14.55, 2, () => { box('white', 0, .09, 0, 6, .78, .6, { c: 'solid' }); box('dark', 0, 0, -.03, 6, .09, .54); box('marble', 0, .87, .01, 6.05, .035, .64); for (let i = 0; i < 10; i++) { box('white', -2.7 + i * .6, .11, .306, .585, .74, .014, { r: .003 }); box('alu', -2.47 + i * .6, .74, .318, .012, .1, .012); } box('white', 0, 1.6, -.12, 6, .75, .34, { c: 'solid' }); for (let i = 0; i < 10; i++) box('oak', -2.7 + i * .6, 1.61, .055, .585, .73, .014, { r: .003 }); box('chrome', 1.4, .895, .02, .6, .012, .42, { r: .005 }); box('dark', 1.4, .9, .02, .5, .01, .34); tube('chrome', 1.4, .9, -.2, .014, .014, .28, 12); add('chrome', mv(cyl(.011, .011, .2, 12), 1.4, 1.17, -.11, Math.PI / 2)); box('chrome', -1.4, .905, 0, .3, .02, .3, { r: .01 }); tube('chrome', -1.4, .92, 0, .09, .11, .2, 24); tube('dark', -1.4, 1.12, 0, .03, .05, .03, 16); box('dark', -2.4, .905, -.05, .48, .28, .36, { r: .01 }); for (let i = 0; i < 6; i++) spot(2, -.75 + (i % 3) * .13, .905, -.05 + (i / 3 | 0) * .13); });
  at(-20.9, 14.4, 2, () => { box('alu', 0, .02, 0, .72, 1.85, .68, { r: .02, c: 'solid' }); box('dark', 0, .66, .342, .7, .008, .006); for (const y of [.42, 1.1]) box('chrome', -.29, y, .365, .02, .34, .02); });
  for (const [x, z] of [[-18.4, 10.7]]) { tube('white', x, .72, z, .48, .48, .03, 40); tube('chrome', x, 0, z, .035, .035, .72, 16); tube('chrome', x, 0, z, .26, .28, .02, 32); colliders.push({ x0: x - .4, x1: x + .4, z0: z - .4, z1: z + .4, y0: .0, y1: .75, tag: 'desk' }); spots.push({ x: x - .15, y: .75 + ITEMS[2].lift, z, rot: 0, item: 2, back: 0 }, { x: x + .18, y: .75 + ITEMS[2].lift, z: z + .1, rot: 0, item: 2, back: 0 }); chair(x - .85, z, 1.4); chair(x + .85, z + .1, -1.5); }
  // archive and copy room
  at(13, 11.5, 1, () => glassWall(-3.5, 3.5, [[-1.1, .5]])); at(17.5, 8, 0, () => solidWall(-4.5, 4.5, [[1.9, 3.4]], 'tint#735d38'));
  for (let i = 0; i < 4; i++) shelves(14.9 + i * 1.95, 14.65, 2); shelves(17, 11.6, 0, 1.8); shelves(17, 11.22, 2, 1.8);
  const copier = (x, z, rot) => at(x, z, rot, () => { box('white', 0, .04, 0, .62, .72, .62, { r: .02 }); box('grey', 0, .76, 0, .64, .12, .62, { r: .02 }); box('white', 0, .88, 0, .64, .14, .6, { r: .03 }); for (let i = 0; i < 3; i++) box('grey', 0, .1 + i * .2, .315, .54, .17, .012, { r: .004 }); box('dark', .2, 1.0, .24, .2, .02, .12, { r: .006, rx: .4 }); box('paper', -.1, .775, .34, .22, .012, .14); box('white', -.45, .66, 0, .3, .02, .4, { r: .005 }); box('paper', -.45, .68, 0, .21, .03, .297); col(-.1, 0, 0, .9, 1.02, .64, 'solid'); });
  copier(21.4, 11, 3); copier(11.2, 7.45, 2); cabinet(21.5, 9, 3, 1.3);
  at(21.4, 13, 0, () => spot(4, 0, 0, 0));
  // reception
  at(0, 11.4, 0, () => { box('walnut', 0, 0, .3, 4.4, 1.08, .12); box('walnut', -2.14, 0, -.2, .12, 1.08, 1); box('walnut', 2.14, 0, -.2, .12, 1.08, 1); box('marble', 0, 1.08, .24, 4.6, .04, .42); box('oak', 0, .72, -.12, 4.1, .03, .7); col(0, 0, .24, 4.5, 1.12, .34, 'desk'); col(-2.14, 0, -.2, .12, 1.08, 1, 'desk'); col(2.14, 0, -.2, .12, 1.08, 1, 'desk'); col(0, .66, -.12, 4.1, .09, .6, 'desk'); at(-.9, -.1, 2, () => { monitor(0, -.1, 2); spot(3, 0, .75, .16); }); at(.9, -.1, 2, () => { monitor(0, -.1, 0); spot(3, 0, .75, .16); }); spot(8, 0, 1.12, .24); spot(1, 1.4, 1.12, .24, .4); spot(7, -1.4, 1.12, .24, 1); spot(4, .2, .75, -.1, .3); chair(-.9, -.95, Math.PI); chair(.9, -.95, Math.PI + .3); });
  sofa(-8, 9.2, 0, 2.4); sofa(8.2, 9.2, 0, 2.4); plant(-10, 9, 1.2); plant(10.2, 9, 1.2);
  const cooler = (x, z, rot) => breakable('cooler', () => coolerAt(x, z, rot)), coolerAt = (x, z, rot) => at(x, z, rot, () => { box('white', 0, 0, 0, .32, .98, .33, { r: .02 }); box('dark', 0, .6, .15, .24, .2, .04); box('red', -.05, .76, .175, .03, .03, .03); box('folderB', .05, .76, .175, .03, .03, .03); tube('water', 0, .98, 0, .135, .135, .3, 28); tube('water', 0, 1.27, 0, .05, .135, .06, 28); box('alu', 0, .56, .175, .2, .012, .07); box('alu', 0, .985, 0, .3, .012, .3); box('folderB', 0, .16, .166, .26, .3, .006); box('white', 0, .27, .17, .18, .025, .004); box('white', 0, .22, .17, .12, .02, .004); tube('paper', .205, .56, .02, .042, .036, .3, 16); box('alu', .17, .7, .02, .03, .02, .05); col(0, 0, 0, .33, 1.35, .33, 'solid'); });
  cooler(-12, 7.1, 0); cooler(12.45, -5.2, 0); cooler(-3.45, 6.6, 1); cooler(21.55, 5.05, 3); cooler(-21.6, 9.6, 1); cooler(-12.62, -8.2, 1); cooler(3.45, 6.6, 3); cooler(12.45, -13.6, 1);
  for (const [x, z] of [[-5.9, -5.7], [2.1, -5.6], [-10.2, 3.9], [2.3, 4], [-15, 3.4], [16.2, -3.6]]) { add('dark', mv(cyl(.14, .115, .3, 24, true), x, .15, z)); tube('dark', x, 0, z, .115, .115, .01, 24); add('paper', mv(new THREE.IcosahedronGeometry(.055, 1), x, .19, z)); }
  // lifts
  for (const x of [-5.6, 5.6]) at(x, D2 - .1, 2, () => { box('alu', 0, 0, 0, 1.5, 2.3, .06); for (const s of [-1, 1]) box('chrome', s * .31, 0, .035, .61, 2.16, .02); box('dark', 0, 0, .046, .008, 2.16, .004); box('dark', 0, 2.34, .02, .36, .13, .03, { r: .008 }); box('alu', .98, 1.0, .02, .09, .2, .015, { r: .004 }); });

  /* --- signs and pictures --- */
  const sign = (t, bg = '#1d3f4a', fg = '#fff') => canvas(640, 160, (g, w, h) => { g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = fg; g.font = `700 74px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl'; g.fillText(t, w / 2, h / 2 + 6); });
  const hue = n => new THREE.Color(ZONES.find(q => q[0] == n)[1]).multiplyScalar(.72).getStyle();
  for (const [n, x, z, r] of [['الإدارة', -20.15, -6.9, 0], ['البوفيه', -20.3, 7.9, 2], ['الأرشيف', 20.15, 7.9, 2], ['الاجتماعات', 20.15, -5.93, 0]]) panel(sign(n, hue(n)), 1.6, .4, x, 2.68, z, r);
  for (const [n, x, z] of [['الحسابات', -8, -7.2], ['المبيعات', 0, -7.2], ['المشتريات', 7.4, -7.2], ['شئون العاملين', -8, 1.8], ['الدعم الفني', 0, 1.8], ['التسويق', 8, 1.8], ['المتابعة', -17, .6], ['خدمة العملاء', 18.4, -2.9], ['الاستراحة', 18.2, 2.2]]) { const s = sign(n, hue(n)); panel(s, 1.9, .475, x, 2.62, z + .012, 0); panel(s, 1.9, .475, x, 2.62, z - .012, 2); for (const d of [-.8, .8]) box('alu', x + d, 2.85, z, .006, CEIL - 2.85, .006); box('white', x, 2.375, z, 1.92, .49, .02); }
  at(0, D2 - .072, 2, () => { const plate = panel(canvas(1600, 520, (g, w, h) => { g.fillStyle = '#24434d'; g.fillRect(0, 0, w, h); const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, 'rgba(255,255,255,.06)'); gr.addColorStop(1, 'rgba(0,0,0,.14)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.strokeStyle = '#d8b56a'; g.lineWidth = 9; g.beginPath(); for (let k = 0; k < 3; k++) { g.moveTo(1320, 210 + k * 38); g.bezierCurveTo(1360, 180 + k * 38, 1400, 240 + k * 38, 1450, 205 + k * 38); } g.stroke(); g.fillStyle = '#fff'; g.textAlign = 'right'; g.direction = 'rtl'; g.font = `800 118px ${FONT}`; g.fillText('شركة الرويال رامبل', 1270, 262, 1180); g.font = `500 58px ${FONT}`; g.fillStyle = '#d8b56a'; g.fillText('للتوريدات والخدمات المكتبية', 1266, 362); }), 5.6, 1.82, 0, 1.75, .19, 0, .3); const lit = canvas(1600, 520, (g, w, h) => { g.drawImage(plate.material.map.image, 0, 0); const d = g.getImageData(0, 0, w, h); for (let i = 0; i < d.data.length; i += 4) if (d.data[i] < 120) d.data[i] = d.data[i + 1] = d.data[i + 2] = 0; g.putImageData(d, 0, 0); }); Object.assign(plate.material, { emissive: new THREE.Color('#fff'), emissiveMap: tex(lit, { repeat: false }), emissiveIntensity: .7 }); }); // only the lettering is lit
  const poster = fn => canvas(512, 700, (g, w, h) => { g.fillStyle = '#fbfaf6'; g.fillRect(0, 0, w, h); g.direction = 'rtl'; g.textAlign = 'center'; fn(g, w, h); });
  const lines = (g, l, y, z, c, wt = 700) => { g.fillStyle = c; g.font = `${wt} ${z}px ${FONT}`; l.forEach((s, i) => g.fillText(s, 256, y + i * z * 1.4)); };
  const P = [
    poster(g => { g.strokeStyle = '#c0202b'; g.lineWidth = 30; g.beginPath(); g.arc(256, 260, 150, 0, 7); g.stroke(); g.fillStyle = '#222'; g.fillRect(150, 250, 180, 26); g.fillStyle = '#d9772c'; g.fillRect(332, 250, 30, 26); g.beginPath(); g.moveTo(150, 154); g.lineTo(362, 366); g.stroke(); lines(g, ['ممنوع التدخين'], 520, 56, '#222', 800); lines(g, ['شكرًا لتعاونكم'], 600, 34, '#666', 500); }),
    poster((g, w, h) => { const s = g.createLinearGradient(0, 0, 0, 470); s.addColorStop(0, '#f0b36a'); s.addColorStop(1, '#f7dcb0'); g.fillStyle = s; g.fillRect(30, 30, 452, 470); g.fillStyle = '#c0603a'; g.beginPath(); g.arc(350, 170, 48, 0, 7); g.fill(); g.fillStyle = '#b98a55'; g.beginPath(); g.moveTo(60, 380); g.lineTo(190, 200); g.lineTo(330, 380); g.fill(); g.fillStyle = '#a07443'; g.beginPath(); g.moveTo(270, 380); g.lineTo(370, 260); g.lineTo(470, 380); g.fill(); g.fillStyle = '#2f7f96'; g.fillRect(30, 380, 452, 120); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(200, 440); g.lineTo(200, 300); g.quadraticCurveTo(300, 370, 270, 440); g.fill(); g.fillStyle = '#5a3a24'; g.fillRect(170, 440, 120, 12); lines(g, ['مصر'], 610, 90, '#24434d', 800); }),
    poster(g => { lines(g, ['موظف الشهر'], 90, 50, '#a5382b', 800); g.strokeStyle = '#d8b56a'; g.lineWidth = 12; g.strokeRect(116, 140, 280, 340); g.fillStyle = '#dfe6e8'; g.fillRect(122, 146, 268, 328); g.fillStyle = '#7a8c92'; g.beginPath(); g.arc(256, 270, 62, 0, 7); g.fill(); g.beginPath(); g.ellipse(256, 440, 112, 88, 0, Math.PI, 0); g.fill(); lines(g, ['المكان ده مستنيك'], 570, 40, '#24434d', 700); }),
    poster(g => { g.fillStyle = '#24434d'; g.fillRect(0, 0, 512, 130); lines(g, ['مواعيد العمل'], 86, 54, '#fff', 800); lines(g, ['الأحد - الخميس', '٩ ص - ٥ م', 'راحة الشاي', '١١ ص'], 230, 48, '#24434d', 700); lines(g, ['ممنوع حدف الأدوات المكتبية'], 640, 31, '#c0202b', 700); }),
  ];
  const framed = (i, x, z, rot) => at(x, z, rot, () => { box('dark', 0, 1.28, .012, .62, .84, .024, { r: .004 }); panel(P[i], .58, .795, 0, 1.7, .026, 0, .35); });
  framed(0, 21.93, 4.2, 3); framed(1, 21.93, 1.2, 3); framed(2, 21.93, 2.7, 3); framed(3, -9.6, 14.92, 2); framed(0, 9.6, 14.92, 2); framed(1, -11.2, 14.92, 2); framed(3, -15, -6.92, 0); framed(2, 11.2, 14.92, 2);
  // wall clock
  at(3.6, D2 - .27, 2, () => { add('dark', mv(cyl(.19, .19, .03, 40), 0, 2.4, .01, Math.PI / 2)); const c = panel(canvas(256, 256, g => { g.fillStyle = '#fbfaf6'; g.fillRect(0, 0, 256, 256); g.fillStyle = '#222'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 26px ${FONT}`; '١٢ ١ ٢ ٣ ٤ ٥ ٦ ٧ ٨ ٩ ١٠ ١١'.split(' ').forEach((n, i) => g.fillText(n, 128 + Math.sin(i * Math.PI / 6) * 96, 130 - Math.cos(i * Math.PI / 6) * 96)); g.lineCap = 'round'; g.lineWidth = 7; g.beginPath(); g.moveTo(128, 128); g.lineTo(108, 76); g.stroke(); g.lineWidth = 4; g.beginPath(); g.moveTo(128, 128); g.lineTo(52, 116); g.stroke(); }), .33, .33, 0, 2.4, .027, 0); c.geometry = new THREE.CircleGeometry(.17, 40); });
  // flag beside the manager's desk
  at(-15.4, -14.2, 0, () => { tube('chrome', 0, 0, 0, .13, .15, .03, 24); tube('chrome', 0, 0, 0, .012, .012, 2.1, 12); });

  dressOffice({ at, add, box, tube, col, rnd, M });
  /* --- bake into one mesh per material --- */
  const statics = [];
  for (const k in bag) { const g = mergeGeometries(bag[k], false); g.computeBoundingSphere(); const m = new THREE.Mesh(g, M[k]); m.name = k; m.userData.fixed = true; m.castShadow = !NOSHADOW.has(k); m.receiveShadow = !['light', 'screen', 'glow', 'strip', 'bulb'].includes(k); m.userData.floor = k == 'marble' || k == 'slab'; m.userData.noAO = NOAO.has(k); if (NOAO.has(k)) m.renderOrder = k == 'frost' ? 3 : 2; m.matrixAutoUpdate = false; scene.add(m); statics.push(m); let n = 0; for (const q of bag[k]) { const c = q.attributes.position.count, l = q.userData.br >= 0 && breaks[q.userData.br].parts; if (l) { const e = l.at(-1); if (e && e.k == k && e.start + e.count == n) e.count += c; else l.push({ k, mesh: m, start: n, count: c }); } n += c; } }
  // street outside
  const sky = new THREE.Mesh(new THREE.CylinderGeometry(80, 80, 105, 64, 1, true, Math.PI * .72, Math.PI * 1.2), new THREE.MeshBasicMaterial({ map: cairoTexture(), side: THREE.BackSide, color: new THREE.Color(2.1, 2.08, 2.05), fog: false }));
  sky.material.map.wrapS = THREE.RepeatWrapping; sky.material.map.repeat.x = -1; sky.position.y = 9; sky.rotation.y = 0; sky.userData.noAO = true; scene.add(sky);
  return { M, statics, sky };
}

function zoneNames() { // one strip per area, laid flat on its carpet
  const n = ZONES.length; return tex(canvas(1024, 204 * n, (g, w) => { g.fillStyle = 'rgba(255,255,255,.94)'; g.font = `800 150px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl'; ZONES.forEach((q, i) => g.fillText(q[0], w / 2, 204 * i + 108, 980)); }), { repeat: false });
}

/* ---------- collision helpers ---------- */
const CELL = 2, grid = new Map();
function indexColliders() { for (const c of colliders) for (let i = Math.floor((c.x0 - .5) / CELL); i <= Math.floor((c.x1 + .5) / CELL); i++) for (let j = Math.floor((c.z0 - .5) / CELL); j <= Math.floor((c.z1 + .5) / CELL); j++) { const k = i * 1000 + j; if (!grid.has(k)) grid.set(k, []); grid.get(k).push(c); } }
const near = (x, z) => grid.get(Math.floor(x / CELL) * 1000 + Math.floor(z / CELL)) || [];
function pushOut(p, r = .3) { // circle against boxes, in place
  for (let it = 0; it < 3; it++) for (const c of near(p.x, p.z)) {
    if (c.off || c.y0 > 1.5 || c.y1 < .12) continue;
    const qx = Math.max(c.x0, Math.min(p.x, c.x1)), qz = Math.max(c.z0, Math.min(p.z, c.z1)), dx = p.x - qx, dz = p.z - qz, d2 = dx * dx + dz * dz;
    if (d2 >= r * r) continue;
    if (d2 > 1e-8) { const d = Math.sqrt(d2), k = (r - d) / d; p.x += dx * k; p.z += dz * k; }
    else { const a = [p.x - c.x0, c.x1 - p.x, p.z - c.z0, c.z1 - p.z], m = a.indexOf(Math.min(...a)); if (m == 0) p.x = c.x0 - r; else if (m == 1) p.x = c.x1 + r; else if (m == 2) p.z = c.z0 - r; else p.z = c.z1 + r; }
  }
  p.x = Math.max(-W2 + .4, Math.min(W2 - .4, p.x)); p.z = Math.max(-D2 + .4, Math.min(D2 - .4, p.z));
}
function segHit(a, b, skip) { // first t in 0..1 where the segment meets a box
  let best = 1; const d = [b.x - a.x, b.y - a.y, b.z - a.z];
  for (const c of colliders) {
    if (c.off || skip && c.tag == skip) continue;
    let t0 = 0, t1 = best, ok = true; const lo = [c.x0, c.y0, c.z0], hi = [c.x1, c.y1, c.z1], o = [a.x, a.y, a.z];
    for (let i = 0; i < 3; i++) { if (Math.abs(d[i]) < 1e-9) { if (o[i] < lo[i] || o[i] > hi[i]) { ok = false; break; } } else { let u = (lo[i] - o[i]) / d[i], v = (hi[i] - o[i]) / d[i]; if (u > v) [u, v] = [v, u]; t0 = Math.max(t0, u); t1 = Math.min(t1, v); if (t0 > t1) { ok = false; break; } } }
    if (ok && t0 < best) best = t0;
  }
  return best;
}
