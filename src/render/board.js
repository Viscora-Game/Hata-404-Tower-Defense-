/* =====================================================================
 *  ÇİZİM — DEVRE KARTI (PCB) ARKA PLAN VE PORT ÜRETECİ
 * ===================================================================== */
((H404) => {
  'use strict';

  const { util, data, map: mp, gfx } = H404;
  const { W, H, UIF } = util;
  const { STAGES } = data;
  const { circ, metal, glow } = gfx;

  const PART_CODES = ['74HC595','ATM-328','LM317','NE555','AV-2024','QX-81','SN75176','MX25L','TPS54','RT9013','KVM-12','AD8606'];
  const boardCache = new Map();

  function drawPort(g, n) {
    const x = n.x, y = n.y, kind = n.entry;
    g.save();
    g.translate(x, y);
    g.fillStyle = 'rgba(0,0,0,.5)'; g.beginPath(); g.roundRect(-26, -34, 56, 72, 5); g.fill();
    g.fillStyle = metal(g, -28, -36, 28, 36, '#c9d0cb', '#5d6661'); g.beginPath(); g.roundRect(-28, -36, 56, 72, 5); g.fill();
    g.strokeStyle = '#1b201d'; g.lineWidth = 1.2; g.stroke();
    g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 1; g.beginPath(); g.roundRect(-25, -33, 50, 66, 3); g.stroke();
    for (const sy of [-1, 1]) { g.fillStyle = '#8b948f'; g.fillRect(-30, sy * 22 - 3, 4, 6); g.fillRect(26, sy * 22 - 3, 4, 6); }
    g.fillStyle = '#07090a';
    if (kind === 'USB' || kind === 'USB-C') {
      g.beginPath(); g.roundRect(-14, -24, 28, 48, kind === 'USB-C' ? 12 : 2); g.fill();
      g.fillStyle = kind === 'USB' ? '#2f6fd6' : '#2b2f2d'; g.fillRect(-5, -18, 9, 36);
      g.fillStyle = '#e9c46a'; for (let i = 0; i < 4; i++) g.fillRect(-4.2, -15 + i * 8.4, 3.4, 5);
    } else if (kind === 'ETH') {
      g.beginPath(); g.moveTo(-15, -22); g.lineTo(15, -22); g.lineTo(15, 18); g.lineTo(6, 18); g.lineTo(6, 24); g.lineTo(-6, 24); g.lineTo(-6, 18); g.lineTo(-15, 18); g.closePath(); g.fill();
      g.fillStyle = '#e9c46a'; for (let i = 0; i < 8; i++) g.fillRect(-12 + i * 3.2, -20, 1.8, 7);
      g.fillStyle = '#7dff7a'; g.fillRect(-25, 26, 7, 4); g.fillStyle = '#ffb347'; g.fillRect(18, 26, 7, 4);
    } else if (kind === 'WLAN') {
      g.beginPath(); g.roundRect(-15, -24, 30, 48, 3); g.fill();
      g.strokeStyle = '#e9c46a'; g.lineWidth = 2; g.beginPath();
      for (let i = 0; i < 5; i++) { const yy = -16 + i * 7; g.moveTo(-8, yy); g.lineTo(8, yy); g.lineTo(8, yy + 3.5); g.lineTo(-8, yy + 3.5); }
      g.stroke(); g.fillStyle = '#c9d0cb'; circ(g, 0, 20, 3); g.fill();
    } else {
      g.beginPath(); g.roundRect(-12, -26, 24, 52, 2); g.fill();
      g.fillStyle = '#e9c46a'; for (let i = 0; i < 9; i++) g.fillRect(-8, -22 + i * 5, 16, 2.6);
    }
    g.restore();
    g.fillStyle = '#e6eee0'; g.font = `700 13px ${UIF}`; g.textAlign = 'center';
    g.fillText(kind, x, y - 44);
    g.strokeStyle = 'rgba(230,238,224,.55)'; g.lineWidth = 1; g.strokeRect(x - 34, y - 58, 68, 112);
    g.textAlign = 'left';
  }

  function renderBoard(map, seed, st) {
    const k = 1.5, c = document.createElement('canvas');
    c.width = W * k;
    c.height = H * k;
    const g = c.getContext('2d');
    g.scale(k, k);

    const tint = (st && st.tint) || '#0f1d16';
    g.fillStyle = tint; g.fillRect(0, 0, W, H);
    const vg = g.createRadialGradient(W * .55, H * .5, 100, W * .5, H * .5, W * .75);
    vg.addColorStop(0, 'rgba(255,255,255,.035)'); vg.addColorStop(1, 'rgba(0,0,0,.35)');
    g.fillStyle = vg; g.fillRect(0, 0, W, H);

    // Bakır döküm (çapraz tarama)
    g.strokeStyle = 'rgba(255,255,255,.022)'; g.lineWidth = 1;
    g.beginPath(); for (let i = -H; i < W; i += 9) { g.moveTo(i, 0); g.lineTo(i + H, H); } g.stroke();

    let sd = seed;
    const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    const occ = [];
    const clear = (x, y, m) => {
      if (x < 20 || x > W - 20 || y < 20 || y > H - 20) return false;
      for (const E of map.edges) {
        const sa = Math.max(0, Math.min(E.len, (x - E.a.x) * E.ux + (y - E.a.y) * E.uy));
        if (Math.hypot(x - (E.a.x + E.ux * sa), y - (E.a.y + E.uy * sa)) < E.w / 2 + 12 + m) return false;
      }
      for (const n of map.nodes) if ((n.entry || n.core) && Math.hypot(n.x - x, n.y - y) < 80 + m) return false;
      for (const o of occ) if (Math.abs(o.x - x) < o.w / 2 + m && Math.abs(o.y - y) < o.h / 2 + m) return false;
      return true;
    };
    const segClear = (a, b) => {
      const L = Math.hypot(b.x - a.x, b.y - a.y);
      for (let t = 0; t <= L; t += 8) if (!clear(a.x + (b.x - a.x) * t / L, a.y + (b.y - a.y) * t / L, 4)) return false;
      return true;
    };

    // Sinyal yolları: paralel hat demetleri, 45° kırılımlı
    g.lineJoin = 'round'; g.lineCap = 'round';
    for (let i = 0; i < 70; i++) {
      const a = { x:40 + rnd() * (W - 80), y:40 + rnd() * (H - 80) }, len = 80 + rnd() * 240, dir = rnd() < .5;
      const b = dir ? { x:a.x + (rnd() < .5 ? -1 : 1) * len, y:a.y } : { x:a.x, y:a.y + (rnd() < .5 ? -1 : 1) * len };
      const d = 30 + rnd() * 50;
      const bend = { x:b.x + (dir ? 0 : (rnd() < .5 ? -1 : 1) * d), y:b.y + (dir ? (rnd() < .5 ? -1 : 1) * d : 0) };
      const n = 1 + Math.floor(rnd() * 4), sp = 6;
      const ox = dir ? 0 : sp, oy = dir ? sp : 0;
      if (!segClear(a, b) || !segClear(b, bend) || !segClear({ x:a.x + ox * n, y:a.y + oy * n }, { x:b.x + ox * n, y:b.y + oy * n })) continue;
      g.strokeStyle = 'rgba(160,220,170,.10)'; g.lineWidth = 2;
      for (let j = 0; j < n; j++) {
        g.beginPath(); g.moveTo(a.x + ox * j, a.y + oy * j); g.lineTo(b.x + ox * j, b.y + oy * j); g.lineTo(bend.x + ox * j, bend.y + oy * j); g.stroke();
        g.fillStyle = 'rgba(201,163,90,.35)'; circ(g, a.x + ox * j, a.y + oy * j, 2.4); g.fill();
        g.fillStyle = '#05080a'; circ(g, a.x + ox * j, a.y + oy * j, 1); g.fill();
      }
    }

    // Dekoratif devre bileşenleri
    const silk = 'rgba(230,238,224,.5)';
    const label = (t, x, y, sz = 9) => { g.fillStyle = silk; g.font = `600 ${sz}px ${UIF}`; g.fillText(t, x, y); };
    const tryPlace = (w, h, m) => {
      for (let t = 0; t < 14; t++) {
        const x = 50 + rnd() * (W - 100), y = 50 + rnd() * (H - 100);
        if (clear(x, y, Math.max(w, h) / 2 + m)) { occ.push({ x, y, w:w + 12, h:h + 12 }); return { x, y }; }
      }
      return null;
    };

    for (let i = 0; i < 46; i++) {
      const r = rnd();
      if (r < .2) {
        const w = 46 + rnd() * 40, h = 30 + rnd() * 26, p = tryPlace(w, h, 10); if (!p) continue;
        const x = p.x - w / 2, y = p.y - h / 2;
        g.fillStyle = '#b9bdb6'; for (let px = x + 5; px < x + w - 4; px += 6) { g.fillRect(px, y - 4, 2.6, 4); g.fillRect(px, y + h, 2.6, 4); }
        g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(x + 2, y + 3, w, h);
        g.fillStyle = metal(g, x, y, x, y + h, '#2a2d2c', '#141615'); g.fillRect(x, y, w, h);
        g.fillStyle = 'rgba(255,255,255,.06)'; g.fillRect(x, y, w, 2);
        g.fillStyle = 'rgba(255,255,255,.22)'; circ(g, x + 6, y + 6, 2); g.fill();
        g.fillStyle = 'rgba(220,220,210,.35)'; g.font = `600 8px ${UIF}`; g.fillText(PART_CODES[Math.floor(rnd() * PART_CODES.length)], x + 11, y + h / 2 + 3);
        label('U' + (1 + Math.floor(rnd() * 40)), x, y - 8);
      } else if (r < .34) {
        const R2 = 10 + rnd() * 7, p = tryPlace(R2 * 2, R2 * 2, 8); if (!p) continue;
        g.strokeStyle = silk; g.lineWidth = 1; circ(g, p.x, p.y, R2 + 3); g.stroke();
        g.fillStyle = 'rgba(0,0,0,.5)'; circ(g, p.x + 2, p.y + 3, R2); g.fill();
        const cg = g.createRadialGradient(p.x - R2 * .3, p.y - R2 * .3, 1, p.x, p.y, R2); cg.addColorStop(0, '#e9edeb'); cg.addColorStop(1, '#7c8580');
        g.fillStyle = cg; circ(g, p.x, p.y, R2); g.fill();
        g.fillStyle = '#20262e'; g.beginPath(); g.moveTo(p.x, p.y); g.arc(p.x, p.y, R2, 2.3, 3.9); g.closePath(); g.fill();
        g.strokeStyle = 'rgba(40,45,42,.6)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(p.x - R2 * .5, p.y); g.lineTo(p.x + R2 * .5, p.y); g.moveTo(p.x, p.y - R2 * .5); g.lineTo(p.x, p.y + R2 * .5); g.stroke();
        label('+', p.x + R2 + 2, p.y - R2, 10); label('C' + (1 + Math.floor(rnd() * 60)), p.x - R2, p.y + R2 + 14);
      } else if (r < .5) {
        const n = 2 + Math.floor(rnd() * 5), vert = rnd() < .5, w = vert ? 8 : n * 12, h = vert ? n * 12 : 8, p = tryPlace(w, h, 6); if (!p) continue;
        for (let j = 0; j < n; j++) {
          const x = vert ? p.x - 4 : p.x - w / 2 + j * 12, y = vert ? p.y - h / 2 + j * 12 : p.y - 4, cap = rnd() < .5;
          g.fillStyle = cap ? '#a2876a' : '#151515'; g.fillRect(x, y, vert ? 8 : 9, vert ? 9 : 8);
          g.fillStyle = '#c9ccc6';
          if (vert) { g.fillRect(x, y, 8, 2); g.fillRect(x, y + 7, 8, 2); }
          else { g.fillRect(x, y, 2, 8); g.fillRect(x + 7, y, 2, 8); }
        }
        label((rnd() < .5 ? 'R' : 'C') + (10 + Math.floor(rnd() * 90)), p.x - w / 2, p.y - h / 2 - 5, 8);
      } else if (r < .58) {
        const p = tryPlace(36, 14, 8); if (!p) continue;
        g.fillStyle = metal(g, p.x - 18, p.y - 7, p.x + 18, p.y + 7, '#eef1ee', '#8a938e'); g.beginPath(); g.roundRect(p.x - 18, p.y - 7, 36, 14, 7); g.fill();
        g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 1; g.stroke();
        g.fillStyle = 'rgba(40,45,42,.7)'; g.font = `700 7px ${UIF}`; g.textAlign = 'center'; g.fillText('16.000', p.x, p.y + 2.5); g.textAlign = 'left';
        label('Y1', p.x - 18, p.y - 11);
      } else if (r < .66) {
        const p = tryPlace(26, 26, 8); if (!p) continue;
        g.fillStyle = '#1a1c1b'; g.fillRect(p.x - 13, p.y - 13, 26, 26);
        g.strokeStyle = '#6f645a'; g.lineWidth = 2; circ(g, p.x, p.y, 8); g.stroke();
        g.fillStyle = '#c9ccc6'; g.fillRect(p.x - 15, p.y - 5, 3, 10); g.fillRect(p.x + 12, p.y - 5, 3, 10);
        label('L' + (1 + Math.floor(rnd() * 9)), p.x - 13, p.y - 17);
      } else if (r < .72) {
        const w = 60 + rnd() * 30, h = 50 + rnd() * 20, p = tryPlace(w, h, 10); if (!p) continue;
        g.fillStyle = 'rgba(0,0,0,.5)'; g.fillRect(p.x - w / 2 + 3, p.y - h / 2 + 4, w, h);
        g.fillStyle = metal(g, p.x - w / 2, p.y - h / 2, p.x + w / 2, p.y + h / 2, '#5a6560', '#2b3330'); g.fillRect(p.x - w / 2, p.y - h / 2, w, h);
        for (let fx = p.x - w / 2 + 4; fx < p.x + w / 2 - 3; fx += 6) {
          g.fillStyle = 'rgba(255,255,255,.16)'; g.fillRect(fx, p.y - h / 2 + 2, 2, h - 4);
          g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(fx + 2, p.y - h / 2 + 2, 1.5, h - 4);
        }
      } else if (r < .8) {
        const p = tryPlace(10, 10, 10); if (!p) continue;
        const lc = ['#7dff7a', '#ffb347', '#5fb8ff', '#ff5f5f'][Math.floor(rnd() * 4)];
        g.save(); g.globalCompositeOperation = 'lighter'; glow(g, p.x, p.y, 14, lc, .5); g.restore();
        g.fillStyle = '#d8dcd6'; g.fillRect(p.x - 5, p.y - 3, 10, 6); g.fillStyle = lc; g.fillRect(p.x - 3, p.y - 2, 6, 4);
        label('D' + (1 + Math.floor(rnd() * 12)), p.x + 7, p.y + 3, 8);
      } else {
        const p = tryPlace(10, 10, 6); if (!p) continue;
        g.fillStyle = '#c9a35a'; circ(g, p.x, p.y, 4); g.fill(); g.fillStyle = '#05080a'; circ(g, p.x, p.y, 1.6); g.fill();
        label('TP' + (1 + Math.floor(rnd() * 30)), p.x + 6, p.y - 5, 8);
      }
    }

    // Süsler geri planda kalsın: kart zemini rengiyle perdelenir, savunmalarla karışmaz
    g.save(); g.globalAlpha = .5; g.fillStyle = tint; g.fillRect(0, 0, W, H); g.restore();

    // Montaj delikleri ve kart etiketi
    for (const [hx, hy] of [[26, 26], [W - 26, 26], [26, H - 26], [W - 26, H - 26]]) {
      g.fillStyle = '#c9a35a'; circ(g, hx, hy, 11); g.fill(); g.fillStyle = '#05080a'; circ(g, hx, hy, 6.5); g.fill();
    }
    g.fillStyle = 'rgba(230,238,224,.38)'; g.font = `700 13px ${UIF}`;
    g.fillText(`${st ? st.label : 'MAIN'}  ·  REV 2.1  ·  ${H404.L('ANTIVIRUS-SAVUNMA')}`, 50, H - 18);

    // Veri kanalları (bus)
    g.lineCap = 'round'; g.lineJoin = 'round';
    const pass = (extra, color) => {
      g.strokeStyle = color;
      for (const E of map.edges) { g.lineWidth = E.w + extra; g.beginPath(); g.moveTo(E.a.x, E.a.y); g.lineTo(E.b.x, E.b.y); g.stroke(); }
    };
    pass(18, 'rgba(0,0,0,.45)'); pass(12, '#3a2a14'); pass(6, '#b8843f'); pass(3, '#5a3f1d'); pass(0, '#090c0b');

    // Kanal kenarlarında altın pinler (kesişimlerde başka kanalın üstüne düşenler atlanır)
    const onOther = (x, y, E) => map.edges.some(F => {
      if (F === E) return false;
      const t = Math.max(0, Math.min(F.len, (x - F.a.x) * F.ux + (y - F.a.y) * F.uy));
      return Math.hypot(x - (F.a.x + F.ux * t), y - (F.a.y + F.uy * t)) < F.w / 2 + 12;
    });
    g.fillStyle = 'rgba(214,168,92,.55)';
    for (const E of map.edges) {
      for (let sa = 26; sa < E.len - 26; sa += 15) {
        for (const sg of [-1, 1]) {
          const off = sg * (E.w / 2 + 7), x = E.a.x + E.ux * sa - E.uy * off, y = E.a.y + E.uy * sa + E.ux * off;
          if (onOther(x, y, E)) continue;
          g.save(); g.translate(x, y); g.rotate(Math.atan2(E.uy, E.ux)); g.fillRect(-2, -2.4, 4, 4.8); g.restore();
        }
      }
    }

    // İç şerit çizgisi
    g.setLineDash([10, 14]); g.strokeStyle = 'rgba(209,154,82,.07)'; g.lineWidth = 2;
    for (const E of map.edges) { g.beginPath(); g.moveTo(E.a.x, E.a.y); g.lineTo(E.b.x, E.b.y); g.stroke(); }
    g.setLineDash([]);

    for (const n of map.entries) drawPort(g, n);
    return c;
  }

  function renderBoardCached(st) {
    const bg = boardCache.get(st.id) || renderBoard(mp.buildMap(st.map), 11 + STAGES.indexOf(st) * 977, st);
    // Kart başına ~13 MB: yalnız son 3 bölüm bellekte kalır
    boardCache.delete(st.id); boardCache.set(st.id, bg);
    if (boardCache.size > 3) boardCache.delete(boardCache.keys().next().value);
    return bg;
  }

  // Kart üstündeki baskı yazıları dile bağlı: dil değişince önbelleği boşalt
  H404.onLang(() => { boardCache.clear(); });

  Object.assign(H404.gfx, { drawPort, renderBoard, renderBoardCached });
})(window.H404);
