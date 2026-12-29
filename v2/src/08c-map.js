/* ---------- the little floor plan: where am I, where are my team-mates ---------- */
const Plan = {
  k: 0, big: false, t: 0,
  init() { this.c = $('#map canvas'); $('#map').addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); this.toggle(); }); this.base(); },
  toggle(on = !this.big) { this.big = on; $('#map').classList.toggle('big', on); this.base(); this.t = 0; },
  base() {
    const w = this.big ? 880 : 352, k = this.k = w / (W2 * 2), X = x => (x + W2) * k, Z = z => (z + D2) * k; this.c.width = w; this.c.height = D2 * 2 * k;
    this.bg = canvas(w, D2 * 2 * k, g => { g.fillStyle = '#e4e1d8'; g.fillRect(0, 0, w, w); for (const [, c, x0, z0, x1, z1] of ZONES) { g.fillStyle = c; g.fillRect(X(x0), Z(z0), (x1 - x0) * k, (z1 - z0) * k); }
      g.fillStyle = 'rgba(20,30,36,.5)'; for (const c of colliders) if (c.y0 < 1 && c.tag != 'soft') g.fillRect(X(c.x0), Z(c.z0), Math.max(1.5, (c.x1 - c.x0) * k), Math.max(1.5, (c.z1 - c.z0) * k));
      if (this.big) { g.font = `800 25px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl'; g.lineWidth = 6; g.lineJoin = 'round'; g.strokeStyle = 'rgba(16,28,34,.85)'; g.fillStyle = '#fff'; for (const [n, , x0, z0, x1, z1] of ZONES) { const x = X((x0 + x1) / 2), y = Z((z0 + z1) / 2); const t = n.split(' '); t.forEach((w, i) => { const v = y + (i - (t.length - 1) / 2) * 27; g.strokeText(w, x, v); g.fillText(w, x, v); }); } } });
  },
  tick(now) {
    if (!me || now - this.t < 90) return; this.t = now; const g = this.c.getContext('2d'), k = this.k, r = this.big ? 11 : 9; g.drawImage(this.bg, 0, 0);
    if (G.tm) for (const e of ents.values()) if (e !== me && alive(e) && side(e) >= 0 && side(e) === side(me)) { g.beginPath(); g.arc((e.x + W2) * k, (e.z + D2) * k, r * .75, 0, 7); g.fillStyle = e.color; g.fill(); g.lineWidth = 3; g.strokeStyle = '#fff'; g.stroke(); }
    g.fillStyle = '#1f8fe8'; g.strokeStyle = '#fff'; g.lineWidth = 2; for (const t of allTaps()) if (t.b.on) { g.beginPath(); g.arc((t.x + W2) * k, (t.z + D2) * k, r * .55, 0, 7); g.fill(); g.stroke(); }
    g.save(); g.translate((me.x + W2) * k, (me.z + D2) * k); g.rotate(-me.yaw); g.beginPath(); g.moveTo(0, -r * 1.6); g.lineTo(r * 1.1, r); g.lineTo(0, r * .45); g.lineTo(-r * 1.1, r); g.closePath(); g.lineWidth = 5; g.strokeStyle = '#fff'; g.stroke(); g.fillStyle = '#c0202b'; g.fill(); g.restore();
    const z = zoneAt(me.x, me.z), n = z ? z[0] : 'الممر'; if (n !== this.n) { this.n = n; $('#map span').textContent = n; $('#map i').style.background = z ? z[1] : '#e4e1d8'; }
  },
};
