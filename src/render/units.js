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

  // ------------------ Menüdeki donanım illüstrasyonları ------------------
  function drawHW(g, id, w, h) {
    const cx = w / 2, cy = h / 2;
    const pcb = (x, y, ww, hh, r = 3) => {
      g.fillStyle = metal(g, x, y, x, y + hh, '#2c7a4c', '#165233');
      g.beginPath(); g.roundRect(x, y, ww, hh, r); g.fill();
      g.strokeStyle = '#0a2416'; g.lineWidth = 1; g.stroke();
    };
    const fingers = (x, y, ww, n, hh = 6) => {
      const s = ww / n;
      for (let i = 0; i < n; i++) {
        g.fillStyle = metal(g, 0, y, 0, y + hh, '#ffd98a', '#b8862f');
        g.fillRect(x + i * s + s * .18, y, s * .64, hh);
      }
    };
    const chip = (x, y, ww, hh) => {
      g.fillStyle = metal(g, x, y, x, y + hh, '#2a2d2c', '#0d0f0e'); g.fillRect(x, y, ww, hh);
      g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(x + 1.5, y + 1.5, 2, 2);
    };
    const trace = pts => {
      g.strokeStyle = 'rgba(201,163,90,.55)'; g.lineWidth = .9;
      g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke();
    };

    g.save();
    g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.ellipse(cx, h - 5, w * .36, 4, 0, 0, TAU); g.fill();
    if (id === 'usb') {
      const bw = Math.min(w * .62, 96), bh = 28, x = cx - bw / 2 - 8, y = cy - bh / 2 - 2;
      g.fillStyle = metal(g, 0, y + 4, 0, y + bh - 4, '#e8ecec', '#8a9294'); g.fillRect(x + bw - 2, y + 4, 26, bh - 8);
      g.fillStyle = '#1a1c1c'; g.fillRect(x + bw + 9, y + 8, 5, 4); g.fillRect(x + bw + 9, y + bh - 12, 5, 4);
      g.fillStyle = metal(g, 0, y, 0, y + bh, '#3a3f44', '#15181b'); g.beginPath(); g.roundRect(x, y, bw, bh, [8, 3, 3, 8]); g.fill();
      g.strokeStyle = '#08090a'; g.stroke();
      g.fillStyle = 'rgba(255,255,255,.1)'; g.fillRect(x + 6, y + 3, bw - 14, 3);
      g.fillStyle = '#d9cfb3'; g.fillRect(x + 16, y + 9, bw * .5, bh - 18);
      g.fillStyle = '#5a5140'; g.font = `700 7px ${UIF}`; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText('8 GB', x + 19, y + bh / 2 + .5);
      g.fillStyle = '#ff6a3d'; g.shadowColor = '#ff6a3d'; g.shadowBlur = 5; g.beginPath(); g.arc(x + 8, y + bh / 2, 2, 0, TAU); g.fill(); g.shadowBlur = 0;
      g.strokeStyle = '#08090a'; g.lineWidth = 2; g.beginPath(); g.arc(x - 2, y + bh / 2, 5, 0, TAU); g.stroke();
    } else if (id === 'net') {
      const bw = Math.min(w * .7, 104), bh = 40, x = cx - bw / 2 + 6, y = cy - bh / 2 - 4;
      g.fillStyle = metal(g, x - 10, 0, x, 0, '#d5d9da', '#7d8486'); g.fillRect(x - 10, y - 8, 9, bh + 12);
      pcb(x, y, bw, bh);
      fingers(x + bw * .32, y + bh, bw * .56, 12);
      g.fillStyle = metal(g, 0, y + 6, 0, y + 28, '#c9ced0', '#7a8183'); g.fillRect(x - 2, y + 6, 22, 22);
      g.fillStyle = '#111'; g.fillRect(x + 2, y + 10, 14, 13);
      g.fillStyle = '#7dff7a'; g.fillRect(x + 1, y + 24, 4, 2.5); g.fillStyle = '#ffb347'; g.fillRect(x + 13, y + 24, 4, 2.5);
      chip(x + bw * .45, y + 9, 20, 20);
      chip(x + bw * .78, y + 8, 10, 7); chip(x + bw * .78, y + 20, 10, 7);
      trace([[x + 22, y + 14], [x + bw * .45, y + 14]]);
      trace([[x + 22, y + 20], [x + bw * .4, y + 20], [x + bw * .45, y + 24]]);
      trace([[x + bw * .45 + 20, y + 18], [x + bw * .78, y + 12]]);
    } else if (id === 'ram') {
      const bw = Math.min(w * .86, 132), bh = 30, x = cx - bw / 2, y = cy - bh / 2 - 4;
      pcb(x, y, bw, bh, 2);
      for (let i = 0; i < 8; i++) chip(x + 6 + i * (bw - 12) / 8 + 1, y + 6, (bw - 12) / 8 - 3, 14);
      fingers(x + 2, y + bh, bw - 4, 30, 5);
      g.fillStyle = '#08120c'; g.fillRect(x + bw * .42, y + bh - 2, 4, 8);
      g.fillStyle = 'rgba(255,255,255,.5)'; g.font = `600 5.5px ${UIF}`; g.textAlign = 'left'; g.fillText('DDR5 · 16G', x + 6, y + bh - 3.5);
    } else if (id === 'ssd') {
      const bw = Math.min(w * .84, 128), bh = Math.min(h * .6, 24), x = cx - bw / 2, y = cy - bh / 2 - 2;
      pcb(x, y, bw, bh, 2);
      g.fillStyle = metal(g, 0, y, 0, y + bh, '#ffd98a', '#b8862f');
      for (let i = 0; i < 7; i++) g.fillRect(x - 6, y + 2 + i * (bh - 4) / 7, 6, (bh - 4) / 7 - 1);
      g.fillStyle = '#08120c'; g.fillRect(x - 6, y + bh * .62, 6, 2.5);
      g.fillStyle = '#c9a35a'; g.beginPath(); g.arc(x + bw, y + bh / 2, 3.5, -Math.PI / 2, Math.PI / 2); g.fill();
      chip(x + 6, y + 4, bw * .2, bh - 8);
      chip(x + bw * .32, y + 3, bw * .26, bh - 6);
      chip(x + bw * .62, y + 3, bw * .26, bh - 6);
      g.fillStyle = 'rgba(255,255,255,.55)'; g.font = `600 4.5px ${UIF}`; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText('1TB', x + bw * .35, y + bh / 2);
    } else if (id === 'gpu') {
      const bw = Math.min(w * .86, 150), bh = Math.min(h * .66, 46), x = cx - bw / 2 + 4, y = cy - bh / 2 - 4;
      g.fillStyle = metal(g, x - 9, 0, x, 0, '#d5d9da', '#7d8486'); g.fillRect(x - 9, y - 4, 8, bh + 8);
      g.fillStyle = '#1a1c1c'; g.fillRect(x - 7, y + 6, 4, 9); g.fillRect(x - 7, y + 20, 4, 6);
      pcb(x, y + bh * .55, bw, bh * .45, 2);
      fingers(x + bw * .2, y + bh, bw * .55, 18, 5);
      g.fillStyle = metal(g, 0, y, 0, y + bh * .8, '#4a5054', '#1c1f22'); g.beginPath(); g.roundRect(x + 2, y, bw - 4, bh * .82, 5); g.fill();
      g.strokeStyle = '#08090a'; g.lineWidth = 1; g.stroke();
      g.fillStyle = '#ff7a3d'; g.fillRect(x + 6, y + 3, bw * .3, 1.6);
      const fr = bh * .32;
      for (const fx of [x + bw * .3, x + bw * .7]) {
        const fy = y + bh * .41;
        g.fillStyle = '#0d0f10'; circ(g, fx, fy, fr); g.fill();
        g.strokeStyle = '#5d666a'; g.lineWidth = 1.4;
        for (let k = 0; k < 7; k++) {
          const a = k * TAU / 7 + state.clock * 2;
          g.beginPath();
          g.moveTo(fx + Math.cos(a) * fr * .25, fy + Math.sin(a) * fr * .25);
          g.quadraticCurveTo(fx + Math.cos(a + .5) * fr * .7, fy + Math.sin(a + .5) * fr * .7, fx + Math.cos(a + .9) * fr * .92, fy + Math.sin(a + .9) * fr * .92);
          g.stroke();
        }
        g.fillStyle = '#2a2f31'; circ(g, fx, fy, fr * .22); g.fill();
      }
    } else if (id === 'cpu') {
      const s = Math.min(h * .82, 60), x = cx - s / 2, y = cy - s / 2 - 3;
      g.fillStyle = metal(g, x, y, x + s, y + s, '#2f6a47', '#163b27'); g.beginPath(); g.roundRect(x, y, s, s, 3); g.fill();
      g.fillStyle = '#c9a35a';
      for (let i = 0; i < 9; i++) {
        const o = x + 5 + i * (s - 10) / 8;
        g.fillRect(o - .8, y + 1.5, 1.6, 2.2); g.fillRect(o - .8, y + s - 3.7, 1.6, 2.2);
        g.fillRect(x + 1.5, o - .8, 2.2, 1.6); g.fillRect(x + s - 3.7, o - .8, 2.2, 1.6);
      }
      const m = s * .16;
      g.fillStyle = metal(g, x + m, y + m, x + s - m, y + s - m, '#eef1f1', '#8f9799');
      g.beginPath(); g.roundRect(x + m, y + m, s - 2 * m, s - 2 * m, 4); g.fill();
      g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 1; g.stroke();
      g.fillStyle = 'rgba(40,46,48,.55)'; g.font = `700 8px ${UIF}`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('SYS-X', cx, cy - 6); g.font = `600 5.5px ${UIF}`; g.fillText('8C · 4.2GHz', cx, cy + 3);
      g.fillStyle = '#c9a35a'; g.beginPath(); g.moveTo(x + 3, y + s - 3); g.lineTo(x + 9, y + s - 3); g.lineTo(x + 3, y + s - 9); g.fill();
    }
    g.restore();
  }

  Object.assign(H404.gfx, {
    drawDrone, drawBarrier, drawUnit, drawIcon, iconCanvas, nodeIcon,
    SPR, buildSprites, drawHW,
  });
})(window.H404);
