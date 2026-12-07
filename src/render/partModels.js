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
      ],
      base: ssdBase,
      live: ssdLive,
    },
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
