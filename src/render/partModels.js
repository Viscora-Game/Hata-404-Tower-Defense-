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
  const MW = 640, MH = 380, RES = 2;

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

  function usbBase(g) {
    inspectMat(g, 'INSPECT · USB-CTRL · REV 3.0');

    // Askı halkası
    g.strokeStyle = 'rgba(0,0,0,.5)'; g.lineWidth = 6; circ(g, 50, 204, 17); g.stroke();
    g.strokeStyle = metal(g, 34, 184, 66, 220, '#e9eef0', '#6e777b'); g.lineWidth = 4.5;
    circ(g, 48, 200, 17); g.stroke();

    // Çıkarılmış üst kapak (patlatılmış görünüm hayaleti)
    g.save();
    g.globalAlpha = .16;
    g.setLineDash([5, 4]);
    g.strokeStyle = '#cfe3d6'; g.lineWidth = 1.4;
    g.beginPath(); g.roundRect(58, 92, 384, 192, [34, 10, 10, 34]); g.stroke();
    g.restore();

    // Alt kabuk tepsisi (anodize alüminyum)
    g.fillStyle = 'rgba(0,0,0,.55)'; g.beginPath(); g.roundRect(70, 110, 384, 192, [34, 10, 10, 34]); g.fill();
    g.fillStyle = metal(g, 0, 104, 0, 296, '#4b545c', '#14181c');
    g.beginPath(); g.roundRect(66, 104, 384, 192, [34, 10, 10, 34]); g.fill();
    g.strokeStyle = '#07090b'; g.lineWidth = 1.5; g.stroke();
    g.fillStyle = 'rgba(255,255,255,.10)'; g.fillRect(90, 108, 340, 3);
    // İç boşluk
    const cav = g.createLinearGradient(0, 116, 0, 284);
    cav.addColorStop(0, '#07090b'); cav.addColorStop(.5, '#111519'); cav.addColorStop(1, '#07090b');
    g.fillStyle = cav; g.beginPath(); g.roundRect(78, 116, 362, 168, [26, 6, 6, 26]); g.fill();
    // Vida yuvaları
    for (const [sx, sy] of [[96, 124], [96, 276], [426, 124], [426, 276]]) {
      g.fillStyle = '#20262b'; circ(g, sx, sy, 5.5); g.fill();
      g.fillStyle = '#05070a'; circ(g, sx, sy, 2.6); g.fill();
    }

    // Ana PCB + konnektör dili
    g.fillStyle = 'rgba(0,0,0,.5)'; g.beginPath(); g.roundRect(95, 135, 362, 136, 7); g.fill();
    g.fillStyle = metal(g, 0, 132, 0, 268, '#1f6a42', '#0f3b24');
    g.beginPath(); g.roundRect(92, 132, 362, 136, 7); g.fill();
    g.strokeStyle = '#06180e'; g.lineWidth = 1.2; g.stroke();
    // PCB dokusu: ince bakır döküm noktaları
    g.fillStyle = 'rgba(160,230,180,.05)';
    for (let x = 100; x < 450; x += 8) for (let y = 140; y < 264; y += 8) if ((x + y) % 24 === 0) g.fillRect(x, y, 2, 2);

    // Veri hatları (bakır)
    for (const p of USB_BUS_IN) trace(g, p, 2.4);
    for (const p of USB_BUS_NAND) trace(g, p, 2);
    // Güç hatları
    trace(g, [[470, 246], [404, 246], [392, 258], [130, 258]], 3.4, '#2f7d50');
    trace(g, [[470, 154], [404, 154], [392, 142], [250, 142]], 3.4, '#2f7d50');
    // Vialar
    g.fillStyle = '#c9a35a';
    for (const [vx, vy] of [[250, 142], [130, 258], [262, 252], [372, 150], [372, 248], [446, 200]]) {
      circ(g, vx, vy, 2.6); g.fill();
    }
    g.fillStyle = '#0a2416';
    for (const [vx, vy] of [[250, 142], [130, 258], [262, 252], [372, 150], [372, 248], [446, 200]]) {
      circ(g, vx, vy, 1); g.fill();
    }

    // --- U2: NAND flash (TSOP-48) ---
    const nx = 112, ny = 150, nw = 124, nh = 100;
    // Bacaklar (üst/alt)
    g.fillStyle = '#b8bfc2';
    for (let i = 0; i < 24; i++) {
      const px = nx + 6 + i * ((nw - 12) / 23);
      g.fillRect(px - 1.1, ny - 6, 2.2, 6);
      g.fillRect(px - 1.1, ny + nh, 2.2, 6);
    }
    g.fillStyle = 'rgba(0,0,0,.5)'; g.fillRect(nx + 2, ny + 3, nw, nh);
    g.fillStyle = metal(g, 0, ny, 0, ny + nh, '#2a2d31', '#111316');
    g.beginPath(); g.roundRect(nx, ny, nw, nh, 2); g.fill();
    g.strokeStyle = '#05060a'; g.lineWidth = 1; g.stroke();
    g.fillStyle = 'rgba(255,255,255,.06)'; g.fillRect(nx + 2, ny + 2, nw - 4, 3);
    g.fillStyle = '#3a3e44'; circ(g, nx + 9, ny + 9, 3); g.fill();
    silk(g, 'NAND FLASH', nx + nw / 2, ny + 68, 11, 'center', .78);
    silk(g, '32G · TLC · 3D', nx + nw / 2, ny + 82, 8, 'center', .5);
    silk(g, 'H404-N3216', nx + nw / 2, ny + 93, 7, 'center', .36);
    silk(g, 'U2', nx + 2, ny - 13, 8.5, 'left', .7);

    // --- U1: denetleyici (QFN-48) ---
    const cx = 318, cy = 200, cs = 78, c0x = cx - cs / 2, c0y = cy - cs / 2;
    g.fillStyle = '#c7ccce';
    for (let i = 0; i < 12; i++) {
      const o = 8 + i * ((cs - 16) / 11);
      g.fillRect(c0x + o - 1.2, c0y - 4, 2.4, 4);
      g.fillRect(c0x + o - 1.2, c0y + cs, 2.4, 4);
      g.fillRect(c0x - 4, c0y + o - 1.2, 4, 2.4);
      g.fillRect(c0x + cs, c0y + o - 1.2, 4, 2.4);
    }
    g.fillStyle = 'rgba(0,0,0,.5)'; g.fillRect(c0x + 2, c0y + 3, cs, cs);
    g.fillStyle = metal(g, c0x, c0y, c0x + cs, c0y + cs, '#30353a', '#0f1114');
    g.beginPath(); g.roundRect(c0x, c0y, cs, cs, 3); g.fill();
    g.strokeStyle = '#05060a'; g.lineWidth = 1; g.stroke();
    // Kalıp çerçevesi
    g.strokeStyle = 'rgba(201,163,90,.35)'; g.lineWidth = 1;
    g.strokeRect(c0x + 12.5, c0y + 12.5, cs - 25, cs - 25);
    g.fillStyle = '#3a3e44'; circ(g, c0x + 8, c0y + 8, 2.6); g.fill();
    silk(g, 'H404', cx, cy + 12, 10, 'center', .8);
    silk(g, 'USB-CTRL', cx, cy + 22, 6.5, 'center', .55);
    silk(g, 'U1', c0x - 2, c0y - 13, 8.5, 'left', .7);

    // --- Y1: kristal osilatör ---
    g.fillStyle = 'rgba(0,0,0,.45)'; g.beginPath(); g.roundRect(385, 151, 34, 15, 7); g.fill();
    g.fillStyle = metal(g, 0, 148, 0, 163, '#f1f4f5', '#8b9498');
    g.beginPath(); g.roundRect(383, 148, 34, 15, 7); g.fill();
    g.strokeStyle = '#3b4246'; g.lineWidth = .8; g.stroke();
    silk(g, 'Y1 12MHz', 400, 173, 7, 'center', .55);

    // --- Pasif elemanlar ---
    const caps = [[250, 152], [250, 238], [372, 176], [372, 222], [392, 236], [262, 196], [104, 196]];
    for (const [x, y] of caps) smd(g, x, y, 12, 6.5, '#b48a52');
    const res = [[392, 192], [392, 204], [254, 212], [104, 214]];
    for (const [x, y] of res) smd(g, x, y, 12, 6, '#15181b');
    silk(g, 'C7', 250, 248, 6.5, 'left', .45);
    silk(g, 'R3', 392, 186, 6.5, 'left', .45);

    // --- D1: durum LED'i yuvası ---
    g.fillStyle = '#d9dcd8'; g.fillRect(410, 243, 4, 8); g.fillRect(426, 243, 4, 8);
    g.fillStyle = '#5a1a10'; g.fillRect(414, 242, 12, 10);
    silk(g, 'D1', 420, 262, 6.5, 'center', .45);

    // --- J1: USB 3.0 Tip-A konnektör ---
    // Arka dil (PCB uzantısı)
    g.fillStyle = metal(g, 0, 170, 0, 230, '#1f6a42', '#0f3b24');
    g.fillRect(446, 172, 30, 56);
    // Metal kılıf
    g.fillStyle = 'rgba(0,0,0,.5)'; g.fillRect(452, 142, 152, 124);
    g.fillStyle = metal(g, 0, 138, 0, 262, '#f2f5f6', '#7d878b');
    g.beginPath(); g.roundRect(448, 138, 152, 124, [2, 4, 4, 2]); g.fill();
    g.strokeStyle = '#2b3236'; g.lineWidth = 1.2; g.stroke();
    // Kılıf içi (kesit) — iç boşluk
    g.fillStyle = '#1a1f22'; g.fillRect(456, 150, 140, 100);
    // Kilit pencereleri
    g.fillStyle = '#0d1012';
    g.fillRect(500, 141, 18, 7); g.fillRect(546, 141, 18, 7);
    g.fillRect(500, 252, 18, 7); g.fillRect(546, 252, 18, 7);
    // Mavi USB 3.0 dil
    g.fillStyle = 'rgba(0,0,0,.4)'; g.fillRect(470, 172, 128, 60);
    g.fillStyle = metal(g, 0, 168, 0, 230, '#2f74dc', '#174a9c');
    g.beginPath(); g.roundRect(468, 168, 128, 62, [2, 3, 3, 2]); g.fill();
    g.strokeStyle = '#0d2f66'; g.lineWidth = 1; g.stroke();
    // USB 2.0 uzun kontaklar (4) ve USB 3.0 kısa kontaklar (5)
    for (let i = 0; i < 4; i++) {
      const y = 176 + i * 13.5;
      g.fillStyle = metal(g, 0, y, 0, y + 7, '#ffe6a3', '#b07c22');
      g.fillRect(536, y, 54, 7);
    }
    for (let i = 0; i < 5; i++) {
      const y = 174 + i * 11;
      g.fillStyle = metal(g, 0, y, 0, y + 5, '#ffe6a3', '#b07c22');
      g.fillRect(492, y, 26, 5);
    }
    silk(g, 'J1', 452, 130, 8.5, 'left', .7);
    silk(g, 'SS ⇄', 600, 274, 8, 'right', .45);

    // Kabuk üstü markalama
    silk(g, 'H404 · 32GB · USB 3.0', 258, 292, 8, 'center', .4);
  }

  function usbLive(g, t, lit) {
    // Veri darbeleri: temizlenen hatlarda yeşil, aksi halde sönük
    const inCol = lit[0] ? '#7dff7a' : '#ffb347';
    const nandCol = lit[1] ? '#7dff7a' : '#ffb347';
    g.save();
    g.globalCompositeOperation = 'lighter';
    USB_BUS_IN.forEach((p, i) => {
      const u = ((t * .55 + i * .27) % 1);
      const [x, y] = along(p, u);
      glow(g, x, y, 7, inCol, lit[0] ? .9 : .45);
    });
    USB_BUS_NAND.forEach((p, i) => {
      const u = ((t * .8 + i * .13) % 1);
      const [x, y] = along(p, u);
      glow(g, x, y, 5, nandCol, lit[1] ? .8 : .35);
    });
    // Durum LED'i
    const on = .55 + .45 * Math.sin(t * 6);
    glow(g, 420, 247, 16, lit[2] ? '#7dff7a' : '#ff6a3d', on);
    g.restore();
    g.fillStyle = lit[2] ? '#9dff8a' : '#ff7847';
    g.fillRect(415, 243, 10, 8);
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
  };

  const cache = {};
  function modelBase(id) {
    if (cache[id]) return cache[id];
    const c = document.createElement('canvas');
    c.width = MW * RES; c.height = MH * RES;
    const g = c.getContext('2d');
    g.scale(RES, RES);
    MODELS[id].base(g);
    return (cache[id] = c);
  }

  // Sahneyi (640×380) çizer; lit[i] → i. bileşenin bölümü temizlendi mi
  function drawPartModel(g, id, t, lit) {
    const m = MODELS[id];
    if (!m) return;
    g.drawImage(modelBase(id), 0, 0, MW, MH);
    if (m.live) m.live(g, t, lit || []);
  }

  Object.assign(H404.gfx, { PART_MODELS: MODELS, drawPartModel });
})(window.H404);
