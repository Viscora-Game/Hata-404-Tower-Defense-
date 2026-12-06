/* =====================================================================
 *  ÇİZİM — SAVUNMA BİRİMLERİ, AĞAÇ SİMGELERİ, DÜŞMAN SPRITE & DONANIM
 * ===================================================================== */
((H404) => {
  'use strict';

  const { state, util, data, save: sv, gfx } = H404;
  const { TAU, UIF } = util;
  const { ENEMY, DEF } = data;
  const { shade, rgba, poly, circ, metal, glow, lens, plate, screws, mkCanvas } = gfx;

  // ------------------ Avcı ajan dronu ------------------
  function drawDrone(g, x, y, dir, col, sz = 1, hot = false) {
    g.save();
    g.translate(x, y);
    g.rotate(dir);
    g.scale(sz, sz);
    g.fillStyle = 'rgba(0,0,0,.38)'; g.beginPath(); g.ellipse(1.2, 2.4, 4.6, 3.6, 0, 0, TAU); g.fill();
    g.fillStyle = 'rgba(210,220,214,.2)';
    for (const [rx, ry] of [[-2.4, -3.3], [-2.4, 3.3], [2, -3.3], [2, 3.3]]) { circ(g, rx, ry, 2.1); g.fill(); }
    g.strokeStyle = '#0a0e0d'; g.lineWidth = .9;
    g.beginPath(); g.moveTo(-2.4, -3.3); g.lineTo(2, 3.3); g.moveTo(-2.4, 3.3); g.lineTo(2, -3.3); g.stroke();
    g.fillStyle = metal(g, -3, -3, 3, 3, hot ? '#fff3dc' : '#f4f1e8', '#7d8680');
    g.beginPath(); g.moveTo(4.8, 0); g.lineTo(-3, -2.9); g.lineTo(-1.5, 0); g.lineTo(-3, 2.9); g.closePath(); g.fill();
    g.strokeStyle = '#0a0e0d'; g.lineWidth = .6; g.stroke();
    g.fillStyle = hot ? '#ffb35c' : '#8ee6ff'; circ(g, 1, 0, 1); g.fill();
    g.restore();
  }

  // ------------------ Güvenlik duvarı bariyeri ------------------
  function drawBarrier(g, L, t, oc, broken) {
    const th = 9;
    if (broken) {
      g.strokeStyle = '#4a514d'; g.setLineDash([3, 3]); g.lineWidth = 1.4;
      g.strokeRect(-L / 2, -th / 2, L, th);
      g.setLineDash([]);
      g.fillStyle = '#2b3330';
      for (let i = 0; i < 5; i++) {
        const x = -L / 2 + 4 + i * (L - 8) / 4;
        g.fillRect(x - 1.5, (i % 2 ? -1 : 1.2), 3, 2.2);
      }
      return;
    }
    g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(-L / 2 + 1.5, -th / 2 + 2.6, L, th);
    g.fillStyle = metal(g, 0, -th / 2, 0, th / 2, '#4c5a54', '#141a18'); g.fillRect(-L / 2, -th / 2, L, th);
    g.strokeStyle = '#060908'; g.lineWidth = .8; g.strokeRect(-L / 2, -th / 2, L, th);
    g.fillStyle = '#0b0705'; g.fillRect(-L / 2 + 5, -2.6, L - 10, 5.2);
    const heat = oc ? 1 : .55 + .22 * Math.sin(t * 6);
    g.save();
    g.globalCompositeOperation = 'lighter';
    const hg = g.createLinearGradient(0, -2.6, 0, 2.6);
    hg.addColorStop(0, 'rgba(240,110,40,0)');
    hg.addColorStop(.5, oc ? `rgba(255,225,160,${heat})` : `rgba(255,150,60,${heat})`);
    hg.addColorStop(1, 'rgba(240,110,40,0)');
    g.fillStyle = hg; g.fillRect(-L / 2 + 5, -2.6, L - 10, 5.2);
    g.restore();
    g.fillStyle = '#2b3531';
    for (let x = -L / 2 + 7.5; x < L / 2 - 6; x += 4.2) g.fillRect(x, -2.6, 1.3, 5.2);
    for (const sx of [-1, 1]) {
      const px = sx * L / 2;
      g.fillStyle = metal(g, px - 4, -7, px + 4, 7, '#6d7b74', '#1b2321');
      g.beginPath(); g.roundRect(px - 4, -7, 8, 14, 2); g.fill();
      g.strokeStyle = '#060908'; g.lineWidth = .8; g.stroke();
      g.fillStyle = oc ? '#ffd08a' : '#d19a52'; g.fillRect(px - 2.6, -5.4, 5.2, 1.7);
      g.fillStyle = '#090d0c'; circ(g, px, 2.6, 1.2); g.fill();
    }
  }

  // ------------------ Savunma birimleri (katmanlı vektör) ------------------
  function drawUnit(g, type, x, y, size, st = {}) {
    const ang = st.ang ?? -0.8, t = st.t ?? 0, kick = st.kick || 0, s = st.s || {};
    const col = type === 'sys' ? '#d19a52' : DEF[type].color;
    g.save();
    g.translate(x, y);
    const k = size / 14;
    g.scale(k, k);
    if (st.oc) { g.save(); g.globalCompositeOperation = 'lighter'; glow(g, 0, 0, 26, '#f0a04b', 1); g.restore(); }

    switch (type) {
      case 'scan': {
        plate(g, 8, 14, TAU / 16, col); screws(g, 4, 11.3, TAU / 8);
        g.strokeStyle = rgba(col, .5); g.lineWidth = 1; circ(g, 0, 0, 9.2); g.stroke();
        g.rotate(ang);
        const rc = kick * 3.2, bars = s.f1 === 'b' ? [-2.9, 2.9] : [0], bl = s.f2 === 'b' ? 21 : 17.5;
        g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.roundRect(-6, -5.6, 12.5, 13.6, 3.5); g.fill();
        for (const by of bars) {
          g.fillStyle = metal(g, 0, by - 1.9, 0, by + 1.9, '#5c6a63', '#161c1a'); g.fillRect(2 - rc, by - 1.8, bl - 2, 3.6);
          g.fillStyle = '#0a0e0d'; g.fillRect(bl - rc - 1.2, by - 2.4, 2.8, 4.8);
          g.fillStyle = col; g.fillRect(bl - rc - .5, by - 1.1, 1.4, 2.2);
        }
        if (s.f2 === 'b') {
          g.fillStyle = metal(g, 0, -6, 0, -3, '#56645d', '#151b19'); g.fillRect(-1, -6.4, 11, 2.6);
          lens(g, 10.4, -5.1, 1.5, col);
        }
        g.fillStyle = metal(g, -6, -6, 6, 6, '#5f6e67', '#1a2220'); g.beginPath(); g.roundRect(-7, -6.5, 12.5, 13, 3.5); g.fill();
        g.strokeStyle = '#060908'; g.lineWidth = .8; g.stroke();
        g.fillStyle = 'rgba(255,255,255,.13)'; g.fillRect(-5.6, -5.7, 9, 1.1);
        g.fillStyle = '#0b0f0e'; g.fillRect(-6.4, -3, 1.6, 6);
        g.fillStyle = rgba(col, .8); g.fillRect(-6.2, -2.2, 1.1, 1.2); g.fillRect(-6.2, 1, 1.1, 1.2);
        lens(g, -.8, 0, 3.1, col);
        if (kick > .5) {
          g.globalCompositeOperation = 'lighter';
          for (const by of bars) {
            glow(g, bl + 2.5 - rc, by, 7 * kick, col, 1.6);
            g.fillStyle = 'rgba(255,255,255,.9)'; circ(g, bl + 1.6 - rc, by, 1.4 * kick); g.fill();
          }
          g.globalCompositeOperation = 'source-over';
        }
        break;
      }
      case 'hunt': {
        plate(g, 4, 15.5, TAU / 8, col); screws(g, 4, 12.4, TAU / 8);
        for (let i = 0; i < 3; i++) {
          const a = -Math.PI / 2 + i * TAU / 3, px = Math.cos(a) * 8.4, py = Math.sin(a) * 8.4;
          g.fillStyle = '#0a0f0d'; circ(g, px, py, 3.9); g.fill();
          g.strokeStyle = rgba(col, .6); g.lineWidth = .9; g.stroke();
          g.fillStyle = rgba('#8ee6ff', .25 + .3 * (Math.sin(t * 3 + i * 2) * .5 + .5)); circ(g, px, py, 1.2); g.fill();
          if (st.icon) drawDrone(g, px, py, a, col, .62);
        }
        g.fillStyle = metal(g, -4, -4, 4, 4, '#61706a', '#1a2220'); circ(g, 0, 0, 4.3); g.fill();
        g.strokeStyle = '#060908'; g.lineWidth = .8; g.stroke();
        g.rotate(t * 2.4);
        g.strokeStyle = col; g.lineWidth = 1.5;
        g.beginPath(); g.arc(0, 0, 2.9, -1, 1); g.stroke();
        g.beginPath(); g.moveTo(0, 0); g.lineTo(3.3, 0); g.stroke();
        g.fillStyle = '#8ee6ff'; circ(g, 3.6, 0, .85); g.fill();
        break;
      }
      case 'bomb': {
        plate(g, 6, 15, 0, col); screws(g, 3, 12.3, Math.PI / 6);
        g.fillStyle = '#0b100e'; circ(g, 0, 0, 9.6); g.fill();
        g.strokeStyle = rgba(col, .55); g.lineWidth = 1; g.stroke();
        g.rotate(ang);
        const rc = kick * 3.4, w = s.f1 === 'a' ? 6.2 : 5.2;
        g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(-3, -w + 1.4, 15.5 - rc, w * 2);
        g.fillStyle = metal(g, 0, -w, 0, w, '#6a7871', '#182020'); g.beginPath(); g.roundRect(-4 - rc * .3, -w, 16.4 - rc, w * 2, 2); g.fill();
        g.strokeStyle = '#060908'; g.lineWidth = .8; g.stroke();
        g.fillStyle = 'rgba(0,0,0,.4)'; g.fillRect(2.4 - rc, -w, 1.4, w * 2); g.fillRect(6.4 - rc, -w, 1.4, w * 2);
        g.fillStyle = 'rgba(255,255,255,.14)'; g.fillRect(-3.4 - rc * .3, -w + .8, 15 - rc, 1);
        g.fillStyle = '#080b0a'; g.beginPath(); g.ellipse(12.3 - rc, 0, 1.9, w - .7, 0, 0, TAU); g.fill();
        const ready = 1 - kick;
        g.fillStyle = col; g.beginPath(); g.ellipse(11.9 - rc, 0, 1.1, (w - 2.2) * Math.max(.25, ready), 0, 0, TAU); g.fill();
        if (!st.icon) { g.globalCompositeOperation = 'lighter'; glow(g, 12 - rc, 0, 6, col, ready * (.5 + .3 * Math.sin(t * 4))); g.globalCompositeOperation = 'source-over'; }
        if (s.f1 === 'b') {
          for (const sy of [-1, 1]) {
            g.fillStyle = metal(g, -4, sy * w, 0, sy * (w + 3), '#56645d', '#151b19');
            g.beginPath(); g.roundRect(-3, sy > 0 ? w - .5 : -w - 2.5, 7, 3, 1); g.fill();
          }
        }
        g.fillStyle = metal(g, -6, -3, 0, 3, '#61706a', '#1a2220'); circ(g, -3.2, 0, 3.7); g.fill();
        g.strokeStyle = '#060908'; g.lineWidth = .8; g.stroke();
        g.fillStyle = col; circ(g, -3.2, 0, 1.2); g.fill();
        break;
      }
      case 'heur': {
        plate(g, 8, 14, TAU / 16, col); screws(g, 4, 11.4, TAU / 8);
        g.save(); g.rotate(t * .9);
        g.strokeStyle = rgba(col, .85); g.lineWidth = 1.8;
        for (let i = 0; i < 6; i++) { g.beginPath(); g.arc(0, 0, 10.4, i * TAU / 6 + .14, (i + 1) * TAU / 6 - .14); g.stroke(); }
        g.restore();
        g.fillStyle = metal(g, -8, -8, 8, 8, '#55635c', '#0e1312'); circ(g, 0, 0, 8.2); g.fill();
        g.strokeStyle = '#060908'; g.lineWidth = .8; g.stroke();
        g.fillStyle = '#040706'; circ(g, 0, 0, 6.4); g.fill();
        const ex = Math.cos(ang) * 2.1, ey = Math.sin(ang) * 2.1;
        g.save(); g.globalCompositeOperation = 'lighter'; glow(g, ex, ey, 8, col, .5 + kick * .9); g.restore();
        lens(g, ex, ey, 3.9, col);
        g.fillStyle = '#060807'; g.beginPath(); g.ellipse(ex + Math.cos(ang) * .7, ey + Math.sin(ang) * .7, 1.1, 2, ang, 0, TAU); g.fill();
        g.fillStyle = 'rgba(255,255,255,.9)'; circ(g, ex - 1.4, ey - 1.5, .8); g.fill();
        break;
      }
      case 'zap': {
        plate(g, 4, 15.5, TAU / 8, col);
        g.strokeStyle = 'rgba(209,154,82,.55)'; g.lineWidth = 1;
        for (const [cx, cy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { g.beginPath(); g.moveTo(cx * 9.3, cy * 9.3); g.lineTo(cx * 5.6, cy * 5.6); g.stroke(); }
        for (const [cx, cy] of [[-9.3, -9.3], [9.3, -9.3], [-9.3, 9.3], [9.3, 9.3]]) {
          g.fillStyle = metal(g, cx - 3, cy - 3, cx + 3, cy + 3, '#b0bdb6', '#38443f'); circ(g, cx, cy, 3.1); g.fill();
          g.strokeStyle = '#060908'; g.lineWidth = .7; g.stroke();
          g.fillStyle = rgba(col, .9); circ(g, cx, cy, 1.1); g.fill();
        }
        for (const [r, c] of [[8.4, '#6e4920'], [7, '#d39a55'], [5.6, '#6e4920']]) { g.strokeStyle = c; g.lineWidth = 1.5; circ(g, 0, 0, r); g.stroke(); }
        g.save(); g.globalCompositeOperation = 'lighter'; glow(g, 0, 0, 11, col, .55 + .9 * kick + .2 * Math.sin(t * 9)); g.restore();
        lens(g, 0, 0, 4.4, col);
        g.save(); g.globalCompositeOperation = 'lighter'; g.strokeStyle = rgba(col, .9); g.lineWidth = .9; g.lineCap = 'round';
        const n = st.icon ? 2 : (Math.sin(t * 13) > .3 ? 1 : 0) + (kick > .3 ? 3 : 0);
        for (let i = 0; i < n; i++) {
          let a = st.icon ? -0.6 + i * 2.6 : Math.random() * TAU, rr = 4.4;
          g.beginPath(); g.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
          for (let j = 0; j < 3; j++) { rr += 2.5; a += st.icon ? (j % 2 ? .4 : -.4) : (Math.random() - .5) * 1.1; g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
          g.stroke();
        }
        g.restore();
        break;
      }
      case 'sandbox': {
        g.rotate(st.icon ? -0.55 : ang);
        g.fillStyle = 'rgba(0,0,0,.5)'; g.beginPath(); g.roundRect(-12, -13, 26, 28, 4); g.fill();
        g.fillStyle = metal(g, -12, -14, 12, 14, '#4c5a54', '#121816'); g.beginPath(); g.roundRect(-13, -14, 26, 28, 4); g.fill();
        g.strokeStyle = '#060908'; g.lineWidth = 1; g.stroke();
        g.fillStyle = '#070a09'; g.beginPath(); g.roundRect(-9.5, -10.5, 19, 21, 2.5); g.fill();
        const fill = st.icon ? .5 : Math.min(1, (st.n || 0) / (s.cap || 5)), proc = st.proc > 0;
        g.save(); g.globalCompositeOperation = 'lighter';
        glow(g, 0, 0, 13, proc ? '#ffd060' : col, proc ? .7 + .3 * Math.sin(t * 14) : .25 + fill * .7); g.restore();
        g.strokeStyle = rgba(col, .85); g.lineWidth = .8;
        for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(i * 3.6, -10); g.lineTo(i * 3.6, 10); g.stroke(); }
        g.beginPath(); g.moveTo(-9, -3.5); g.lineTo(9, -3.5); g.moveTo(-9, 3.5); g.lineTo(9, 3.5); g.stroke();
        const segs = Math.max(1, s.cap || 5), on = Math.round(fill * segs);
        for (let i = 0; i < segs; i++) {
          const sx = -11 + (i + .5) * 22 / segs;
          g.fillStyle = i < on ? (proc ? '#ffd060' : col) : '#1d2622';
          g.fillRect(sx - 22 / segs / 2 + .5, 11.4, 22 / segs - 1, 1.8);
        }
        for (const sx of [-1, 1]) { g.fillStyle = '#d19a52'; g.fillRect(sx * 12.2 - 1, -6, 2, 12); }
        if (kick > .3) { g.save(); g.globalCompositeOperation = 'lighter'; glow(g, 0, 0, 18 * kick, '#ffffff', .8); g.restore(); }
        break;
      }
      case 'boost': {
        plate(g, 8, 14.5, TAU / 16, col); screws(g, 4, 11.6, TAU / 8);
        g.save(); g.globalCompositeOperation = 'lighter';
        for (let i = 0; i < 2; i++) {
          const ph = ((t * .8 + i * .5) % 1);
          g.strokeStyle = rgba(col, .6 * (1 - ph)); g.lineWidth = 1.2; circ(g, 0, 0, 5 + ph * 9); g.stroke();
        }
        g.restore();
        g.fillStyle = metal(g, -5, -5, 5, 5, '#6a7871', '#1a2220'); circ(g, 0, 0, 5.2); g.fill();
        g.strokeStyle = '#060908'; g.lineWidth = .8; g.stroke();
        g.save(); g.rotate(t * 1.6);
        g.fillStyle = metal(g, -2, -7, 2, 0, '#e8ece6', '#7b857f'); g.beginPath(); g.ellipse(0, -2.2, 6.2, 3, 0, Math.PI, TAU); g.fill();
        g.strokeStyle = '#1a2220'; g.lineWidth = .8; g.stroke();
        g.strokeStyle = '#3a4741'; g.lineWidth = 1.1; g.beginPath(); g.moveTo(0, -2.2); g.lineTo(0, -6.5); g.stroke();
        g.fillStyle = col; circ(g, 0, -7, 1.3); g.fill();
        g.restore();
        lens(g, 0, 1.5, 1.8, col);
        break;
      }
      case 'wall': {
        g.rotate(st.icon ? -0.55 : 0);
        drawBarrier(g, 24, t, st.oc, false);
        break;
      }
      case 'sys': {
        g.fillStyle = 'rgba(0,0,0,.45)'; g.beginPath(); g.roundRect(-8.6, -7.4, 19, 19, 3); g.fill();
        g.fillStyle = '#c08a4a';
        for (let i = -1; i <= 1; i++) {
          const o = i * 5.2 - 1;
          g.fillRect(o, -12.5, 2, 3.5); g.fillRect(o, 9, 2, 3.5);
          g.fillRect(-12.5, o, 3.5, 2); g.fillRect(9, o, 3.5, 2);
        }
        g.fillStyle = metal(g, -9, -9, 9, 9, '#3a4741', '#0f1513'); g.beginPath(); g.roundRect(-9.5, -9.5, 19, 19, 2.5); g.fill();
        g.strokeStyle = '#060908'; g.lineWidth = .9; g.stroke();
        g.strokeStyle = 'rgba(255,240,215,.14)'; g.lineWidth = .7; g.strokeRect(-7.8, -7.8, 15.6, 15.6);
        g.save(); g.globalCompositeOperation = 'lighter'; glow(g, 0, 0, 9, col, .7); g.restore();
        g.fillStyle = metal(g, -4.5, -4.5, 4.5, 4.5, '#f0bf78', '#8a5a26'); g.fillRect(-4.6, -4.6, 9.2, 9.2);
        g.fillStyle = '#2a1a0a'; g.fillRect(-2.6, -2.6, 5.2, 5.2);
        g.fillStyle = '#f0bf78'; g.fillRect(-1.1, -1.1, 2.2, 2.2);
        g.fillStyle = '#6f7c76'; circ(g, -6.3, -6.3, .9); g.fill();
        break;
      }
    }
    g.restore();
  }

  // ------------------ Yetenek ağacı düğüm simgeleri (24×24 kutu) ------------------
  function drawIcon(g, name, x, y, size, col) {
    g.save();
    g.translate(x, y);
    g.scale(size / 24, size / 24);
    g.strokeStyle = col; g.fillStyle = col; g.lineWidth = 2; g.lineCap = 'round'; g.lineJoin = 'round';
    const L = (...p) => { g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.stroke(); };
    const C = (cx, cy, r, fill) => { circ(g, cx, cy, r); fill ? g.fill() : g.stroke(); };
    const dart = (dx, dy, s) => {
      g.beginPath(); g.moveTo(dx + s, dy); g.lineTo(dx - s * .75, dy - s * .8); g.lineTo(dx - s * .3, dy); g.lineTo(dx - s * .75, dy + s * .8); g.closePath(); g.fill();
    };
    const shield = () => {
      g.beginPath(); g.moveTo(0, -11); g.lineTo(9, -7.5); g.lineTo(8.4, 2);
      g.quadraticCurveTo(6, 8.5, 0, 11); g.quadraticCurveTo(-6, 8.5, -8.4, 2); g.lineTo(-9, -7.5); g.closePath(); g.stroke();
    };
    const arrowArc = (r, a0, a1) => {
      g.beginPath(); g.arc(0, 0, r, a0, a1); g.stroke();
      const ex = Math.cos(a1) * r, ey = Math.sin(a1) * r, ta = a1 + Math.PI / 2;
      g.beginPath();
      g.moveTo(ex + Math.cos(ta) * 3.2, ey + Math.sin(ta) * 3.2);
      g.lineTo(ex + Math.cos(ta - 2.2) * 3.6, ey + Math.sin(ta - 2.2) * 3.6);
      g.lineTo(ex + Math.cos(ta + 2.2) * 3.6, ey + Math.sin(ta + 2.2) * 3.6);
      g.closePath(); g.fill();
    };

    switch (name) {
      case 'dmg': {
        g.beginPath();
        for (let i = 0; i < 16; i++) { const r = i % 2 ? 4.3 : 10.5, a = i * Math.PI / 8 - Math.PI / 2; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
        g.closePath(); g.fill(); break;
      }
      case 'dmgrng': {
        g.beginPath();
        for (let i = 0; i < 16; i++) { const r = i % 2 ? 2.8 : 6.5, a = i * Math.PI / 8 - Math.PI / 2; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
        g.closePath(); g.fill();
        g.lineWidth = 2;
        for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(0, 0, 10.5, i * Math.PI / 2 + .25, i * Math.PI / 2 + Math.PI / 2 - .25); g.stroke(); }
        break;
      }
      case 'dmgbig': {
        g.beginPath();
        for (let i = 0; i < 16; i++) { const r = i % 2 ? 4.8 : 11.5, a = i * Math.PI / 8 - Math.PI / 2; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
        g.closePath(); g.lineWidth = 2; g.stroke();
        g.beginPath();
        for (let i = 0; i < 12; i++) { const r = i % 2 ? 2.4 : 5.6, a = i * Math.PI / 6 - Math.PI / 2; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
        g.closePath(); g.fill(); break;
      }
      case 'wallup':
        g.lineWidth = 1.8; g.strokeRect(-10, 1, 20, 9);
        L(-10, 5.5, 10, 5.5); L(0, 1, 0, 5.5); L(-5, 5.5, -5, 10); L(5, 5.5, 5, 10);
        g.beginPath(); g.moveTo(0, -2); g.bezierCurveTo(-6, -4, -4, -9, -1, -12);
        g.bezierCurveTo(0, -8, 5, -8, 4, -4); g.bezierCurveTo(4, -2, 2, -2, 0, -2); g.fill(); break;
      case 'cap':     g.lineWidth = 2.2; L(-10, -1, -10, 10, 10, 10, 10, -1); L(0, -12, 0, 4); L(-5, -1, 0, 4, 5, -1); break;
      case 'capfast': g.lineWidth = 2.2; L(-10, -1, -10, 10, 10, 10, 10, -1); L(-4, -12, -4, 4); L(4, -12, 4, 4); L(-8, 0, -4, 4, 0, 0); L(0, 0, 4, 4, 8, 0); break;
      case 'buff':    g.lineWidth = 2.2; C(0, 0, 10.5); L(0, 6, 0, -6); L(-5, -1, 0, -6, 5, -1); break;
      case 'pierce':  C(-2, 0, 3.6); C(5.5, 0, 3.6); g.lineWidth = 2.4; L(-11, 0, 9, 0); L(5.5, -4, 10.5, 0, 5.5, 4); break;
      case 'twin':    g.lineWidth = 2.8; L(-6, -4.5, 8, -4.5); L(-6, 4.5, 8, 4.5); C(10, -4.5, 1.7, 1); C(10, 4.5, 1.7, 1); g.lineWidth = 2; g.strokeRect(-11, -8, 6, 16); break;
      case 'mark':    C(0, 0, 7.5); L(0, -11.5, 0, -4.5); L(0, 4.5, 0, 11.5); L(-11.5, 0, -4.5, 0); L(4.5, 0, 11.5, 0); C(0, 0, 1.9, 1); break;
      case 'snipe':   C(4, 0, 6.5); L(4, -3, 4, 3); L(1, 0, 7, 0); L(-11.5, 0, -2.5, 0); L(-11.5, -3.5, -11.5, 3.5); break;
      case 'swarm':   dart(-5, -6, 3.4); dart(6, -6, 3.4); dart(.5, 0, 3.4); dart(-5, 6, 3.4); dart(6, 6, 3.4); break;
      case 'heavy':   dart(1, 0, 10); break;
      case 'prey':    poly(g, 6, 10, 0); g.stroke(); g.lineWidth = 2.2; L(-4, 5, 1, -6); L(0, 6.5, 5, -4.5); L(-7.5, 2, -3, -7); break;
      case 'patrol':  g.lineWidth = 2.2; arrowArc(8.5, -.4, Math.PI * 1.55); C(0, 0, 2.4, 1); break;
      case 'thick':   g.strokeRect(-10.5, -7.5, 21, 15); L(-10.5, 0, 10.5, 0); L(-3, -7.5, -3, 0); L(5, -7.5, 5, 0); L(1, 0, 1, 7.5); L(-7, 0, -7, 7.5); break;
      case 'fire':
        g.beginPath(); g.moveTo(0, -11.5); g.bezierCurveTo(7, -4, 10, 2, 6.5, 7.5); g.bezierCurveTo(4, 11.5, -4, 11.5, -6.5, 7.5);
        g.bezierCurveTo(-9.5, 2.5, -5.5, -2, -3, -5.5); g.bezierCurveTo(-2.5, -1.5, -.5, 0, 1, -2); g.bezierCurveTo(2, -5, 1, -8.5, 0, -11.5); g.fill();
        g.fillStyle = 'rgba(0,0,0,.45)'; g.beginPath(); g.moveTo(.5, 1); g.bezierCurveTo(4, 4, 4, 9, 0, 9.5); g.bezierCurveTo(-3.5, 9.5, -4, 5, -1.5, 3); g.fill(); break;
      case 'repair':  g.lineWidth = 2.2; arrowArc(8.5, -.2, Math.PI * 1.6); g.lineWidth = 2.6; L(-3.5, 0, 3.5, 0); L(0, -3.5, 0, 3.5); break;
      case 'freeze':
        for (let i = 0; i < 3; i++) {
          const a = i * Math.PI / 3 + Math.PI / 2, c = Math.cos(a), s = Math.sin(a);
          L(-c * 10.5, -s * 10.5, c * 10.5, s * 10.5);
          for (const sg of [-1, 1]) {
            const bx = sg * c * 7, by = sg * s * 7;
            L(bx + (-s) * 3 + sg * c * 2.5, by + c * 3 + sg * s * 2.5, bx, by, bx - (-s) * 3 + sg * c * 2.5, by - c * 3 + sg * s * 2.5);
          }
        }
        break;
      case 'wide':    C(0, 0, 3, 1); C(0, 0, 6.8); g.setLineDash([2.5, 3]); C(0, 0, 10.6); g.setLineDash([]); break;
      case 'cluster': g.lineWidth = 1.4; L(0, 0, -8, -6.5); L(0, 0, 8, -6.5); L(0, 0, 0, 9.5); C(0, 0, 4.6, 1); C(-8, -6.5, 2.6, 1); C(8, -6.5, 2.6, 1); C(0, 9.5, 2.6, 1); break;
      case 'linger':
        g.globalAlpha = .35; g.beginPath(); g.ellipse(0, 6.5, 10.5, 4.2, 0, 0, TAU); g.fill();
        g.globalAlpha = 1; g.beginPath(); g.ellipse(0, 6.5, 10.5, 4.2, 0, 0, TAU); g.stroke();
        for (const wx of [-5, 0, 5]) { g.beginPath(); g.moveTo(wx, 3); g.bezierCurveTo(wx - 3, 0, wx + 3, -3, wx, -6); g.bezierCurveTo(wx - 2, -8, wx + 1, -10, wx, -11); g.stroke(); }
        break;
      case 'rapid':    g.lineWidth = 2.6; L(-10, -7, -3.5, 0, -10, 7); L(-2, -7, 4.5, 0, -2, 7); g.globalAlpha = .5; L(6, -7, 11.5, 0, 6, 7); break;
      case 'wideeye':
        g.beginPath(); g.moveTo(-8, 0); g.quadraticCurveTo(0, -7.5, 8, 0); g.quadraticCurveTo(0, 7.5, -8, 0); g.stroke(); C(0, 0, 2.5, 1);
        L(-11.5, -6, -11.5, -11.5, -6, -11.5); L(6, -11.5, 11.5, -11.5, 11.5, -6); L(11.5, 6, 11.5, 11.5, 6, 11.5); L(-6, 11.5, -11.5, 11.5, -11.5, 6); break;
      case 'sigbreak': shield(); g.lineWidth = 2.2; L(-1, -11, 2, -4, -2, 0, 2.5, 5, 0, 11); break;
      case 'ray':      C(-8.5, 0, 3, 1); g.lineWidth = 2.6; L(-5, 0, 11.5, 0); g.lineWidth = 1.8; C(1, 0, 3.2); C(7.5, 0, 3.2); break;
      case 'multi':    C(-8, 0, 3, 1); g.lineWidth = 1.8; L(-8, 0, 7, -8); L(-8, 0, 8.5, 0); L(-8, 0, 7, 8); C(8, -8.5, 2.6); C(9.5, 0, 2.6); C(8, 8.5, 2.6); break;
      case 'longchain':for (let i = -1; i <= 1; i++) { g.beginPath(); g.ellipse(i * 7, 0, 4.8, 2.9, 0, 0, TAU); g.stroke(); } break;
      case 'surge':    g.beginPath(); g.moveTo(2.5, -11.5); g.lineTo(-7.5, 1.5); g.lineTo(-1, 1.5); g.lineTo(-3, 11.5); g.lineTo(7.5, -2); g.lineTo(1, -2); g.closePath(); g.fill(); break;
      case 'stun':     C(0, 0, 9.5); g.lineWidth = 3; L(-3, -4.5, -3, 4.5); L(3, -4.5, 3, 4.5); break;
      case 'stack':    g.fillRect(-10, 3, 5, 7); g.fillRect(-2.5, -2, 5, 12); g.fillRect(5, -8, 5, 18); g.lineWidth = 1.8; L(-10, -4, -3, -9); L(-6.5, -9.5, -3, -9, -3.5, -5.5); break;
      case 'shield':   shield(); g.lineWidth = 2.4; L(-4, 0, 4, 0); L(0, -4, 0, 4); break;
      case 'shield2':  shield(); g.lineWidth = 2.2; L(-4, -1, 0, -4.5, 4, -1); L(-4, 4, 0, .5, 4, 4); break;
      case 'battery':  g.strokeRect(-11, -6, 19, 12); g.fillRect(8, -2.6, 3, 5.2); g.fillRect(-8.5, -3.5, 4, 7); g.fillRect(-3.5, -3.5, 4, 7); g.globalAlpha = .3; g.fillRect(1.5, -3.5, 4, 7); break;
      case 'coins':    poly(g, 6, 9.5, Math.PI / 6); g.stroke(); g.lineWidth = 2.4; L(-3.5, 0, 3.5, 0); L(0, -3.5, 0, 3.5); g.lineWidth = 1.6; L(9, -11, 9, -6); L(6.5, -8.5, 11.5, -8.5); break;
      case 'fan':
        C(0, 0, 10.5);
        for (let i = 0; i < 3; i++) { g.save(); g.rotate(i * TAU / 3); g.beginPath(); g.moveTo(0, -1.5); g.quadraticCurveTo(5, -8.5, 1, -8.5); g.quadraticCurveTo(-2.5, -6, 0, -1.5); g.fill(); g.restore(); }
        C(0, 0, 2.2, 1); break;
      case 'sink':     g.fillRect(-11, 5, 22, 4); for (let fx = -9; fx <= 9; fx += 4.5) L(fx, 5, fx, -9); break;
      case 'deep':     C(-2, -2, 7); g.lineWidth = 3; L(3.5, 3.5, 10, 10); g.lineWidth = 2; g.strokeRect(-5, -5, 6, 6); break;
      case 'sticky':
        g.beginPath(); g.moveTo(0, -11); g.bezierCurveTo(7, -2, 8, 3, 8, 5); g.arc(0, 5, 8, 0, Math.PI); g.bezierCurveTo(-8, 3, -7, -2, 0, -11); g.fill();
        g.fillStyle = 'rgba(0,0,0,.4)'; circ(g, -3, 4, 2.2); g.fill(); break;
      case 'burst':    for (let i = 0; i < 8; i++) { const a = i * TAU / 8; L(Math.cos(a) * 5.5, Math.sin(a) * 5.5, Math.cos(a) * 11, Math.sin(a) * 11); } C(0, 0, 3.6, 1); break;
      case 'wideband':
        L(0, -4, 0, 11); L(-4, 11, 4, 11); C(0, -5, 2, 1);
        g.beginPath(); g.arc(0, -5, 6, -2.4, -.74); g.stroke();
        g.beginPath(); g.arc(0, -5, 10.5, -2.5, -.64); g.stroke();
        g.beginPath(); g.arc(0, -5, 6, .74, 2.4); g.stroke(); break;
      case 'focus':
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          L(dx * 11, dy * 11, dx * 4.5, dy * 4.5);
          L(dx * 4.5 + dy * 3 + dx * 3, dy * 4.5 + dx * 3 + dy * 3, dx * 4.5, dy * 4.5, dx * 4.5 - dy * 3 + dx * 3, dy * 4.5 - dx * 3 + dy * 3);
        }
        C(0, 0, 1.8, 1); break;
      case 'dmgpatch':
        g.save(); g.rotate(-Math.PI / 4); g.beginPath(); g.roundRect(-11, -4.5, 22, 9, 4.5); g.stroke(); g.fillRect(-3.5, -3.5, 7, 7); g.restore();
        g.fillStyle = 'rgba(0,0,0,.55)'; circ(g, 0, 0, 1); g.fill(); break;
      case 'turbo':
        g.beginPath(); g.arc(0, 4, 10, Math.PI, TAU); g.stroke();
        g.lineWidth = 1.6;
        for (let i = 0; i < 5; i++) { const a = Math.PI + i * Math.PI / 4; L(Math.cos(a) * 10, 4 + Math.sin(a) * 10, Math.cos(a) * 7.5, 4 + Math.sin(a) * 7.5); }
        g.lineWidth = 2.6; L(0, 4, 7, -3); C(0, 4, 2.2, 1); break;
    }
    g.restore();
  }

  function iconCanvas(type, size = 36) {
    const [c, g] = mkCanvas(size);
    drawUnit(g, type, size / 2, size / 2 - .5, size * .4, { icon:true, s: type === 'sys' ? {} : sv.dstats(type) });
    return c;
  }

  function nodeIcon(ic, size, col) {
    const [c, g] = mkCanvas(size);
    drawIcon(g, ic, size / 2, size / 2, size * .8, col);
    return c;
  }

  // ------------------ Düşman sprite önbelleği ------------------
  const SPR = {};

  function bodyGrad(g, r, col, x = 0, y = 0) {
    const gr = g.createRadialGradient(x - r * .35, y - r * .4, r * .1, x, y, r * 1.05);
    gr.addColorStop(0, shade(col, .45));
    gr.addColorStop(.45, col);
    gr.addColorStop(1, shade(col, -.5));
    return gr;
  }

  function enemyShape(g, type, r, col) {
    const dark = shade(col, -.65);
    g.lineJoin = 'round'; g.lineCap = 'round';
    switch (type) {
      case 'virus':
        g.strokeStyle = shade(col, -.25); g.lineWidth = 1.1;
        for (let i = 0; i < 8; i++) {
          const a = i * TAU / 8, c = Math.cos(a), s = Math.sin(a);
          g.beginPath(); g.moveTo(c * r * .8, s * r * .8); g.lineTo(c * (r + 2.5), s * (r + 2.5)); g.stroke();
          g.fillStyle = shade(col, .3); circ(g, c * (r + 2.7), s * (r + 2.7), 1.05); g.fill();
        }
        g.fillStyle = bodyGrad(g, r, col); circ(g, 0, 0, r); g.fill(); g.strokeStyle = dark; g.lineWidth = .8; g.stroke();
        g.fillStyle = 'rgba(50,0,0,.32)'; circ(g, r * .32, r * .25, r * .27); g.fill(); circ(g, -r * .18, r * .5, r * .15); g.fill(); circ(g, r * .1, -r * .15, r * .12); g.fill();
        g.fillStyle = 'rgba(255,255,255,.6)'; g.beginPath(); g.ellipse(-r * .36, -r * .4, r * .28, r * .16, -.6, 0, TAU); g.fill();
        break;
      case 'worm':
        for (const [sx, sk] of [[-10.5, .5], [-7.2, .66], [-3.8, .83], [0, 1]]) {
          const rr = r * sk; g.fillStyle = bodyGrad(g, rr, col, sx, 0); circ(g, sx, 0, rr); g.fill(); g.strokeStyle = dark; g.lineWidth = .7; g.stroke();
        }
        for (const sy of [-1, 1]) { g.fillStyle = '#f4f8e8'; circ(g, r * .36, sy * r * .42, r * .3); g.fill(); g.fillStyle = '#0b0d08'; circ(g, r * .46, sy * r * .42, r * .15); g.fill(); }
        break;
      case 'trojan':
        g.fillStyle = bodyGrad(g, r * 1.25, col); g.beginPath(); g.roundRect(-r, -r, 2 * r, 2 * r, 2.6); g.fill(); g.strokeStyle = dark; g.lineWidth = .9; g.stroke();
        g.strokeStyle = 'rgba(70,35,5,.6)'; g.lineWidth = .8; g.beginPath(); g.moveTo(-r * .15, -r); g.lineTo(-r * .15, r); g.moveTo(-r, 0); g.lineTo(-r * .15, 0); g.stroke();
        g.fillStyle = 'rgba(60,30,5,.75)'; for (const [px, py] of [[-.68, -.68], [-.68, .68], [-.42, -.3], [-.42, .3]]) { circ(g, px * r, py * r, .9); g.fill(); }
        g.fillStyle = '#1c0f04'; g.beginPath(); g.roundRect(r * .22, -r * .62, r * .6, r * 1.24, 1.2); g.fill();
        g.fillStyle = '#ff5a3c'; g.fillRect(r * .42, -r * .46, r * .2, r * .92);
        g.fillStyle = 'rgba(255,255,255,.28)'; g.fillRect(-r + 1.2, -r + 1, 2 * r - 2.4, 1.1);
        break;
      case 'spy':
        g.fillStyle = bodyGrad(g, r * 1.2, col); g.beginPath(); g.moveTo(r + 3, 0); g.lineTo(-r * .6, -r * 1.05); g.lineTo(-r * .12, 0); g.lineTo(-r * .6, r * 1.05); g.closePath(); g.fill();
        g.strokeStyle = '#27302d'; g.lineWidth = .8; g.stroke();
        g.fillStyle = '#6fe3ff'; g.beginPath(); g.ellipse(r * .55, 0, r * .48, r * .17, 0, 0, TAU); g.fill();
        break;
      case 'bot': case 'mini': {
        const nub = r > 4 ? 2 : 1.4;
        g.fillStyle = shade(col, -.35);
        for (let i = 0; i < 4; i++) { const a = i * TAU / 4 + TAU / 8; g.save(); g.rotate(a); g.fillRect(r * .7, -nub / 2, r * .55, nub); g.restore(); }
        g.fillStyle = bodyGrad(g, r, col); circ(g, 0, 0, r * .92); g.fill(); g.strokeStyle = dark; g.lineWidth = .8; g.stroke();
        g.fillStyle = shade(col, -.7); circ(g, 0, 0, r * .55); g.fill();
        g.fillStyle = '#f3dcff'; circ(g, 0, 0, r * .28); g.fill();
        break;
      }
      case 'rootkit':
        g.fillStyle = bodyGrad(g, r * 1.2, col); poly(g, 6, r, 0); g.fill(); g.strokeStyle = dark; g.lineWidth = .9; g.stroke();
        g.strokeStyle = 'rgba(10,30,25,.7)'; g.lineWidth = .9; poly(g, 6, r * .62, 0); g.stroke();
        g.fillStyle = '#0d1f1a'; g.beginPath(); g.moveTo(r * .85, 0); g.lineTo(r * .2, -r * .4); g.lineTo(r * .2, r * .4); g.closePath(); g.fill();
        g.fillStyle = '#7dffd6'; circ(g, r * .42, 0, r * .14); g.fill();
        g.fillStyle = 'rgba(255,255,255,.3)'; g.beginPath(); g.ellipse(-r * .35, -r * .45, r * .3, r * .13, -.5, 0, TAU); g.fill();
        break;
      case 'miner':
        g.fillStyle = shade(col, -.45);
        for (let i = 0; i < 6; i++) { const a = i * TAU / 6; g.save(); g.rotate(a); g.fillRect(r * .75, -1.1, r * .4, 2.2); g.restore(); }
        g.fillStyle = bodyGrad(g, r, col); circ(g, 0, 0, r * .9); g.fill(); g.strokeStyle = dark; g.lineWidth = .8; g.stroke();
        g.strokeStyle = 'rgba(80,55,5,.8)'; g.lineWidth = .9; circ(g, 0, 0, r * .6); g.stroke();
        g.fillStyle = 'rgba(80,55,5,.9)'; g.font = `800 ${r * 1.05}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('₿', 0, r * .06);
        break;
      case 'lbomb':
        g.fillStyle = bodyGrad(g, r, '#5a5f5c'); circ(g, 0, 0, r * .92); g.fill(); g.strokeStyle = '#111'; g.lineWidth = .8; g.stroke();
        g.fillStyle = '#2a2d2b'; g.fillRect(-r * .3, -r * 1.25, r * .6, r * .45);
        g.strokeStyle = '#c9a35a'; g.lineWidth = 1; g.beginPath(); g.moveTo(0, -r * 1.2); g.quadraticCurveTo(r * .5, -r * 1.6, r * .2, -r * 1.9); g.stroke();
        g.fillStyle = col; circ(g, r * .2, -r * 1.95, 1.3); g.fill();
        g.fillStyle = col; g.fillRect(-r * .55, -r * .18, r * 1.1, r * .36);
        g.fillStyle = '#1a0b04'; g.font = `800 ${r * .5}px monospace`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('0:0', 0, r * .02);
        break;
      case 'c2':
        g.fillStyle = 'rgba(0,0,0,.4)'; g.beginPath(); g.roundRect(-r + 2, -r + 3, 2 * r, 2 * r, 3); g.fill();
        g.fillStyle = metal(g, -r, -r, r, r, shade(col, .2), shade(col, -.6)); g.beginPath(); g.roundRect(-r, -r, 2 * r, 2 * r, 3); g.fill();
        g.strokeStyle = dark; g.lineWidth = 1.2; g.stroke();
        for (let i = 0; i < 4; i++) {
          const y = -r + 4 + i * (2 * r - 6) / 4;
          g.fillStyle = '#16101f'; g.fillRect(-r + 3, y, 2 * r - 6, (2 * r - 6) / 4 - 2);
          g.fillStyle = i % 2 ? '#7dff9a' : '#ffcf5a';
          circ(g, r - 6, y + (2 * r - 6) / 8 - 1, 1.3); g.fill();
          circ(g, r - 10, y + (2 * r - 6) / 8 - 1, 1.3); g.fill();
          g.fillStyle = 'rgba(255,255,255,.12)';
          for (let x = -r + 6; x < r - 14; x += 3) g.fillRect(x, y + 2, 1.4, (2 * r - 6) / 4 - 6);
        }
        g.strokeStyle = shade(col, .4); g.lineWidth = 1.4; g.beginPath(); g.moveTo(0, -r); g.lineTo(0, -r - 5); g.stroke(); circ(g, 0, -r - 6, 1.8); g.stroke();
        break;
      case 'ransom':
        g.fillStyle = shade(col, -.3);
        for (let i = 0; i < 8; i++) {
          const a = i * TAU / 8;
          g.beginPath(); g.moveTo(Math.cos(a - .2) * r * .9, Math.sin(a - .2) * r * .9);
          g.lineTo(Math.cos(a) * (r + 3.4), Math.sin(a) * (r + 3.4));
          g.lineTo(Math.cos(a + .2) * r * .9, Math.sin(a + .2) * r * .9); g.fill();
        }
        g.fillStyle = bodyGrad(g, r, col); poly(g, 8, r, TAU / 16); g.fill(); g.strokeStyle = dark; g.lineWidth = 1; g.stroke();
        g.fillStyle = 'rgba(30,0,8,.55)'; circ(g, 0, 0, r * .66); g.fill();
        g.strokeStyle = '#e8c36a'; g.lineWidth = 2.2; g.beginPath(); g.arc(0, -2, 3.6, Math.PI, 0); g.lineTo(3.6, 0); g.moveTo(-3.6, 0); g.lineTo(-3.6, -2); g.stroke();
        g.fillStyle = metal(g, 0, -1, 0, 7, '#f5d88c', '#a77a26'); g.beginPath(); g.roundRect(-5.2, -.5, 10.4, 8, 1.5); g.fill();
        g.fillStyle = '#3a2608'; circ(g, 0, 2.6, 1.2); g.fill(); g.fillRect(-.5, 2.6, 1, 2.8);
        break;
    }
  }

  function buildSprites() {
    for (const [type, d] of Object.entries(ENEMY)) {
      const pad = type === 'worm' ? 14 : type === 'lbomb' ? 9 : type === 'c2' ? 9 : 6;
      const size = Math.ceil((d.r + pad) * 2), k = 3;
      for (const flash of [false, true]) {
        const c = document.createElement('canvas');
        c.width = size * k;
        c.height = size * k;
        const g = c.getContext('2d');
        g.scale(k, k);
        g.translate(size / 2, size / 2);
        enemyShape(g, type, d.r, d.color);
        if (flash) {
          g.globalCompositeOperation = 'source-atop';
          g.fillStyle = 'rgba(255,255,255,.88)';
          g.fillRect(-size, -size, size * 2, size * 2);
        }
        SPR[type + (flash ? '!' : '')] = { c, size };
      }
    }
  }

  // ------------------ Donanım illüstrasyonları (116×52 kanonik ölçekli, gerçekçi) ------------------
  function drawHW(g, id, w, h) {
    const t = state.clock;
    const sc = Math.min(w / 116, h / 52);

    const pcb = (x, y, ww, hh, r = 2.5, c0 = '#226540', c1 = '#103b24') => {
      g.fillStyle = 'rgba(0,0,0,.42)'; g.beginPath(); g.roundRect(x + 1.4, y + 2.2, ww, hh, r); g.fill();
      g.fillStyle = metal(g, x, y, x, y + hh, c0, c1);
      g.beginPath(); g.roundRect(x, y, ww, hh, r); g.fill();
      g.strokeStyle = '#081b11'; g.lineWidth = .9; g.stroke();
      g.strokeStyle = 'rgba(255,255,255,.08)'; g.lineWidth = .6; g.beginPath(); g.moveTo(x + 2, y + .9); g.lineTo(x + ww - 2, y + .9); g.stroke();
    };
    const bracket = (x, y, hh) => {
      g.fillStyle = 'rgba(0,0,0,.4)'; g.fillRect(x + 1.5, y + 2, 7.5, hh);
      g.fillStyle = metal(g, x, 0, x + 7.5, 0, '#e3e8e9', '#6c7478');
      g.beginPath(); g.roundRect(x, y, 7.5, hh, [1.5, 1, 1, 1.5]); g.fill();
      g.strokeStyle = '#1b2022'; g.lineWidth = .7; g.stroke();
      // Üst vida tırnağı
      g.fillStyle = metal(g, x - 3, y, x + 7.5, y + 4, '#eef2f2', '#8a9396');
      g.fillRect(x - 3, y, 10.5, 3.2);
      g.fillStyle = 'rgba(255,255,255,.3)'; g.fillRect(x + 1.2, y + 3.5, 1.2, hh - 6);
    };
    const fingers = (x, y, ww, n, hh = 5.5, notch = -1) => {
      const s = ww / n;
      g.fillStyle = '#0d2618'; g.fillRect(x - .5, y - .5, ww + 1, hh + .5);
      for (let i = 0; i < n; i++) {
        if (i === notch) { g.fillStyle = '#06110b'; g.fillRect(x + i * s - .3, y - .5, s + .6, hh + 1.5); continue; }
        g.fillStyle = metal(g, 0, y, 0, y + hh, '#ffe199', '#a87624');
        g.fillRect(x + i * s + s * .16, y, Math.max(.9, s * .68), hh);
      }
    };
    const ic = (x, y, ww, hh, pins = 0, txt = '') => {
      if (pins > 0) {
        g.fillStyle = '#cfd5d1';
        for (let i = 0; i < pins; i++) {
          const px = x + 2 + i * (ww - 4) / Math.max(1, pins - 1);
          g.fillRect(px - .6, y - 2, 1.2, 2);
          g.fillRect(px - .6, y + hh, 1.2, 2);
        }
      }
      g.fillStyle = 'rgba(0,0,0,.4)'; g.fillRect(x + 1, y + 1.5, ww, hh);
      g.fillStyle = metal(g, x, y, x + ww, y + hh, '#323638', '#101214');
      g.beginPath(); g.roundRect(x, y, ww, hh, 1.2); g.fill();
      g.strokeStyle = '#060708'; g.lineWidth = .6; g.stroke();
      g.fillStyle = 'rgba(255,255,255,.2)'; circ(g, x + 2.4, y + 2.4, .9); g.fill();
      if (txt) {
        g.fillStyle = 'rgba(225,228,220,.45)'; g.font = `700 4.8px ${UIF}`;
        g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, x + ww / 2, y + hh / 2 + .3);
      }
    };
    const smdRow = (x, y, count, vert = false) => {
      for (let i = 0; i < count; i++) {
        const sx = vert ? x : x + i * 4.4, sy = vert ? y + i * 4.4 : y;
        g.fillStyle = i % 2 ? '#b39068' : '#1b1d1c';
        g.fillRect(sx, sy, vert ? 2.4 : 3.2, vert ? 3.2 : 2.4);
        g.fillStyle = '#d4d9d5';
        if (vert) { g.fillRect(sx, sy, 2.4, .7); g.fillRect(sx, sy + 2.5, 2.4, .7); }
        else { g.fillRect(sx, sy, .7, 2.4); g.fillRect(sx + 2.5, sy, .7, 2.4); }
      }
    };
    const cap = (x, y, r, gold = false) => {
      g.fillStyle = 'rgba(0,0,0,.45)'; circ(g, x + .8, y + 1.2, r); g.fill();
      const cg = g.createRadialGradient(x - r * .3, y - r * .35, r * .1, x, y, r);
      if (gold) { cg.addColorStop(0, '#ffe8a8'); cg.addColorStop(.55, '#c9973b'); cg.addColorStop(1, '#5e4011'); }
      else { cg.addColorStop(0, '#eef2f0'); cg.addColorStop(.65, '#8c9691'); cg.addColorStop(1, '#39403d'); }
      g.fillStyle = cg; circ(g, x, y, r); g.fill();
      g.strokeStyle = 'rgba(0,0,0,.55)'; g.lineWidth = .5; g.stroke();
      g.strokeStyle = gold ? 'rgba(60,35,5,.45)' : 'rgba(30,36,34,.45)'; g.lineWidth = .6;
      g.beginPath(); g.moveTo(x - r * .45, y); g.lineTo(x + r * .45, y); g.moveTo(x, y - r * .45); g.lineTo(x, y + r * .45); g.stroke();
    };
    const trace = (pts, col = 'rgba(209,168,92,.55)', lw = .85) => {
      g.strokeStyle = col; g.lineWidth = lw; g.lineCap = 'round'; g.lineJoin = 'round';
      g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke();
    };
    const screw = (x, y, r = 2) => {
      g.fillStyle = metal(g, x - r, y - r, x + r, y + r, '#dce2e0', '#5b6360'); circ(g, x, y, r); g.fill();
      g.strokeStyle = '#1b201e'; g.lineWidth = .55;
      g.beginPath(); g.moveTo(x - r * .55, y); g.lineTo(x + r * .55, y); g.moveTo(x, y - r * .55); g.lineTo(x, y + r * .55); g.stroke();
    };

    g.save();
    g.translate(w / 2, h / 2);
    g.scale(sc, sc);
    // Yumuşak zemin gölgesi
    g.fillStyle = 'rgba(0,0,0,.32)'; g.beginPath(); g.ellipse(0, 21.5, 44, 3.6, 0, 0, TAU); g.fill();

    if (id === 'usb') {
      // Metal USB-A fiş ucu (sağ)
      g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(19, -8.5, 29, 20);
      g.fillStyle = metal(g, 0, -9.5, 0, 9.5, '#eef2f3', '#7a8387');
      g.beginPath(); g.roundRect(18, -9.5, 29, 19, [0, 2, 2, 0]); g.fill();
      g.strokeStyle = '#202628'; g.lineWidth = .7; g.stroke();
      // Mavi USB 3.0 iç dil + 4 altın kontak pini
      g.fillStyle = '#1d5cc2'; g.fillRect(39, -7.2, 7.2, 14.4);
      g.fillStyle = '#f2c864';
      for (let i = 0; i < 4; i++) g.fillRect(40.2, -5.8 + i * 3.4, 5.2, 1.8);
      // Metal delikler ve dikiş çizgisi
      g.fillStyle = '#15191b'; g.fillRect(26, -6.2, 6, 4); g.fillRect(26, 2.2, 6, 4);
      g.strokeStyle = 'rgba(40,46,50,.45)'; g.lineWidth = .6;
      g.beginPath(); g.moveTo(19, 0); g.lineTo(25, 0); g.lineTo(25, -1.5); g.lineTo(35, -1.5); g.stroke();
      // Askı halkası (sol)
      g.strokeStyle = '#9aa3a6'; g.lineWidth = 2; circ(g, -46, 0, 4.5); g.stroke();
      // Anodize alüminyum gövde
      g.fillStyle = 'rgba(0,0,0,.5)'; g.beginPath(); g.roundRect(-43, -12, 65, 27, [7, 2.5, 2.5, 7]); g.fill();
      g.fillStyle = metal(g, 0, -13.5, 0, 13.5, '#464d54', '#161a1e');
      g.beginPath(); g.roundRect(-44, -13.5, 65, 27, [7, 2.5, 2.5, 7]); g.fill();
      g.strokeStyle = '#0a0c0e'; g.lineWidth = .9; g.stroke();
      // Üst parlama bandı ve tırtıklı tutma çizgileri
      g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(-38, -11.8, 56, 2.5);
      g.fillStyle = 'rgba(0,0,0,.35)';
      for (let rx = 7; rx <= 16; rx += 3) { g.fillRect(rx, -10.5, 1.4, 4); g.fillRect(rx, 6.5, 1.4, 4); }
      // Metal kapasite plakası
      g.fillStyle = metal(g, -27, -6.5, 4, 6.5, '#ebe2c8', '#b8ab8b');
      g.beginPath(); g.roundRect(-27, -6.5, 31, 13, 1.6); g.fill();
      g.strokeStyle = 'rgba(0,0,0,.4)'; g.lineWidth = .6; g.stroke();
      g.fillStyle = '#2d271c'; g.font = `800 6.5px ${UIF}`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('32 GB', -11.5, -1.2);
      g.fillStyle = '#1f57a8'; g.font = `700 4.5px ${UIF}`; g.fillText('USB 3.0', -11.5, 4.2);
      // Aktivite LED'i
      const ledOn = .65 + .35 * Math.sin(t * 5);
      g.save(); g.globalCompositeOperation = 'lighter'; glow(g, -35, 0, 7, '#ff6a3d', ledOn); g.restore();
      g.fillStyle = '#ff7847'; circ(g, -35, 0, 2.1); g.fill();
      g.fillStyle = '#fff3df'; circ(g, -35.6, -.6, .7); g.fill();

    } else if (id === 'ssd') {
      // M.2 NVMe 2280 PCB
      pcb(-46, -13, 94, 26, 2, '#1d3228', '#0d1914');
      // Sol M-key altın kenar konnektör pinleri
      for (let i = 0; i < 10; i++) {
        if (i === 7) { g.fillStyle = '#07120c'; g.fillRect(-52, -11.2 + i * 2.3, 6.5, 2.2); continue; }
        g.fillStyle = metal(g, -52, 0, -46, 0, '#ffe199', '#a87624');
        g.fillRect(-51.5, -11 + i * 2.3, 5.5, 1.4);
      }
      // Sağ vida yuvası + pirinç vida
      g.fillStyle = '#07120c'; circ(g, 48, 0, 3.6); g.fill();
      g.strokeStyle = '#c9a35a'; g.lineWidth = 1.2; g.beginPath(); g.arc(48, 0, 3.8, Math.PI / 2, Math.PI * 1.5); g.stroke();
      screw(46.8, 0, 2.2);
      // Bakır sinyal izleri & mikro SMD kondansatörler
      trace([[-42, -5], [-36, -5]], 'rgba(201,163,90,.4)', .7);
      trace([[-42, 5], [-36, 5]], 'rgba(201,163,90,.4)', .7);
      trace([[-19, 0], [-14, 0]], 'rgba(201,163,90,.45)', .8);
      smdRow(-43, -10.5, 4); smdRow(-43, 8, 4);
      // Metal kaplı NVMe Denetleyici + DRAM + 2× NAND Flash
      g.fillStyle = metal(g, -36, -8, -20, 8, '#cfd6d3', '#66706c');
      g.beginPath(); g.roundRect(-36, -8, 16, 16, 1.2); g.fill();
      g.strokeStyle = '#1b2220'; g.lineWidth = .6; g.stroke();
      g.fillStyle = '#232b28'; g.font = `700 4.4px ${UIF}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('CTRL', -28, 0);
      ic(-16, -7, 10, 14, 0, 'DRAM');
      ic(-2, -9.5, 20, 19, 0, 'NAND');
      ic(22, -9.5, 20, 19, 0, 'NAND');
      // İnce bakır ısı dağıtıcı etiket şeridi
      g.fillStyle = 'rgba(201,163,90,.85)'; g.fillRect(-1, -11.5, 42, 3.2);
      g.fillStyle = '#1e1406'; g.font = `800 3.5px ${UIF}`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('NVMe · PCIe 4.0 · 1TB', 20, -9.8);

    } else if (id === 'net') {
      bracket(-49, -20, 41);
      pcb(-41.5, -16, 89, 32, 2.5, '#256c44', '#113f26');
      fingers(-18, 16, 46, 14, 5, 4);
      // EMI kalkanlı metal RJ45 portu
      g.fillStyle = metal(g, -43, -11, -21, 9, '#dfe5e6', '#6b7376');
      g.beginPath(); g.roundRect(-43, -11, 22, 20, 1.5); g.fill();
      g.strokeStyle = '#1b2022'; g.lineWidth = .7; g.stroke();
      g.fillStyle = '#090c0b'; g.fillRect(-39.5, -7.5, 14, 12);
      g.fillStyle = '#f2c864'; for (let i = 0; i < 6; i++) g.fillRect(-38.2 + i * 2, -6.8, 1.1, 4);
      // RJ45 link & aktivite LED'leri
      const blink = Math.sin(t * 7) > 0;
      g.fillStyle = '#7dff7a'; g.shadowColor = '#7dff7a'; g.shadowBlur = 4; g.fillRect(-40, 6, 4, 2); g.shadowBlur = 0;
      g.fillStyle = blink ? '#ffb347' : '#573b14'; g.fillRect(-28, 6, 4, 2);
      // Bakır diferansiyel izler
      trace([[-21, -4], [-14, -4]]); trace([[-21, 1], [-14, 1]]);
      trace([[2, -2], [11, -2]]); trace([[2, 3], [11, 3]]);
      trace([[30, -3], [38, -8]]); trace([[30, 4], [38, 8]]);
      // Magnetics trafosu + QFN NIC yongası + kristal + kondansatörler
      ic(-14, -9, 16, 17, 4, 'PULSE');
      ic(11, -8, 19, 17, 5, 'NIC-G');
      // 25MHz kristal osilatör
      g.fillStyle = metal(g, 35, -11, 43, -5, '#f0f3f2', '#828b88');
      g.beginPath(); g.roundRect(35, -11.5, 9, 5, 2); g.fill();
      cap(39.5, 6.5, 4.2, false);
      smdRow(-14, 11, 5);

    } else if (id === 'gpu') {
      bracket(-53, -21, 42);
      // Port yuvaları braket üstünde (HDMI / DP)
      g.fillStyle = '#121517'; g.fillRect(-51.2, -13, 3.6, 8); g.fillRect(-51.2, -2, 3.6, 7); g.fillRect(-51.2, 8, 3.6, 6);
      // Alt PCB + uzun PCIe ×16 altın kontaklar + kilit tırnağı
      pcb(-45.5, -12, 95, 29, 2, '#1c2422', '#0d1210');
      fingers(-34, 17, 68, 26, 4.8, 5);
      // 8-pin güç girişi (sağ üst)
      g.fillStyle = '#141718'; g.fillRect(30, -20, 14, 4.5);
      g.fillStyle = '#c9a35a'; for (let i = 0; i < 4; i++) g.fillRect(32 + i * 3, -18.5, 1.4, 1.8);
      // Arkada görünen alüminyum soğutucu kanatçıkları & bakır ısı borusu
      g.fillStyle = '#737d82';
      for (let fx = -41; fx <= 45; fx += 3) g.fillRect(fx, -17.5, 1.3, 32);
      g.strokeStyle = '#c87c4a'; g.lineWidth = 2.2;
      g.beginPath(); g.moveTo(-36, -15.5); g.lineTo(42, -15.5); g.stroke();
      // Köşeli koyu titanyum fan gövdesi (shroud)
      g.fillStyle = 'rgba(0,0,0,.45)'; g.beginPath(); g.roundRect(-43, -16, 92, 33, 4); g.fill();
      g.fillStyle = metal(g, -44, -17, 48, 16, '#4c545b', '#191d21');
      g.beginPath();
      g.moveTo(-44, -13); g.lineTo(-39, -17); g.lineTo(44, -17); g.lineTo(49, -12);
      g.lineTo(49, 13); g.lineTo(44, 16); g.lineTo(-44, 16); g.closePath(); g.fill();
      g.strokeStyle = '#090b0d'; g.lineWidth = .9; g.stroke();
      // Metalik pah ve parlayan turuncu/amber şerit
      g.strokeStyle = 'rgba(255,255,255,.14)'; g.lineWidth = .8;
      g.beginPath(); g.moveTo(-38, -15.8); g.lineTo(43, -15.8); g.stroke();
      g.fillStyle = '#ff7a3d'; g.shadowColor = '#ff7a3d'; g.shadowBlur = 4; g.fillRect(-35, -14.8, 26, 1.6); g.shadowBlur = 0;
      g.fillStyle = 'rgba(235,238,240,.55)'; g.font = `700 4.2px ${UIF}`; g.textAlign = 'right'; g.textBaseline = 'middle';
      g.fillText('GE-404 · X16', 44, -13.6);
      // İki gerçekçi 9 kanatlı aksiyel fan
      const fr = 13.4;
      for (const fx of [-20, 21]) {
        const fy = 1;
        g.fillStyle = '#090b0d'; circ(g, fx, fy, fr); g.fill();
        g.strokeStyle = '#68737a'; g.lineWidth = 1; circ(g, fx, fy, fr); g.stroke();
        g.save();
        g.beginPath(); g.arc(fx, fy, fr - .6, 0, TAU); g.clip();
        for (let k = 0; k < 9; k++) {
          const a = k * TAU / 9 + t * 2.6;
          g.fillStyle = k % 2 ? '#424a50' : '#31373c';
          g.beginPath();
          g.moveTo(fx + Math.cos(a) * 3.5, fy + Math.sin(a) * 3.5);
          g.quadraticCurveTo(fx + Math.cos(a + .35) * fr * .65, fy + Math.sin(a + .35) * fr * .65, fx + Math.cos(a + .7) * fr, fy + Math.sin(a + .7) * fr);
          g.lineTo(fx + Math.cos(a + .92) * fr, fy + Math.sin(a + .92) * fr);
          g.quadraticCurveTo(fx + Math.cos(a + .55) * fr * .6, fy + Math.sin(a + .55) * fr * .6, fx + Math.cos(a + .22) * 3.5, fy + Math.sin(a + .22) * 3.5);
          g.closePath(); g.fill();
        }
        g.restore();
        g.fillStyle = metal(g, fx - 4, fy - 4, fx + 4, fy + 4, '#6d777e', '#1c2024'); circ(g, fx, fy, 4); g.fill();
        g.strokeStyle = 'rgba(255,255,255,.2)'; g.lineWidth = .6; circ(g, fx, fy, 2.3); g.stroke();
      }

    } else if (id === 'ram') {
      // Alt yeşil/koyu PCB kenarı + 34 ince DDR5 altın pin + orta çentik
      pcb(-51, -8, 102, 23, 1.5, '#194a30', '#0c2718');
      fingers(-49, 15, 98, 34, 5, 16);
      // Yan kilit çentikleri
      g.fillStyle = '#07120c'; g.fillRect(-52, 1, 3, 4); g.fillRect(49, 1, 3, 4);
      // Alt PCB üzerinde mikroskobik SMD dizisi
      smdRow(-46, 10.5, 20);
      // Üst ince amber RGB/ışık difüzör şeridi
      g.fillStyle = 'rgba(255,195,95,.85)'; g.shadowColor = '#ffb347'; g.shadowBlur = 4;
      g.beginPath(); g.roundRect(-48, -17.5, 96, 2.8, 1.2); g.fill(); g.shadowBlur = 0;
      // Tırtıklı alüminyum soğutucu gövde (heatspreader)
      g.fillStyle = metal(g, 0, -15.5, 0, 9.5, '#464e54', '#181c20');
      g.beginPath(); g.roundRect(-50, -15.5, 100, 24.5, 2.5); g.fill();
      g.strokeStyle = '#090b0d'; g.lineWidth = .8; g.stroke();
      // Üst soğutucu kesik kanatları
      g.fillStyle = '#111417';
      for (let fx = -44; fx <= 40; fx += 9) g.fillRect(fx, -15.5, 3, 5);
      // Bakır-altın şerit ve lazer etiket
      g.fillStyle = metal(g, -46, 0, 46, 0, '#c9973b', '#f2cf7e');
      g.fillRect(-46, -5, 92, 1.6);
      g.fillStyle = '#0c1012'; g.beginPath(); g.roundRect(-24, -1.5, 48, 8.5, 1.4); g.fill();
      g.fillStyle = '#e6e1d3'; g.font = `700 5.4px ${UIF}`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('DDR5 · 32GB · 6000', 0, 2.8);

    } else if (id === 'cpu') {
      const s = 44, x0 = -s / 2, y0 = -s / 2 - 1;
      // LGA çok katmanlı yeşil fiberglas taban + hizalama çentikleri
      pcb(x0, y0, s, s, 2.5, '#276b45', '#113a23');
      g.fillStyle = '#07120c';
      g.fillRect(x0 - .8, y0 + 11, 2.2, 4); g.fillRect(x0 + s - 1.4, y0 + 11, 2.2, 4);
      // Çevre MLCC altın dekuplaj kondansatörleri
      g.fillStyle = '#d4aa57';
      for (let i = 0; i < 8; i++) {
        const o = x0 + 6 + i * (s - 12) / 7;
        g.fillRect(o - .7, y0 + 1.4, 1.4, 2.1); g.fillRect(o - .7, y0 + s - 3.5, 1.4, 2.1);
        g.fillRect(x0 + 1.4, o - .7, 2.1, 1.4); g.fillRect(x0 + s - 3.5, o - .7, 2.1, 1.4);
      }
      // Nikel kaplı kademeli IHS ısı dağıtıcı (kanatçıklı gerçek CPU profili)
      g.fillStyle = 'rgba(0,0,0,.4)'; g.beginPath(); g.roundRect(-15, -15, 32, 31, 3); g.fill();
      g.fillStyle = metal(g, -17, -17, 17, 17, '#f2f5f5', '#879194');
      g.beginPath();
      g.roundRect(-15.5, -16.5, 31, 31, 3.2); g.fill();
      g.fillRect(-17.8, -6.5, 35.6, 11);
      g.strokeStyle = 'rgba(20,26,28,.45)'; g.lineWidth = .8;
      g.beginPath(); g.roundRect(-15.5, -16.5, 31, 31, 3.2); g.stroke();
      // Çapraz metalik parlama
      g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 1.4;
      g.beginPath(); g.moveTo(-12, -14.5); g.lineTo(12, -14.5); g.stroke();
      // Kazıma yazılar
      g.fillStyle = 'rgba(35,42,45,.72)'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = `700 4.4px ${UIF}`; g.fillText('HATA-404', 0, -9.5);
      g.font = `800 6.8px ${UIF}`; g.fillText('SYS-X9', 0, -2);
      g.font = `600 4.6px ${UIF}`; g.fillText('8C · 4.2GHz', 0, 5.5);
      // 1. pin altın üçgeni
      g.fillStyle = '#f0c869';
      g.beginPath(); g.moveTo(x0 + 2.5, y0 + s - 2.5); g.lineTo(x0 + 8.5, y0 + s - 2.5); g.lineTo(x0 + 2.5, y0 + s - 8.5); g.closePath(); g.fill();

    } else if (id === 'sound') {
      bracket(-49, -20, 41);
      // 4 renk kodlu 3.5mm altın halkalı ses jakı + optik S/PDIF
      const jacks = [[-13, '#7dff7a'], [-5.5, '#ff7a9a'], [2, '#5fb8ff'], [9.5, '#ffb347']];
      for (const [jy, jc] of jacks) {
        g.fillStyle = '#151918'; g.fillRect(-43, jy - 2.6, 11, 5.2);
        g.fillStyle = '#d9b059'; circ(g, -43.5, jy, 2.7); g.fill();
        g.fillStyle = jc; circ(g, -43.5, jy, 2); g.fill();
        g.fillStyle = '#070908'; circ(g, -43.5, jy, 1); g.fill();
      }
      pcb(-41.5, -16, 89, 32, 2.5, '#1b2420', '#0c1310');
      fingers(-16, 16, 38, 11, 5, 4);
      // Parlayan yalıtılmış analog ses hattı (hi-fi anakart stili)
      trace([[-38, 12], [-20, 12], [-15, -13], [44, -13]], 'rgba(255,179,71,.48)', 1.2);
      // Fırçalanmış alüminyum EMI Ses DSP kalkanı
      g.fillStyle = 'rgba(0,0,0,.45)'; g.beginPath(); g.roundRect(-24, -10.5, 34, 23, 2.2); g.fill();
      g.fillStyle = metal(g, -25, -11.5, 9, 11.5, '#6c7672', '#262d2b');
      g.beginPath(); g.roundRect(-25, -11.5, 34, 23, 2.2); g.fill();
      g.strokeStyle = '#d9b059'; g.lineWidth = .9; g.stroke();
      g.fillStyle = '#f2d38a'; g.font = `800 5.6px ${UIF}`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('HI-FI DSP', -8, -2);
      g.fillStyle = 'rgba(230,238,224,.55)'; g.font = `600 4px ${UIF}`; g.fillText('24-BIT · 192kHz', -8, 4.5);
      // 6 adet altın audiophile Nichicon kondansatörü + op-amp
      for (let i = 0; i < 6; i++) {
        cap(17 + (i % 3) * 11, -6.5 + Math.floor(i / 3) * 13, 4.1, true);
      }
      ic(-36, -6, 8, 12, 3);

    } else if (id === 'bios') {
      // UEFI BIOS / CMOS modül kartı
      pcb(-42, -19, 84, 38, 3, '#1f5e3b', '#0e331f');
      // 4 köşe altın test pedi
      for (const [px, py] of [[-37, -14], [37, -14], [-37, 14], [37, 14]]) {
        g.fillStyle = '#d8b062'; circ(g, px, py, 2.2); g.fill();
        g.fillStyle = '#07120c'; circ(g, px, py, 1); g.fill();
      }
      // Siyah CMOS pil yuvası + gerçekçi fırçalanmış gümüş CR2032 pil
      g.fillStyle = '#141816'; circ(g, -17, 0, 14.5); g.fill();
      g.strokeStyle = '#38423e'; g.lineWidth = .8; g.stroke();
      const bg = g.createRadialGradient(-22, -5, 1.5, -17, 0, 13);
      bg.addColorStop(0, '#ffffff'); bg.addColorStop(.35, '#d6dcde'); bg.addColorStop(.85, '#959fa3'); bg.addColorStop(1, '#586266');
      g.fillStyle = bg; circ(g, -17, 0, 12.2); g.fill();
      g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = .7; g.stroke();
      // Pil tutucu yay tırnağı (üstte)
      g.fillStyle = metal(g, -22, -15, -12, -10, '#cfd6d8', '#687175');
      g.fillRect(-21, -14.8, 8, 4);
      g.fillStyle = 'rgba(38,44,48,.75)'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = `800 5.5px ${UIF}`; g.fillText('+', -17, -6.5);
      g.font = `700 4.6px ${UIF}`; g.fillText('CR2032', -17, .5);
      g.font = `600 4px ${UIF}`; g.fillText('3V LİTYUM', -17, 6.2);
      // SPI BIOS Flash yongası (sağ üst) + bakır veri hatları
      trace([[-2, -6], [10, -6]]); trace([[-2, -2], [10, -2]]); trace([[-2, 2], [10, 2]]);
      ic(10, -12, 24, 15, 5, 'UEFI-ROM');
      // 3-pin CLR_CMOS jumper bloğu (sağ alt)
      g.fillStyle = '#090e0b'; g.fillRect(11, 8, 18, 6.5);
      g.fillStyle = '#e5bd67'; for (let i = 0; i < 3; i++) g.fillRect(13.5 + i * 5.5, 10.2, 2, 2);
      g.fillStyle = '#ff9a3d'; g.fillRect(12.2, 8.6, 9.5, 5.2); // jumper şapkası
      g.fillStyle = 'rgba(230,238,224,.5)'; g.font = `600 4px ${UIF}`; g.textAlign = 'left';
      g.fillText('CLR_CMOS', 10, 17.5);

    } else if (id === 'psu') {
      // Modüler Sunucu Güç Kaynağı (850W)
      g.fillStyle = 'rgba(0,0,0,.5)'; g.beginPath(); g.roundRect(-47, -17.5, 96, 38, 3); g.fill();
      g.fillStyle = metal(g, -48, -19, 48, 19, '#3a4046', '#15181c');
      g.beginPath(); g.roundRect(-48, -19, 96, 38, 3); g.fill();
      g.strokeStyle = '#0a0c0e'; g.lineWidth = .9; g.stroke();
      for (const [sx, sy] of [[-44, -15], [44, -15], [-44, 15], [44, 15]]) screw(sx, sy, 1.7);
      // Sol: tel ızgaralı 120mm dönen güç fanı
      const fx = -23, fy = 0, fr = 15;
      g.fillStyle = '#080a0c'; circ(g, fx, fy, fr); g.fill();
      g.save();
      g.beginPath(); g.arc(fx, fy, fr - .5, 0, TAU); g.clip();
      for (let k = 0; k < 7; k++) {
        const a = k * TAU / 7 + t * 1.8;
        g.strokeStyle = '#3c434a'; g.lineWidth = 3.2;
        g.beginPath(); g.moveTo(fx, fy); g.lineTo(fx + Math.cos(a) * fr, fy + Math.sin(a) * fr); g.stroke();
      }
      g.restore();
      g.strokeStyle = '#758088'; g.lineWidth = .75;
      for (const rr of [5, 9.5, 14]) { circ(g, fx, fy, rr); g.stroke(); }
      g.beginPath(); g.moveTo(fx - fr, fy); g.lineTo(fx + fr, fy); g.moveTo(fx, fy - fr); g.lineTo(fx, fy + fr); g.stroke();
      g.fillStyle = '#c9a35a'; circ(g, fx, fy, 3); g.fill();
      // Sağ üst: 80+ GOLD spec plakası + kırmızı I/O anahtarı
      g.fillStyle = '#111418'; g.beginPath(); g.roundRect(0, -15, 29, 13, 1.5); g.fill();
      g.strokeStyle = '#c9a35a'; g.lineWidth = .8; g.stroke();
      g.fillStyle = '#f2cf7e'; g.font = `800 5.8px ${UIF}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('850W', 14.5, -10.5);
      g.fillStyle = '#d4aa57'; g.font = `700 4.2px ${UIF}`; g.fillText('80+ GOLD', 14.5, -5);
      // Kırmızı şalter
      g.fillStyle = '#c9382e'; g.beginPath(); g.roundRect(33, -14, 9, 11, 1.2); g.fill();
      g.strokeStyle = '#5c1410'; g.lineWidth = .7; g.stroke();
      g.fillStyle = '#ffd5cf'; g.font = `700 4.5px ${UIF}`; g.fillText('I/O', 37.5, -8.5);
      // Sağ alt: modüler güç soketleri (24P / CPU / PCIe)
      for (const [bx, bw, cols] of [[0, 18, 5], [21, 10, 3], [33, 9, 2]]) {
        g.fillStyle = '#090b0d'; g.fillRect(bx, 3, bw, 11);
        g.strokeStyle = '#586269'; g.lineWidth = .6; g.strokeRect(bx, 3, bw, 11);
        g.fillStyle = '#e5bd67';
        for (let ci = 0; ci < cols; ci++) {
          g.fillRect(bx + 2 + ci * 3.1, 5.2, 1.6, 2);
          g.fillRect(bx + 2 + ci * 3.1, 9.2, 1.6, 2);
        }
      }

    } else if (id === 'router') {
      // 1U Rackmount 10G Fiber Ağ Geçidi
      g.fillStyle = 'rgba(0,0,0,.48)'; g.beginPath(); g.roundRect(-51, -13.5, 104, 30, 2); g.fill();
      // Rack kulakları
      g.fillStyle = metal(g, 0, -15, 0, 15, '#9ea8ad', '#485054');
      g.fillRect(-54, -14.5, 5, 29); g.fillRect(49, -14.5, 5, 29);
      g.fillStyle = '#07120c';
      for (const rx of [-52.5, 50.5]) { g.fillRect(rx, -10, 2, 4); g.fillRect(rx, 6, 2, 4); }
      // Kasa ön paneli
      g.fillStyle = metal(g, 0, -15, 0, 15, '#3b444b', '#171c20');
      g.beginPath(); g.roundRect(-49, -15, 98, 30, 2); g.fill();
      g.strokeStyle = '#0a0e11'; g.lineWidth = .9; g.stroke();
      // Sol OLED durum ekranı
      g.fillStyle = '#06140d'; g.fillRect(-44, -9, 19, 18);
      g.strokeStyle = '#2d5a43'; g.lineWidth = .7; g.strokeRect(-44, -9, 19, 18);
      g.fillStyle = '#7dff7a'; g.font = `700 4.8px ${UIF}`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('10G-GW', -34.5, -2.5);
      g.fillStyle = '#ffb347'; g.font = `600 3.8px ${UIF}`; g.fillText('AKTİF', -34.5, 4);
      // 4× RJ45 Gigabit portu + canlı LED'ler
      for (let i = 0; i < 4; i++) {
        const px = -20 + i * 11;
        g.fillStyle = '#78848b'; g.fillRect(px, -4, 9, 12);
        g.fillStyle = '#080b0d'; g.fillRect(px + 1.2, -2, 6.6, 8);
        g.fillStyle = '#e5bd67'; g.fillRect(px + 2, -1.5, 5, 1.5);
        const on = Math.sin(t * 5 + i * 1.9) > -.2;
        g.fillStyle = on ? '#7dff7a' : '#1b3824'; circ(g, px + 2.5, -7.5, 1.3); g.fill();
        g.fillStyle = i % 2 ? '#ffb347' : '#3a2b14'; circ(g, px + 6.5, -7.5, 1.3); g.fill();
      }
      // 2× SFP+ Fiber optik kafesleri
      for (let i = 0; i < 2; i++) {
        const px = 26 + i * 11;
        g.fillStyle = metal(g, px, -5, px + 9, 8, '#c8d1d6', '#5a6369'); g.fillRect(px, -5, 9, 13);
        g.fillStyle = '#070b0d'; g.fillRect(px + 1.4, -3, 6.2, 9);
        g.fillStyle = i === 0 ? '#5fb8ff' : '#ffb347'; g.fillRect(px + 2.4, 1.5, 4.2, 2.5);
        g.fillStyle = '#5fb8ff'; circ(g, px + 4.5, -8, 1.3); g.fill();
      }

    } else if (id === 'raid') {
      // 4 Yuvalı Sıcak Değişimli (Hot-Swap) SAS RAID Dizisi
      g.fillStyle = 'rgba(0,0,0,.5)'; g.beginPath(); g.roundRect(-49, -18, 100, 39, 3); g.fill();
      g.fillStyle = metal(g, -50, -19, 50, 19, '#394148', '#151a1e');
      g.beginPath(); g.roundRect(-50, -19, 100, 38, 3); g.fill();
      g.strokeStyle = '#090c0e'; g.lineWidth = .9; g.stroke();
      // Üst RAID başlık şeridi
      g.fillStyle = '#11161a'; g.fillRect(-46, -16.5, 92, 5.5);
      g.fillStyle = '#e9c77e'; g.font = `700 4.3px ${UIF}`; g.textAlign = 'left'; g.textBaseline = 'middle';
      g.fillText('SAS RAID-5 · HOT-SWAP', -43, -13.6);
      // 4 dikey disk kızağı
      for (let i = 0; i < 4; i++) {
        const dx = -45 + i * 23, dy = -9, dw = 20.5, dh = 25;
        g.fillStyle = metal(g, dx, dy, dx + dw, dy + dh, '#4c555c', '#1e2429');
        g.beginPath(); g.roundRect(dx, dy, dw, dh, 1.8); g.fill();
        g.strokeStyle = '#0b0e11'; g.lineWidth = .7; g.stroke();
        // Delikli havalandırma ızgarası
        g.fillStyle = '#0e1215';
        for (let gy = dy + 3; gy <= dy + 13; gy += 3) {
          for (let gx = dx + 3; gx <= dx + dw - 4; gx += 3.2) g.fillRect(gx, gy, 1.8, 1.6);
        }
        // Turuncu kilit mandalı (release latch)
        g.fillStyle = metal(g, dx + 2, dy + 17, dx + dw - 2, dy + 22, '#e89b3c', '#8c5316');
        g.beginPath(); g.roundRect(dx + 2.5, dy + 17.5, dw - 5, 4.5, 1); g.fill();
        // Güç (yeşil) + Disk aktivite (mavi) LED'leri
        g.fillStyle = '#7dff7a'; circ(g, dx + 4.5, dy + 23.4, 1.1); g.fill();
        const act = Math.sin(t * 9 + i * 2.3) > .1;
        g.fillStyle = act ? '#5fb8ff' : '#172b3a';
        if (act) { g.shadowColor = '#5fb8ff'; g.shadowBlur = 4; }
        circ(g, dx + 8.5, dy + 23.4, 1.1); g.fill();
        g.shadowBlur = 0;
      }

    } else {
      // Gelecekte eklenecek özel donanımlar için varsayılan PCIe kartı
      bracket(-49, -20, 41);
      pcb(-41.5, -16, 89, 32, 2.5, '#256c44', '#113f26');
      fingers(-20, 16, 52, 16, 5, 5);
      ic(-16, -9, 24, 18, 5, 'DEV');
      ic(18, -7, 14, 14, 4);
      trace([[-34, 0], [-16, 0]]); trace([[8, 0], [18, 0]]);
      cap(-32, -8, 3.6, true); cap(-32, 8, 3.6, false);
    }

    g.restore();
  }

  Object.assign(H404.gfx, {
    drawDrone, drawBarrier, drawUnit, drawIcon, iconCanvas, nodeIcon,
    SPR, buildSprites, drawHW,
  });
})(window.H404);
