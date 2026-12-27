/* ---------- the employee card: name, department and a figure built piece by piece ---------- */
let doll = null, dollTurn = 0, edTab = 'face', menuFace = 0, menuBox = null, menuTick = 0, dollBusy = 0;
const DOLL = { x: 0, z: 5.4 }, TABS = [['face', 'الوش'], ['hair', 'الشعر'], ['extra', 'الدقن والنضارة'], ['cloth', 'اللبس'], ['body', 'الجسم']];
const CLOTH_AR = ['زي ما هو', 'أبيض', 'أسود', 'رمادي', 'كحلي', 'لبني', 'نبيتي', 'أخضر', 'بيج', 'برتقالي', 'بنفسجي', 'وردي'], HAIR_AR = ['زي ما هو', 'أسود', 'بني غامق', 'بني', 'بني فاتح', 'أشقر', 'رمادي', 'أبيض'], SCARF_AR = ['أبيض', 'أسود', 'كحلي', 'نبيتي', 'بيج', 'أخضر فاتح', 'وردي', 'بنفسجي'], SKIN_AR = ['زي ما هي', 'فاتحة', 'قمحي فاتح', 'قمحي', 'أسمر فاتح', 'أسمر', 'أسمر غامق', 'غامقة جدا'];
function setPart(i, v) {
  const a = [...opt.av]; a[i] = v; if (i == 0) { a[1] = v ? 1 : 0; a[3] = a[4] = 0; a[6] = v ? 1 : 0; }
  if (i == 1 && a[0]) { if ((v === 0) !== (opt.av[1] === 0)) a[3] = 0; if (v === 0 && !opt.av[6]) a[6] = 0; } if (i == 6 && a[0] && v === 0) a[1] = 0; // that dress comes with the scarf
  opt.av = avClean(a); save(); drawTab();
}
function row(title, i, n, make, cls) {
  const f = el('fieldset'); f.append(el('legend', '', title)); const b = el('div', cls); for (let v = 0; v < n; v++) { const l = el('label'), r = el('input'); r.type = 'radio'; r.name = 'av' + i; r.checked = opt.av[i] === v; r.onchange = () => { setPart(i, v); document.querySelector(`input[name=av${i}]:checked`)?.focus({ preventScroll: true }); }; l.append(r, ...make(v, r)); b.append(l); } f.append(b); return f;
}
const swatches = (title, i, cols, names, base) => row(title, i, cols.length, (v, r) => { const s = el('span', cols[v] || base ? '' : 'own'); if (cols[v] || base) s.style.background = cols[v] || base; r.ariaLabel = names[v]; s.title = names[v]; return [s]; }, 'sw');
const words = (title, i, list) => row(title, i, list.length, v => [el('span', '', list[v])], 'seg wrap');
const pics = (title, i, ids, kind) => row(title, i, ids.length, (v, r) => { const m = el('img'); m.alt = ''; m.loading = 'lazy'; m.src = `assets/parts/${ids[v]}_${kind}.webp`; r.ariaLabel = title + ' ' + ar(v + 1); return [m]; }, 'pics ' + kind);
function drawTab() {
  const a = opt.av, s = a[0], box = $('#edbody'), y = box.scrollTop, px = [...box.querySelectorAll('.pics')].map(e => e.scrollLeft), same = box.dataset.t == edTab; box.dataset.t = edTab;
  const parts = { face: () => [pics('الوش', 1, AV.heads[s], 'head'), swatches('لون البشرة', 2, [null, ...AV.skin], SKIN_AR)], hair: () => [s && a[1] === 0 ? swatches('لون الطرحة', 3, AV.scarf, SCARF_AR, '#ecebe8') : swatches('لون الشعر', 3, AV.hair, HAIR_AR), el('p', 'tip', 'قصة الشعر بتتغير مع الوش من تبويب "الوش"')], extra: () => [...(s ? [] : [words('الدقن', 4, AV.beard)]), words('النضارة', 5, AV.glasses)], cloth: () => [pics('الطقم', 6, AV.bodies[s], 'body'), swatches('لون الجزء اللي فوق', 7, AV.cloth, CLOTH_AR), swatches('لون الجزء اللي تحت', 8, AV.cloth, CLOTH_AR)], body: () => [words('الطول', 9, ['قصير', 'أقصر', 'متوسط', 'أطول', 'طويل']), words('الجسم', 10, ['رفيع', 'متوسط', 'مليان', 'مليان أكتر'])] }[edTab]();
  box.replaceChildren(...parts.filter(Boolean)); if (same) { box.scrollTop = y; box.querySelectorAll('.pics').forEach((e, i) => e.scrollLeft = px[i] || 0); } else box.scrollTop = 0;
  $('#sex').querySelectorAll('input').forEach((r, i) => r.checked = i === s); $('#tabs').querySelectorAll('button').forEach(b => { b.ariaPressed = b.dataset.t == edTab; if (b.dataset.t == 'extra') b.textContent = s ? 'النضارة' : 'الدقن والنضارة'; if (b.dataset.t == 'hair') b.textContent = s && a[1] === 0 ? 'الطرحة' : 'الشعر'; });
}
function showStep(lobby) { $('#card').hidden = lobby; $('#lobby').hidden = !lobby; $('#menu form').scrollTop = 0; menuBox = null; if (lobby) { $('#who').textContent = opt.name; $('#whoDept').textContent = DEPTS[opt.dept][0]; $('#whoDept').style.background = DEPTS[opt.dept][1]; } }
function finishCard() { const n = $('#name'); opt.name = n.value.trim().slice(0, 18); $('#need').hidden = !!opt.name; if (!opt.name) { n.focus(); return; } save(); showStep(true); }
function editor(known) {
  opt.av = avClean(opt.av); const d = $('#dept'); d.replaceChildren(...DEPTS.map((x, i) => { const o = el('option', '', x[0]); o.value = i; return o; })); d.value = opt.dept; d.onchange = () => { opt.dept = +d.value; save(); };
  $('#sex').replaceChildren(...['راجل', 'ست'].map((t, i) => { const l = el('label'), r = el('input'); r.type = 'radio'; r.name = 'sex'; r.onchange = () => setPart(0, i); l.append(r, el('span', '', t)); return l; }));
  $('#tabs').replaceChildren(...TABS.map(([k, t]) => { const b = el('button', '', t); b.type = 'button'; b.dataset.t = k; b.onclick = () => { edTab = k; dollTurn = 0; drawTab(); }; return b; }));
  $('#dice').onclick = () => { opt.av = avRandom(opt.av[0]); save(); drawTab(); }; $('#edit').onclick = () => showStep(false); drawTab(); showStep(known);
}
function menuView(dt) { // the figure stands in whatever part of the screen the card leaves free
  menuT += dt; const w = innerWidth, h = innerHeight; if (!menuBox || menuTick++ % 12 == 0) menuBox = $('#menu form').getBoundingClientRect(); const b = menuBox, sheet = b.width > w * .8, close = $('#lobby').hidden && edTab != 'cloth' && edTab != 'body' ? 1 : 0;
  menuFace += (close - menuFace) * (1 - Math.exp(-dt * 6)); const tall = AV.height[opt.av[9]], see = 2.12 + (.62 - 2.12) * menuFace, cy = .93 * tall + (1.66 * tall - .93 * tall - .02) * menuFace, freeH = sheet ? Math.max(120, b.top) : h, cx = sheet ? w / 2 : b.left / 2, my = freeH / 2 + (sheet ? 6 : 0), fov = sheet ? 62 - 26 * menuFace : 34; // a wide lens keeps the camera inside the room on tall screens
  const d = Math.max(see * h / freeH, sheet ? 0 : see * .62 * h / Math.max(160, b.left)) / (2 * Math.tan(fov * Math.PI / 360)); camera.fov = fov; camera.position.set(DOLL.x, cy + .02, DOLL.z + d); camera.rotation.set(0, 0, 0, 'YXZ'); camera.setViewOffset(w, h, w / 2 - cx, h / 2 - my, w, h);
  if (doll) { doll.root.visible = true; doll.update(dt, { av: opt.av, x: DOLL.x, z: DOLL.z, yaw: Math.PI + .32 * Math.sin(menuT * .5) * (1 - Math.min(1, Math.abs(dollTurn))) + dollTurn, pitch: 0, vx: 0, vz: 0, alive: true, charge: 0 }); $('#wait').hidden = !!doll.body && doll.body.userData.key === opt.av.join(); }
}
