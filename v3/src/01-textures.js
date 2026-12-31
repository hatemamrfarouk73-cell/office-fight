/* ---------- procedural textures ---------- */
const rngOf = s => () => ((s = Math.imul(s ^ (s >>> 15), 1 | s), s ^= s + Math.imul(s ^ (s >>> 7), 61 | s)), ((s ^ (s >>> 14)) >>> 0) / 4294967296);
const FONT = 'Alexandria, Tahoma, sans-serif';
function canvas(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); return c; }
function tex(c, { srgb = true, repeat = true } = {}) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8; return t;
}
// tileable value noise
function noiseField(n, cells, seed) {
  const r = rngOf(seed), g = Float32Array.from({ length: cells * cells }, r), o = new Float32Array(n * n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const fx = x / n * cells, fy = y / n * cells, x0 = fx | 0, y0 = fy | 0;
    let u = fx - x0, v = fy - y0; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
    const x1 = (x0 + 1) % cells, y1 = (y0 + 1) % cells;
    o[y * n + x] = (g[y0 * cells + x0] * (1 - u) + g[y0 * cells + x1] * u) * (1 - v) + (g[y1 * cells + x0] * (1 - u) + g[y1 * cells + x1] * u) * v;
  }
  return o;
}
function pixels(n, fn) {
  return canvas(n, n, g => {
    const im = g.createImageData(n, n), d = im.data;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const p = fn(x, y), i = (y * n + x) * 4; d[i] = p[0]; d[i + 1] = p[1]; d[i + 2] = p[2]; d[i + 3] = 255; }
    g.putImageData(im, 0, 0);
  });
}
function normalFrom(h, n, k) {
  return tex(pixels(n, (x, y) => {
    const a = h[y * n + (x + 1) % n] - h[y * n + (x + n - 1) % n], b = h[((y + 1) % n) * n + x] - h[((y + n - 1) % n) * n + x];
    const nx = -a * k, ny = b * k, l = Math.hypot(nx, ny, 1);
    return [(nx / l * .5 + .5) * 255, (ny / l * .5 + .5) * 255, (1 / l * .5 + .5) * 255];
  }), { srgb: false });
}
/* scanned materials (Poly Haven, CC0): colour, surface normals and roughness; phones get the half-size set */
const SCANS = ['carpet', 'carpet-n', 'carpet-r', 'oak', 'oak-n', 'oak-r', 'walnut', 'walnut-n', 'walnut-r', 'fabric', 'fabric-n', 'fabric-r', 'wool', 'wool-n', 'wool-r', 'marble', 'marble-n', 'marble-r', 'leather-n', 'leather-r', 'wall-n', 'wall-r'];
async function loadScans(small) {
  const L = new THREE.TextureLoader(), T = {}, one = async (n, tries = 2) => { try { return await L.loadAsync('assets/tex/' + n + (small ? '-s' : '') + '.webp'); } catch (e) { if (tries > 1) return one(n, tries - 1); throw e; } };
  const late = new Promise((_, no) => setTimeout(() => no(new Error('slow')), 20000));
  try { await Promise.race([late, Promise.all(SCANS.map(async n => { const t = await one(n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = small ? 4 : 8; if (!n.includes('-')) t.colorSpace = THREE.SRGBColorSpace; T[n] = t; }))]); return T; } catch (e) { console.warn('drawn materials instead of scans'); return null; }
}
function makeTextures(S) {
  const T = {}, N = 512, r = rngOf(7), white = Float32Array.from({ length: N * N }, r);
  const n8 = noiseField(N, 8, 3), n32 = noiseField(N, 32, 4), n128 = noiseField(N, 128, 5);
  if (S) { Object.assign(T, { pile: S.carpet, carpetN: S['carpet-n'], carpetR: S['carpet-r'], wool: S.wool, woolN: S['wool-n'], woolR: S['wool-r'], leatherN: S['leather-n'], leatherR: S['leather-r'], wallN: S['wall-n'], wallR: S['wall-r'] }); for (const k of ['oak', 'walnut', 'fabric', 'marble']) { T[k] = S[k]; T[k + 'N'] = S[k + '-n']; T[k + 'R'] = S[k + '-r']; } }
  else {
  // carpet: 2x2 tiles of 50 cm, quarter-turned pile
  const ch = new Float32Array(N * N);
  T.carpet = tex(pixels(N, (x, y) => {
    const tx = x >> 8, ty = y >> 8, turn = (tx + ty) & 1, u = turn ? y : x, v = turn ? x : y;
    const rib = Math.sin(u * Math.PI / 4) * .5 + .5, k = white[y * N + x], e = Math.min(x & 255, 255 - (x & 255), y & 255, 255 - (y & 255));
    const streak = n32[((v >> 2) % N) * N + (u * 5) % N];
    let s = 112 + rib * 14 + (k - .5) * 26 + (streak - .5) * 15 + (n8[y * N + x] - .5) * 12 + (turn ? 3 : 0);
    ch[y * N + x] = rib * .5 + k * .7; if (e < 1) { s *= .8; ch[y * N + x] = 0; }
    return [s * .93, s * 1.0, s * 1.1];
  }));
  T.carpetN = normalFrom(ch, N, .9);
  { // the same pile in plain light grey, to be tinted per department
    const c = canvas(N, N, g => { const d = g.createImageData(N, N); let m = 0; for (const v of ch) m += v; m /= ch.length; for (let i = 0; i < N * N; i++) { const v = Math.max(0, Math.min(255, 205 + (ch[i] - m) * 60)); d.data[i * 4] = d.data[i * 4 + 1] = d.data[i * 4 + 2] = v; d.data[i * 4 + 3] = 255; } g.putImageData(d, 0, 0); });
    T.pile = tex(c);
  }
  // polished porcelain, 1 x 1 m = one 60 cm tile look
  T.marble = tex(canvas(1024, 1024, (g, w) => {
    const im = g.createImageData(w, w), d = im.data, a = noiseField(w, 4, 21), b = noiseField(w, 16, 22), c = noiseField(w, 64, 23);
    for (let i = 0; i < w * w; i++) {
      const f = a[i] * .6 + b[i] * .3 + c[i] * .1, vein = Math.pow(1 - Math.abs(Math.sin(f * 15)), 9), base = 214 + (b[i] - .5) * 12 + (c[i] - .5) * 5;
      d[i * 4] = base - vein * 26; d[i * 4 + 1] = base - 5 - vein * 28; d[i * 4 + 2] = base - 14 - vein * 28; d[i * 4 + 3] = 255;
    }
    g.putImageData(im, 0, 0); g.strokeStyle = 'rgba(120,112,100,.75)'; g.lineWidth = 3; g.strokeRect(0, 0, w, w); g.beginPath(); g.moveTo(512, 0); g.lineTo(512, w); g.moveTo(0, 512); g.lineTo(w, 512); g.stroke();
  }));
  const wood = (seed, c0, c1) => {
    const lo = noiseField(N, 4, seed), md = noiseField(N, 16, seed + 1);
    return tex(pixels(N, (x, y) => {
      const wob = lo[y * N + x] * 16 + md[((y >> 1)) * N + (x >> 4)] * 8, ring = Math.sin((y + wob) * .2454) * .5 + .5;
      const fib = n128[y * N + (x >> 5)] * .5 + white[y * N + (x >> 6)] * .5;
      let k = ring * .24 + fib * .52 + lo[y * N + x] * .24; if (white[y * N + (x >> 5)] > .985) k *= .6;
      return c0.map((v, i) => v + (c1[i] - v) * k);
    }));
  };
  T.oak = wood(31, [176, 138, 96], [214, 180, 138]);
  T.walnut = wood(41, [72, 46, 31], [128, 86, 58]);
  // woven partition fabric
  const fh = new Float32Array(N * N);
  T.fabric = tex(pixels(N, (x, y) => {
    const wv = ((x >> 2) + (y >> 2)) & 1 ? Math.sin((x & 3) / 3 * Math.PI) : Math.sin((y & 3) / 3 * Math.PI), k = white[(y >> 1) * N + (x >> 1)];
    fh[y * N + x] = wv; const s = 196 + wv * 26 + (k - .5) * 30; return [s, s, s];
  }));
  T.fabricN = normalFrom(fh, N, 1.1);
  const wall = new Float32Array(N * N); for (let i = 0; i < N * N; i++) wall[i] = n128[i] * .7 + n32[i] * .3;
  T.wallN = normalFrom(wall, N, .45); T.wool = T.fabric; T.woolN = T.fabricN;
  }
  // mineral-fibre ceiling, one texture = 2x2 tiles of 60 cm
  T.ceiling = tex(pixels(N, (x, y) => {
    const e = Math.min(x & 255, 255 - (x & 255), y & 255, 255 - (y & 255)); if (e < 5) return e < 1 ? [150, 150, 148] : [246, 246, 244];
    if (e < 8) return [168, 168, 165];
    const p = n128[y * N + x] * white[y * N + x]; const s = p > .62 ? 176 : 232 + (white[y * N + x] - .5) * 9; return [s, s, s * .985];
  }));
  return T;
}

/* Cairo from the eighth floor */
let cityLights = null; // the same skyline as an emissive map: black, except windows with somebody home
function cairoTexture() {
  cityLights = canvas(4096, 1024, (g, w, h) => { g.fillRect(0, 0, w, h); }); const L = cityLights.getContext('2d'), rl = rngOf(12), homes = ['#ffcf86', '#ffdca6', '#ffe9c4', '#cfe4ff', '#ffb765'];
  return tex(canvas(4096, 1024, (g, W, H) => {
    const r = rngOf(99), hz = 560;
    let sky = g.createLinearGradient(0, 0, 0, hz); sky.addColorStop(0, '#5b93c8'); sky.addColorStop(.6, '#9cc0dc'); sky.addColorStop(1, '#dcd6c6');
    g.fillStyle = sky; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 46; i++) { const x = r() * W, y = 60 + r() * 330, w = 120 + r() * 420; const c = g.createRadialGradient(0, 0, 0, 0, 0, 1); c.addColorStop(0, 'rgba(255,250,240,.20)'); c.addColorStop(1, 'rgba(255,250,240,0)'); g.save(); g.translate(x, y); g.scale(w, 18 + r() * 26); g.fillStyle = c; g.beginPath(); g.arc(0, 0, 1, 0, 7); g.fill(); g.restore(); }
    // Giza plateau in the haze
    const pyr = (x, w, h) => { g.fillStyle = '#cdbb9c'; g.beginPath(); g.moveTo(x - w, hz); g.lineTo(x, hz - h); g.lineTo(x + w * .25, hz); g.fill(); g.fillStyle = '#baa686'; g.beginPath(); g.moveTo(x + w * .25, hz); g.lineTo(x, hz - h); g.lineTo(x + w, hz); g.fill(); };
    pyr(1290, 120, 104); pyr(1470, 112, 100); pyr(1610, 58, 48);
    const layer = (y0, hMin, hMax, wMin, wMax, haze, win) => {
      for (let x = -30; x < W + 30;) {
        const w = wMin + r() * (wMax - wMin), h = hMin + r() * (hMax - hMin), top = y0 - h, brick = r() < .34, t = r();
        const base = brick ? [164 + t * 22, 104 + t * 18, 80 + t * 14] : [200 + t * 34, 184 + t * 30, 156 + t * 30], m = base.map((v, i) => v + ([224, 212, 190][i] - v) * haze), col = k => `rgb(${m.map(v => v * k | 0)})`;
        const gr = g.createLinearGradient(x, 0, x + w, 0); gr.addColorStop(0, col(1.03)); gr.addColorStop(.68, col(.98)); gr.addColorStop(.69, col(.8)); gr.addColorStop(1, col(.76)); g.fillStyle = gr; g.fillRect(x, top, w, H - top); L.fillStyle = '#000'; L.fillRect(x, top, w, H - top);
        if (win) {
          const cw = win, chh = win * 1.35;
          for (let fy = top + chh * .6; fy < Math.min(H, y0 + 240); fy += chh * 1.45) {
            if (brick) { g.fillStyle = col(1.12); g.fillRect(x, fy - chh * .34, w, 2); }
            for (let fx = x + cw * .6; fx < x + w - cw; fx += cw * 1.6) {
              const q = r(); g.fillStyle = q < .12 ? '#d8d3c4' : q < .3 ? col(.6) : `rgba(${50 + q * 40},${62 + q * 40},${76 + q * 40},${1 - haze})`; g.fillRect(fx, fy, cw, chh); if (rl() < .34) { L.globalAlpha = .35 + rl() * .65; L.fillStyle = homes[rl() * 5 | 0]; L.fillRect(fx, fy, cw, chh); L.globalAlpha = 1; }
              if (q > .72) { g.fillStyle = col(1.1); g.fillRect(fx - 2, fy + chh * .75, cw + 4, chh * .4); }
              if (q > .93) { g.fillStyle = '#eceae4'; g.fillRect(fx + cw * .2, fy + chh * 1.05, cw * .7, cw * .45); }
            }
          }
          for (let k = 0; k < w / 26; k++) { const dx = x + r() * w, rr = 2.5 + win * .22; g.fillStyle = r() < .6 ? '#dedcd5' : '#a9a59a'; if (r() < .7) { g.beginPath(); g.ellipse(dx, top - rr, rr, rr * .8, -.5, 0, 7); g.fill(); g.fillRect(dx - .6, top - rr, 1.4, rr); } else g.fillRect(dx, top - win * .8, win, win * .8); }
        }
        x += w + (r() < .15 ? 8 + r() * 24 : 0);
      }
    };
    const veil = a => { g.fillStyle = `rgba(232,220,198,${a})`; g.fillRect(0, 380, W, H); };
    layer(hz + 6, 14, 52, 26, 80, .72, 0); veil(.16);
    // Cairo Tower
    const cx = 2760; g.fillStyle = '#c9b493'; g.beginPath(); g.moveTo(cx - 13, 620); g.lineTo(cx - 8, 300); g.lineTo(cx + 8, 300); g.lineTo(cx + 13, 620); g.fill(); g.strokeStyle = 'rgba(150,126,96,.55)'; for (let i = 0; i < 40; i++) { g.beginPath(); g.moveTo(cx - 11, 304 + i * 8); g.lineTo(cx + 11, 312 + i * 8); g.stroke(); }
    g.fillStyle = '#d9c8aa'; g.fillRect(cx - 17, 276, 34, 25); g.fillRect(cx - 12, 262, 24, 14); g.fillStyle = '#6d6a64'; g.fillRect(cx - 17, 284, 34, 6); g.fillStyle = '#b9a88c'; g.fillRect(cx - 1.5, 206, 3, 58);
    layer(hz + 42, 40, 118, 46, 120, .46, 7);
    const minaret = (x, y, s) => { g.fillStyle = '#d3c0a0'; g.fillRect(x - 7 * s, y - 150 * s, 14 * s, 150 * s); g.fillRect(x - 11 * s, y - 104 * s, 22 * s, 7 * s); g.fillRect(x - 10 * s, y - 152 * s, 20 * s, 6 * s); g.fillRect(x - 5 * s, y - 186 * s, 10 * s, 36 * s); g.beginPath(); g.ellipse(x, y - 192 * s, 7 * s, 12 * s, 0, 0, 7); g.fill(); g.fillRect(x - .8 * s, y - 220 * s, 1.6 * s, 20 * s); };
    minaret(620, 640, 1); minaret(745, 640, 1); g.fillStyle = '#c9b592'; g.beginPath(); g.arc(682, 584, 44, Math.PI, 0); g.fill(); g.fillRect(638, 584, 88, 60); minaret(3420, 650, .9); veil(.1);
    layer(hz + 130, 80, 190, 80, 190, .2, 11); veil(.05);
    layer(hz + 300, 120, 270, 130, 300, .04, 18);
  }), { repeat: false });
}

function cairoNight(day) { // daylight picture turned to dusk, with the lights switched on
  return tex(canvas(4096, 1024, (g, W, H) => { g.drawImage(day, 0, 0); g.globalCompositeOperation = 'multiply'; g.fillStyle = '#1b2748'; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'lighter'; const s = g.createLinearGradient(0, 250, 0, 640); s.addColorStop(0, 'rgba(60,50,90,0)'); s.addColorStop(1, 'rgba(150,84,52,.32)'); g.fillStyle = s; g.fillRect(0, 0, W, 640); g.filter = 'blur(5px)'; g.globalAlpha = .55; g.drawImage(cityLights, 0, 0); g.filter = 'none'; g.globalAlpha = 1; g.drawImage(cityLights, 0, 0); }), { repeat: false });
}
function screenAtlas() {
  return tex(canvas(1536, 1024, g => {
    const cell = (i, fn) => { g.save(); g.translate((i % 3) * 512, (i / 3 | 0) * 512); g.beginPath(); g.rect(0, 0, 512, 512); g.clip(); g.scale(1, 512 / 300); fn(); g.restore(); };
    const R = (c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h); }, r = rngOf(5);
    const Tx = (s, x, y, z, c, a = 'right', w = 600) => { g.font = `${w} ${z}px ${FONT}`; g.fillStyle = c; g.textAlign = a; g.fillText(s, x, y); };
    const bar = () => { R('#e9edf2', 0, 284, 512, 16); R('#2f6fd6', 248, 287, 10, 10); for (let k = 0; k < 4; k++) R(['#e8a33a', '#3fa35b', '#c94f4f', '#6b7a8c'][k], 264 + k * 15, 287, 10, 10); };
    cell(0, () => { R('#fff', 0, 0, 512, 300); R('#1d7044', 0, 0, 512, 22); Tx('كشف المرتبات - ديسمبر', 500, 16, 12, '#fff'); R('#f1f3f2', 0, 22, 512, 26); for (let y = 48; y < 284; y += 14) for (let x = 0; x < 512; x += 64) { g.strokeStyle = '#d7dbd9'; g.strokeRect(x + .5, y + .5, 64, 14); if (y == 48) { R('#dfeee5', x + 1, 49, 62, 12); } else if (r() > .18) Tx(x > 380 ? ['أحمد', 'منى', 'محمود', 'هبة', 'سيد', 'رانيا'][r() * 6 | 0] : (r() * 9000 | 0) + '', x + 58, y + 11, 9, '#333', 'right', 400); } bar(); });
    cell(1, () => { R('#f4f6f9', 0, 0, 512, 300); R('#17324d', 432, 0, 80, 300); for (let k = 0; k < 6; k++) R('#2d4d6c', 442, 40 + k * 28, 60, 10); Tx('لوحة المبيعات', 415, 28, 16, '#17324d', 'right', 700); for (let k = 0; k < 3; k++) { R('#fff', 14 + k * 138, 42, 128, 56); Tx(['١٬٢٤٠', '٨٦٪', '٣٢٠'][k], 132 + k * 138, 80, 20, ['#1f7a5c', '#2f6fd6', '#c8472f'][k], 'right', 700); } R('#fff', 14, 110, 404, 160); for (let k = 0; k < 12; k++) { const h = 30 + r() * 100; R(k == 8 ? '#c8472f' : '#5f8fc7', 30 + k * 32, 260 - h, 20, h); } bar(); });
    cell(2, () => { R('#fff', 0, 0, 512, 300); R('#0f5ca8', 0, 0, 512, 24); Tx('البريد الوارد', 500, 17, 12, '#fff'); R('#eef3f9', 330, 24, 182, 276); for (let k = 0; k < 9; k++) { R(k == 1 ? '#cfe1f5' : '#fff', 332, 28 + k * 29, 178, 27); Tx(['إجازة العيد', 'عاجل: التقفيل', 'اجتماع ٣ العصر', 'مين أخد الدباسة؟', 'كشف الحضور', 'فاتورة الورق', 'عيد ميلاد منى', 'صيانة التكييف', 'تحديث النظام'][k], 502, 45 + k * 29, 11, '#233', 'right', 600); } Tx('عاجل: التقفيل الشهري', 314, 58, 16, '#123', 'right', 700); for (let k = 0; k < 11; k++) R('#c5ccd4', 314 - (120 + r() * 170), 78 + k * 16, 100 + r() * 60, 5); bar(); });
    cell(3, () => { R('#1c2230', 0, 0, 512, 300); R('#151a25', 0, 0, 86, 300); for (let k = 0; k < 19; k++) { let x = 104 + (r() * 4 | 0) * 16; for (let j = 0; j < 4; j++) { const w = 16 + r() * 66; R(['#7fb3e6', '#d8a8e0', '#9ccf8a', '#e2c178', '#c5ccd8'][r() * 5 | 0], x, 14 + k * 14, w, 5); x += w + 8; } } for (let k = 0; k < 10; k++) R('#4a566d', 10, 18 + k * 15, 40 + r() * 28, 5); });
    cell(4, () => { const s = g.createLinearGradient(0, 0, 0, 300); s.addColorStop(0, '#f1b66b'); s.addColorStop(.6, '#d9764a'); s.addColorStop(1, '#6a3c4c'); g.fillStyle = s; g.fillRect(0, 0, 512, 300); g.fillStyle = '#4b2c3a'; g.beginPath(); g.moveTo(40, 230); g.lineTo(150, 110); g.lineTo(270, 230); g.lineTo(330, 160); g.lineTo(410, 230); g.lineTo(512, 230); g.lineTo(512, 300); g.lineTo(0, 300); g.lineTo(0, 230); g.fill(); Tx('١١:٤٥', 256, 84, 44, '#fff', 'center', 700); bar(); });
    cell(5, () => { R('#fbfbfa', 0, 0, 512, 300); R('#e3e6ea', 0, 0, 512, 24); R('#fff', 60, 5, 380, 14); R('#fff', 90, 34, 332, 260); g.strokeStyle = '#d5d8dc'; g.strokeRect(90, 34, 332, 260); Tx('مذكرة داخلية', 400, 62, 18, '#222', 'right', 700); for (let k = 0; k < 13; k++) R('#9aa1a9', 400 - (180 + r() * 108), 78 + k * 14, 178 + r() * 100, 4); bar(); });
  }), { repeat: false });
}
