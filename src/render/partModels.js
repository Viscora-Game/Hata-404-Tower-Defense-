/* =====================================================================
 *  ÇİZİM — PARÇA İNCELEME MODELLERİ (içi açık büyük donanım görünümleri)
 *  Her model 640×380 sahne koordinatında çizilir. `spots` dizisi alt
 *  bölümlerin sırasıyla (x-1, x-2, x-3) eşleştiği bileşenleri tanımlar:
 *    rect   → tıklanabilir bileşen alanı
 *    anchor → konum işaretinin dayandığı nokta
 *  Statik gövde önbelleğe alınır; LED, veri darbeleri gibi canlı
 *  ayrıntılar her karede üstüne çizilir.
 * ===================================================================== */
((H404) => {
  'use strict';

  const { gfx, util } = H404;
  const { UIF } = util;
  const { circ, metal, glow } = gfx;
  const TAU = Math.PI * 2;
  const MW = 640, MH = 380;

  // ------------------ ortak yardımcılar ------------------
  function inspectMat(g, tag) {
    const bg = g.createLinearGradient(0, 0, 0, MH);
    bg.addColorStop(0, '#0c1f16'); bg.addColorStop(1, '#06110b');
    g.fillStyle = bg; g.fillRect(0, 0, MW, MH);
    // İnce ölçü ızgarası
    g.strokeStyle = 'rgba(110,190,140,.06)'; g.lineWidth = 1;
    g.beginPath();
    for (let x = 20; x < MW; x += 20) { g.moveTo(x + .5, 0); g.lineTo(x + .5, MH); }
    for (let y = 20; y < MH; y += 20) { g.moveTo(0, y + .5); g.lineTo(MW, y + .5); }
    g.stroke();
    g.strokeStyle = 'rgba(110,190,140,.11)';
    g.beginPath();
    for (let x = 100; x < MW; x += 100) { g.moveTo(x + .5, 0); g.lineTo(x + .5, MH); }
    for (let y = 100; y < MH; y += 100) { g.moveTo(0, y + .5); g.lineTo(MW, y + .5); }
    g.stroke();
    // Üst cetvel çentikleri
    g.fillStyle = 'rgba(214,232,220,.22)';
    for (let x = 10; x < MW; x += 10) g.fillRect(x, 0, 1, x % 50 === 0 ? 7 : 3.5);
    // Merkez spot ışığı ve kenar kararması
    const sp = g.createRadialGradient(MW * .52, MH * .52, 30, MW * .52, MH * .52, 380);
    sp.addColorStop(0, 'rgba(120,220,160,.10)'); sp.addColorStop(1, 'rgba(0,0,0,.45)');
    g.fillStyle = sp; g.fillRect(0, 0, MW, MH);
    // Köşe künyesi
    g.fillStyle = 'rgba(214,232,220,.42)'; g.font = `700 9px ${UIF}`;
    g.textAlign = 'left'; g.textBaseline = 'alphabetic';
    g.fillText(tag, 14, 22);
    // Ölçek çubuğu
    g.fillStyle = 'rgba(214,232,220,.35)';
    g.fillRect(14, MH - 16, 50, 1.5); g.fillRect(14, MH - 20, 1.5, 8); g.fillRect(62.5, MH - 20, 1.5, 8);
    g.font = `700 8px ${UIF}`; g.fillText('10 mm', 70, MH - 12);
  }

  function silk(g, txt, x, y, size = 8, align = 'left', a = .72) {
    g.fillStyle = `rgba(236,240,226,${a})`;
    g.font = `700 ${size}px ${UIF}`;
    g.textAlign = align; g.textBaseline = 'middle';
    g.fillText(txt, x, y);
  }

  function smd(g, x, y, w, h, body, cap = '#c9ccc8') {
    g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x + .8, y + 1, w, h);
    g.fillStyle = cap; g.fillRect(x, y, w * .24, h); g.fillRect(x + w * .76, y, w * .24, h);
    g.fillStyle = body; g.fillRect(x + w * .24, y, w * .52, h);
  }

  function trace(g, pts, w = 2.2, col = '#3f9a63') {
    g.strokeStyle = col; g.lineWidth = w; g.lineJoin = 'round'; g.lineCap = 'round';
    g.beginPath(); g.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
    g.stroke();
  }

  // Çoklu noktalı yol üzerinde 0..1 konum
  function along(pts, u) {
    let tot = 0;
    const seg = [];
    for (let i = 1; i < pts.length; i++) {
      const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      seg.push(d); tot += d;
    }
    let k = u * tot;
    for (let i = 0; i < seg.length; i++) {
      if (k <= seg[i]) {
        const f = seg[i] ? k / seg[i] : 0;
        return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * f, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * f];
      }
      k -= seg[i];
    }
    return pts[pts.length - 1];
  }

  // Gölge, parlaklık ve doku yardımcıları (önbellek çiziminde kullanılır)
  let R = 2;                       // aktif önbellek çözünürlüğü (gölge pikseli için)
  function shadowed(g, blur, oy, a, draw) {
    g.save();
    g.shadowColor = `rgba(0,0,0,${a})`;
    g.shadowBlur = blur * R;
    g.shadowOffsetX = oy * .35 * R;
    g.shadowOffsetY = oy * R;
    draw();
    g.restore();
  }
  function rng(seed) { let x = seed; return () => (x = (x * 16807) % 2147483647) / 2147483647; }
  function brushed(g, x, y, w, h, vertical, seed, a = .06) {
    const r = rng(seed);
    g.save();
    g.beginPath(); g.rect(x, y, w, h); g.clip();
    const n = vertical ? w : h;
    for (let i = 0; i < n; i += .9) {
      g.fillStyle = r() > .5 ? `rgba(255,255,255,${a * r()})` : `rgba(0,0,0,${a * 1.4 * r()})`;
      if (vertical) g.fillRect(x + i, y, .6, h); else g.fillRect(x, y + i, w, .6);
    }
    g.restore();
  }
  function sheen(g, x, y, w, h, r, a = .16) {
    const gr = g.createLinearGradient(x, y, x + w * .7, y + h);
    gr.addColorStop(0, `rgba(255,255,255,${a})`);
    gr.addColorStop(.35, 'rgba(255,255,255,0)');
    gr.addColorStop(.8, 'rgba(255,255,255,0)');
    gr.addColorStop(1, `rgba(255,255,255,${a * .35})`);
    g.fillStyle = gr;
    g.beginPath(); g.roundRect(x, y, w, h, r); g.fill();
  }
  function copper(g, pts, w) {
    trace(g, pts, w + 1.8, 'rgba(0,0,0,.28)');
    trace(g, pts, w, '#3a925d');
    g.save(); g.translate(-.35, -.45); trace(g, pts, Math.max(.6, w * .35), 'rgba(150,240,180,.35)'); g.restore();
  }
  function courtyard(g, x, y, w, h) {
    g.strokeStyle = 'rgba(236,240,226,.42)'; g.lineWidth = .8;
    const c = 6;
    g.beginPath();
    g.moveTo(x, y + c); g.lineTo(x, y); g.lineTo(x + c, y);
    g.moveTo(x + w - c, y); g.lineTo(x + w, y); g.lineTo(x + w, y + c);
    g.moveTo(x + w, y + h - c); g.lineTo(x + w, y + h); g.lineTo(x + w - c, y + h);
    g.moveTo(x + c, y + h); g.lineTo(x, y + h); g.lineTo(x, y + h - c);
    g.stroke();
  }
  function chipBody(g, x, y, w, h, r) {
    shadowed(g, 7, 3.5, .7, () => {
      g.fillStyle = '#16181b';
      g.beginPath(); g.roundRect(x, y, w, h, r); g.fill();
    });
    const gr = g.createLinearGradient(x, y, x, y + h);
    gr.addColorStop(0, '#34383d'); gr.addColorStop(.08, '#24272b'); gr.addColorStop(1, '#101215');
    g.fillStyle = gr; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill();
    // Mat epoksi dokusu
    const rr = rng(w * 7 + h);
    g.fillStyle = 'rgba(255,255,255,.025)';
    for (let i = 0; i < w * h / 18; i++) g.fillRect(x + rr() * w, y + rr() * h, .7, .7);
    sheen(g, x, y, w, h, r, .12);
    g.strokeStyle = 'rgba(255,255,255,.10)'; g.lineWidth = .8;
    g.beginPath(); g.moveTo(x + r, y + .6); g.lineTo(x + w - r, y + .6); g.stroke();
    g.strokeStyle = '#040507'; g.lineWidth = 1;
    g.beginPath(); g.roundRect(x, y, w, h, r); g.stroke();
  }
  function leg(g, x, y, w, h, horiz) {
    const gr = horiz ? g.createLinearGradient(x, y, x, y + h) : g.createLinearGradient(x, y, x + w, y);
    gr.addColorStop(0, '#f4f6f7'); gr.addColorStop(.5, '#a9b1b5'); gr.addColorStop(1, '#5f676b');
    g.fillStyle = gr; g.fillRect(x, y, w, h);
  }

  // ------------------ USB BELLEK ------------------
  // Konnektör → denetleyici: 4 veri hattı (USB 2 + USB 3 çiftleri)
  const USB_BUS_IN = [0, 1, 2, 3].map(i => {
    const y = 184 + i * 10.5;
    const yy = 186 + i * 9.5;
    return [[470, y], [430, y], [412, yy], [358, yy]];
  });
  // Denetleyici → NAND: 8 bitlik paralel veri yolu
  const USB_BUS_NAND = [0, 1, 2, 3, 4, 5, 6, 7].map(i => {
    const y = 166 + i * 9.6;
    return [[278, y], [238, y]];
  });
  const SHELL = [66, 104, 384, 192, [34, 10, 10, 34]];
  const PLUG = [448, 138, 152, 124];

  function usbBase(g) {
    inspectMat(g, 'INSPECT · USB-CTRL · REV 3.0');

    // Masaya düşen yumuşak gölge
    g.save();
    g.filter = `blur(${14 * R}px)`;
    g.fillStyle = 'rgba(0,0,0,.55)';
    g.beginPath(); g.roundRect(64, 120, 548, 190, 40); g.fill();
    g.restore();

    // Askı halkası
    shadowed(g, 4, 3, .6, () => {
      g.strokeStyle = metal(g, 30, 182, 66, 220, '#f4f7f8', '#5f686c'); g.lineWidth = 4.6;
      circ(g, 48, 200, 17); g.stroke();
    });
    g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 1.2;
    g.beginPath(); g.arc(48, 200, 17.6, Math.PI * 1.05, Math.PI * 1.45); g.stroke();

    // Alt kabuk tepsisi (fırçalanmış anodize alüminyum)
    const [sx, sy, sw, sh, sr] = SHELL;
    shadowed(g, 12, 6, .75, () => {
      g.fillStyle = '#20262b';
      g.beginPath(); g.roundRect(sx, sy, sw, sh, sr); g.fill();
    });
    const sg = g.createLinearGradient(0, sy, 0, sy + sh);
    sg.addColorStop(0, '#6a747d'); sg.addColorStop(.06, '#4a535b'); sg.addColorStop(.5, '#2b3137');
    sg.addColorStop(.94, '#171b1f'); sg.addColorStop(1, '#0c0e10');
    g.fillStyle = sg; g.beginPath(); g.roundRect(sx, sy, sw, sh, sr); g.fill();
    g.save(); g.beginPath(); g.roundRect(sx, sy, sw, sh, sr); g.clip();
    brushed(g, sx, sy, sw, sh, false, 11, .07);
    g.restore();
    g.strokeStyle = 'rgba(255,255,255,.28)'; g.lineWidth = 1;
    g.beginPath(); g.moveTo(sx + 30, sy + 1); g.lineTo(sx + sw - 10, sy + 1); g.stroke();
    g.strokeStyle = '#050607'; g.lineWidth = 1.4;
    g.beginPath(); g.roundRect(sx, sy, sw, sh, sr); g.stroke();

    // İç boşluk + iç gölge
    const cav = [78, 116, 362, 168, [26, 6, 6, 26]];
    const cg = g.createLinearGradient(0, 116, 0, 284);
    cg.addColorStop(0, '#05070a'); cg.addColorStop(.5, '#12161a'); cg.addColorStop(1, '#07090b');
    g.fillStyle = cg; g.beginPath(); g.roundRect(...cav); g.fill();
    g.save(); g.beginPath(); g.roundRect(...cav); g.clip();
    g.shadowColor = 'rgba(0,0,0,.9)'; g.shadowBlur = 10 * R; g.shadowOffsetY = 3 * R;
    g.strokeStyle = '#000'; g.lineWidth = 8;
    g.beginPath(); g.roundRect(cav[0] - 4, cav[1] - 4, cav[2] + 8, cav[3] + 8, 28); g.stroke();
    g.restore();
    g.strokeStyle = 'rgba(255,255,255,.10)'; g.lineWidth = 1;
    g.beginPath(); g.moveTo(104, 283.5); g.lineTo(432, 283.5); g.stroke();

    // Vida yuvaları
    for (const [vx, vy] of [[96, 124], [96, 276], [426, 124], [426, 276]]) {
      const vg = g.createRadialGradient(vx - 1.5, vy - 1.5, .5, vx, vy, 6);
      vg.addColorStop(0, '#59626a'); vg.addColorStop(1, '#1a1f23');
      g.fillStyle = vg; circ(g, vx, vy, 5.6); g.fill();
      g.fillStyle = '#030405'; circ(g, vx, vy, 2.6); g.fill();
    }

    // Ana PCB (lehim maskesi parlaklığı + kenar pahı)
    shadowed(g, 8, 4, .8, () => {
      g.fillStyle = '#0f3b24';
      g.beginPath(); g.roundRect(92, 132, 362, 136, 7); g.fill();
    });
    const pg = g.createLinearGradient(0, 132, 0, 268);
    pg.addColorStop(0, '#24774b'); pg.addColorStop(.5, '#1a5f3b'); pg.addColorStop(1, '#0f3e26');
    g.fillStyle = pg; g.beginPath(); g.roundRect(92, 132, 362, 136, 7); g.fill();
    const ps = g.createRadialGradient(200, 150, 10, 200, 150, 260);
    ps.addColorStop(0, 'rgba(190,255,210,.12)'); ps.addColorStop(1, 'rgba(190,255,210,0)');
    g.fillStyle = ps; g.fillRect(92, 132, 362, 136);
    // Bakır döküm tarama deseni
    g.save(); g.beginPath(); g.roundRect(92, 132, 362, 136, 7); g.clip();
    g.strokeStyle = 'rgba(120,220,150,.05)'; g.lineWidth = .8;
    g.beginPath();
    for (let d = -140; d < 380; d += 7) { g.moveTo(92 + d, 268); g.lineTo(92 + d + 136, 132); }
    g.stroke();
    g.restore();
    g.strokeStyle = 'rgba(200,255,215,.22)'; g.lineWidth = .9;
    g.beginPath(); g.moveTo(99, 132.8); g.lineTo(447, 132.8); g.stroke();
    g.strokeStyle = '#05170d'; g.lineWidth = 1.2;
    g.beginPath(); g.roundRect(92, 132, 362, 136, 7); g.stroke();
    // Kaplamalı montaj delikleri
    for (const [hx, hy] of [[104, 144], [104, 256]]) {
      g.fillStyle = metal(g, hx - 5, hy - 5, hx + 5, hy + 5, '#ffe3a1', '#a8792b'); circ(g, hx, hy, 5); g.fill();
      g.fillStyle = '#05070a'; circ(g, hx, hy, 2.8); g.fill();
    }

    // Veri hatları (bakır, kabarık)
    for (const p of USB_BUS_IN) copper(g, p, 2.4);
    for (const p of USB_BUS_NAND) copper(g, p, 2);
    copper(g, [[470, 246], [404, 246], [392, 258], [130, 258]], 3.4);
    copper(g, [[470, 154], [404, 154], [392, 142], [250, 142]], 3.4);
    // Vialar
    for (const [vx, vy] of [[250, 142], [130, 258], [262, 252], [372, 150], [372, 248], [446, 200]]) {
      g.fillStyle = metal(g, vx - 3, vy - 3, vx + 3, vy + 3, '#ffe3a1', '#a8792b'); circ(g, vx, vy, 2.7); g.fill();
      g.fillStyle = '#0a2416'; circ(g, vx, vy, 1.1); g.fill();
    }

    // --- U2: NAND flash (TSOP-48) ---
    const nx = 112, ny = 150, nw = 124, nh = 100;
    courtyard(g, nx - 5, ny - 10, nw + 10, nh + 20);
    for (let i = 0; i < 24; i++) {
      const px = nx + 6 + i * ((nw - 12) / 23);
      leg(g, px - 1.15, ny - 6.5, 2.3, 7, false);
      leg(g, px - 1.15, ny + nh - .5, 2.3, 7, false);
      g.fillStyle = 'rgba(220,225,228,.35)'; g.fillRect(px - 1.6, ny - 7.5, 3.2, 1.4); g.fillRect(px - 1.6, ny + nh + 6, 3.2, 1.4);
    }
    chipBody(g, nx, ny, nw, nh, 2.5);
    g.fillStyle = '#0b0c0e'; circ(g, nx + 9, ny + 9, 3.2); g.fill();
    g.strokeStyle = 'rgba(255,255,255,.12)'; g.lineWidth = .6; circ(g, nx + 9, ny + 9, 3.2); g.stroke();
    silk(g, 'NAND FLASH', nx + nw / 2, ny + 68, 11, 'center', .8);
    silk(g, '32G · TLC · 3D', nx + nw / 2, ny + 82, 8, 'center', .52);
    silk(g, 'H404-N3216', nx + nw / 2, ny + 93, 7, 'center', .38);
    silk(g, 'U2', nx - 4, ny - 16, 8.5, 'left', .72);

    // --- U1: denetleyici (QFN-48) ---
    const cx = 318, cy = 200, cs = 78, c0x = cx - cs / 2, c0y = cy - cs / 2;
    courtyard(g, c0x - 9, c0y - 9, cs + 18, cs + 18);
    for (let i = 0; i < 12; i++) {
      const o = 8 + i * ((cs - 16) / 11);
      leg(g, c0x + o - 1.25, c0y - 4.5, 2.5, 5, false);
      leg(g, c0x + o - 1.25, c0y + cs - .5, 2.5, 5, false);
      leg(g, c0x - 4.5, c0y + o - 1.25, 5, 2.5, true);
      leg(g, c0x + cs - .5, c0y + o - 1.25, 5, 2.5, true);
    }
    chipBody(g, c0x, c0y, cs, cs, 3);
    // Kalıp çerçevesi ve gömülü logo halkası
    g.strokeStyle = 'rgba(201,163,90,.45)'; g.lineWidth = 1;
    g.strokeRect(c0x + 12.5, c0y + 12.5, cs - 25, cs - 25);
    g.strokeStyle = 'rgba(255,255,255,.07)'; g.lineWidth = 1;
    g.strokeRect(c0x + 13.5, c0y + 13.5, cs - 25, cs - 25);
    g.fillStyle = '#0b0c0e'; circ(g, c0x + 8, c0y + 8, 2.6); g.fill();
    silk(g, 'H404', cx, cy + 12, 10, 'center', .82);
    silk(g, 'USB-CTRL', cx, cy + 22, 6.5, 'center', .55);
    silk(g, 'U1', c0x - 9, c0y - 16, 8.5, 'left', .72);

    // --- Y1: kristal osilatör ---
    shadowed(g, 4, 2, .6, () => {
      g.fillStyle = '#8b9498'; g.beginPath(); g.roundRect(383, 148, 34, 15, 7); g.fill();
    });
    const yg = g.createLinearGradient(0, 148, 0, 163);
    yg.addColorStop(0, '#ffffff'); yg.addColorStop(.35, '#d7dde0'); yg.addColorStop(1, '#7c868a');
    g.fillStyle = yg; g.beginPath(); g.roundRect(383, 148, 34, 15, 7); g.fill();
    g.strokeStyle = '#3b4246'; g.lineWidth = .8; g.stroke();
    g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 1;
    g.beginPath(); g.moveTo(389, 150.6); g.lineTo(411, 150.6); g.stroke();
    silk(g, 'Y1 12MHz', 400, 173, 7, 'center', .55);

    // --- Pasif elemanlar ---
    const caps = [[250, 152], [250, 238], [372, 176], [372, 222], [392, 236], [262, 196], [104, 196]];
    const res = [[392, 192], [392, 204], [254, 212], [104, 214]];
    for (const [x, y] of caps) shadowed(g, 2, 1.2, .6, () => smd(g, x, y, 12, 6.5, '#b48a52'));
    for (const [x, y] of res) shadowed(g, 2, 1.2, .6, () => smd(g, x, y, 12, 6, '#15181b'));
    for (const [x, y] of [...caps, ...res]) { g.fillStyle = 'rgba(255,255,255,.28)'; g.fillRect(x + 1, y + .6, 10, 1); }
    silk(g, 'C7', 250, 248, 6.5, 'left', .45);
    silk(g, 'R3', 392, 186, 6.5, 'left', .45);

    // --- D1: durum LED'i yuvası ---
    leg(g, 410, 243, 4, 8, true); leg(g, 426, 243, 4, 8, true);
    silk(g, 'D1', 420, 262, 6.5, 'center', .45);

    // --- J1: USB 3.0 Tip-A konnektör ---
    g.fillStyle = pg; g.fillRect(446, 172, 30, 56);
    const [jx, jy, jw, jh] = PLUG;
    shadowed(g, 10, 5, .75, () => {
      g.fillStyle = '#7d878b'; g.beginPath(); g.roundRect(jx, jy, jw, jh, [2, 4, 4, 2]); g.fill();
    });
    const jg = g.createLinearGradient(0, jy, 0, jy + jh);
    jg.addColorStop(0, '#ffffff'); jg.addColorStop(.1, '#dde3e6'); jg.addColorStop(.45, '#aab3b7');
    jg.addColorStop(.55, '#c6ced1'); jg.addColorStop(.9, '#7a8488'); jg.addColorStop(1, '#4f585c');
    g.fillStyle = jg; g.beginPath(); g.roundRect(jx, jy, jw, jh, [2, 4, 4, 2]); g.fill();
    brushed(g, jx, jy, jw, jh, true, 29, .08);
    g.strokeStyle = '#262c30'; g.lineWidth = 1.2;
    g.beginPath(); g.roundRect(jx, jy, jw, jh, [2, 4, 4, 2]); g.stroke();
    // Kılıf içi (kesit) — iç boşluk ve iç gölge
    const ig = g.createLinearGradient(0, 150, 0, 250);
    ig.addColorStop(0, '#0b0e10'); ig.addColorStop(.5, '#20262a'); ig.addColorStop(1, '#0b0e10');
    g.fillStyle = ig; g.fillRect(456, 150, 140, 100);
    g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 1;
    g.strokeRect(456.5, 250.5, 139, 0);
    // Yaylı tırnaklar
    for (const tx of [474, 580]) {
      g.fillStyle = metal(g, tx, 0, tx + 10, 0, '#e9eef0', '#8b9498');
      g.beginPath(); g.moveTo(tx, 150); g.lineTo(tx + 10, 150); g.lineTo(tx + 7, 160); g.lineTo(tx + 3, 160); g.closePath(); g.fill();
      g.beginPath(); g.moveTo(tx, 250); g.lineTo(tx + 10, 250); g.lineTo(tx + 7, 240); g.lineTo(tx + 3, 240); g.closePath(); g.fill();
    }
    // Kilit pencereleri
    for (const [wx, wy] of [[500, 141], [546, 141], [500, 252], [546, 252]]) {
      g.fillStyle = '#07090a'; g.fillRect(wx, wy, 18, 7);
      g.fillStyle = 'rgba(255,255,255,.4)'; g.fillRect(wx, wy + 7, 18, .8);
    }
    // Mavi USB 3.0 dil
    shadowed(g, 5, 2.5, .7, () => {
      g.fillStyle = '#174a9c'; g.beginPath(); g.roundRect(468, 168, 128, 62, [2, 3, 3, 2]); g.fill();
    });
    const bg = g.createLinearGradient(0, 168, 0, 230);
    bg.addColorStop(0, '#5a9bff'); bg.addColorStop(.12, '#2f74dc'); bg.addColorStop(1, '#123c84');
    g.fillStyle = bg; g.beginPath(); g.roundRect(468, 168, 128, 62, [2, 3, 3, 2]); g.fill();
    sheen(g, 468, 168, 128, 62, 3, .18);
    g.strokeStyle = '#0b285a'; g.lineWidth = 1; g.beginPath(); g.roundRect(468, 168, 128, 62, [2, 3, 3, 2]); g.stroke();
    // USB 2.0 uzun kontaklar (4) ve USB 3.0 kısa kontaklar (5)
    const gold = (x, y, w, h) => {
      g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x + .6, y + .8, w, h);
      g.fillStyle = metal(g, 0, y, 0, y + h, '#fff1c4', '#a8741c'); g.fillRect(x, y, w, h);
      g.fillStyle = 'rgba(255,255,255,.55)'; g.fillRect(x + 1, y + .5, w - 2, .8);
    };
    for (let i = 0; i < 4; i++) gold(536, 176 + i * 13.5, 54, 7);
    for (let i = 0; i < 5; i++) gold(492, 174 + i * 11, 26, 5);
    silk(g, 'J1', 452, 130, 8.5, 'left', .72);
    silk(g, 'SS ⇄', 600, 274, 8, 'right', .45);

    // Kabuk üstü markalama
    silk(g, 'H404 · 32GB · USB 3.0', 258, 292, 8, 'center', .42);
  }

  // Virüs paketi: kırmızı titreşen kare + iz
  function virusPacket(g, pts, u, size, t, seed) {
    const [x, y] = along(pts, u);
    const [x2, y2] = along(pts, Math.max(0, u - .08));
    glow(g, x, y, size * 2.6, '#ff2a3a', .9);
    g.strokeStyle = 'rgba(255,60,70,.55)'; g.lineWidth = size * .7;
    g.beginPath(); g.moveTo(x2, y2); g.lineTo(x, y); g.stroke();
    const j = Math.sin(t * 40 + seed * 7) > .3 ? 1 : 0;
    g.fillStyle = j ? '#ff5560' : '#ff1f33';
    g.fillRect(x - size / 2 + j, y - size / 2, size, size);
  }

  function usbLive(g, t, lit) {
    // Sağlıklı veri (yeşil) her zaman akar
    g.save();
    g.globalCompositeOperation = 'lighter';
    USB_BUS_IN.forEach((p, i) => {
      const [x, y] = along(p, (t * .55 + i * .27) % 1);
      glow(g, x, y, 7, '#7dff7a', lit[0] ? .9 : .5);
    });
    USB_BUS_NAND.forEach((p, i) => {
      const [x, y] = along(p, (t * .8 + i * .13) % 1);
      glow(g, x, y, 5, '#7dff7a', lit[1] ? .8 : .4);
    });
    g.restore();

    // Virüs verisi (kırmızı): ilgili bölüm temizlenene kadar sızar
    g.save();
    g.globalCompositeOperation = 'lighter';
    if (!lit[0]) {
      // Konnektör kontaklarından içeri sızan paketler
      USB_BUS_IN.forEach((p, i) => {
        const full = [[596, p[0][1]], ...p];
        virusPacket(g, full, (t * .42 + i * .31 + .5) % 1, 4.2, t, i);
      });
      const fl = .35 + .25 * Math.sin(t * 9);
      glow(g, 560, 200, 60, '#ff2a3a', fl);
    }
    if (!lit[1]) {
      USB_BUS_NAND.forEach((p, i) => {
        if (i % 2) return;
        virusPacket(g, p, (t * .6 + i * .17) % 1, 3.4, t, i + 9);
      });
      const fl = .4 + .3 * Math.sin(t * 7 + 1);
      glow(g, 318, 200, 52, '#ff2a3a', fl);
    }
    g.restore();
    if (!lit[1]) {
      // Ele geçirilmiş denetleyici: kalıp çerçevesi kırmızı atar
      g.strokeStyle = `rgba(255,50,60,${.35 + .3 * Math.sin(t * 7)})`; g.lineWidth = 1.4;
      g.strokeRect(318 - 26.5, 200 - 26.5, 53, 53);
    }
    if (!lit[2]) {
      // Bozulmuş NAND blokları
      const r = rng(Math.floor(t * 6) + 3);
      for (let i = 0; i < 9; i++) {
        const bx = 118 + r() * 108, by = 156 + r() * 86;
        g.fillStyle = `rgba(255,${40 + r() * 50 | 0},60,${.35 + r() * .45})`;
        g.fillRect(bx, by, 4 + r() * 10, 2 + r() * 3);
      }
      g.save(); g.globalCompositeOperation = 'lighter';
      glow(g, 174, 200, 66, '#ff2a3a', .22 + .14 * Math.sin(t * 5));
      g.restore();
    }

    // Kabuk ve konnektör üzerinde gezinen ışık yansıması
    const sw = ((t * .18) % 1.6) - .3;
    g.save();
    g.beginPath(); g.roundRect(...SHELL); g.rect(...PLUG); g.clip();
    const lx = 40 + sw * 620;
    const lg = g.createLinearGradient(lx - 60, 0, lx + 60, 0);
    lg.addColorStop(0, 'rgba(255,255,255,0)'); lg.addColorStop(.5, 'rgba(255,255,255,.07)'); lg.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = lg;
    g.beginPath(); g.moveTo(lx - 80, 300); g.lineTo(lx - 20, 100); g.lineTo(lx + 60, 100); g.lineTo(lx, 300); g.closePath(); g.fill();
    g.restore();

    // Durum LED'i (plastik mercek)
    const on = .55 + .45 * Math.sin(t * 6);
    const lc = lit[2] ? '#7dff7a' : '#ff3b30';
    g.save(); g.globalCompositeOperation = 'lighter'; glow(g, 420, 247, 18, lc, on); g.restore();
    const lgr = g.createLinearGradient(0, 242, 0, 252);
    lgr.addColorStop(0, lit[2] ? '#d6ffcf' : '#ffb3a6'); lgr.addColorStop(1, lit[2] ? '#3fb83a' : '#b3180f');
    g.fillStyle = lgr; g.beginPath(); g.roundRect(414, 242, 12, 10, 2); g.fill();
    g.fillStyle = 'rgba(255,255,255,.7)'; g.fillRect(416, 243.5, 5, 1.2);
  }

  // ------------------ SSD (M.2 2280 NVMe) ------------------
  // PCIe x4 hatları: kenar konnektörü → denetleyici
  const SSD_LANES = [0, 1, 2, 3].map(i => {
    const y = 172 + i * 16, y2 = 177 + i * 15;
    return [[44, y], [92, y], [104, y2], [125, y2]];
  });
  // Denetleyici → DRAM
  const SSD_DRAM = [0, 1, 2, 3, 4, 5].map(i => [[205, 178 + i * 9], [226, 178 + i * 9]]);
  // Denetleyici → NAND (üst veri yolu NAND1'e, alt veri yolu NAND2'ye)
  const SSD_NAND = [
    ...[0, 1, 2].map(k => [[150 + k * 8, 160], [150 + k * 8, 140 - k * 4], [334 + k * 8, 140 - k * 4], [334 + k * 8, 143]]),
    ...[0, 1, 2].map(k => [[176 + k * 8, 240], [176 + k * 8, 262 + k * 4], [478 + k * 8, 262 + k * 4], [478 + k * 8, 257]]),
  ];
  const SSD_CTRL = [125, 160, 80, 80];

  function ssdBoardPath(g) {
    g.beginPath();
    g.moveTo(62, 124);
    g.lineTo(590, 124); g.arcTo(596, 124, 596, 130, 6);
    g.lineTo(596, 191);
    g.arc(596, 200, 9, -Math.PI / 2, Math.PI / 2, true);
    g.lineTo(596, 270); g.arcTo(596, 276, 590, 276, 6);
    g.lineTo(62, 276);
    g.lineTo(62, 268); g.lineTo(40, 268); g.lineTo(40, 240); g.lineTo(53, 240);
    g.lineTo(53, 230); g.lineTo(40, 230); g.lineTo(40, 132); g.lineTo(62, 132);
    g.closePath();
  }

  function ssdBase(g) {
    inspectMat(g, 'INSPECT · NVME-SSD · M.2 2280');

    // Masaya düşen yumuşak gölge
    g.save();
    g.filter = `blur(${12 * R}px)`;
    g.fillStyle = 'rgba(0,0,0,.6)';
    g.beginPath(); g.roundRect(44, 136, 566, 154, 10); g.fill();
    g.restore();

    // Sökülmüş bakır ısı etiketi (kartın yanında masada duruyor)
    g.save();
    g.translate(452, 330); g.rotate(-.045);
    shadowed(g, 8, 4, .6, () => { g.fillStyle = '#1b1208'; g.beginPath(); g.roundRect(-112, -17, 224, 34, 3); g.fill(); });
    const lg0 = g.createLinearGradient(0, -17, 0, 17);
    lg0.addColorStop(0, '#d9a56a'); lg0.addColorStop(.5, '#a86e35'); lg0.addColorStop(1, '#7a4c22');
    g.fillStyle = lg0; g.beginPath(); g.roundRect(-112, -17, 224, 34, 3); g.fill();
    brushed(g, -112, -17, 224, 34, true, 41, .07);
    g.fillStyle = '#120c06'; g.fillRect(-104, -10, 150, 20);
    silk(g, 'NVMe · PCIe 4.0 · 1TB', -29, 0, 9, 'center', .92);
    silk(g, 'H404', 80, 0, 11, 'center', .55);
    // Kıvrılmış köşe
    g.fillStyle = '#e8c08a';
    g.beginPath(); g.moveTo(112, -17); g.lineTo(96, -17); g.lineTo(112, -3); g.closePath(); g.fill();
    g.fillStyle = 'rgba(0,0,0,.35)';
    g.beginPath(); g.moveTo(96, -17); g.lineTo(112, -3); g.lineTo(99, -6); g.closePath(); g.fill();
    g.restore();

    // Pirinç ara parça (çentiğin altından görünür)
    shadowed(g, 4, 2, .6, () => {
      g.fillStyle = metal(g, 588, 190, 606, 210, '#f6d48a', '#8a5f1f');
      g.beginPath();
      for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; g.lineTo(597 + Math.cos(a) * 11, 200 + Math.sin(a) * 11); }
      g.closePath(); g.fill();
    });

    // PCB (mat siyah-lacivert lehim maskesi)
    shadowed(g, 9, 4, .8, () => { g.fillStyle = '#0e161d'; ssdBoardPath(g); g.fill(); });
    const pg = g.createLinearGradient(0, 124, 0, 276);
    pg.addColorStop(0, '#22323f'); pg.addColorStop(.5, '#16222c'); pg.addColorStop(1, '#0c141a');
    g.fillStyle = pg; ssdBoardPath(g); g.fill();
    g.save(); ssdBoardPath(g); g.clip();
    const ps = g.createRadialGradient(240, 140, 10, 240, 140, 320);
    ps.addColorStop(0, 'rgba(180,215,255,.10)'); ps.addColorStop(1, 'rgba(180,215,255,0)');
    g.fillStyle = ps; g.fillRect(40, 124, 560, 152);
    g.strokeStyle = 'rgba(140,190,230,.045)'; g.lineWidth = .8;
    g.beginPath();
    for (let d = -160; d < 600; d += 7) { g.moveTo(40 + d, 276); g.lineTo(40 + d + 152, 124); }
    g.stroke();
    g.restore();
    g.strokeStyle = 'rgba(200,225,255,.2)'; g.lineWidth = .9;
    g.beginPath(); g.moveTo(66, 124.8); g.lineTo(588, 124.8); g.stroke();
    g.strokeStyle = '#05090c'; g.lineWidth = 1.2; ssdBoardPath(g); g.stroke();

    // Kenar konnektörü altın parmakları (M-key)
    for (let y = 135; y < 266; y += 5.6) {
      if (y > 226 && y < 243) continue;
      g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(41.5, y + .8, 18, 3.4);
      g.fillStyle = metal(g, 0, y, 0, y + 3.4, '#fff1c4', '#a8741c'); g.fillRect(41, y, 18, 3.4);
      g.fillStyle = 'rgba(255,255,255,.55)'; g.fillRect(43, y + .4, 14, .6);
    }
    silk(g, 'M', 49, 248, 7, 'center', .5);

    // Bakır yollar (mavi-gri kartta altın tonlu)
    const cu = (pts, w) => {
      trace(g, pts, w + 1.8, 'rgba(0,0,0,.3)');
      trace(g, pts, w, '#4a6a7c');
      g.save(); g.translate(-.35, -.45); trace(g, pts, Math.max(.6, w * .35), 'rgba(190,225,250,.3)'); g.restore();
    };
    for (const p of SSD_LANES) cu(p, 2.4);
    for (const p of SSD_DRAM) cu(p, 1.8);
    for (const p of SSD_NAND) cu(p, 1.9);
    for (const [vx, vy] of [[112, 140], [112, 262], [220, 150], [292, 250], [300, 150], [428, 140], [428, 262], [560, 138], [560, 262]]) {
      g.fillStyle = metal(g, vx - 3, vy - 3, vx + 3, vy + 3, '#ffe3a1', '#a8792b'); circ(g, vx, vy, 2.5); g.fill();
      g.fillStyle = '#0a1218'; circ(g, vx, vy, 1); g.fill();
    }

    // Güç bölümü: PMIC + bobin + pasifler
    chipBody(g, 76, 136, 22, 22, 2);
    silk(g, 'PMIC', 87, 166, 6, 'center', .5);
    shadowed(g, 4, 2, .7, () => { g.fillStyle = '#2a2f33'; g.beginPath(); g.roundRect(74, 240, 26, 26, 3); g.fill(); });
    const ind = g.createLinearGradient(0, 240, 0, 266);
    ind.addColorStop(0, '#5a6166'); ind.addColorStop(1, '#22272a');
    g.fillStyle = ind; g.beginPath(); g.roundRect(74, 240, 26, 26, 3); g.fill();
    silk(g, '1R0', 87, 253, 7, 'center', .6);
    const caps = [[70, 196], [70, 206], [104, 230], [212, 140], [212, 252], [292, 140], [292, 260], [424, 196], [424, 208], [560, 196]];
    for (const [x, y] of caps) shadowed(g, 2, 1.2, .6, () => smd(g, x, y, 11, 6, '#b48a52'));
    for (const [x, y] of caps) { g.fillStyle = 'rgba(255,255,255,.28)'; g.fillRect(x + 1, y + .6, 9, 1); }

    // --- U1: NVMe denetleyici (nikel kaplı metal kapak) ---
    const [cx0, cy0, cw, ch] = SSD_CTRL;
    courtyard(g, cx0 - 7, cy0 - 7, cw + 14, ch + 14);
    shadowed(g, 7, 3.5, .75, () => { g.fillStyle = '#6a7277'; g.beginPath(); g.roundRect(cx0, cy0, cw, ch, 4); g.fill(); });
    g.fillStyle = '#0b0d0f'; g.beginPath(); g.roundRect(cx0 - 1.5, cy0 - 1.5, cw + 3, ch + 3, 5); g.fill();
    const lid = g.createLinearGradient(cx0, cy0, cx0 + cw, cy0 + ch);
    lid.addColorStop(0, '#f4f7f8'); lid.addColorStop(.45, '#b9c1c5'); lid.addColorStop(.55, '#cfd6d9'); lid.addColorStop(1, '#7c868a');
    g.fillStyle = lid; g.beginPath(); g.roundRect(cx0, cy0, cw, ch, 4); g.fill();
    brushed(g, cx0, cy0, cw, ch, false, 57, .05);
    g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 1;
    g.beginPath(); g.moveTo(cx0 + 4, cy0 + .8); g.lineTo(cx0 + cw - 4, cy0 + .8); g.stroke();
    g.fillStyle = '#2a3034'; g.font = `800 11px ${UIF}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('H404', cx0 + cw / 2, cy0 + 52);
    g.font = `700 6.5px ${UIF}`; g.fillStyle = '#3a4246';
    g.fillText('NVMe CTRL · 8CH', cx0 + cw / 2, cy0 + 63);
    g.fillText('PCIe 4.0 x4', cx0 + cw / 2, cy0 + 71);
    g.fillStyle = '#4a5256'; circ(g, cx0 + 7, cy0 + 7, 2.2); g.fill();
    silk(g, 'U1', cx0 - 7, cy0 - 16, 8.5, 'left', .72);

    // --- U2: DRAM önbellek ---
    courtyard(g, 221, 161, 64, 78);
    chipBody(g, 226, 166, 54, 68, 2.5);
    g.fillStyle = '#0b0c0e'; circ(g, 233, 173, 2.4); g.fill();
    silk(g, 'DDR4', 253, 212, 9.5, 'center', .8);
    silk(g, 'H404-D1G', 253, 224, 6.5, 'center', .45);
    silk(g, 'U2', 221, 152, 8.5, 'left', .72);

    // --- U3 / U4: NAND flaş paketleri ---
    for (const [nx, tag] of [[306, 'U3'], [436, 'U4']]) {
      courtyard(g, nx - 5, 137, 120, 126);
      chipBody(g, nx, 142, 110, 116, 3);
      g.fillStyle = '#0b0c0e'; circ(g, nx + 9, 151, 3); g.fill();
      silk(g, 'NAND', nx + 55, 222, 12, 'center', .8);
      silk(g, '512GB · TLC', nx + 55, 236, 7.5, 'center', .5);
      silk(g, 'H404-N5T', nx + 55, 247, 6.5, 'center', .36);
      silk(g, tag, nx - 5, 129, 8.5, 'left', .72);
    }

    // --- D1: aktivite LED yuvası ---
    leg(g, 566, 146, 3, 8, true); leg(g, 579, 146, 3, 8, true);
    silk(g, 'D1', 574, 164, 6.5, 'center', .45);
  }

  function ssdLive(g, t, lit) {
    // Sağlıklı veri (mavi-yeşil) her zaman akar
    g.save();
    g.globalCompositeOperation = 'lighter';
    SSD_LANES.forEach((p, i) => { const [x, y] = along(p, (t * .6 + i * .25) % 1); glow(g, x, y, 7, '#7dff7a', .6); });
    SSD_DRAM.forEach((p, i) => { const [x, y] = along(p, (t * 1.1 + i * .17) % 1); glow(g, x, y, 4.5, '#7dff7a', lit[1] ? .8 : .4); });
    SSD_NAND.forEach((p, i) => { const [x, y] = along(p, (t * .32 + i * .19) % 1); glow(g, x, y, 5.5, '#7dff7a', lit[0] ? .8 : .4); });
    g.restore();

    // Virüs verisi (kırmızı): ilgili bölüm temizlenene kadar sızar
    g.save();
    g.globalCompositeOperation = 'lighter';
    if (!lit[2]) {
      SSD_LANES.forEach((p, i) => virusPacket(g, p, (t * .45 + i * .29 + .5) % 1, 4.2, t, i));
      glow(g, 165, 200, 62, '#ff2a3a', .35 + .25 * Math.sin(t * 7));
    }
    if (!lit[1]) {
      SSD_DRAM.forEach((p, i) => { if (i % 2 === 0) virusPacket(g, p, (t * .9 + i * .21) % 1, 3.2, t, i + 5); });
      glow(g, 253, 200, 46, '#ff2a3a', .3 + .2 * Math.sin(t * 6 + 1));
    }
    if (!lit[0]) {
      SSD_NAND.forEach((p, i) => { if (i % 2 === 0) virusPacket(g, p, (t * .38 + i * .23) % 1, 3.6, t, i + 11); });
    }
    g.restore();
    if (!lit[0]) {
      // Bozulmuş flaş blokları (iki pakette de)
      const r = rng(Math.floor(t * 6) + 17);
      for (const nx of [306, 436]) {
        for (let i = 0; i < 7; i++) {
          const bx = nx + 8 + r() * 86, by = 160 + r() * 46;
          g.fillStyle = `rgba(255,${40 + r() * 50 | 0},60,${.35 + r() * .45})`;
          g.fillRect(bx, by, 4 + r() * 12, 2 + r() * 3);
        }
      }
      g.save(); g.globalCompositeOperation = 'lighter';
      glow(g, 361, 200, 70, '#ff2a3a', .2 + .12 * Math.sin(t * 5));
      glow(g, 491, 200, 70, '#ff2a3a', .2 + .12 * Math.sin(t * 5 + 2));
      g.restore();
    }
    if (!lit[2]) {
      const [x, y, w, h] = SSD_CTRL;
      g.strokeStyle = `rgba(255,50,60,${.4 + .3 * Math.sin(t * 7)})`; g.lineWidth = 1.6;
      g.beginPath(); g.roundRect(x - 1, y - 1, w + 2, h + 2, 5); g.stroke();
    }

    // Metal kapakta gezinen ışık yansıması
    const [x, y, w, h] = SSD_CTRL;
    g.save();
    g.beginPath(); g.roundRect(x, y, w, h, 4); g.clip();
    const lx = x - 40 + (((t * .22) % 1.8) - .2) * (w + 80);
    const lg = g.createLinearGradient(lx - 30, 0, lx + 30, 0);
    lg.addColorStop(0, 'rgba(255,255,255,0)'); lg.addColorStop(.5, 'rgba(255,255,255,.28)'); lg.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = lg;
    g.beginPath(); g.moveTo(lx - 40, y + h); g.lineTo(lx - 10, y); g.lineTo(lx + 30, y); g.lineTo(lx, y + h); g.closePath(); g.fill();
    g.restore();

    // Aktivite LED'i
    const on = .55 + .45 * Math.sin(t * 8);
    const lc = lit[2] ? '#7dff7a' : '#ff3b30';
    g.save(); g.globalCompositeOperation = 'lighter'; glow(g, 574, 150, 16, lc, on); g.restore();
    const lgr = g.createLinearGradient(0, 146, 0, 154);
    lgr.addColorStop(0, lit[2] ? '#d6ffcf' : '#ffb3a6'); lgr.addColorStop(1, lit[2] ? '#3fb83a' : '#b3180f');
    g.fillStyle = lgr; g.beginPath(); g.roundRect(569, 146, 10, 8, 2); g.fill();
    g.fillStyle = 'rgba(255,255,255,.7)'; g.fillRect(571, 147.2, 4, 1);
  }

  // =====================================================================
  //  ORTAK PARÇA ÇİZİM ARAÇLARI (Ağ, GPU, RAM, CPU, Ses, BIOS modelleri)
  // =====================================================================
  const PCB_THEMES = {
    green: { top:'#24774b', mid:'#1a5f3b', bot:'#0f3e26', edge:'#05170d', sheen:'rgba(190,255,210,.12)', hatch:'rgba(120,220,150,.05)', hi:'rgba(200,255,215,.22)', cu:'#3a925d', cuHi:'rgba(150,240,180,.35)' },
    teal:  { top:'#1f5a66', mid:'#164651', bot:'#0b2a32', edge:'#04141a', sheen:'rgba(170,235,255,.11)', hatch:'rgba(120,200,230,.05)', hi:'rgba(190,240,255,.2)', cu:'#3f8796', cuHi:'rgba(170,235,250,.3)' },
    black: { top:'#2a2d33', mid:'#1b1d22', bot:'#0d0e11', edge:'#030304', sheen:'rgba(220,225,240,.09)', hatch:'rgba(200,210,230,.035)', hi:'rgba(230,235,245,.16)', cu:'#4a505a', cuHi:'rgba(220,228,240,.25)' },
    purple:{ top:'#2c2238', mid:'#1f182a', bot:'#110d18', edge:'#050308', sheen:'rgba(220,200,255,.10)', hatch:'rgba(200,180,240,.04)', hi:'rgba(230,215,255,.18)', cu:'#5a4c70', cuHi:'rgba(225,210,255,.25)' },
    navy:  { top:'#1e2a3a', mid:'#151f2c', bot:'#0b121b', edge:'#03070b', sheen:'rgba(180,210,255,.10)', hatch:'rgba(150,190,240,.04)', hi:'rgba(200,225,255,.18)', cu:'#47617c', cuHi:'rgba(200,225,255,.28)' },
    olive: { top:'#2b3322', mid:'#1f2618', bot:'#11160c', edge:'#050703', sheen:'rgba(230,240,200,.09)', hatch:'rgba(210,225,170,.04)', hi:'rgba(235,245,210,.16)', cu:'#5d6b45', cuHi:'rgba(230,245,200,.25)' },
  };

  // Alt kenarında isteğe bağlı çentikler olan yuvarlak köşeli kart yolu
  function platePath(g, x, y, w, h, r, notches = []) {
    g.beginPath();
    g.moveTo(x + r, y);
    g.lineTo(x + w - r, y); g.arcTo(x + w, y, x + w, y + r, r);
    g.lineTo(x + w, y + h - r); g.arcTo(x + w, y + h, x + w - r, y + h, r);
    for (const n of [...notches].sort((a, b) => b.x - a.x)) {
      g.lineTo(n.x + n.w / 2, y + h); g.lineTo(n.x + n.w / 2, y + h - n.d);
      g.lineTo(n.x - n.w / 2, y + h - n.d); g.lineTo(n.x - n.w / 2, y + h);
    }
    g.lineTo(x + r, y + h); g.arcTo(x, y + h, x, y + h - r, r);
    g.lineTo(x, y + r); g.arcTo(x, y, x + r, y, r);
    g.closePath();
  }

  function pcbPlate(g, x, y, w, h, r, th, notches) {
    const path = () => platePath(g, x, y, w, h, r, notches);
    shadowed(g, 9, 4, .8, () => { g.fillStyle = th.bot; path(); g.fill(); });
    const pg = g.createLinearGradient(0, y, 0, y + h);
    pg.addColorStop(0, th.top); pg.addColorStop(.5, th.mid); pg.addColorStop(1, th.bot);
    g.fillStyle = pg; path(); g.fill();
    g.save(); path(); g.clip();
    const ps = g.createRadialGradient(x + w * .3, y + 10, 10, x + w * .3, y + 10, Math.max(w, h) * .8);
    ps.addColorStop(0, th.sheen); ps.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = ps; g.fillRect(x, y, w, h);
    g.strokeStyle = th.hatch; g.lineWidth = .8;
    g.beginPath();
    for (let d = -h; d < w; d += 7) { g.moveTo(x + d, y + h); g.lineTo(x + d + h, y); }
    g.stroke();
    g.restore();
    g.strokeStyle = th.hi; g.lineWidth = .9;
    g.beginPath(); g.moveTo(x + r + 2, y + .8); g.lineTo(x + w - r - 2, y + .8); g.stroke();
    g.strokeStyle = th.edge; g.lineWidth = 1.2; path(); g.stroke();
  }

  function cuT(g, th, pts, w) {
    trace(g, pts, w + 1.8, 'rgba(0,0,0,.3)');
    trace(g, pts, w, th.cu);
    g.save(); g.translate(-.35, -.45); trace(g, pts, Math.max(.6, w * .35), th.cuHi); g.restore();
  }

  function via(g, x, y, r = 2.5) {
    g.fillStyle = metal(g, x - r, y - r, x + r, y + r, '#ffe3a1', '#a8792b'); circ(g, x, y, r); g.fill();
    g.fillStyle = '#060a08'; circ(g, x, y, r * .42); g.fill();
  }
  function hole(g, x, y, r = 5) {
    g.fillStyle = metal(g, x - r, y - r, x + r, y + r, '#ffe3a1', '#a8792b'); circ(g, x, y, r); g.fill();
    g.fillStyle = '#040605'; circ(g, x, y, r * .56); g.fill();
  }

  // Altın kenar konnektörü (alt kenarda dikey parmaklar)
  function fingersRow(g, x, y, w, h, n, skip = []) {
    const s = w / n;
    for (let i = 0; i < n; i++) {
      const fx = x + i * s + s * .17;
      if (skip.some(([a, b]) => fx + s * .66 > a && fx < b)) continue;
      g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(fx + .5, y + .8, s * .66, h);
      g.fillStyle = metal(g, fx, 0, fx + s * .66, 0, '#fff1c4', '#a8741c'); g.fillRect(fx, y, s * .66, h);
      g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(fx + .4, y + 1, Math.max(.5, s * .14), h - 3);
    }
  }

  // Kare QFP/QFN yonga (dört kenarda bacak)
  function qfp(g, cx, cy, s, n, lines = [], legLen = 5) {
    const x0 = cx - s / 2, y0 = cy - s / 2;
    courtyard(g, x0 - legLen - 4, y0 - legLen - 4, s + legLen * 2 + 8, s + legLen * 2 + 8);
    for (let i = 0; i < n; i++) {
      const o = 6 + i * ((s - 12) / Math.max(1, n - 1));
      leg(g, x0 + o - 1.1, y0 - legLen, 2.2, legLen + .5, false);
      leg(g, x0 + o - 1.1, y0 + s - .5, 2.2, legLen + .5, false);
      leg(g, x0 - legLen, y0 + o - 1.1, legLen + .5, 2.2, true);
      leg(g, x0 + s - .5, y0 + o - 1.1, legLen + .5, 2.2, true);
    }
    chipBody(g, x0, y0, s, s, 3);
    g.fillStyle = '#0b0c0e'; circ(g, x0 + 7, y0 + 7, 2.4); g.fill();
    lines.forEach(([t, sz, a], i) => silk(g, t, cx, cy + s * .14 + i * (sz + 3), sz, 'center', a));
  }

  // SOIC/TSSOP (iki uzun kenarda bacak, yatay gövde)
  function soic(g, x, y, w, h, n, lines = []) {
    courtyard(g, x - 4, y - 9, w + 8, h + 18);
    for (let i = 0; i < n; i++) {
      const px = x + 5 + i * ((w - 10) / Math.max(1, n - 1));
      leg(g, px - 1.2, y - 5.5, 2.4, 6, false);
      leg(g, px - 1.2, y + h - .5, 2.4, 6, false);
    }
    chipBody(g, x, y, w, h, 2);
    g.fillStyle = '#0b0c0e'; circ(g, x + 5, y + 5, 1.8); g.fill();
    lines.forEach(([t, sz, a], i) => silk(g, t, x + w / 2, y + h * .5 + (i - (lines.length - 1) / 2) * (sz + 2), sz, 'center', a));
  }

  // BGA paket (bacaksız)
  function bga(g, x, y, w, h, lines = [], r = 2.5) {
    chipBody(g, x, y, w, h, r);
    g.fillStyle = '#0b0c0e'; circ(g, x + 6, y + 6, 2.2); g.fill();
    lines.forEach(([t, sz, a], i) => silk(g, t, x + w / 2, y + h * .58 + i * (sz + 3), sz, 'center', a));
  }

  // Elektrolitik / polimer kondansatör (üstten görünüm)
  function ecap(g, x, y, r, sleeve = '#1d2a6a', mark = 'rgba(255,255,255,.55)') {
    shadowed(g, 5, 3, .7, () => { g.fillStyle = sleeve; circ(g, x, y, r); g.fill(); });
    const sg = g.createRadialGradient(x - r * .4, y - r * .4, 1, x, y, r);
    sg.addColorStop(0, sleeve); sg.addColorStop(1, '#05060a');
    g.fillStyle = sg; circ(g, x, y, r); g.fill();
    const tg = g.createRadialGradient(x - r * .35, y - r * .35, .5, x, y, r * .82);
    tg.addColorStop(0, '#ffffff'); tg.addColorStop(.5, '#b9c1c5'); tg.addColorStop(1, '#6c757a');
    g.fillStyle = tg; circ(g, x, y, r * .8); g.fill();
    g.strokeStyle = 'rgba(40,46,50,.55)'; g.lineWidth = .8;
    g.beginPath(); g.moveTo(x - r * .5, y); g.lineTo(x + r * .5, y); g.moveTo(x, y - r * .5); g.lineTo(x, y + r * .5); g.stroke();
    g.strokeStyle = mark; g.lineWidth = r * .16;
    g.beginPath(); g.arc(x, y, r * .9, Math.PI * .9, Math.PI * 1.35); g.stroke();
  }

  // Ferit bobin
  function choke(g, x, y, s, txt = 'R22') {
    shadowed(g, 5, 3, .7, () => { g.fillStyle = '#2a2f33'; g.beginPath(); g.roundRect(x, y, s, s, 3); g.fill(); });
    const ig = g.createLinearGradient(0, y, 0, y + s);
    ig.addColorStop(0, '#6a7278'); ig.addColorStop(1, '#23282c');
    g.fillStyle = ig; g.beginPath(); g.roundRect(x, y, s, s, 3); g.fill();
    sheen(g, x, y, s, s, 3, .14);
    silk(g, txt, x + s / 2, y + s / 2, Math.max(5, s * .28), 'center', .6);
  }

  // Metal G/Ç braketi (dikey)
  function bracketV(g, x, y, w, h) {
    shadowed(g, 8, 4, .7, () => { g.fillStyle = '#7d878b'; g.fillRect(x, y, w, h); });
    const bg = g.createLinearGradient(x, 0, x + w, 0);
    bg.addColorStop(0, '#f2f5f6'); bg.addColorStop(.5, '#aeb6ba'); bg.addColorStop(1, '#6f797d');
    g.fillStyle = bg; g.fillRect(x, y, w, h);
    brushed(g, x, y, w, h, false, x + y, .07);
    g.fillStyle = metal(g, x - 8, y, x + w, y + 10, '#f6f8f9', '#8a9396');
    g.fillRect(x - 8, y, w + 8, 9);
    g.fillStyle = '#1a1f22'; circ(g, x - 2, y + 4.5, 2.4); g.fill();
    g.strokeStyle = '#2b3236'; g.lineWidth = 1; g.strokeRect(x, y, w, h);
  }

  function shield(g, x, y, w, h, txt) {
    shadowed(g, 6, 3, .7, () => { g.fillStyle = '#8b9498'; g.beginPath(); g.roundRect(x, y, w, h, 3); g.fill(); });
    const sg = g.createLinearGradient(x, y, x + w, y + h);
    sg.addColorStop(0, '#f4f7f8'); sg.addColorStop(.5, '#b4bcc0'); sg.addColorStop(1, '#7f898d');
    g.fillStyle = sg; g.beginPath(); g.roundRect(x, y, w, h, 3); g.fill();
    brushed(g, x, y, w, h, false, w + h, .05);
    g.strokeStyle = '#3a4246'; g.lineWidth = 1; g.beginPath(); g.roundRect(x, y, w, h, 3); g.stroke();
    if (txt) { g.fillStyle = 'rgba(40,46,50,.55)'; g.font = `800 9px ${UIF}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, x + w / 2, y + h / 2); }
  }

  // Açık EMI kafesi (kapak sökülmüş: yalnızca çit)
  function fence(g, x, y, w, h) {
    g.strokeStyle = 'rgba(0,0,0,.5)'; g.lineWidth = 4.5; g.strokeRect(x + 1, y + 2, w, h);
    g.strokeStyle = metal(g, x, y, x + w, y + h, '#eef2f3', '#7a8488'); g.lineWidth = 3;
    g.strokeRect(x, y, w, h);
    g.fillStyle = 'rgba(30,36,40,.8)';
    for (let i = x + 10; i < x + w - 6; i += 14) { g.fillRect(i, y - 1, 5, 2); g.fillRect(i, y + h - 1, 5, 2); }
  }

  function crystal(g, x, y, w = 26, h = 11) {
    shadowed(g, 3, 1.5, .6, () => { g.fillStyle = '#8b9498'; g.beginPath(); g.roundRect(x, y, w, h, h / 2); g.fill(); });
    const yg = g.createLinearGradient(0, y, 0, y + h);
    yg.addColorStop(0, '#ffffff'); yg.addColorStop(.35, '#d7dde0'); yg.addColorStop(1, '#7c868a');
    g.fillStyle = yg; g.beginPath(); g.roundRect(x, y, w, h, h / 2); g.fill();
    g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = .9;
    g.beginPath(); g.moveTo(x + h * .5, y + 1.8); g.lineTo(x + w - h * .5, y + 1.8); g.stroke();
  }

  function passives(g, list, body = '#b48a52') {
    for (const [x, y, w = 11, h = 6] of list) shadowed(g, 2, 1.2, .6, () => smd(g, x, y, w, h, body));
    for (const [x, y, w = 11] of list) { g.fillStyle = 'rgba(255,255,255,.26)'; g.fillRect(x + 1, y + .6, w - 2, 1); }
  }

  function ledPad(g, x, y) { leg(g, x - 7, y - 4, 3, 8, true); leg(g, x + 4, y - 4, 3, 8, true); }

  // ------------------ ortak canlı katman: veri akışı, virüs, ışık ------------------
  // m.flows: [{ pts, s (spot), v (hız), r (boy), n (paket) }]
  // m.fx:    [{ s, glow:[x,y,r], corrupt:[x,y,w,h], frame:[x,y,w,h] }]
  function flowLive(m) {
    return (g, t, lit) => {
      g.save();
      g.globalCompositeOperation = 'lighter';
      m.flows.forEach((f, i) => {
        const n = f.n || 1;
        for (let k = 0; k < n; k++) {
          const [x, y] = along(f.pts, (t * (f.v || .5) + i * .23 + k / n) % 1);
          glow(g, x, y, f.r || 5.5, '#7dff7a', f.s == null || lit[f.s] ? .8 : .42);
        }
      });
      m.flows.forEach((f, i) => {
        if (f.s == null || lit[f.s] || f.noVirus) return;
        virusPacket(g, f.pts, (t * (f.v || .5) * .85 + i * .31 + .5) % 1, (f.r || 5.5) * .7, t, i);
      });
      for (const fx of m.fx || []) {
        if (lit[fx.s] || !fx.glow) continue;
        const [x, y, r] = fx.glow;
        glow(g, x, y, r, '#ff2a3a', .26 + .18 * Math.sin(t * 6 + fx.s * 2));
      }
      g.restore();
      for (const fx of m.fx || []) {
        if (lit[fx.s]) continue;
        if (fx.corrupt) {
          const [cx, cy, cw, ch] = fx.corrupt;
          const r = rng(Math.floor(t * 6) + fx.s * 13 + 5);
          for (let i = 0; i < (fx.count || 7); i++) {
            g.fillStyle = `rgba(255,${40 + r() * 50 | 0},60,${.35 + r() * .45})`;
            g.fillRect(cx + r() * (cw - 10), cy + r() * (ch - 4), 3 + r() * 10, 2 + r() * 3);
          }
        }
        if (fx.frame) {
          const [x, y, w, h] = fx.frame;
          g.strokeStyle = `rgba(255,50,60,${.38 + .3 * Math.sin(t * 7 + fx.s)})`; g.lineWidth = 1.6;
          g.beginPath(); g.roundRect(x, y, w, h, 4); g.stroke();
        }
      }
      // Metal yüzeylerde gezinen ışık yansıması
      for (const [x, y, w, h] of m.shine || []) {
        g.save();
        g.beginPath(); g.roundRect(x, y, w, h, 3); g.clip();
        const lx = x - 40 + (((t * .2) % 1.8) - .2) * (w + 80);
        const lg = g.createLinearGradient(lx - 30, 0, lx + 30, 0);
        lg.addColorStop(0, 'rgba(255,255,255,0)'); lg.addColorStop(.5, 'rgba(255,255,255,.22)'); lg.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = lg;
        g.beginPath(); g.moveTo(lx - 40, y + h); g.lineTo(lx - 10, y); g.lineTo(lx + 30, y); g.lineTo(lx, y + h); g.closePath(); g.fill();
        g.restore();
      }
      // Durum LED'leri: bağlı bölüm temizse yeşil, değilse kırmızı yanıp söner
      for (const L of m.leds || []) {
        const ok = L.all ? lit.length && lit.every(Boolean) : lit[L.s];
        const on = ok ? .8 : .5 + .5 * Math.sin(t * 8 + L.x);
        const lc = ok ? '#7dff7a' : '#ff3b30';
        g.save(); g.globalCompositeOperation = 'lighter'; glow(g, L.x, L.y, 14, lc, on); g.restore();
        const lgr = g.createLinearGradient(0, L.y - 4, 0, L.y + 4);
        lgr.addColorStop(0, ok ? '#d6ffcf' : '#ffb3a6'); lgr.addColorStop(1, ok ? '#3fb83a' : '#b3180f');
        g.fillStyle = lgr; g.beginPath(); g.roundRect(L.x - 4, L.y - 3.5, 8, 7, 1.5); g.fill();
        g.fillStyle = 'rgba(255,255,255,.7)'; g.fillRect(L.x - 2.5, L.y - 2.6, 3.5, .9);
      }
    };
  }

  // ------------------ AĞ KARTI (PCIe ×1 NIC + Wi-Fi) ------------------
  const NET_TH = PCB_THEMES.teal;
  const NET = {
    tag: 'NIC-1000',
    flows: [
      ...[0, 1, 2, 3].map(i => ({ pts:[[178, 158 + i * 9], [292, 158 + i * 9], [304, 176 + i * 7]], s:0, v:.55, r:5 })),
      { pts:[[108, 236], [150, 236], [200, 222], [300, 222], [360, 214], [426, 214]], s:0, v:.35, r:4.5, noVirus:true },
      { pts:[[108, 258], [160, 258], [210, 246], [310, 246], [370, 236], [426, 236]], s:0, v:.32, r:4.5 },
      ...[0, 1, 2].map(k => ({ pts:[[362, 172 + k * 9], [428, 172 + k * 9]], s:1, v:.9, r:4.2 })),
      ...[0, 1, 2].map(k => ({ pts:[[316 + k * 12, 218], [316 + k * 12, 236], [400 + k * 12, 250], [400 + k * 12, 262]], s:2, v:.6, r:4.5 })),
    ],
    fx: [
      { s:0, glow:[144, 172, 56] },
      { s:1, glow:[330, 186, 52], frame:[296, 152, 68, 68] },
      { s:2, glow:[436, 272, 50] },
    ],
    shine: [[112, 138, 66, 68]],
    leds: [{ x:121, y:142, s:0 }, { x:167, y:142, s:0 }, { x:540, y:252, all:true }],
    spots: [
      { name:'Ağ Portları (ETH + WLAN)', desc:'Dış dünyaya açılan iki kapı: kablo ve kablosuz trafik burada içeri giriyor.', rect:[100, 134, 82, 136], anchor:[144, 172] },
      { name:'Ağ Denetleyicisi', desc:'Paketleri sınıflandıran yönlendirici yonga. Tablosu bozulursa trafik yanlış yere akar.', rect:[290, 146, 80, 80], anchor:[330, 186] },
      { name:'PCIe Ağ Geçidi', desc:'Kartı sisteme bağlayan geçit. Virüs buradan anakarta atlamaya çalışıyor.', rect:[396, 256, 84, 28], anchor:[436, 268], pinH:150 },
      { name:'Wi-Fi Modülü', desc:'M.2 kablosuz kart. İleride bu modüle yeni bölümler eklenecek.', rect:[426, 140, 124, 92], anchor:[506, 196], pinH:66, future:true },
      { name:'Yapılandırma EEPROM', desc:'MAC adresi ve ayarların saklandığı küçük bellek. İleride yeni bölümler eklenecek.', rect:[226, 236, 44, 26], anchor:[248, 248], pinH:38, future:true },
    ],
    base(g) {
      inspectMat(g, 'INSPECT · NIC-1000 · PCIe ×1');
      g.save(); g.filter = `blur(${12 * R}px)`; g.fillStyle = 'rgba(0,0,0,.55)';
      g.beginPath(); g.roundRect(96, 134, 470, 160, 10); g.fill(); g.restore();
      pcbPlate(g, 108, 126, 452, 140, 6, NET_TH, [{ x:440, w:6, d:2 }]);
      // Bakır yollar
      for (let i = 0; i < 4; i++) cuT(g, NET_TH, [[178, 158 + i * 9], [292, 158 + i * 9], [304, 176 + i * 7]], 2.2);
      for (let k = 0; k < 3; k++) cuT(g, NET_TH, [[362, 172 + k * 9], [428, 172 + k * 9]], 1.8);
      for (let k = 0; k < 3; k++) cuT(g, NET_TH, [[316 + k * 12, 218], [316 + k * 12, 236], [400 + k * 12, 250], [400 + k * 12, 262]], 2);
      cuT(g, NET_TH, [[140, 250], [290, 250], [300, 262]], 3.2);
      for (const [x, y] of [[300, 262], [200, 140], [380, 150], [520, 252], [276, 140]]) via(g, x, y);
      hole(g, 548, 140, 5);
      // PCIe ×1 kenar parmakları
      fingersRow(g, 398, 266, 76, 16, 9, [[436, 444]]);
      silk(g, 'PCIe ×1', 436, 252, 7, 'center', .5);
      // Manyetik izolasyon trafosu
      shadowed(g, 4, 2, .7, () => { g.fillStyle = '#121416'; g.fillRect(206, 150, 50, 44); });
      const mg = g.createLinearGradient(0, 150, 0, 194);
      mg.addColorStop(0, '#34383d'); mg.addColorStop(1, '#141619');
      g.fillStyle = mg; g.fillRect(206, 150, 50, 44);
      for (let i = 0; i < 8; i++) { leg(g, 209 + i * 6, 146, 2, 5, false); leg(g, 209 + i * 6, 193, 2, 5, false); }
      sheen(g, 206, 150, 50, 44, 1, .1);
      silk(g, 'LAN XFMR', 231, 168, 7, 'center', .7); silk(g, 'T1', 206, 140, 7.5, 'left', .6);
      // Ağ denetleyicisi
      qfp(g, 330, 186, 60, 12, [['H404', 10, .82], ['NIC-1G', 6.5, .5]], 4.5);
      silk(g, 'U1', 290, 140, 8, 'left', .7);
      crystal(g, 300, 228, 24, 10); silk(g, '25MHz', 312, 245, 6, 'center', .45);
      // EEPROM
      soic(g, 230, 240, 36, 16, 4, [['93C46', 6.5, .6]]);
      // Wi-Fi M.2 modülü
      shadowed(g, 6, 3, .7, () => { g.fillStyle = '#0e1a14'; g.beginPath(); g.roundRect(426, 146, 112, 80, 4); g.fill(); });
      pcbPlate(g, 426, 146, 112, 80, 4, PCB_THEMES.green);
      shield(g, 440, 154, 70, 58, 'WLAN 6E');
      fingersRow(g, 426, 160, 6, 52, 1);
      g.fillStyle = metal(g, 530, 180, 546, 196, '#f6d48a', '#8a5f1f'); circ(g, 538, 186, 7); g.fill();
      g.fillStyle = '#3a2a10'; g.fillRect(534, 185.2, 8, 1.6); g.fillRect(537.2, 182, 1.6, 8);
      // u.FL anten kabloları
      const cable = (pts, col) => {
        g.strokeStyle = 'rgba(0,0,0,.45)'; g.lineWidth = 4; g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x + 1, y + 2) : g.moveTo(x + 1, y + 2)); g.stroke();
        g.strokeStyle = col; g.lineWidth = 3; g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke();
        g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 1; g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x - .5, y - .8) : g.moveTo(x - .5, y - .8)); g.stroke();
      };
      cable([[452, 214], [430, 226], [380, 236], [300, 226], [200, 228], [118, 236]], '#d9dcd8');
      cable([[470, 214], [450, 236], [380, 248], [300, 250], [200, 256], [118, 258]], '#25292c');
      // Braket ve SMA anten konnektörleri
      bracketV(g, 88, 96, 18, 206);
      for (const y of [236, 258]) {
        g.fillStyle = metal(g, 92, y - 8, 116, y + 8, '#f6d48a', '#8a5f1f');
        g.beginPath(); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; g.lineTo(104 + Math.cos(a) * 9, y + Math.sin(a) * 9); } g.closePath(); g.fill();
        g.fillStyle = '#2a1d08'; circ(g, 104, y, 3.2); g.fill();
      }
      // RJ45 jak (metal kalkanlı)
      shadowed(g, 6, 3, .7, () => { g.fillStyle = '#7d878b'; g.fillRect(112, 138, 66, 68); });
      const jg = g.createLinearGradient(0, 138, 0, 206);
      jg.addColorStop(0, '#f2f5f6'); jg.addColorStop(.5, '#b0b8bc'); jg.addColorStop(1, '#6f797d');
      g.fillStyle = jg; g.fillRect(112, 138, 66, 68);
      brushed(g, 112, 138, 66, 68, true, 71, .06);
      g.fillStyle = '#0a0d0f'; g.fillRect(112, 150, 40, 44);
      g.fillStyle = '#1b2124'; g.fillRect(112, 176, 40, 12);
      g.fillStyle = '#f2c864'; for (let i = 0; i < 8; i++) g.fillRect(140, 153 + i * 4.6, 10, 1.6);
      g.strokeStyle = '#2b3236'; g.lineWidth = 1; g.strokeRect(112, 138, 66, 68);
      silk(g, 'J1 · RJ45', 145, 216, 7, 'center', .6);
      passives(g, [[190, 204], [190, 214], [372, 150], [372, 224], [272, 204], [520, 238], [508, 238]]);
      ledPad(g, 540, 252);
      silk(g, 'H404 · NIC-1000 · REV A', 330, 280, 7.5, 'center', .0);
    },
  };
  NET.live = flowLive(NET);

  // ------------------ EKRAN KARTI (soğutucusu sökülmüş GPU) ------------------
  const GPU_TH = PCB_THEMES.purple;
  const GPU_MEM = [[288, 126, 30, 22], [334, 126, 30, 22], [288, 252, 30, 22], [334, 252, 30, 22], [244, 160, 22, 30], [244, 210, 22, 30], [386, 160, 22, 30], [386, 210, 22, 30]];
  const GPU = {
    tag: 'GPU-X16',
    flows: [
      ...[0, 1, 2, 3].map(i => ({ pts:[[300 + i * 16, 290], [300 + i * 16, 276], [312 + i * 6, 252]], s:0, v:.6, r:4.6 })),
      ...GPU_MEM.map(([x, y, w, h], i) => {
        const mx = x + w / 2, my = y + h / 2;
        return { pts:[[326, 200], [mx, my]], s:1, v:.9, r:3.8 };
      }),
      ...[0, 1, 2, 3].map(i => ({ pts:[[282, 186 + i * 9], [232, 186 + i * 9], [200, 150 + i * 32], [112, 150 + i * 32]], s:2, v:.5, r:4.6 })),
    ],
    fx: [
      { s:0, glow:[326, 200, 60], frame:[278, 152, 96, 96] },
      { s:1, corrupt:[244, 126, 164, 148], count:9 },
      { s:2, glow:[92, 200, 60] },
    ],
    shine: [[302, 176, 48, 48]],
    leds: [{ x:560, y:276, all:true }],
    spots: [
      { name:'Grafik Çekirdeği', desc:'Binlerce gölgelendirici çekirdekten oluşan ağ. Virüs hesaplamaları zehirliyor.', rect:[276, 150, 100, 100], anchor:[326, 200] },
      { name:'GDDR6 Bellek', desc:'Doku birimlerinin beslendiği hızlı video belleği. Bozuk dokular ekrana sızar.', rect:[240, 122, 172, 156], anchor:[255, 225], pinH:150 },
      { name:'Görüntü Çıkışları', desc:'Görüntünün dışarı aktığı hat. Son durak: buradan sonrası ekran.', rect:[60, 130, 56, 140], anchor:[92, 200] },
      { name:'VRM Güç Fazları', desc:'Çekirdeği besleyen güç katı. İleride bu bölgeye yeni bölümler eklenecek.', rect:[446, 136, 116, 120], anchor:[504, 196], pinH:64, future:true },
    ],
    base(g) {
      inspectMat(g, 'INSPECT · GPU-X16 · PCIe 4.0 ×16');
      g.save(); g.filter = `blur(${12 * R}px)`; g.fillStyle = 'rgba(0,0,0,.55)';
      g.beginPath(); g.roundRect(60, 120, 540, 190, 10); g.fill(); g.restore();
      pcbPlate(g, 66, 108, 516, 184, 6, GPU_TH, [{ x:250, w:6, d:3 }]);
      // Yollar
      for (let i = 0; i < 4; i++) cuT(g, GPU_TH, [[300 + i * 16, 290], [300 + i * 16, 276], [312 + i * 6, 252]], 2);
      for (let i = 0; i < 4; i++) cuT(g, GPU_TH, [[282, 186 + i * 9], [232, 186 + i * 9], [200, 150 + i * 32], [112, 150 + i * 32]], 2);
      for (const [x, y, w, h] of GPU_MEM) cuT(g, GPU_TH, [[326, 200], [x + w / 2, y + h / 2]], 1.6);
      cuT(g, GPU_TH, [[440, 196], [376, 200]], 4);
      for (const [x, y] of [[230, 140], [230, 262], [424, 140], [424, 262], [440, 196], [200, 280]]) via(g, x, y);
      for (const [x, y] of [[80, 120], [440, 120], [570, 280]]) hole(g, x, y, 5);
      // PCIe ×16 parmakları
      fingersRow(g, 196, 292, 340, 14, 40, [[246, 254]]);
      // Bellek yongaları
      GPU_MEM.forEach(([x, y, w, h]) => bga(g, x, y, w, h, [], 2));
      for (const [x, y, w, h] of GPU_MEM) silk(g, 'G6', x + w / 2, y + h / 2 + 1, 6, 'center', .55);
      // GPU paketi + çıplak kalıp (termal macun izleriyle)
      shadowed(g, 7, 3, .75, () => { g.fillStyle = '#1b4a2e'; g.fillRect(276, 150, 100, 100); });
      const sub = g.createLinearGradient(0, 150, 0, 250);
      sub.addColorStop(0, '#2a7a4c'); sub.addColorStop(1, '#155233');
      g.fillStyle = sub; g.fillRect(276, 150, 100, 100);
      g.fillStyle = 'rgba(201,163,90,.7)';
      for (let i = 0; i < 18; i++) { g.fillRect(280 + i * 5.2, 153, 2.4, 2.4); g.fillRect(280 + i * 5.2, 244.6, 2.4, 2.4); }
      passives(g, [[282, 160, 7, 4], [362, 160, 7, 4], [282, 236, 7, 4], [362, 236, 7, 4]]);
      const die = g.createLinearGradient(300, 174, 352, 226);
      die.addColorStop(0, '#d9dde0'); die.addColorStop(.45, '#8f979c'); die.addColorStop(.55, '#a9b0b4'); die.addColorStop(1, '#5d656a');
      g.fillStyle = die; g.fillRect(302, 176, 48, 48);
      g.strokeStyle = '#2b3236'; g.lineWidth = 1; g.strokeRect(302, 176, 48, 48);
      // Termal macun kalıntısı
      const r = rng(404);
      for (let i = 0; i < 26; i++) {
        g.fillStyle = `rgba(200,205,210,${.18 + r() * .25})`;
        g.beginPath(); g.ellipse(306 + r() * 40, 180 + r() * 40, 2 + r() * 6, 1 + r() * 3, r() * 3, 0, TAU); g.fill();
      }
      silk(g, 'H404-X', 326, 212, 8, 'center', .55);
      silk(g, 'GPU1', 276, 142, 8, 'left', .7);
      // VRM: bobinler + MOSFET + polimer kondansatörler
      for (let i = 0; i < 4; i++) choke(g, 450 + i * 28, 140, 22);
      for (let i = 0; i < 4; i++) bga(g, 452 + i * 28, 172, 18, 14, [], 1.5);
      for (let i = 0; i < 4; i++) ecap(g, 461 + i * 28, 214, 10, '#3a2a5a', 'rgba(200,170,255,.6)');
      for (let i = 0; i < 3; i++) ecap(g, 475 + i * 28, 244, 9, '#3a2a5a', 'rgba(200,170,255,.6)');
      silk(g, 'VRM · 8+2', 504, 268, 7, 'center', .55);
      // 8-pin güç girişi (üst kenar)
      shadowed(g, 4, 2, .7, () => { g.fillStyle = '#111'; g.fillRect(500, 106, 60, 22); });
      g.fillStyle = '#1b1d20'; g.fillRect(500, 106, 60, 22);
      for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) {
        g.fillStyle = '#050607'; g.fillRect(504 + i * 14, 109 + j * 9, 10, 7);
        g.fillStyle = '#c9a35a'; g.fillRect(507 + i * 14, 111 + j * 9, 4, 3);
      }
      // Braket ve görüntü portları
      bracketV(g, 44, 92, 18, 222);
      const port = (y, h, txt) => {
        shadowed(g, 4, 2, .7, () => { g.fillStyle = '#7d878b'; g.fillRect(62, y, 52, h); });
        g.fillStyle = metal(g, 0, y, 0, y + h, '#eef2f3', '#7f898d'); g.fillRect(62, y, 52, h);
        g.fillStyle = '#0a0d0f'; g.fillRect(62, y + 4, 30, h - 8);
        g.fillStyle = '#c9a35a'; for (let i = 0; i < 5; i++) g.fillRect(66 + i * 5, y + h / 2 - .8, 3, 1.6);
        silk(g, txt, 100, y + h / 2, 6.5, 'center', .0);
      };
      port(132, 26, 'DP'); port(164, 26, 'DP'); port(196, 26, 'DP'); port(232, 30, 'HDMI');
      silk(g, 'DP ×3 · HDMI', 88, 276, 7, 'center', .55);
      passives(g, [[230, 196], [230, 206], [420, 196], [420, 206], [262, 128], [372, 128], [262, 268], [372, 268]]);
      ledPad(g, 560, 276);
    },
  };
  GPU.live = flowLive(GPU);

  // ------------------ RAM (DDR5 DIMM, ısı yayıcısı çıkarılmış) ------------------
  const RAM_TH = PCB_THEMES.black;
  const RAM_CHIPS = [70, 124, 178, 232, 372, 426, 480, 534].map(x => [x, 168, 44, 36]);
  const RAM = {
    tag: 'DDR-DIMM',
    flows: [
      ...RAM_CHIPS.map(([x, y, w, h]) => ({ pts:[[x + w / 2, 262], [x + w / 2, y + h]], s:1, v:.8, r:4.4 })),
      ...[0, 1, 2].map(i => ({ pts:[[114 + i * 54, 186], [124 + i * 54, 186]], s:0, v:1.2, r:3.5, noVirus:true })),
      { pts:[[358, 232], [340, 232], [340, 202]], s:2, v:.7, r:4 },
      { pts:[[358, 238], [358, 262]], s:2, v:.7, r:4 },
    ],
    fx: [
      { s:0, corrupt:[70, 168, 206, 36], count:8 },
      { s:0, corrupt:[372, 168, 206, 36], count:8 },
      { s:1, glow:[320, 266, 90] },
      { s:2, glow:[358, 234, 34], frame:[348, 226, 22, 16] },
    ],
    leds: [{ x:578, y:150, all:true }],
    spots: [
      { name:'DRAM Yongaları', desc:'Verinin hücre hücre saklandığı bellek ızgarası. Virüs hücreleri tek tek ele geçiriyor.', rect:[64, 162, 220, 48], anchor:[146, 186] },
      { name:'Çift Kanal Veri Yolu', desc:'İki bağımsız kanal: A ve B. Virüs iki yoldan aynı anda akıyor.', rect:[46, 248, 548, 24], anchor:[470, 262], pinH:118 },
      { name:'SPD Denetim Yongası', desc:'Bellek zamanlamalarını ve önbellek düzenini anlatan yonga. Son savunma burada.', rect:[346, 224, 26, 20], anchor:[358, 234], pinH:150 },
      { name:'PMIC Güç Yönetimi', desc:'Modülün kendi güç denetleyicisi. İleride bu yongaya yeni bölümler eklenecek.', rect:[298, 166, 44, 36], anchor:[320, 184], pinH:56, future:true },
    ],
    base(g) {
      inspectMat(g, 'INSPECT · DDR5 DIMM · 32GB');
      // Çıkarılmış alüminyum ısı yayıcı (masada, kartın altında)
      g.save(); g.translate(320, 322); g.rotate(.02);
      shadowed(g, 8, 4, .6, () => { g.fillStyle = '#20262b'; g.beginPath(); g.roundRect(-250, -18, 500, 34, 4); g.fill(); });
      const hs = g.createLinearGradient(0, -18, 0, 16);
      hs.addColorStop(0, '#8b949b'); hs.addColorStop(.5, '#4a535b'); hs.addColorStop(1, '#22282d');
      g.fillStyle = hs; g.beginPath(); g.roundRect(-250, -18, 500, 34, 4); g.fill();
      brushed(g, -250, -18, 500, 34, false, 77, .08);
      for (let i = -230; i < 240; i += 22) { g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(i, -14, 2, 26); }
      silk(g, 'H404 · VORTEX DDR5', 0, 0, 10, 'center', .55);
      g.restore();
      g.save(); g.filter = `blur(${10 * R}px)`; g.fillStyle = 'rgba(0,0,0,.6)';
      g.beginPath(); g.roundRect(40, 150, 566, 134, 8); g.fill(); g.restore();
      pcbPlate(g, 46, 140, 548, 132, 5, RAM_TH, [{ x:320, w:7, d:9 }]);
      // Yan kilit çentikleri
      g.fillStyle = '#06100b';
      for (const x of [46, 594]) { g.beginPath(); g.arc(x, 236, 5, 0, TAU); g.fill(); }
      // Yollar
      for (const [x, y, w, h] of RAM_CHIPS) cuT(g, RAM_TH, [[x + w / 2, 262], [x + w / 2, y + h]], 1.8);
      cuT(g, RAM_TH, [[358, 232], [340, 232], [340, 202]], 1.6);
      cuT(g, RAM_TH, [[358, 238], [358, 262]], 1.6);
      for (let i = 0; i < 7; i++) cuT(g, RAM_TH, [[114 + (i < 3 ? i * 54 : 300 + (i - 3) * 54), 186], [124 + (i < 3 ? i * 54 : 300 + (i - 3) * 54), 186]], 1.4);
      // Altın parmaklar (DDR5: ortaya yakın çentik)
      fingersRow(g, 54, 258, 532, 14, 72, [[314, 326]]);
      silk(g, 'A', 180, 248, 7, 'center', .45); silk(g, 'B', 460, 248, 7, 'center', .45);
      // DRAM yongaları
      RAM_CHIPS.forEach(([x, y, w, h], i) => {
        bga(g, x, y, w, h, [['D5', 7, .7], ['16Gb', 5.5, .4]], 2);
        silk(g, `U${i + 1}`, x + w, y - 6, 6.5, 'right', .55);
      });
      // PMIC
      qfp(g, 320, 184, 30, 6, [['PMIC', 6, .7]], 3);
      // SPD hub
      bga(g, 348, 226, 20, 12, [], 1.5);
      silk(g, 'SPD', 358, 250, 6, 'center', .5);
      // Direnç dizileri ve kondansatörler
      const rs = [];
      for (const [x] of RAM_CHIPS) rs.push([x + 4, 214, 14, 6], [x + 24, 214, 14, 6]);
      passives(g, rs, '#15181b');
      passives(g, [[290, 150], [340, 150], [288, 214], [380, 214]]);
      // Etiket
      g.fillStyle = 'rgba(236,240,226,.9)'; g.fillRect(60, 143, 116, 11);
      g.fillStyle = '#1b1d20'; g.font = `800 7px ${UIF}`; g.textAlign = 'left'; g.textBaseline = 'middle';
      g.fillText('32GB 2Rx8 DDR5-6400', 64, 148.5);
      ledPad(g, 578, 150);
    },
  };
  RAM.live = flowLive(RAM);

  // ------------------ İŞLEMCİ (ısı dağıtıcısı sökülmüş paket) ------------------
  const CPU = {
    tag: 'CPU-SKT',
    flows: [
      ...[0, 1, 2].map(i => ({ pts:[[146, 300 - i * 10], [236 + i * 6, 300 - i * 10], [250 + i * 10, 276]], s:0, v:.5, r:4.6 })),
      ...[0, 1, 2, 3].map(i => ({ pts:[[220, 178 + i * 14], [238, 178 + i * 14]], s:1, v:1.1, r:4 })),
      ...[0, 1, 2, 3].map(i => ({ pts:[[304, 178 + i * 14], [322, 178 + i * 14]], s:2, v:1.1, r:4 })),
    ],
    fx: [
      { s:0, corrupt:[238, 160, 66, 112], count:8, glow:[270, 216, 56] },
      { s:1, glow:[189, 216, 52], frame:[159, 174, 60, 84] },
      { s:2, glow:[351, 216, 52], frame:[321, 174, 60, 84] },
    ],
    shine: [[162, 178, 54, 76], [324, 178, 54, 76]],
    spots: [
      { name:'G/Ç Kalıbı', desc:'Dört yolun ve üç girişin birleştiği giriş/çıkış kalıbı. Çekirdeğe giden her şey buradan geçer.', rect:[236, 156, 70, 120], anchor:[270, 216], pinH:150 },
      { name:'CCD-A · Boru Hattı', desc:'Komutların aşama aşama işlendiği boru hattı kümesi.', rect:[158, 172, 62, 88], anchor:[189, 216] },
      { name:'CCD-B · Ana Çekirdek', desc:'Sistemin kalbi. Son savunma hattı: düşerse makine virüsün olur.', rect:[320, 172, 62, 88], anchor:[351, 216] },
      { name:'Isı Dağıtıcı (IHS)', desc:'Sökülmüş nikel kapak. İleride bu kapakla ilgili yeni bölümler eklenecek.', rect:[438, 130, 176, 176], anchor:[560, 168], pinH:48, future:true },
    ],
    base(g) {
      inspectMat(g, 'INSPECT · CPU-SKT · LGA');
      // Sökülmüş IHS (sağda, hafif dönük)
      g.save(); g.translate(524, 218); g.rotate(-.08);
      shadowed(g, 12, 6, .7, () => { g.fillStyle = '#7d878b'; g.beginPath(); g.roundRect(-80, -80, 160, 160, 10); g.fill(); });
      const ihs = g.createLinearGradient(-80, -80, 80, 80);
      ihs.addColorStop(0, '#f6f8f9'); ihs.addColorStop(.45, '#bfc6ca'); ihs.addColorStop(.55, '#d4dadd'); ihs.addColorStop(1, '#848e92');
      g.fillStyle = ihs; g.beginPath(); g.roundRect(-80, -80, 160, 160, 10); g.fill();
      brushed(g, -80, -80, 160, 160, false, 91, .05);
      g.strokeStyle = 'rgba(60,66,70,.6)'; g.lineWidth = 1.2; g.beginPath(); g.roundRect(-70, -70, 140, 140, 7); g.stroke();
      g.fillStyle = '#3a4246'; g.font = `800 16px ${UIF}`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('H404', 0, -10);
      g.font = `700 8px ${UIF}`; g.fillText('CORE · 16C/32T', 0, 8); g.fillText('X404-9950', 0, 20);
      g.fillStyle = 'rgba(200,205,210,.35)';
      const r = rng(77);
      for (let i = 0; i < 18; i++) { g.beginPath(); g.ellipse(-30 + r() * 60, -40 + r() * 20, 3 + r() * 8, 1.5 + r() * 3, r() * 3, 0, TAU); g.fill(); }
      g.restore();
      // Paket alt tabanı
      g.save(); g.filter = `blur(${12 * R}px)`; g.fillStyle = 'rgba(0,0,0,.6)';
      g.fillRect(134, 128, 280, 200); g.restore();
      shadowed(g, 8, 4, .8, () => { g.fillStyle = '#0f3e26'; g.beginPath(); g.roundRect(136, 120, 268, 196, 6); g.fill(); });
      const sub = g.createLinearGradient(0, 120, 0, 316);
      sub.addColorStop(0, '#2c8455'); sub.addColorStop(1, '#14522f');
      g.fillStyle = sub; g.beginPath(); g.roundRect(136, 120, 268, 196, 6); g.fill();
      g.strokeStyle = 'rgba(200,255,215,.2)'; g.lineWidth = .9; g.beginPath(); g.moveTo(142, 120.8); g.lineTo(398, 120.8); g.stroke();
      // Kenar temas pedleri ve köşe üçgeni
      g.fillStyle = 'rgba(214,176,98,.75)';
      for (let x = 144; x < 398; x += 6) { g.fillRect(x, 124, 3, 3); g.fillRect(x, 309, 3, 3); }
      g.fillStyle = '#e0b860'; g.beginPath(); g.moveTo(140, 312); g.lineTo(156, 312); g.lineTo(140, 296); g.closePath(); g.fill();
      // Yollar (alt tabanda)
      const TH = PCB_THEMES.green;
      for (let i = 0; i < 3; i++) cuT(g, TH, [[146, 300 - i * 10], [236 + i * 6, 300 - i * 10], [250 + i * 10, 276]], 1.8);
      for (let i = 0; i < 4; i++) { cuT(g, TH, [[220, 178 + i * 14], [238, 178 + i * 14]], 1.6); cuT(g, TH, [[304, 178 + i * 14], [322, 178 + i * 14]], 1.6); }
      // Kalıplar: CCD-A, G/Ç, CCD-B
      const dieAt = (x, y, w, h, top, lbl) => {
        shadowed(g, 4, 2, .7, () => { g.fillStyle = '#1a1d20'; g.fillRect(x - 2, y - 2, w + 4, h + 4); });
        g.fillStyle = '#0d0f12'; g.fillRect(x - 2, y - 2, w + 4, h + 4);
        const dg = g.createLinearGradient(x, y, x + w, y + h);
        dg.addColorStop(0, top[0]); dg.addColorStop(.5, top[1]); dg.addColorStop(1, top[2]);
        g.fillStyle = dg; g.fillRect(x, y, w, h);
        g.strokeStyle = 'rgba(255,255,255,.25)'; g.lineWidth = .8; g.strokeRect(x + .5, y + .5, w - 1, h - 1);
        silk(g, lbl, x + w / 2, y + h - 10, 6.5, 'center', .55);
      };
      dieAt(162, 178, 54, 76, ['#c8ccd0', '#7d858a', '#4d5559'], 'CCD-A');
      dieAt(324, 178, 54, 76, ['#c8ccd0', '#7d858a', '#4d5559'], 'CCD-B');
      dieAt(240, 160, 62, 112, ['#9aa3a8', '#5f676c', '#383e42'], 'I/O');
      // Kalıp içi çekirdek ızgarası
      g.strokeStyle = 'rgba(30,36,40,.35)'; g.lineWidth = .7;
      for (const x0 of [162, 324]) for (let j = 1; j < 4; j++) { g.beginPath(); g.moveTo(x0, 178 + j * 19); g.lineTo(x0 + 54, 178 + j * 19); g.stroke(); }
      for (const x0 of [162, 324]) { g.beginPath(); g.moveTo(x0 + 27, 178); g.lineTo(x0 + 27, 254); g.stroke(); }
      // Alt taban kondansatörleri
      const caps = [];
      for (let i = 0; i < 6; i++) caps.push([150 + i * 8, 262, 5, 3], [354 + i * 8, 262, 5, 3]);
      for (let i = 0; i < 5; i++) caps.push([150 + i * 8, 150, 5, 3], [354 + i * 8, 150, 5, 3]);
      passives(g, caps);
      silk(g, 'H404 · X404 · LGA', 270, 136, 7.5, 'center', .5);
    },
  };
  CPU.live = flowLive(CPU);

  // ------------------ SES KARTI (EMI kapağı sökülmüş) ------------------
  const SND_TH = PCB_THEMES.navy;
  const SND_JACKS = [['#8bd450', 146], ['#f28cb0', 172], ['#58a6ff', 198], ['#ff9a3c', 224], ['#2a2d30', 250]];
  const SOUND = {
    tag: 'SND-DSP',
    flows: [
      ...[0, 1].map(i => ({ pts:[[400, 204 + i * 8], [380, 230 + i * 8], [210, 230 + i * 8], [150, 150 + i * 26]], s:0, v:.45, r:4.6 })),
      ...[0, 1, 2].map(i => ({ pts:[[362, 172 + i * 12], [392, 172 + i * 12]], s:1, v:1, r:4 })),
      ...[0, 1, 2].map(i => ({ pts:[[436, 196 + i * 8], [462, 196 + i * 8], [462, 250], [470 + i * 10, 266]], s:2, v:.55, r:4.4 })),
    ],
    fx: [
      { s:0, glow:[128, 198, 60] },
      { s:1, glow:[312, 186, 56], corrupt:[278, 154, 70, 62], count:6 },
      { s:2, glow:[418, 200, 46], frame:[398, 180, 44, 40] },
    ],
    leds: [{ x:530, y:146, all:true }],
    spots: [
      { name:'Ses Çıkışları (L/R)', desc:'Sol ve sağ kanalın dışarı aktığı jaklar. Virüs iki kanaldan birden giriyor.', rect:[100, 134, 56, 132], anchor:[128, 198] },
      { name:'DSP İşlemcisi', desc:'Yankıyı ve efektleri hesaplayan sinyal işlemcisi. Bozuk yankılar burada çoğalıyor.', rect:[266, 142, 96, 88], anchor:[312, 186] },
      { name:'DAC / Kanal Karıştırıcı', desc:'Kanalları birleştirip sese çeviren yonga. Son karıştırma burada yapılıyor.', rect:[396, 176, 48, 48], anchor:[420, 200], pinH:122 },
      { name:'Kulaklık Amfisi', desc:'Op-amp çifti. İleride bu bölgeye yeni bölümler eklenecek.', rect:[186, 252, 60, 22], anchor:[216, 262], pinH:50, future:true },
    ],
    base(g) {
      inspectMat(g, 'INSPECT · SND-DSP · PCIe ×1');
      // Sökülmüş EMI kapağı (masada)
      g.save(); g.translate(250, 322); g.rotate(-.05);
      shield(g, -54, -24, 108, 48, 'H404 AUDIO');
      g.restore();
      g.save(); g.filter = `blur(${12 * R}px)`; g.fillStyle = 'rgba(0,0,0,.55)';
      g.beginPath(); g.roundRect(100, 128, 460, 160, 10); g.fill(); g.restore();
      pcbPlate(g, 108, 124, 444, 152, 6, SND_TH, [{ x:470, w:6, d:2 }]);
      // Analog bölge ayırıcı çizgisi
      g.strokeStyle = 'rgba(236,240,226,.28)'; g.lineWidth = 1;
      g.beginPath(); g.moveTo(256, 130); g.lineTo(256, 270); g.stroke();
      silk(g, 'ANALOG', 250, 136, 6.5, 'right', .45); silk(g, 'DIGITAL', 262, 136, 6.5, 'left', .45);
      // Yollar
      for (let i = 0; i < 2; i++) cuT(g, SND_TH, [[400, 204 + i * 8], [380, 230 + i * 8], [210, 230 + i * 8], [150, 150 + i * 26]], 2);
      for (let i = 0; i < 3; i++) cuT(g, SND_TH, [[362, 172 + i * 12], [392, 172 + i * 12]], 1.8);
      for (let i = 0; i < 3; i++) cuT(g, SND_TH, [[436, 196 + i * 8], [462, 196 + i * 8], [462, 250], [470 + i * 10, 266]], 1.8);
      for (const [x, y] of [[380, 150], [462, 250], [240, 150], [500, 160]]) via(g, x, y);
      hole(g, 540, 136, 5);
      fingersRow(g, 434, 276, 74, 16, 9, [[468, 476]]);
      // Ses kondansatörleri (altın kılıf)
      for (const [x, y] of [[180, 160], [216, 160], [180, 196], [216, 196]]) ecap(g, x, y, 13, '#6a4a12', 'rgba(255,220,140,.8)');
      // Op-amp çifti
      soic(g, 190, 255, 24, 14, 4, [['OPA', 5.5, .6]]);
      soic(g, 220, 255, 24, 14, 4, [['OPA', 5.5, .6]]);
      // Açık EMI kafesi içinde DSP
      fence(g, 268, 144, 92, 84);
      qfp(g, 312, 186, 46, 10, [['H404', 8, .8], ['DSP', 6, .55]], 4);
      crystal(g, 330, 216, 22, 9);
      // DAC
      qfp(g, 420, 200, 32, 7, [['DAC', 6, .7]], 3.5);
      silk(g, 'U3', 402, 172, 7, 'left', .6);
      passives(g, [[370, 230], [384, 230], [500, 200], [500, 212], [520, 236], [290, 240], [304, 240]]);
      // Braket ve renkli jaklar
      bracketV(g, 86, 96, 18, 206);
      for (const [col, y] of SND_JACKS) {
        shadowed(g, 4, 2, .7, () => { g.fillStyle = '#111'; g.fillRect(104, y - 11, 48, 22); });
        const jg = g.createLinearGradient(0, y - 11, 0, y + 11);
        jg.addColorStop(0, '#2c3034'); jg.addColorStop(1, '#0e1012');
        g.fillStyle = jg; g.fillRect(104, y - 11, 48, 22);
        g.fillStyle = col; g.fillRect(104, y - 11, 8, 22);
        g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(104, y - 11, 8, 2);
        g.fillStyle = '#050607'; circ(g, 108, y, 4.2); g.fill();
      }
      ledPad(g, 530, 146);
    },
  };
  SOUND.live = flowLive(SOUND);

  // ------------------ BIOS / CMOS (anakart bölgesi yakın görünüm) ------------------
  const BIOS_TH = PCB_THEMES.olive;
  const BIOS = {
    tag: 'UEFI-ROM',
    flows: [
      ...[0, 1, 2].map(i => ({ pts:[[204, 204 + i * 8], [250, 204 + i * 8], [262, 276 + i * 6], [600, 276 + i * 6]], s:0, v:.4, r:4.6 })),
      { pts:[[372, 212], [398, 212], [398, 160], [420, 160]], s:1, v:.5, r:4 },
      { pts:[[372, 222], [410, 222], [410, 250], [440, 250]], s:1, v:.5, r:4 },
      ...[0, 1, 2].map(i => ({ pts:[[490, 182 + i * 10], [530, 182 + i * 10], [600, 182 + i * 10]], s:2, v:.6, r:4.4 })),
    ],
    fx: [
      { s:0, glow:[180, 212, 52], corrupt:[160, 196, 42, 28], count:5 },
      { s:1, glow:[330, 216, 66] },
      { s:2, glow:[464, 196, 48], frame:[440, 172, 48, 48] },
    ],
    shine: [[288, 174, 84, 84]],
    leds: [{ x:120, y:150, s:0 }, { x:120, y:166, all:true }],
    spots: [
      { name:'BIOS Flaş Yongası', desc:'Önyükleme zincirinin ilk halkası. Virüs açılış kodunu yeniden yazıyor.', rect:[150, 186, 62, 52], anchor:[180, 212] },
      { name:'CMOS Pili / RTC', desc:'Ayarları ve saati canlı tutan pil. Belleği bozulursa sistem kimliğini unutur.', rect:[284, 170, 92, 92], anchor:[330, 216] },
      { name:'TPM Güvenlik Yongası', desc:'Güvenli önyüklemenin anahtar kasası. Son kilit: açılırsa her şey açık.', rect:[436, 168, 56, 56], anchor:[464, 196] },
      { name:'Super I/O Denetleyicisi', desc:'Fanları ve eski portları yöneten yonga. İleride yeni bölümler eklenecek.', rect:[514, 222, 70, 52], anchor:[548, 248], pinH:56, future:true },
      { name:'CMOS Sıfırlama Köprüsü', desc:'Ayarları fabrika durumuna döndüren köprü. İleride yeni bölümler eklenecek.', rect:[218, 248, 40, 28], anchor:[238, 262], pinH:52, future:true },
    ],
    base(g) {
      inspectMat(g, 'INSPECT · UEFI-ROM · MB-01 BÖLGE C');
      pcbPlate(g, 40, 112, 560, 208, 6, BIOS_TH);
      // Yollar
      for (let i = 0; i < 3; i++) cuT(g, BIOS_TH, [[204, 204 + i * 8], [250, 204 + i * 8], [262, 276 + i * 6], [600, 276 + i * 6]], 2);
      cuT(g, BIOS_TH, [[372, 212], [398, 212], [398, 160], [420, 160]], 1.8);
      cuT(g, BIOS_TH, [[372, 222], [410, 222], [410, 250], [440, 250]], 1.8);
      for (let i = 0; i < 3; i++) cuT(g, BIOS_TH, [[490, 182 + i * 10], [530, 182 + i * 10], [600, 182 + i * 10]], 1.8);
      for (const [x, y] of [[262, 276], [398, 160], [410, 250], [530, 182], [140, 290]]) via(g, x, y);
      silk(g, '→ PCH', 596, 300, 7, 'right', .5);
      // SPI flaş: DIP soketinde
      shadowed(g, 5, 2.5, .7, () => { g.fillStyle = '#c9b48a'; g.fillRect(150, 186, 62, 52); });
      const sk = g.createLinearGradient(0, 186, 0, 238);
      sk.addColorStop(0, '#efe1bd'); sk.addColorStop(1, '#b49e72');
      g.fillStyle = sk; g.fillRect(150, 186, 62, 52);
      g.fillStyle = '#6f5f3c'; g.fillRect(170, 194, 22, 36);
      soic(g, 158, 200, 46, 24, 4, [['W25Q256', 6.5, .75], ['UEFI', 5.5, .5]]);
      silk(g, 'BIOS1', 150, 178, 7.5, 'left', .7);
      // CMOS pili (CR2032) ve tutucu
      shadowed(g, 7, 3.5, .7, () => { g.fillStyle = '#16181a'; circ(g, 330, 216, 50); g.fill(); });
      g.fillStyle = '#1b1d20'; circ(g, 330, 216, 50); g.fill();
      const bt = g.createRadialGradient(312, 198, 4, 330, 216, 44);
      bt.addColorStop(0, '#ffffff'); bt.addColorStop(.4, '#c9d0d4'); bt.addColorStop(1, '#6d777c');
      g.fillStyle = bt; circ(g, 330, 216, 42); g.fill();
      g.strokeStyle = 'rgba(60,66,70,.6)'; g.lineWidth = 1; circ(g, 330, 216, 36); g.stroke();
      g.fillStyle = '#3a4246'; g.font = `800 12px ${UIF}`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('+', 330, 196); g.font = `800 10px ${UIF}`; g.fillText('CR2032', 330, 216); g.font = `700 7px ${UIF}`; g.fillText('3V · LITHIUM', 330, 230);
      g.fillStyle = metal(g, 300, 160, 360, 172, '#eef2f3', '#8a9396'); g.fillRect(316, 160, 28, 12);
      silk(g, 'BAT1', 284, 164, 7.5, 'left', .7);
      crystal(g, 410, 150, 20, 9); silk(g, '32.768k', 420, 140, 6, 'center', .5);
      // TPM
      qfp(g, 464, 196, 40, 8, [['TPM', 7, .8], ['2.0', 5.5, .55]], 4);
      silk(g, 'U9', 440, 166, 7, 'left', .6);
      // Super I/O
      qfp(g, 548, 248, 38, 9, [['SIO', 7, .75]], 4);
      // CMOS sıfırlama köprüsü (2 pinli başlık + sarı kapak)
      shadowed(g, 3, 1.5, .7, () => { g.fillStyle = '#111'; g.fillRect(226, 254, 24, 14); });
      g.fillStyle = '#e8c23a'; g.beginPath(); g.roundRect(226, 254, 24, 14, 2); g.fill();
      g.fillStyle = 'rgba(255,255,255,.4)'; g.fillRect(228, 255.5, 20, 2);
      silk(g, 'CLR_CMOS', 238, 280, 6.5, 'center', .55);
      // Ön panel pin başlığı
      for (let i = 0; i < 9; i++) for (let j = 0; j < 2; j++) {
        g.fillStyle = '#0b0c0e'; g.fillRect(70 + i * 9, 284 + j * 9, 7, 7);
        g.fillStyle = metal(g, 0, 286 + j * 9, 0, 289 + j * 9, '#fff1c4', '#a8741c'); g.fillRect(72 + i * 9, 286 + j * 9, 3, 3);
      }
      silk(g, 'F_PANEL', 110, 308, 6.5, 'center', .5);
      passives(g, [[226, 190], [226, 230], [390, 196], [390, 236], [500, 160], [500, 228], [120, 230], [140, 230]]);
      ledPad(g, 120, 150); ledPad(g, 120, 166);
      silk(g, 'BIOS_LED', 136, 158, 6, 'left', .5);
    },
  };
  BIOS.live = flowLive(BIOS);

  // =====================================================================
  //  MB-02 SUNUCU KARTI PARÇALARI
  // =====================================================================

  // ------------------ GÜÇ KAYNAĞI (üst kapağı sökülmüş ATX PSU) ------------------
  const PSU_TH = { top:'#5b4629', mid:'#47351d', bot:'#2c2011', edge:'#120c05', sheen:'rgba(255,230,190,.10)', hatch:'rgba(240,210,160,.04)', hi:'rgba(255,235,200,.18)', cu:'#8d7044', cuHi:'rgba(255,230,180,.3)' };
  const PSU_OUT = [146, 170, 256, 280];
  const PSU = {
    tag: 'PSU-850W',
    flows: [
      { pts:[[50, 196], [96, 196], [118, 170], [150, 170]], s:0, v:.45, r:5.5 },
      { pts:[[50, 210], [120, 210], [150, 262], [182, 262], [184, 206]], s:0, v:.4, r:5 },
      ...[0, 1, 2, 3].map(i => ({ pts:[[218, 154 + i * 18], [266, 154 + i * 18]], s:1, v:.7, r:4.8 })),
      ...PSU_OUT.map(y => ({ pts:[[352, y], [462, y]], s:2, v:.6, r:4.8 })),
    ],
    fx: [
      { s:0, glow:[184, 170, 52] },
      { s:1, glow:[310, 190, 60], frame:[262, 134, 96, 112] },
      { s:2, corrupt:[462, 112, 30, 186], count:8, glow:[477, 206, 50] },
    ],
    leds: [{ x:49, y:292, s:0 }, { x:480, y:97, all:true }],
    spots: [
      { name:'AC Giriş · Bulk Kondansatör', desc:'Şebeke gerilimi burada içeri girip büyük kondansatörde depolanıyor. Virüs ana hattı zehirliyor.', rect:[60, 112, 166, 180], anchor:[184, 172] },
      { name:'Ana Trafo', desc:'Yüksek gerilimi düşüren ve regüle eden kalp. Bozuk voltaj tüm sisteme yayılır.', rect:[262, 134, 96, 112], anchor:[310, 190], pinH:130 },
      { name:'Modüler Çıkışlar (12V)', desc:'Yüksek akımın kablolara aktığı çıkış rayları. Buradan sonrası tüm kart.', rect:[458, 108, 38, 196], anchor:[477, 206] },
      { name:'Soğutma Fanı', desc:'Sökülmüş 135 mm fan kapağı. İleride bu bileşene yeni bölümler eklenecek.', rect:[514, 148, 116, 116], anchor:[572, 206], pinH:70, future:true },
      { name:'Koruma Devresi (OVP/OCP)', desc:'Aşırı gerilim ve akım koruma yongası. İleride yeni bölümler eklenecek.', rect:[312, 256, 40, 26], anchor:[331, 269], pinH:26, future:true },
    ],
    base(g) {
      inspectMat(g, 'INSPECT · PSU-850W · 80+ GOLD');
      // Sökülmüş fan kapağı (masada)
      g.save(); g.translate(572, 206);
      shadowed(g, 10, 5, .7, () => { g.fillStyle = '#3a4044'; circ(g, 0, 0, 58); g.fill(); });
      g.fillStyle = metal(g, -58, -58, 58, 58, '#c9d0d4', '#59626a'); circ(g, 0, 0, 58); g.fill();
      g.fillStyle = '#0d1012'; circ(g, 0, 0, 52); g.fill();
      for (let i = 0; i < 9; i++) {
        g.save(); g.rotate(i * TAU / 9);
        const bg = g.createLinearGradient(0, -48, 18, -14);
        bg.addColorStop(0, '#3a4148'); bg.addColorStop(1, '#1b1f23');
        g.fillStyle = bg;
        g.beginPath(); g.moveTo(8, -12); g.quadraticCurveTo(26, -30, 12, -50); g.quadraticCurveTo(-2, -36, -4, -14); g.closePath(); g.fill();
        g.restore();
      }
      g.fillStyle = metal(g, -16, -16, 16, 16, '#2b3136', '#101315'); circ(g, 0, 0, 15); g.fill();
      silk(g, 'H404', 0, 1, 7, 'center', .55);
      g.strokeStyle = 'rgba(210,218,222,.55)'; g.lineWidth = 1.4;
      for (const r of [22, 36, 50]) { g.beginPath(); g.arc(0, 0, r, 0, TAU); g.stroke(); }
      for (let i = 0; i < 4; i++) { g.save(); g.rotate(i * Math.PI / 2 + .4); g.beginPath(); g.moveTo(0, 16); g.lineTo(0, 52); g.stroke(); g.restore(); }
      g.restore();
      // Çelik kasa
      g.save(); g.filter = `blur(${14 * R}px)`; g.fillStyle = 'rgba(0,0,0,.6)';
      g.beginPath(); g.roundRect(40, 102, 470, 228, 10); g.fill(); g.restore();
      const cg = g.createLinearGradient(0, 92, 0, 318);
      cg.addColorStop(0, '#a3acb1'); cg.addColorStop(.5, '#6c757a'); cg.addColorStop(1, '#40484c');
      g.fillStyle = cg; g.beginPath(); g.roundRect(44, 92, 456, 226, 8); g.fill();
      brushed(g, 44, 92, 456, 226, false, 55, .05);
      g.strokeStyle = '#22282b'; g.lineWidth = 1.2; g.beginPath(); g.roundRect(44, 92, 456, 226, 8); g.stroke();
      g.fillStyle = '#16191b'; g.beginPath(); g.roundRect(54, 102, 436, 206, 5); g.fill();
      pcbPlate(g, 58, 106, 400, 198, 4, PSU_TH);
      // Bakır yollar (kalın güç hatları)
      cuT(g, PSU_TH, [[58, 196], [96, 196], [118, 170], [150, 170]], 4);
      cuT(g, PSU_TH, [[58, 210], [120, 210], [150, 262], [182, 262]], 4);
      for (let i = 0; i < 4; i++) cuT(g, PSU_TH, [[218, 154 + i * 18], [266, 154 + i * 18]], 3.4);
      for (const y of PSU_OUT) cuT(g, PSU_TH, [[352, y], [458, y]], 4.4);
      for (const [x, y] of [[100, 230], [226, 284], [356, 210], [452, 214]]) via(g, x, y, 3);
      // Sigorta
      g.fillStyle = 'rgba(220,235,240,.55)'; g.beginPath(); g.roundRect(78, 116, 32, 10, 5); g.fill();
      g.fillStyle = metal(g, 78, 116, 86, 126, '#f2f5f6', '#7f898d'); g.fillRect(78, 116, 7, 10); g.fillRect(103, 116, 7, 10);
      g.strokeStyle = 'rgba(80,80,80,.7)'; g.lineWidth = .7; g.beginPath(); g.moveTo(85, 121); g.lineTo(103, 121); g.stroke();
      silk(g, 'F1 T10A', 94, 136, 6, 'center', .55);
      // EMI toroid bobini
      shadowed(g, 5, 3, .7, () => { g.fillStyle = '#20262a'; circ(g, 118, 160, 19); g.fill(); });
      g.fillStyle = '#2a3036'; circ(g, 118, 160, 19); g.fill();
      g.strokeStyle = '#c47a3a'; g.lineWidth = 1.8;
      for (let i = 0; i < 26; i++) {
        const a = i / 26 * TAU;
        g.beginPath(); g.moveTo(118 + Math.cos(a) * 8, 160 + Math.sin(a) * 8); g.lineTo(118 + Math.cos(a) * 19, 160 + Math.sin(a) * 19); g.stroke();
      }
      g.fillStyle = '#0d1012'; circ(g, 118, 160, 7); g.fill();
      silk(g, 'L1 EMI', 118, 188, 6, 'center', .55);
      // X kondansatörleri
      for (const x of [72, 104]) {
        shadowed(g, 3, 2, .6, () => { g.fillStyle = '#c9a12a'; g.fillRect(x, 246, 26, 16); });
        const xg = g.createLinearGradient(0, 246, 0, 262); xg.addColorStop(0, '#ffe07a'); xg.addColorStop(1, '#b38a1c');
        g.fillStyle = xg; g.fillRect(x, 246, 26, 16);
        g.fillStyle = 'rgba(60,40,0,.75)'; g.font = `800 6.5px ${UIF}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('X2', x + 13, 254.5);
      }
      // Köprü doğrultucu
      shadowed(g, 4, 2, .7, () => { g.fillStyle = '#111'; g.fillRect(140, 248, 38, 26); });
      chipBody(g, 140, 248, 38, 26, 2);
      silk(g, '~ + − ~', 159, 261, 6.5, 'center', .7);
      g.fillStyle = metal(g, 140, 276, 178, 284, '#d9dee0', '#6f797d'); g.fillRect(140, 276, 38, 8);
      // Bulk kondansatör + PFC bobini
      ecap(g, 184, 170, 34, '#20242a', 'rgba(255,255,255,.6)');
      silk(g, '420V 470µF', 184, 216, 6.5, 'center', .6);
      choke(g, 188, 246, 32, 'PFC');
      // Birincil soğutucu
      const fins = (x, w) => {
        shadowed(g, 6, 3, .7, () => { g.fillStyle = '#7d878b'; g.fillRect(x, 108, w, 192); });
        const hg = g.createLinearGradient(x, 0, x + w, 0);
        hg.addColorStop(0, '#eef2f3'); hg.addColorStop(.5, '#a3acb1'); hg.addColorStop(1, '#5d676c');
        g.fillStyle = hg; g.fillRect(x, 108, w, 192);
        g.fillStyle = 'rgba(30,36,40,.35)'; for (let y = 114; y < 296; y += 7) g.fillRect(x, y, w, 1.6);
        g.strokeStyle = '#2b3236'; g.lineWidth = 1; g.strokeRect(x, 108, w, 192);
      };
      fins(230, 18); fins(364, 16);
      // Ana trafo (sarı bant + ferit çekirdek)
      shadowed(g, 8, 4, .75, () => { g.fillStyle = '#2a2f33'; g.fillRect(264, 136, 92, 110); });
      const fg = g.createLinearGradient(0, 136, 0, 246);
      fg.addColorStop(0, '#4a5258'); fg.addColorStop(1, '#1e2226');
      g.fillStyle = fg; g.fillRect(264, 136, 14, 110); g.fillRect(342, 136, 14, 110);
      const tg = g.createLinearGradient(0, 144, 0, 238);
      tg.addColorStop(0, '#ffe58a'); tg.addColorStop(.5, '#e8b93a'); tg.addColorStop(1, '#a37a18');
      g.fillStyle = tg; g.fillRect(278, 144, 64, 94);
      g.strokeStyle = 'rgba(120,80,10,.35)'; g.lineWidth = 1;
      for (let y = 150; y < 236; y += 6) { g.beginPath(); g.moveTo(278, y); g.lineTo(342, y); g.stroke(); }
      g.fillStyle = '#c47a3a'; for (let i = 0; i < 5; i++) g.fillRect(284 + i * 12, 238, 6, 6);
      g.fillStyle = 'rgba(60,40,0,.8)'; g.font = `800 8px ${UIF}`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('T1 · ERL35', 310, 186); g.font = `700 6px ${UIF}`; g.fillText('MAIN XFMR', 310, 198);
      // Bekleme trafosu
      g.fillStyle = '#1e2226'; g.fillRect(272, 256, 34, 28);
      g.fillStyle = tg; g.fillRect(278, 258, 22, 24);
      silk(g, 'T2', 289, 292, 6, 'center', .55);
      // Koruma yongası
      soic(g, 316, 262, 30, 14, 4, [['OVP', 5.5, .65]]);
      // Çıkış polimer kondansatörleri + DC-DC kartı
      for (const x of [400, 422, 444]) { ecap(g, x, 124, 9, '#3a3f46', 'rgba(180,200,255,.6)'); ecap(g, x, 294, 8, '#3a3f46', 'rgba(180,200,255,.6)'); }
      pcbPlate(g, 392, 184, 58, 52, 3, PCB_THEMES.green);
      choke(g, 397, 190, 20, 'R47'); choke(g, 423, 190, 20, 'R47');
      soic(g, 400, 220, 40, 9, 5);
      silk(g, 'DC-DC', 421, 182, 6, 'center', .0);
      // Modüler çıkış paneli
      g.fillStyle = '#0e1012'; g.fillRect(460, 110, 34, 192);
      const block = (y, rows) => {
        g.fillStyle = '#1b1d20'; g.fillRect(464, y, 26, rows * 6.5 + 4);
        for (let r = 0; r < rows; r++) for (let c = 0; c < 2; c++) {
          g.fillStyle = '#050607'; g.fillRect(467 + c * 11, y + 2.5 + r * 6.5, 9, 5);
          g.fillStyle = '#c9a35a'; g.fillRect(470 + c * 11, y + 4 + r * 6.5, 3, 2);
        }
      };
      block(114, 12); block(198, 4); block(234, 4); block(270, 4);
      silk(g, 'ATX', 477, 106, 6, 'center', .0);
      passives(g, [[200, 124], [212, 296], [330, 122], [390, 156], [390, 164], [440, 258], [376, 296]]);
      ledPad(g, 49, 292);
      // Giriş soketi ve anahtar (kasanın sol duvarında)
      g.fillStyle = '#0b0d0e'; g.beginPath(); g.roundRect(46, 170, 24, 58, 3); g.fill();
      g.fillStyle = '#1e2226'; g.beginPath(); g.roundRect(49, 176, 18, 46, 2); g.fill();
      g.fillStyle = metal(g, 52, 180, 64, 220, '#f6f8f9', '#7f898d');
      g.fillRect(52, 184, 4, 10); g.fillRect(60, 184, 4, 10); g.fillRect(56, 204, 4, 10);
      g.fillStyle = '#0b0d0e'; g.fillRect(46, 238, 18, 26);
      g.fillStyle = '#2a2f33'; g.fillRect(49, 241, 12, 10); g.fillStyle = '#e04040'; g.fillRect(49, 252, 12, 9);
    },
  };
  PSU.live = flowLive(PSU);

  // ------------------ AĞ GEÇİDİ (1U, 10G ağ geçidi kartı) ------------------
  const GW_TH = PCB_THEMES.navy;
  const GW_PY = [133, 172, 208, 244, 283];
  const GW_DDR = [[410, 130, 30, 22], [452, 130, 30, 22], [410, 262, 30, 22], [452, 262, 30, 22]];
  const ROUTER = {
    tag: 'GW-10G',
    flows: [
      ...GW_PY.map((y, i) => ({ pts:[[100, y], [226, y], [262, 186 + i * 9]], s:0, v:.5, r:4.6 })),
      ...[0, 1, 2].map(k => ({ pts:[[346, 190 + k * 12], [404, 190 + k * 12]], s:1, v:1, r:4.2 })),
      ...GW_DDR.map(([x, y, w, h]) => ({ pts:[[448, 204], [x + w / 2, y + h / 2]], s:2, v:.9, r:3.8 })),
      { pts:[[476, 184], [528, 152]], s:2, v:.6, r:3.8, noVirus:true },
    ],
    fx: [
      { s:0, glow:[140, 208, 70] },
      { s:1, glow:[304, 204, 56], frame:[262, 162, 84, 84] },
      { s:2, glow:[448, 204, 50], corrupt:[420, 176, 56, 56], count:6 },
    ],
    shine: [[272, 172, 64, 64]],
    leds: [...GW_PY.map(y => ({ x:83, y, s:0 })), { x:560, y:226, all:true }],
    spots: [
      { name:'Beş Port (WAN · SFP+ · LAN)', desc:'Beş giriş tek bir kapıya akıyor. Virüs her porttan aynı anda saldırıyor.', rect:[70, 112, 112, 194], anchor:[140, 208] },
      { name:'Anahtarlama ASIC’i', desc:'Trafiği hatlara dağıtan yük dengeleyici yonga. Dengesi bozulursa tüm hatlar tıkanır.', rect:[262, 162, 84, 84], anchor:[304, 204], pinH:128 },
      { name:'Güvenlik SoC · Kalkan', desc:'Dış ağa karşı son kalkan. Düşerse sunucu tamamen açıkta kalır.', rect:[404, 122, 84, 170], anchor:[448, 204] },
      { name:'Yönetim Denetleyicisi (BMC)', desc:'Uzaktan yönetim yongası. İleride bu bileşene yeni bölümler eklenecek.', rect:[526, 134, 30, 30], anchor:[541, 149], pinH:46, future:true },
      { name:'Güç Girişi', desc:'Kartın 12V besleme konnektörü. İleride yeni bölümler eklenecek.', rect:[526, 256, 44, 28], anchor:[548, 270], pinH:36, future:true },
    ],
    base(g) {
      inspectMat(g, 'INSPECT · GW-10G · 1U RACK');
      g.save(); g.filter = `blur(${12 * R}px)`; g.fillStyle = 'rgba(0,0,0,.55)';
      g.beginPath(); g.roundRect(80, 118, 516, 196, 10); g.fill(); g.restore();
      pcbPlate(g, 96, 108, 490, 192, 6, GW_TH);
      GW_PY.forEach((y, i) => cuT(g, GW_TH, [[180, y], [226, y], [262, 186 + i * 9]], 2.2));
      for (let k = 0; k < 3; k++) cuT(g, GW_TH, [[346, 190 + k * 12], [404, 190 + k * 12]], 2);
      for (const [x, y, w, h] of GW_DDR) cuT(g, GW_TH, [[448, 204], [x + w / 2, y + h / 2]], 1.6);
      cuT(g, GW_TH, [[476, 184], [528, 152]], 1.6);
      cuT(g, GW_TH, [[548, 258], [548, 236], [500, 236]], 3.4);
      for (const [x, y] of [[240, 150], [240, 262], [380, 160], [380, 250], [500, 236], [512, 190]]) via(g, x, y);
      hole(g, 572, 122, 5); hole(g, 572, 286, 5);
      // PHY yongaları
      qfp(g, 208, 133, 18, 4, [['PHY', 5, .6]], 3);
      qfp(g, 208, 283, 18, 4, [['PHY', 5, .6]], 3);
      // Anahtarlama ASIC (kapaklı BGA)
      shadowed(g, 6, 3, .75, () => { g.fillStyle = '#1b4a2e'; g.fillRect(262, 162, 84, 84); });
      const sub = g.createLinearGradient(0, 162, 0, 246);
      sub.addColorStop(0, '#2a7a4c'); sub.addColorStop(1, '#155233');
      g.fillStyle = sub; g.fillRect(262, 162, 84, 84);
      passives(g, [[266, 166, 6, 3.5], [336, 166, 6, 3.5], [266, 238, 6, 3.5], [336, 238, 6, 3.5]]);
      shadowed(g, 3, 1.5, .6, () => { g.fillStyle = '#9aa3a8'; g.beginPath(); g.roundRect(272, 172, 64, 64, 4); g.fill(); });
      const lid = g.createLinearGradient(272, 172, 336, 236);
      lid.addColorStop(0, '#f2f5f6'); lid.addColorStop(.5, '#b4bcc0'); lid.addColorStop(1, '#7f898d');
      g.fillStyle = lid; g.beginPath(); g.roundRect(272, 172, 64, 64, 4); g.fill();
      brushed(g, 272, 172, 64, 64, false, 31, .05);
      g.fillStyle = '#3a4246'; g.font = `800 10px ${UIF}`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('H404', 304, 198); g.font = `700 6.5px ${UIF}`; g.fillText('SW-ASIC', 304, 210); g.fillText('10GbE ×5', 304, 220);
      // Güvenlik SoC + DDR4
      bga(g, 420, 176, 56, 56, [['H404', 8, .8], ['SEC-SoC', 6, .55]], 3);
      for (const [x, y, w, h] of GW_DDR) { bga(g, x, y, w, h, [], 2); silk(g, 'D4', x + w / 2, y + h / 2 + 1, 6, 'center', .55); }
      // BMC + kristal
      qfp(g, 541, 149, 22, 5, [['BMC', 5.5, .7]], 3);
      crystal(g, 516, 172, 18, 8);
      // Güç girişi
      shadowed(g, 4, 2, .7, () => { g.fillStyle = '#111'; g.fillRect(528, 258, 40, 24); });
      g.fillStyle = '#e8e2d0'; g.fillRect(528, 258, 40, 24);
      for (let i = 0; i < 4; i++) { g.fillStyle = '#3a3428'; g.fillRect(532 + i * 9, 263, 6, 14); g.fillStyle = '#c9a35a'; g.fillRect(534 + i * 9, 268, 2, 4); }
      silk(g, '12V IN', 548, 292, 6, 'center', .55);
      // Fan başlığı
      g.fillStyle = '#e8e2d0'; g.fillRect(552, 196, 22, 9);
      for (let i = 0; i < 3; i++) { g.fillStyle = '#c9a35a'; g.fillRect(555 + i * 6.5, 199, 2.5, 3); }
      silk(g, 'FAN1', 563, 214, 6, 'center', .5);
      passives(g, [[230, 196], [230, 216], [370, 150], [370, 260], [500, 160], [500, 280], [390, 214]]);
      ledPad(g, 560, 226);
      // Ön panel ve portlar
      shadowed(g, 8, 4, .7, () => { g.fillStyle = '#2a2f33'; g.fillRect(68, 96, 28, 216); });
      const fp = g.createLinearGradient(68, 0, 96, 0);
      fp.addColorStop(0, '#3e454a'); fp.addColorStop(.5, '#2a3034'); fp.addColorStop(1, '#1b1f22');
      g.fillStyle = fp; g.fillRect(68, 96, 28, 216);
      g.strokeStyle = '#0d1012'; g.lineWidth = 1; g.strokeRect(68, 96, 28, 216);
      const rj = y => {
        shadowed(g, 5, 2.5, .7, () => { g.fillStyle = '#7d878b'; g.fillRect(96, y - 17, 66, 34); });
        g.fillStyle = metal(g, 0, y - 17, 0, y + 17, '#eef2f3', '#7f898d'); g.fillRect(96, y - 17, 66, 34);
        brushed(g, 96, y - 17, 66, 34, true, y, .05);
        g.fillStyle = '#0a0d0f'; g.fillRect(96, y - 11, 22, 22);
        g.fillStyle = '#f2c864'; for (let i = 0; i < 6; i++) g.fillRect(108, y - 9 + i * 3.4, 8, 1.2);
        g.strokeStyle = '#2b3236'; g.lineWidth = 1; g.strokeRect(96, y - 17, 66, 34);
      };
      const sfp = y => {
        shadowed(g, 5, 2.5, .7, () => { g.fillStyle = '#7d878b'; g.fillRect(96, y - 14, 86, 28); });
        const sg = g.createLinearGradient(0, y - 14, 0, y + 14);
        sg.addColorStop(0, '#f6f8f9'); sg.addColorStop(.5, '#b4bcc0'); sg.addColorStop(1, '#7a8488');
        g.fillStyle = sg; g.fillRect(96, y - 14, 86, 28);
        g.fillStyle = 'rgba(40,46,50,.55)';
        for (let i = 0; i < 6; i++) g.fillRect(124 + i * 9, y - 9, 5, 18);
        g.fillStyle = '#0a0d0f'; g.fillRect(96, y - 8, 14, 16);
        g.strokeStyle = '#2b3236'; g.lineWidth = 1; g.strokeRect(96, y - 14, 86, 28);
      };
      rj(GW_PY[0]); sfp(GW_PY[1]); sfp(GW_PY[2]); sfp(GW_PY[3]); rj(GW_PY[4]);
      ['WAN', 'SFP1', 'SFP2', 'SFP3', 'LAN'].forEach((t, i) => silk(g, t, 82, GW_PY[i] + 11, 5.5, 'center', .6));
    },
  };
  ROUTER.live = flowLive(ROUTER);

  // ------------------ YEDEKLEME DİZİSİ (4 diskli NAS + RAID denetleyici) ------------------
  const RAID_DX = [46, 120, 194];
  function hdd(g, x, y, w, h, n) {
    shadowed(g, 8, 4, .7, () => { g.fillStyle = '#555c60'; g.beginPath(); g.roundRect(x, y, w, h, 4); g.fill(); });
    const lg = g.createLinearGradient(x, y, x + w, y + h);
    lg.addColorStop(0, '#e6eaec'); lg.addColorStop(.5, '#a9b1b5'); lg.addColorStop(1, '#727c80');
    g.fillStyle = lg; g.beginPath(); g.roundRect(x, y, w, h, 4); g.fill();
    brushed(g, x, y, w, h, true, x + 3, .06);
    g.strokeStyle = 'rgba(60,66,70,.45)'; g.lineWidth = 1; circ(g, x + w / 2, y + h * .64, w * .34); g.stroke();
    g.fillStyle = 'rgba(236,240,226,.92)'; g.fillRect(x + 6, y + 14, w - 12, 50);
    g.fillStyle = '#1b1d20'; g.font = `800 9px ${UIF}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('H404', x + w / 2, y + 24); g.font = `700 6px ${UIF}`; g.fillText('NAS · 8TB', x + w / 2, y + 34);
    for (let i = 0; i < 18; i++) g.fillRect(x + 12 + i * 2.4, y + 42, i % 3 ? 1 : 1.8, 12);
    g.font = `800 7px ${UIF}`; g.fillText(`DISK ${n}`, x + w / 2, y + 60);
    g.fillStyle = '#2a2f33'; for (const [sx, sy] of [[x + 5, y + 5], [x + w - 5, y + 5], [x + 5, y + h - 12], [x + w - 5, y + h - 12]]) { circ(g, sx, sy, 2.2); g.fill(); }
    g.fillStyle = '#121416'; g.fillRect(x + 4, y + h - 6, w - 8, 6);
    g.strokeStyle = '#3a4246'; g.lineWidth = 1; g.beginPath(); g.roundRect(x, y, w, h, 4); g.stroke();
  }
  function hddOpen(g, x, y, w, h) {
    shadowed(g, 8, 4, .7, () => { g.fillStyle = '#2a2f33'; g.beginPath(); g.roundRect(x, y, w, h, 4); g.fill(); });
    const bg = g.createLinearGradient(x, y, x + w, y + h);
    bg.addColorStop(0, '#4a5258'); bg.addColorStop(1, '#22272b');
    g.fillStyle = bg; g.beginPath(); g.roundRect(x, y, w, h, 4); g.fill();
    g.fillStyle = '#16191b'; g.beginPath(); g.roundRect(x + 4, y + 4, w - 8, h - 10, 3); g.fill();
    const cx = x + w / 2, cy = y + 56;
    // Plaka (ayna yüzey)
    const pg = g.createRadialGradient(cx - 10, cy - 12, 2, cx, cy, 31);
    pg.addColorStop(0, '#ffffff'); pg.addColorStop(.35, '#c8d0d6'); pg.addColorStop(.7, '#8c969d'); pg.addColorStop(1, '#5a646b');
    g.fillStyle = pg; circ(g, cx, cy, 31); g.fill();
    g.strokeStyle = 'rgba(255,255,255,.25)'; g.lineWidth = .6;
    for (const r of [14, 20, 26]) { circ(g, cx, cy, r); g.stroke(); }
    g.fillStyle = metal(g, cx - 8, cy - 8, cx + 8, cy + 8, '#f6f8f9', '#6f797d'); circ(g, cx, cy, 8); g.fill();
    g.fillStyle = '#3a4246'; for (let i = 0; i < 6; i++) { const a = i * TAU / 6; circ(g, cx + Math.cos(a) * 5, cy + Math.sin(a) * 5, .9); g.fill(); }
    // Okuma kolu
    const px = x + w - 14, py = y + h - 34;
    g.fillStyle = '#1b1f22'; g.beginPath(); g.moveTo(px - 16, py + 18); g.lineTo(px + 10, py + 18); g.lineTo(px + 6, py - 4); g.lineTo(px - 12, py - 4); g.closePath(); g.fill();
    g.save(); g.translate(px, py); g.rotate(-2.15);
    shadowed(g, 3, 2, .6, () => {
      g.fillStyle = metal(g, 0, -4, 0, 4, '#eef2f3', '#7f898d');
      g.beginPath(); g.moveTo(0, -5); g.lineTo(58, -1.6); g.lineTo(58, 1.6); g.lineTo(0, 5); g.closePath(); g.fill();
    });
    g.fillStyle = '#c9a35a'; g.fillRect(56, -2, 5, 4);
    g.restore();
    g.fillStyle = metal(g, px - 6, py - 6, px + 6, py + 6, '#f6f8f9', '#6f797d'); circ(g, px, py, 6); g.fill();
    g.fillStyle = '#121416'; g.fillRect(x + 4, y + h - 6, w - 8, 6);
    silk(g, 'DISK P', cx, y + h - 14, 6.5, 'center', .7);
  }
  const RAID = {
    tag: 'NAS-RAID',
    flows: [
      ...RAID_DX.map((x, i) => ({ pts:[[x + 34, 238], [x + 34, 262 + i * 6], [352, 262 + i * 6], [378, 240], [404, 138]], s:0, v:.38, r:4.6 })),
      { pts:[[302, 238], [302, 284], [370, 284], [398, 252], [428, 182], [460, 138]], s:1, v:.42, r:4.6 },
      { pts:[[470, 226], [470, 282]], s:2, v:.8, r:4.4 },
      { pts:[[499, 186], [520, 152]], s:2, v:.9, r:3.8 },
      { pts:[[499, 200], [520, 184]], s:2, v:.9, r:3.8 },
    ],
    fx: [
      { s:0, corrupt:[52, 112, 204, 52], count:9 },
      { s:1, glow:[302, 152, 46] },
      { s:2, glow:[470, 196, 50], frame:[441, 167, 58, 58] },
    ],
    leds: [...RAID_DX.map(x => ({ x:x + 34, y:240, s:0 })), { x:302, y:240, s:1 }, { x:592, y:132, all:true }],
    spots: [
      { name:'Disk Şeritleri (1–3)', desc:'Verinin dört diske şeritler halinde yayıldığı dizi. Virüs her şeride sızıyor.', rect:[42, 92, 226, 158], anchor:[154, 182] },
      { name:'Eşlik Diski (P)', desc:'Kaybolan veriyi geri kurmaya yarayan eşlik diski. Bozulursa kurtarma imkânsız.', rect:[264, 92, 76, 158], anchor:[302, 152], pinH:92 },
      { name:'RAID Denetleyicisi (RoC)', desc:'Tüm diziyi yöneten yonga. Sıfırıncı Gün burada bekliyor: son savaş.', rect:[436, 162, 68, 68], anchor:[470, 196] },
      { name:'Önbellek Pili (BBU)', desc:'Elektrik kesilince önbelleği koruyan yedek pil. İleride yeni bölümler eklenecek.', rect:[528, 224, 64, 48], anchor:[560, 248], pinH:44, future:true },
      { name:'SAS Arka Panel', desc:'Diskleri denetleyiciye bağlayan arka panel. İleride yeni bölümler eklenecek.', rect:[40, 248, 312, 44], anchor:[100, 272], pinH:32, future:true },
    ],
    base(g) {
      inspectMat(g, 'INSPECT · NAS-RAID · SAS 12G');
      g.save(); g.filter = `blur(${12 * R}px)`; g.fillStyle = 'rgba(0,0,0,.55)';
      g.beginPath(); g.roundRect(36, 100, 320, 200, 10); g.fill();
      g.beginPath(); g.roundRect(368, 126, 244, 178, 10); g.fill(); g.restore();
      // Arka panel
      pcbPlate(g, 40, 248, 312, 44, 4, PCB_THEMES.black);
      RAID_DX.forEach((x, i) => cuT(g, PCB_THEMES.black, [[x + 34, 256], [x + 34, 262 + i * 6], [348, 262 + i * 6]], 1.8));
      cuT(g, PCB_THEMES.black, [[302, 256], [302, 284], [348, 284]], 1.8);
      for (const x of [...RAID_DX.map(v => v + 34), 302]) {
        g.fillStyle = '#0b0d0e'; g.fillRect(x - 18, 246, 36, 10);
        g.fillStyle = '#c9a35a'; for (let i = 0; i < 7; i++) g.fillRect(x - 15 + i * 4.4, 249, 2.4, 4);
      }
      silk(g, 'BP-4 SAS', 196, 286, 6.5, 'center', .5);
      // Diskler
      RAID_DX.forEach((x, i) => hdd(g, x, 96, 68, 150, i + 1));
      hddOpen(g, 268, 96, 68, 150);
      // RAID kartı
      pcbPlate(g, 372, 118, 234, 166, 5, PCB_THEMES.green);
      const TH = PCB_THEMES.green;
      cuT(g, TH, [[470, 226], [470, 282]], 2.2);
      cuT(g, TH, [[499, 186], [520, 152]], 1.8); cuT(g, TH, [[499, 200], [520, 184]], 1.8);
      cuT(g, TH, [[412, 140], [412, 196], [441, 196]], 2); cuT(g, TH, [[460, 140], [460, 167]], 2);
      for (const [x, y] of [[412, 196], [520, 214], [440, 262], [586, 200]]) via(g, x, y);
      hole(g, 590, 270, 5);
      fingersRow(g, 412, 284, 150, 12, 20, [[452, 460]]);
      silk(g, 'PCIe ×8', 487, 272, 6.5, 'center', .5);
      // SFF-8643 konnektörleri
      for (const x of [392, 440]) {
        shadowed(g, 4, 2, .7, () => { g.fillStyle = '#7d878b'; g.fillRect(x, 120, 40, 20); });
        g.fillStyle = metal(g, x, 120, x + 40, 140, '#eef2f3', '#7f898d'); g.fillRect(x, 120, 40, 20);
        g.fillStyle = '#0a0d0f'; g.fillRect(x + 4, 124, 32, 8);
      }
      // SAS kabloları (arka panelden karta)
      const cable = (pts, col) => {
        g.lineCap = 'round'; g.lineJoin = 'round';
        g.strokeStyle = 'rgba(0,0,0,.45)'; g.lineWidth = 7; g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x + 1, y + 2) : g.moveTo(x + 1, y + 2)); g.stroke();
        g.strokeStyle = col; g.lineWidth = 5.5; g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke();
        g.strokeStyle = 'rgba(255,255,255,.25)'; g.lineWidth = 1.4; g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x - .6, y - 1.2) : g.moveTo(x - .6, y - 1.2)); g.stroke();
        g.lineCap = 'butt';
      };
      cable([[350, 270], [366, 270], [382, 236], [400, 176], [412, 140]], '#24346e');
      cable([[350, 284], [370, 284], [398, 252], [428, 182], [460, 140]], '#24346e');
      // RoC
      bga(g, 441, 167, 58, 58, [['H404', 9, .8], ['RoC-12G', 6, .55]], 3);
      silk(g, 'U1', 441, 159, 7, 'left', .6);
      bga(g, 520, 140, 36, 24, [], 2); bga(g, 520, 172, 36, 24, [], 2);
      silk(g, 'DDR4', 538, 153, 6, 'center', .55); silk(g, 'DDR4', 538, 185, 6, 'center', .55);
      // Süper kondansatör yedek modülü (BBU)
      shadowed(g, 5, 2.5, .7, () => { g.fillStyle = '#123a2a'; g.beginPath(); g.roundRect(530, 226, 60, 44, 4); g.fill(); });
      g.fillStyle = '#1d2a22'; g.beginPath(); g.roundRect(530, 226, 60, 44, 4); g.fill();
      for (const cy of [238, 258]) {
        const sg = g.createLinearGradient(0, cy - 7, 0, cy + 7);
        sg.addColorStop(0, '#6fb2ff'); sg.addColorStop(.5, '#2a6fcf'); sg.addColorStop(1, '#173e78');
        g.fillStyle = sg; g.beginPath(); g.roundRect(536, cy - 7, 48, 14, 7); g.fill();
        g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(540, cy - 5, 40, 1.4);
      }
      silk(g, 'BBU · 2.7V', 560, 278, 6, 'center', .55);
      passives(g, [[420, 236], [420, 248], [508, 236], [380, 160], [380, 200], [570, 206]]);
      ledPad(g, 592, 132);
    },
  };
  const raidFlow = flowLive(RAID);
  RAID.live = (g, t, lit) => {
    // Eşlik diskinin plakası döner (ışık kaması)
    g.save();
    g.beginPath(); g.arc(302, 152, 30, 0, TAU); g.arc(302, 152, 9, 0, TAU, true); g.clip('evenodd');
    g.translate(302, 152); g.rotate(t * (lit[1] ? 2.4 : 6));
    const wg = g.createLinearGradient(0, -30, 0, 30);
    wg.addColorStop(0, 'rgba(255,255,255,0)'); wg.addColorStop(.5, lit[1] ? 'rgba(255,255,255,.28)' : 'rgba(255,90,90,.3)'); wg.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = wg; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 32, -.35, .35); g.closePath(); g.fill();
    g.rotate(Math.PI); g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 32, -.2, .2); g.closePath(); g.fill();
    g.restore();
    raidFlow(g, t, lit);
  };

  const MODELS = {
    usb: {
      tag: 'USB-CTRL',
      spots: [
        { key:'conn', name:'USB Konnektörü',
          desc:'Virüsün ilk temas noktası: enfeksiyon veri hatlarından içeri sızıyor.',
          rect:[446, 136, 156, 128], anchor:[532, 200] },
        { key:'ctrl', name:'Denetleyici Yonga',
          desc:'Tüm trafiği yöneten beyin. Ele geçerse veri akışı bozulur.',
          rect:[274, 156, 88, 88], anchor:[318, 200] },
        { key:'nand', name:'NAND Bellek',
          desc:'Verilerin saklandığı hücreler. Burası düşerse sürücü kaybedilir.',
          rect:[108, 142, 132, 116], anchor:[174, 200] },
        { name:'Kristal Osilatör', future:true,
          desc:'Denetleyicinin saat kaynağı. İleride bu bileşene yeni bölümler eklenecek.',
          rect:[384, 146, 34, 22], anchor:[400, 157], pinH:46 },
      ],
      base: usbBase,
      live: usbLive,
    },
    ssd: {
      tag: 'NVME-SSD',
      spots: [
        { key:'nand', name:'NAND Flaş Dizisi',
          desc:'Verinin yazıldığı flaş blokları. Virüs önce burada yuvalanıyor.',
          rect:[300, 136, 252, 128], anchor:[361, 200] },
        { key:'dram', name:'DRAM Önbellek',
          desc:'Hızlı önbellek katmanı. Bozulursa her okuma zehirlenir.',
          rect:[222, 162, 62, 76], anchor:[253, 200], pinH:128 },
        { key:'ctrl', name:'NVMe Denetleyici',
          desc:'Tüm kanalları yöneten çok çekirdekli beyin. Son kale.',
          rect:[121, 156, 88, 88], anchor:[165, 200] },
        { name:'PMIC Güç Yönetimi', future:true,
          desc:'Sürücünün güç denetleyicisi. İleride bu yongaya yeni bölümler eklenecek.',
          rect:[72, 132, 30, 30], anchor:[87, 147], pinH:60 },
      ],
      base: ssdBase,
      live: ssdLive,
    },
    net: NET, gpu: GPU, ram: RAM, cpu: CPU, sound: SOUND, bios: BIOS,
    psu: PSU, router: ROUTER, raid: RAID,
  };

  // ------------------ ŞEMATİK ÖNİZLEME (ayrıntılı modeli henüz çizilmemiş parçalar) ------------------
  // Parçanın küçük donanım çizimi büyütülür; 3 sektör işareti eşit aralıkla dizilir.
  const GEN_SPOTS = [
    { name:'Sektör A', rect:[132, 136, 120, 128], anchor:[192, 206] },
    { name:'Sektör B', rect:[260, 136, 120, 128], anchor:[320, 206] },
    { name:'Sektör C', rect:[388, 136, 120, 128], anchor:[448, 206] },
  ];
  const generic = {};
  function genericModel(id) {
    if (generic[id]) return generic[id];
    const meta = (H404.data.PARTS || []).find(p => p.id === id) || {};
    return (generic[id] = {
      tag: meta.label || id,
      generic: true,
      spots: GEN_SPOTS.map(sp => ({ ...sp, desc:'' })),
      base(g) {
        inspectMat(g, `INSPECT · ${meta.label || id} · SCHEMATIC`);
        g.save();
        g.filter = `blur(${12 * R}px)`;
        g.fillStyle = 'rgba(0,0,0,.5)';
        g.beginPath(); g.ellipse(322, 290, 250, 22, 0, 0, TAU); g.fill();
        g.restore();
        g.save();
        g.translate(40, 70);
        gfx.drawHW(g, id, 560, 260);
        g.restore();
        // Sektör ayırıcı kesikli kılavuzlar yerine ince ölçü çizgileri
        g.strokeStyle = 'rgba(214,232,220,.16)'; g.lineWidth = 1;
        for (const x of [256, 384]) { g.beginPath(); g.moveTo(x, 300); g.lineTo(x, 316); g.stroke(); }
        g.beginPath(); g.moveTo(132, 308); g.lineTo(508, 308); g.stroke();
        silk(g, 'A', 192, 322, 9, 'center', .45);
        silk(g, 'B', 320, 322, 9, 'center', .45);
        silk(g, 'C', 448, 322, 9, 'center', .45);
      },
      live(g, t, lit) {
        g.save();
        g.globalCompositeOperation = 'lighter';
        GEN_SPOTS.forEach((sp, i) => {
          const [ax, ay] = sp.anchor;
          if (!lit[i]) {
            glow(g, ax, ay, 58, '#ff2a3a', .22 + .16 * Math.sin(t * 6 + i * 2));
            for (let k = 0; k < 3; k++) {
              const u = (t * .7 + k / 3 + i * .2) % 1;
              glow(g, ax - 50 + u * 100, ay + 40 - k * 30, 5, '#ff2a3a', .8 * Math.sin(u * Math.PI));
            }
          } else {
            const u = (t * .5 + i * .3) % 1;
            glow(g, ax - 50 + u * 100, ay + 30, 6, '#7dff7a', .7 * Math.sin(u * Math.PI));
          }
        });
        g.restore();
      },
    });
  }
  // Oynanabilir her parça için model: ayrıntılı varsa o, yoksa şematik önizleme
  function partModel(id) {
    if (MODELS[id]) return MODELS[id];
    const st = H404.data.partStages ? H404.data.partStages(id) : [];
    return st.length ? genericModel(id) : null;
  }

  // Önbellek ekrandaki gerçek boyuta göre çözünürlük seçer (bulanıklık olmasın)
  const cache = {};
  function modelBase(id, res) {
    const key = id + '@' + res;
    if (cache[id] && cache[id].key === key) return cache[id].c;
    const c = document.createElement('canvas');
    c.width = MW * res; c.height = MH * res;
    const g = c.getContext('2d');
    g.scale(res, res);
    R = res;
    partModel(id).base(g);
    cache[id] = { key, c };
    return c;
  }

  // Sahneyi (640×380) çizer; lit[i] → i. bileşenin bölümü temizlendi mi
  function drawPartModel(g, id, t, lit, res = 2) {
    const m = partModel(id);
    if (!m) return;
    g.drawImage(modelBase(id, res), 0, 0, MW, MH);
    if (m.live) m.live(g, t, lit || []);
  }

  Object.assign(H404.gfx, { PART_MODELS: MODELS, partModel, drawPartModel });
})(window.H404);
