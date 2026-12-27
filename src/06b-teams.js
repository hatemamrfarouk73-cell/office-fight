/* ---------- teams: one department against another ----------
   The host page draws up the sides at the start of every round and sends them along.
   G.tm = { d: [department, department], m: { player id: side } }, or null when everyone is on their own. */
const TEAM = ['#2f7fd0', '#e4572e'], RIVAL = [1, 0, 0, 5, 1, 1, 0, 0, 9, 8], BOT_SHORT = ['سيد', 'هبة', 'الأستاذ رفعت', 'كريم', 'رانيا', 'مصطفى'];
const keyOf = e => e.kind == 'me' ? Net.id : e.id, side = e => e && G.tm ? G.tm.m[keyOf(e)] ?? -1 : -1;
const foes = (a, b) => a !== b && (!G.tm || side(a) < 0 || side(a) !== side(b));
function drawSides() {
  if (!opt.teams) { if (G.tm) { G.tm = null; G.w = {}; } G.tw = [0, 0]; return; }
  const all = [...ents.values()].sort((a, b) => keyOf(a) < keyOf(b) ? -1 : 1), ppl = all.filter(e => e.kind != 'bot'), own = e => e.kind == 'me' ? opt.dept : e.own | 0, n = {}; for (const e of ppl) n[own(e)] = (n[own(e)] || 0) + 1;
  const old = G.tm?.d || [], top = Object.keys(n).map(Number).sort((a, b) => n[b] - n[a] || old.includes(b) - old.includes(a) || a - b).slice(0, 2); if (top.length < 2) top.push(old.length && old.includes(top[0]) ? old.find(d => d !== top[0]) : RIVAL[top[0]]);
  const d = old.length && top.every(x => old.includes(x)) ? old : top; if (d !== old) G.tw = [0, 0]; const m = {}, c = [0, 0], put = (e, s) => { m[keyOf(e)] = s; c[s]++; };
  for (const e of ppl) if (d.includes(own(e))) put(e, d.indexOf(own(e))); for (const e of ppl) if (!d.includes(own(e))) put(e, c[0] <= c[1] ? 0 : 1); // other departments lend a hand where it is needed
  const home = m[Net.id] ?? 0; for (const e of all) if (e.kind == 'bot') put(e, c[0] == c[1] ? home : c[0] < c[1] ? 0 : 1);
  while (Math.abs(c[0] - c[1]) > 1) { const big = c[0] > c[1] ? 0 : 1, e = ppl.filter(e => m[keyOf(e)] === big).pop(); if (!e) break; m[keyOf(e)] = 1 - big; c[big]--; c[1 - big]++; } G.tm = { d, m }; G.w = {};
}
function readSides(g) {
  const t = g.tm; let next = null; if (t && Array.isArray(t.d) && t.m && typeof t.m == 'object') { const m = {}; for (const k of Object.keys(t.m).slice(0, 20)) m[k] = t.m[k] === 1 ? 1 : 0; next = { d: [0, 1].map(i => num(t.d[i], 0, DEPTS.length - 1) | 0), m }; }
  const w = [0, 1].map(i => num(g.tw?.[i], 0, 99) | 0); if (JSON.stringify([next, w]) === JSON.stringify([G.tm, G.tw])) return; G.tm = next; G.tw = w; for (const e of ents.values()) label(e); UI.dirty = true;
}
function label(e) { // name, department and colour over somebody's head, and the ring under their feet
  if (!e.nm) return; const s = side(e), bot = e.kind == 'bot', name = bot && s >= 0 ? BOT_SHORT[e.char] : e.nm, dept = s >= 0 ? G.tm.d[s] : bot ? undefined : e.own, col = s >= 0 ? TEAM[s] : COLORS[hash(e.id) % COLORS.length], key = name + '|' + dept + '|' + col; if (e.lk === key) return; e.lk = key; e.name = name; e.dept = dept; e.color = col;
  if (e.tag) { e.tag.material.map.dispose(); e.tag.material.dispose(); e.tag.removeFromParent(); } if (e.kind != 'me') { e.tag = nameTag(name, col, dept === undefined ? null : s >= 0 ? [DEPTS[dept][0], col] : DEPTS[dept]); e.person.tag = e.tag; scene.add(e.tag); } e.person.mark(s >= 0 ? col : null); UI.dirty = true;
}
function winner() { if (!/^t[01]$/.test(G.win || '')) return ents.get(G.win); const s = +G.win[1], l = [...ents.values()].filter(e => side(e) === s && inRound(e)); return l.find(e => e.alive && e.kind == 'me') || l.find(e => e.alive) || l[0]; }
const won = e => G.tm ? G.win === 't' + side(e) : G.win === keyOf(e);

/* ---------- catching ---------- */
const GRAB = .45, GRAB_CD = .95;
const facing = (e, s) => { const dx = s.p.x - e.x, dz = s.p.z - e.z; return -Math.sin(e.yaw) * dx - Math.cos(e.yaw) * dz > -.05 && -Math.sin(e.yaw) * s.v.x - Math.cos(e.yaw) * s.v.z < 0; };
function catches(e, s) { return e.grab > 0 && facing(e, s) && Math.hypot(s.p.x - e.x, s.p.z - e.z) < .95 && s.p.y < height(e) + .35 && s.p.y > .1; }
function caught(e, s) { // decided by whoever owns this body
  s.gone = true; s.live = false; events.c.push([seq++, e.kind == 'me' ? '' : e.id, s.owner === Net.id ? '' : s.owner, s.item]); if (events.c.length > 6) events.c.shift();
  if (e.kind == 'me') { if (inv.length > 2) inv.pop(); inv.push(s.item); sel = inv.length; me.held = s.item; if (ITEMS[s.item].guard) me.gp[s.item] = ITEMS[s.item].guard; me.cool = 0; me.gcd = .25; me.grab = 0; me.counter = 2.6; me.back = s.owner; me.charge = 0; UI.inv(); buzz(45); shake = Math.max(shake, ITEMS[s.item].mass * .12); }
  else { e.held = s.item; e.cool = .2; e.tid = s.owner; e.grab = 0; e.counter = 2.6; }
  showCatch(e, ents.get(s.owner), s.item);
}
function showCatch(e, by, item) { if (!e) return; if (by?.kind == 'me') { settled(e.id); UI.pop({ x: e.x, y: 1.6, z: e.z }, 'مسكها!', 'miss'); } e.heard = 0; e.person.flinch = 0; e.person.gotT = .3; Snd.caught(e, item, e.kind == 'me' || by?.kind == 'me'); UI.feed(by, e, item, true); if (e.kind == 'me') UI.say('مسكتها!', 'رجّعها له بسرعة', 1100); else if (by?.kind == 'me') UI.say('', ''); }
