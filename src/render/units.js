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
  function drawDrone(g, x, y, dir, col, sz = 1, hot = false, s = {}) {
    const lv = s.lv || 0, heavy = s.f1 === 'b', prey = s.f2 === 'a', shock = !!s.shock;
    const sc = sz * (heavy ? 1.18 : 1);
    g.save();
    g.translate(x, y);
    g.rotate(dir);
    g.scale(sc, sc);
    g.fillStyle = 'rgba(0,0,0,.38)'; g.beginPath(); g.ellipse(1.2, 2.4, 4.6, 3.6, 0, 0, TAU); g.fill();
    g.fillStyle = shock ? 'rgba(130,235,255,.35)' : 'rgba(210,220,214,.2)';
    for (const [rx, ry] of [[-2.4, -3.3], [-2.4, 3.3], [2, -3.3], [2, 3.3]]) { circ(g, rx, ry, heavy ? 2.4 : 2.1); g.fill(); }
    g.strokeStyle = '#0a0e0d'; g.lineWidth = .9;
    g.beginPath(); g.moveTo(-2.4, -3.3); g.lineTo(2, 3.3); g.moveTo(-2.4, 3.3); g.lineTo(2, -3.3); g.stroke();
    g.fillStyle = metal(g, -3, -3, 3, 3, hot ? '#fff3dc' : (lv >= 6 ? '#fff8ea' : '#f4f1e8'), heavy ? '#5c6661' : '#7d8680');
    g.beginPath(); g.moveTo(heavy ? 5.3 : 4.8, 0); g.lineTo(-3, heavy ? -3.4 : -2.9); g.lineTo(-1.5, 0); g.lineTo(-3, heavy ? 3.4 : 2.9); g.closePath(); g.fill();
    g.strokeStyle = '#0a0e0d'; g.lineWidth = .65; g.stroke();
    if (lv >= 3 || heavy) {
      g.strokeStyle = prey ? 'rgba(255,120,85,.8)' : 'rgba(201,163,90,.55)'; g.lineWidth = .65;
      g.beginPath(); g.moveTo(-1.8, -2.1); g.lineTo(2.4, -.7); g.moveTo(-1.8, 2.1); g.lineTo(2.4, .7); g.stroke();
    }
    if (shock) {
      g.strokeStyle = '#7fe8ff'; g.lineWidth = .8;
      g.beginPath(); g.arc(0, 0, 4.1, -1.2, 1.2); g.stroke();
    }
    g.fillStyle = hot ? '#ffb35c' : (prey ? '#ff6a4a' : (shock ? '#7fe8ff' : '#8ee6ff'));
    circ(g, 1.2, 0, lv >= 6 ? 1.2 : 1); g.fill();
    g.restore();
  }

  // ------------------ Güvenlik duvarı bariyeri ------------------
  function drawBarrier(g, L, t, oc, broken, s = {}) {
    const lv = s.lv || 0, thick = s.f1 === 'a', fire = s.f1 === 'b', repair = s.f2 === 'a', freeze = s.f2 === 'b';
    const tough = !!s.tough, plasma = s.f4 === 'b';
    const th = thick ? 11.4 : (lv >= 6 ? 10 : 9);
    if (broken) {
      g.strokeStyle = repair ? '#5ea872' : '#4a514d'; g.setLineDash([3, 3]); g.lineWidth = 1.4;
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
    g.fillStyle = metal(g, 0, -th / 2, 0, th / 2, tough ? '#7a8a82' : '#4c5a54', '#141a18');
    g.fillRect(-L / 2, -th / 2, L, th);
    g.strokeStyle = '#060908';
    g.lineWidth = .85;
    g.strokeRect(-L / 2, -th / 2, L, th);
    const coreH = fire || plasma ? 6.2 : 5.2;
    g.fillStyle = '#0b0705'; g.fillRect(-L / 2 + 5, -coreH / 2, L - 10, coreH);
    const heat = oc ? 1 : .58 + .24 * Math.sin(t * (fire || plasma ? 9 : 6));
    g.save();
    g.globalCompositeOperation = 'lighter';
    const hg = g.createLinearGradient(0, -coreH / 2, 0, coreH / 2);
    const cEdge = plasma ? 'rgba(210,120,255,0)' : (freeze ? 'rgba(90,200,255,0)' : 'rgba(240,110,40,0)');
    const cMid = oc ? `rgba(255,225,160,${heat})`
      : plasma ? `rgba(235,155,255,${heat})`
      : fire ? `rgba(255,115,45,${Math.min(1, heat + .2)})`
      : freeze ? `rgba(120,225,255,${heat})`
      : `rgba(255,150,60,${heat})`;
    hg.addColorStop(0, cEdge); hg.addColorStop(.5, cMid); hg.addColorStop(1, cEdge);
    g.fillStyle = hg; g.fillRect(-L / 2 + 5, -coreH / 2, L - 10, coreH);
    if (fire && freeze) {
      g.fillStyle = `rgba(120,225,255,${heat * .55})`;
      g.fillRect(-L / 2 + 5, -coreH / 2, L - 10, 1.4);
    }
    g.restore();
    // Koruyucu kaburgalar (Kalın duvar / Yansıtıcı kaplamada belirgin)
    g.fillStyle = tough ? '#b8c4bc' : '#2b3531';
    const step = thick ? 5.2 : 4.2;
    for (let x = -L / 2 + 7.5; x < L / 2 - 6; x += step) g.fillRect(x, -coreH / 2, thick ? 1.8 : 1.3, coreH);
    // Uç direkleri
    const pyH = thick || lv >= 6 ? 16 : 14;
    for (const sx of [-1, 1]) {
      const px = sx * L / 2;
      g.fillStyle = metal(g, px - 4, -pyH / 2, px + 4, pyH / 2, lv >= 6 ? '#89988f' : '#6d7b74', '#1b2321');
      g.beginPath(); g.roundRect(px - 4.2, -pyH / 2, 8.4, pyH, 2.2); g.fill();
      g.strokeStyle = '#060908'; g.lineWidth = .8; g.stroke();
      g.fillStyle = oc ? '#ffd08a' : '#c9a35a';
      g.fillRect(px - 2.6, -pyH / 2 + 1.6, 5.2, 1.7);
      if (lv >= 3) {
        g.fillStyle = repair ? '#7dff7a' : (freeze ? '#7fd4ff' : 'rgba(201,163,90,.85)');
        circ(g, px, pyH / 2 - 3.6, 1.2); g.fill();
      } else {
        g.fillStyle = '#090d0c'; circ(g, px, 2.6, 1.2); g.fill();
      }
    }
  }

  // Ortak kademe donanım vurgusu: birimin kendi renginde ve arka planda, gövdenin üstüne taşmaz
  function drawTierTrim(g, lv, col, t, rad = 14.5, icon = false) {
    if (lv < 3) return;
    g.save();
    if (lv >= 6) {
      g.strokeStyle = rgba(col, lv >= 9 ? .36 : .24);
      g.lineWidth = .9;
      for (let i = 0; i < 4; i++) {
        const a = i * TAU / 4;
        g.beginPath(); g.arc(0, 0, rad + .7, a - .3, a + .3); g.stroke();
      }
    }
    if (lv >= 9) {
      g.globalCompositeOperation = 'lighter';
      glow(g, 0, 0, rad + 4, col, .22);
      g.strokeStyle = rgba(col, .42);
      g.lineWidth = .85;
      const rot = icon ? .35 : t * .75;
      for (let i = 0; i < 4; i++) {
        const a = rot + i * TAU / 4;
        g.beginPath(); g.arc(0, 0, rad + 2.1, a - .22, a + .22); g.stroke();
      }
    }
    g.restore();
  }

  // ------------------ Savunma birimleri (katmanlı vektör) ------------------
  // Küçük çizilmiş birimleri diğerleriyle aynı görünür boya getiren çarpanlar (tuş simgelerinde uygulanmaz)
  const UNIT_K = { cool:1.22, hunt:1.15, zap:1.13 };
  function drawUnit(g, type, x, y, size, st = {}) {
    const ang = st.ang ?? -0.8, t = st.t ?? 0, kick = st.kick || 0, s = st.s || {}, lv = s.lv || 0;
    const col = type === 'sys' ? '#d19a52' : DEF[type].color;
    g.save();
    g.translate(x, y);
    const k = size / 14 * (st.icon ? 1 : UNIT_K[type] || 1);
    g.scale(k, k);
    if (st.oc) { g.save(); g.globalCompositeOperation = 'lighter'; glow(g, 0, 0, 26, '#f0a04b', 1); g.restore(); }
    if (type !== 'wall' && type !== 'sandbox') drawTierTrim(g, lv, col, t, type === 'sys' ? 13.5 : 15, !!st.icon);

    switch (type) {
      case 'scan': {
        plate(g, 8, 14, TAU / 16, col); screws(g, 4, 11.3, TAU / 8);
        g.strokeStyle = rgba(col, lv >= 5 ? .78 : .5); g.lineWidth = lv >= 5 ? 1.35 : 1; circ(g, 0, 0, 9.2); g.stroke();
        g.rotate(ang);
        const rc = kick * 3.2, bars = s.f1 === 'b' ? [-2.9, 2.9] : [0], bl = s.f2 === 'b' ? 21 : (lv >= 5 ? 18.8 : 17.5);
        const bh = s.f3 === 'b' ? 4.4 : 3.6;
        g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.roundRect(-6, -5.6, 12.5, 13.6, 3.5); g.fill();
        for (const by of bars) {
          g.fillStyle = metal(g, 0, by - bh / 2, 0, by + bh / 2, lv >= 6 ? '#74847c' : '#5c6a63', '#161c1a');
          g.fillRect(2 - rc, by - bh / 2, bl - 2, bh);
          if (s.f1 === 'a') {
            // Delici hızlandırıcı yan kanatlar + sivri uç
            g.fillStyle = '#8b9991';
            g.fillRect(7 - rc, by - bh / 2 - .9, 5, .9);
            g.fillRect(7 - rc, by + bh / 2, 5, .9);
            g.fillStyle = col;
            g.beginPath(); g.moveTo(bl + 2.6 - rc, by); g.lineTo(bl - 1 - rc, by - 2); g.lineTo(bl - 1 - rc, by + 2); g.closePath(); g.fill();
          } else {
            g.fillStyle = '#0a0e0d'; g.fillRect(bl - rc - 1.2, by - bh / 2 - .6, 2.8, bh + 1.2);
            g.fillStyle = col; g.fillRect(bl - rc - .5, by - 1.1, 1.4, 2.2);
          }
          if (s.ap) {
            g.fillStyle = rgba(col, .75); g.fillRect(4 - rc, by - .5, bl - 6, 1);
          }
        }
        if (s.f2 === 'b') {
          g.fillStyle = metal(g, 0, -6, 0, -3, '#56645d', '#151b19'); g.fillRect(-1, -6.4, 11, 2.6);
          lens(g, 10.4, -5.1, 1.5, col);
        } else if (s.f2 === 'a') {
          // İşaretleme lazer sensörü
          g.fillStyle = metal(g, 0, 3.4, 0, 6.2, '#5a6861', '#151b19'); g.fillRect(0, 3.8, 9.5, 2.4);
          lens(g, 9.6, 5, 1.35, '#ff7a5c');
        }
        if (s.f3 === 'a') {
          // Aşırı hız arka soğutma kanatları
          g.fillStyle = '#7b8982';
          for (const fy of [-4.2, -1.4, 1.4, 4.2]) g.fillRect(-8.8, fy - .55, 2.2, 1.1);
        }
        g.fillStyle = metal(g, -6, -6, 6, 6, lv >= 6 ? '#76867e' : '#5f6e67', '#1a2220');
        g.beginPath(); g.roundRect(-7, -6.5, 12.5, 13, 3.5); g.fill();
        g.strokeStyle = '#060908'; g.lineWidth = .8; g.stroke();
        g.fillStyle = 'rgba(255,255,255,.13)'; g.fillRect(-5.6, -5.7, 9, 1.1);
        g.fillStyle = '#0b0f0e'; g.fillRect(-6.4, -3, 1.6, 6);
        g.fillStyle = rgba(col, .9); g.fillRect(-6.2, -2.2, 1.1, 1.2); g.fillRect(-6.2, 1, 1.1, 1.2);
        lens(g, -.8, 0, lv >= 5 ? 3.5 : 3.1, col);
        if (kick > .5) {
          g.globalCompositeOperation = 'lighter';
          for (const by of bars) {
            glow(g, bl + 2.5 - rc, by, 7 * kick, s.ap ? '#ffe082' : col, 1.6);
            g.fillStyle = 'rgba(255,255,255,.9)'; circ(g, bl + 1.6 - rc, by, 1.4 * kick); g.fill();
          }
          g.globalCompositeOperation = 'source-over';
        }
        break;
      }
      case 'hunt': {
        plate(g, 4, 15.5, TAU / 8, col); screws(g, 4, 12.4, TAU / 8);
        const pads = s.f1 === 'a' ? 4 : (s.f1 === 'b' ? 2 : 3);
        const pRad = s.f1 === 'b' ? 4.6 : (s.f1 === 'a' ? 3.3 : 3.9);
        for (let i = 0; i < pads; i++) {
          const a = -Math.PI / 2 + i * TAU / pads, px = Math.cos(a) * 8.4, py = Math.sin(a) * 8.4;
          g.fillStyle = '#0a0f0d'; circ(g, px, py, pRad); g.fill();
          g.strokeStyle = lv >= 6 ? rgba(col, .85) : rgba(col, .6); g.lineWidth = s.f1 === 'b' ? 1.25 : .9; g.stroke();
          g.fillStyle = rgba(s.shock ? '#7fe8ff' : '#8ee6ff', .28 + .32 * (Math.sin(t * 3 + i * 2) * .5 + .5));
          circ(g, px, py, 1.2); g.fill();
          if (st.icon) drawDrone(g, px, py, a, col, s.f1 === 'b' ? .72 : .58, false, s);
        }
        if (s.shock) {
          g.save(); g.globalCompositeOperation = 'lighter';
          g.strokeStyle = 'rgba(127,232,255,.65)'; g.lineWidth = 1.1; circ(g, 0, 0, 5.6); g.stroke();
          g.restore();
        }
        g.fillStyle = metal(g, -4, -4, 4, 4, lv >= 6 ? '#7a8a82' : '#61706a', '#1a2220'); circ(g, 0, 0, 4.3); g.fill();
        g.strokeStyle = '#060908'; g.lineWidth = .8; g.stroke();
        g.rotate(t * (s.f2 === 'b' ? 3.8 : 2.4));
        g.strokeStyle = col; g.lineWidth = 1.5;
        g.beginPath(); g.arc(0, 0, 2.9, -1, 1); g.stroke();
        if (s.f2 === 'b') { g.beginPath(); g.arc(0, 0, 2.9, Math.PI - 1, Math.PI + 1); g.stroke(); }
        g.beginPath(); g.moveTo(0, 0); g.lineTo(3.3, 0); g.stroke();
        g.fillStyle = s.shock ? '#7fe8ff' : '#8ee6ff'; circ(g, 3.6, 0, .85); g.fill();
        break;
      }
      case 'bomb': {
        plate(g, 6, 15, 0, col); screws(g, 3, 12.3, Math.PI / 6);
        g.fillStyle = '#0b100e'; circ(g, 0, 0, 9.6); g.fill();
        g.strokeStyle = rgba(col, lv >= 5 ? .8 : .55); g.lineWidth = lv >= 5 ? 1.3 : 1; g.stroke();
        g.rotate(ang);
        const rc = kick * 3.4, ready = 1 - kick;
        const tubes = s.twin ? [-3.4, 3.4] : [0];
        const w = s.twin ? 3.1 : (s.f1 === 'a' ? 6.2 : 5.2);
        for (const ty of tubes) {
          g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(-3, ty - w + 1.4, 15.5 - rc, w * 2);
          g.fillStyle = metal(g, 0, ty - w, 0, ty + w, lv >= 6 ? '#808f87' : '#6a7871', '#182020');
          g.beginPath(); g.roundRect(-4 - rc * .3, ty - w, 16.4 - rc, w * 2, 2); g.fill();
          g.strokeStyle = '#060908'; g.lineWidth = .8; g.stroke();
          g.fillStyle = s.f2 === 'a' ? rgba(col, .55) : 'rgba(0,0,0,.4)';
          g.fillRect(2.4 - rc, ty - w, 1.4, w * 2); g.fillRect(6.4 - rc, ty - w, 1.4, w * 2);
          g.fillStyle = 'rgba(255,255,255,.14)'; g.fillRect(-3.4 - rc * .3, ty - w + .8, 15 - rc, 1);
          g.fillStyle = '#080b0a'; g.beginPath(); g.ellipse(12.3 - rc, ty, 1.9, w - .7, 0, 0, TAU); g.fill();
          g.fillStyle = s.stun ? '#7fe8ff' : col;
          g.beginPath(); g.ellipse(11.9 - rc, ty, 1.1, Math.max(1, (w - 1.8) * Math.max(.25, ready)), 0, 0, TAU); g.fill();
          if (s.stun) {
            g.strokeStyle = '#7fe8ff'; g.lineWidth = 1;
            g.beginPath(); g.moveTo(10.2 - rc, ty - w - .4); g.lineTo(10.2 - rc, ty + w + .4); g.stroke();
          }
          if (!st.icon) { g.globalCompositeOperation = 'lighter'; glow(g, 12 - rc, ty, 6, s.stun ? '#7fe8ff' : col, ready * (.5 + .3 * Math.sin(t * 4))); g.globalCompositeOperation = 'source-over'; }
        }
        if (s.f1 === 'b') {
          const wy = s.twin ? 6.6 : w;
          for (const sy of [-1, 1]) {
            g.fillStyle = metal(g, -4, sy * wy, 0, sy * (wy + 3), '#56645d', '#151b19');
            g.beginPath(); g.roundRect(-3, sy > 0 ? wy - .5 : -wy - 2.5, 7, 3, 1); g.fill();
            g.fillStyle = col; circ(g, 4.2, sy * (wy + 1), 1.1); g.fill();
          }
        }
        if (s.f2 === 'b') {
          g.fillStyle = '#7e8d85';
          g.fillRect(-8.2, -3.8, 3.2, 1.6); g.fillRect(-8.2, 2.2, 3.2, 1.6);
        }
        g.fillStyle = metal(g, -6, -3, 0, 3, '#61706a', '#1a2220'); circ(g, -3.2, 0, 3.7); g.fill();
        g.strokeStyle = '#060908'; g.lineWidth = .8; g.stroke();
        g.fillStyle = col; circ(g, -3.2, 0, 1.3); g.fill();
        break;
      }
      case 'heur': {
        plate(g, 8, 14, TAU / 16, col); screws(g, 4, 11.4, TAU / 8);
        // Geniş tarama: yan radar kanatları + dış tarama çemberi
        if (s.f1 === 'a') {
          g.save(); g.rotate(ang);
          for (const sy of [-1, 1]) {
            g.fillStyle = metal(g, -4, sy * 9, 4, sy * 13.5, '#6d7c74', '#161e1b');
            g.beginPath(); g.roundRect(-4.5, sy > 0 ? 8.8 : -12.6, 9, 3.8, 1.4); g.fill();
            g.strokeStyle = '#060908'; g.lineWidth = .7; g.stroke();
            g.fillStyle = rgba(col, .85); g.fillRect(-2.5, sy > 0 ? 10.2 : -11.2, 5, 1.1);
          }
          g.restore();
          g.strokeStyle = rgba(col, .36); g.lineWidth = .9; circ(g, 0, 0, 12.8); g.stroke();
        }
        g.save(); g.rotate(t * (s.f4 === 'b' ? 1.8 : .9));
        g.strokeStyle = rgba(col, .8); g.lineWidth = s.f1 === 'a' ? 1.8 : 1.5;
        const segs = s.f1 === 'a' ? 8 : 6;
        for (let i = 0; i < segs; i++) { g.beginPath(); g.arc(0, 0, 10.2, i * TAU / segs + .16, (i + 1) * TAU / segs - .16); g.stroke(); }
        g.restore();
        // Delici ışın: belirgin ileri optik odak namlusu
        if (s.f2 === 'a') {
          g.save(); g.rotate(ang);
          g.fillStyle = metal(g, 4, -3.6, 15, 3.6, '#7b8a82', '#171f1c');
          g.beginPath(); g.moveTo(5, -4); g.lineTo(14.5, -2.5); g.lineTo(14.5, 2.5); g.lineTo(5, 4); g.closePath(); g.fill();
          g.strokeStyle = '#060908'; g.lineWidth = .75; g.stroke();
          g.fillStyle = '#0b100e'; g.fillRect(9.2, -2.6, 1.5, 5.2);
          g.fillStyle = col; g.fillRect(13.2, -1.6, 1.6, 3.2);
          if (s.ap) {
            g.fillStyle = rgba(col, .85); g.fillRect(6, -.55, 7.2, 1.1);
          }
          g.restore();
        }
        g.fillStyle = metal(g, -8, -8, 8, 8, lv >= 6 ? '#6c7c74' : '#55635c', '#0e1312'); circ(g, 0, 0, 8.2); g.fill();
        g.strokeStyle = '#060908'; g.lineWidth = .8; g.stroke();
        // Kademe 3+: 4 diyafram kanadı
        if (lv >= 3) {
          g.strokeStyle = '#18211e'; g.lineWidth = 1.1;
          for (let i = 0; i < 4; i++) {
            const a = i * TAU / 4 + .4;
            g.beginPath(); g.moveTo(Math.cos(a) * 6.3, Math.sin(a) * 6.3); g.lineTo(Math.cos(a) * 8.1, Math.sin(a) * 8.1); g.stroke();
          }
        }
        g.fillStyle = '#040706'; circ(g, 0, 0, 6.4); g.fill();
        const ex = Math.cos(ang) * 2.1, ey = Math.sin(ang) * 2.1;
        g.save(); g.globalCompositeOperation = 'lighter'; glow(g, ex, ey, 8, col, .5 + kick * .9); g.restore();
        lens(g, ex, ey, lv >= 5 ? 4.2 : 3.9, col);
        if (s.f1 === 'b') {
          // İmza kırıcı: üst vizör kapağı + kırmızı nişangah
          g.strokeStyle = 'rgba(255,105,85,.85)'; g.lineWidth = .85;
          g.beginPath(); g.moveTo(ex - 4.4, ey); g.lineTo(ex + 4.4, ey); g.moveTo(ex, ey - 4.4); g.lineTo(ex, ey + 4.4); g.stroke();
          g.save(); g.rotate(ang);
          g.fillStyle = metal(g, -6, -6, 2, 6, '#5c6b64', '#161e1b');
          g.beginPath(); g.arc(0, 0, 8.5, Math.PI * .65, Math.PI * 1.35); g.closePath(); g.fill();
          g.strokeStyle = '#060908'; g.lineWidth = .7; g.stroke();
          g.restore();
        }
        g.fillStyle = '#060807'; g.beginPath(); g.ellipse(ex + Math.cos(ang) * .7, ey + Math.sin(ang) * .7, 1.1, 2, ang, 0, TAU); g.fill();
        g.fillStyle = 'rgba(255,255,255,.9)'; circ(g, ex - 1.4, ey - 1.5, .8); g.fill();
        if (s.f2 === 'b') {
          // Çoklu hedef: kollara monteli 3 prizma lens podu
          for (let i = 0; i < 3; i++) {
            const pa = -t * 1.1 + i * TAU / 3, px = Math.cos(pa) * 10.2, py = Math.sin(pa) * 10.2;
            g.strokeStyle = '#4e5d56'; g.lineWidth = 1.6;
            g.beginPath(); g.moveTo(Math.cos(pa) * 7.2, Math.sin(pa) * 7.2); g.lineTo(px, py); g.stroke();
            g.fillStyle = metal(g, px - 2.6, py - 2.6, px + 2.6, py + 2.6, '#6e7e76', '#161e1b');
            circ(g, px, py, 2.7); g.fill();
            g.strokeStyle = '#060908'; g.lineWidth = .65; g.stroke();
            lens(g, px, py, 1.45, col);
          }
        }
        break;
      }
      case 'zap': {
        plate(g, 4, 15.5, TAU / 8, col);
        if (s.ap) {
          g.strokeStyle = rgba(col, .55); g.lineWidth = 1.1;
          g.strokeRect(-9.3, -9.3, 18.6, 18.6);
        }
        g.strokeStyle = 'rgba(209,154,82,.55)'; g.lineWidth = 1;
        for (const [cx, cy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { g.beginPath(); g.moveTo(cx * 9.3, cy * 9.3); g.lineTo(cx * 5.6, cy * 5.6); g.stroke(); }
        for (const [cx, cy] of [[-9.3, -9.3], [9.3, -9.3], [-9.3, 9.3], [9.3, 9.3]]) {
          g.fillStyle = metal(g, cx - 3, cy - 3, cx + 3, cy + 3, '#b0bdb6', '#38443f'); circ(g, cx, cy, s.f1 === 'a' ? 3.5 : 3.1); g.fill();
          g.strokeStyle = '#060908'; g.lineWidth = .7; g.stroke();
          g.fillStyle = rgba(s.f2 === 'b' ? '#ffb347' : col, .95); circ(g, cx, cy, 1.2); g.fill();
          if (s.f1 === 'a') {
            // Uzun zincir dış kıvılcım uçları
            const sx = Math.sign(cx), sy = Math.sign(cy);
            g.strokeStyle = col; g.lineWidth = 1.1;
            g.beginPath(); g.moveTo(cx + sx * 2.2, cy + sy * 2.2); g.lineTo(cx + sx * 4.4, cy + sy * 4.4); g.stroke();
          }
        }
        const coils = lv >= 5 ? [[9.2, '#d39a55'], [7.7, '#6e4920'], [6.4, '#e9b86b'], [5.1, '#6e4920']] : [[8.4, '#6e4920'], [7, '#d39a55'], [5.6, '#6e4920']];
        for (const [r, c] of coils) { g.strokeStyle = c; g.lineWidth = 1.4; circ(g, 0, 0, r); g.stroke(); }
        if (s.f2 === 'a') {
          g.strokeStyle = 'rgba(127,232,255,.85)'; g.lineWidth = 1.2; circ(g, 0, 0, 5.5); g.stroke();
        }
        const orbR = s.f1 === 'b' ? 5.1 : 4.4;
        g.save(); g.globalCompositeOperation = 'lighter'; glow(g, 0, 0, s.f1 === 'b' ? 13 : 11, col, .55 + .9 * kick + .2 * Math.sin(t * 9)); g.restore();
        lens(g, 0, 0, orbR, col);
        g.save(); g.globalCompositeOperation = 'lighter'; g.strokeStyle = rgba(s.f2 === 'a' ? '#9ff0ff' : col, .9); g.lineWidth = s.f1 === 'b' ? 1.2 : .9; g.lineCap = 'round';
        const n = st.icon ? (lv >= 5 ? 3 : 2) : (Math.sin(t * 13) > .3 ? 1 : 0) + (kick > .3 ? 3 : 0) + (lv >= 6 ? 1 : 0);
        for (let i = 0; i < n; i++) {
          let a = st.icon ? -0.6 + i * (TAU / n) : Math.random() * TAU, rr = orbR;
          g.beginPath(); g.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
          for (let j = 0; j < 3; j++) { rr += 2.5; a += st.icon ? (j % 2 ? .4 : -.4) : (Math.random() - .5) * 1.1; g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
          g.stroke();
        }
        g.restore();
        break;
      }
      case 'sandbox': {
        g.rotate(st.icon ? -0.55 : ang);
        const heavy = s.f1 === 'a', sticky = s.f1 === 'b';
        const Wb = heavy ? 28 : 26, Hb = heavy ? 30 : 28;
        g.fillStyle = 'rgba(0,0,0,.5)'; g.beginPath(); g.roundRect(-Wb / 2 + 1, -Hb / 2 + 1.5, Wb, Hb, 4); g.fill();
        g.fillStyle = metal(g, -Wb / 2, -Hb / 2, Wb / 2, Hb / 2, heavy ? '#687970' : (lv >= 6 ? '#5b6c64' : '#4c5a54'), '#121816');
        g.beginPath(); g.roundRect(-Wb / 2, -Hb / 2, Wb, Hb, 4); g.fill();
        g.strokeStyle = '#060908'; g.lineWidth = 1; g.stroke();
        // Kademe 3+: 4 köşede koyu metal kenet braketleri
        if (lv >= 3) {
          g.fillStyle = '#2b3631'; g.strokeStyle = '#060908'; g.lineWidth = .65;
          for (const [cx, cy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
            g.fillRect(cx * (Wb / 2 - 2.6) - 2, cy * (Hb / 2 - 2.6) - 2, 4, 4);
            g.strokeRect(cx * (Wb / 2 - 2.6) - 2, cy * (Hb / 2 - 2.6) - 2, 4, 4);
          }
        }
        g.fillStyle = '#070a09'; g.beginPath(); g.roundRect(-9.5, -10.5, 19, 21, 2.5); g.fill();
        const fill = st.icon ? .5 : Math.min(1, (st.n || 0) / (s.cap || 5)), proc = st.proc > 0;
        g.save(); g.globalCompositeOperation = 'lighter';
        glow(g, 0, 0, 13, proc ? '#ffd060' : col, proc ? .7 + .3 * Math.sin(t * 14) : .25 + fill * .7); g.restore();
        if (sticky) {
          // Yapışkan jel katmanı (yarı saydam yeşil dalga şeritleri)
          g.fillStyle = rgba(col, .24);
          g.beginPath(); g.roundRect(-9, -9.5, 18, 19, 2); g.fill();
          g.fillStyle = rgba(col, .42);
          g.fillRect(-8.5, -6.5, 17, 2.4); g.fillRect(-8.5, 4.1, 17, 2.4);
        }
        g.strokeStyle = rgba(col, .85); g.lineWidth = heavy ? 1.05 : .8;
        for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(i * 3.6, -10); g.lineTo(i * 3.6, 10); g.stroke(); }
        g.beginPath(); g.moveTo(-9, -3.5); g.lineTo(9, -3.5); g.moveTo(-9, 3.5); g.lineTo(9, 3.5); g.stroke();
        if (heavy) {
          // Derin analiz: çapraz kafes kilitleri + ağır üst/alt kirişler
          g.strokeStyle = rgba(col, .45); g.lineWidth = .75;
          g.beginPath(); g.moveTo(-9, -10); g.lineTo(9, 10); g.moveTo(9, -10); g.lineTo(-9, 10); g.stroke();
          g.fillStyle = '#24302b';
          g.fillRect(-10, -14.2, 20, 2.8); g.fillRect(-10, 11.4, 20, 2.8);
        }
        if (s.f2 === 'a') {
          // Geri besleme: endüstriyel kondansatör çekirdeği
          g.fillStyle = '#18211d'; circ(g, 0, 0, 4.3); g.fill();
          g.strokeStyle = '#060908'; g.lineWidth = .8; g.stroke();
          g.strokeStyle = rgba(col, .75); g.lineWidth = .9;
          for (let i = 0; i < 4; i++) {
            const a = i * TAU / 4 + TAU / 8;
            g.beginPath(); g.moveTo(Math.cos(a) * 2.2, Math.sin(a) * 2.2); g.lineTo(Math.cos(a) * 4.4, Math.sin(a) * 4.4); g.stroke();
          }
          lens(g, 0, 0, 2.1, '#ff9d47');
        }
        if (s.f2 === 'b') {
          // Hızlı işlem: çift yan soğutma/veri rayı
          g.fillStyle = '#1a282e';
          g.fillRect(-Wb / 2 - 1.6, -8, 2.2, 16); g.fillRect(Wb / 2 - .6, -8, 2.2, 16);
          g.fillStyle = '#7fd4ff';
          g.fillRect(-Wb / 2 - 1.2, -6, 1.2, 12); g.fillRect(Wb / 2, -6, 1.2, 12);
        }
        const segs = Math.max(1, Math.min(12, s.cap || 5)), on = Math.round(fill * segs);
        for (let i = 0; i < segs; i++) {
          const sx = -11 + (i + .5) * 22 / segs;
          g.fillStyle = i < on ? (proc ? '#ffd060' : col) : '#1d2622';
          g.fillRect(sx - 22 / segs / 2 + .5, 11.4, 22 / segs - 1, 1.8);
        }
        for (const sx of [-1, 1]) { g.fillStyle = '#c9a35a'; g.fillRect(sx * (Wb / 2 - .8) - 1, -6, 2, 12); }
        if (lv >= 9) {
          g.strokeStyle = rgba(col, .45); g.lineWidth = .9;
          g.beginPath(); g.roundRect(-Wb / 2 - 1.6, -Hb / 2 - 1.6, Wb + 3.2, Hb + 3.2, 5); g.stroke();
        }
        if (kick > .3) { g.save(); g.globalCompositeOperation = 'lighter'; glow(g, 0, 0, 18 * kick, '#ffffff', .8); g.restore(); }
        break;
      }
      case 'boost': {
        plate(g, 8, 14.5, TAU / 16, col); screws(g, 4, 11.6, TAU / 8);
        if (s.f2 === 'a') {
          g.strokeStyle = 'rgba(127,212,255,.7)'; g.lineWidth = 1.4; circ(g, 0, 0, 9.5); g.stroke();
        } else if (s.f2 === 'b') {
          g.strokeStyle = 'rgba(255,140,90,.8)'; g.lineWidth = 1.4; circ(g, 0, 0, 9.5); g.stroke();
        }
        g.save(); g.globalCompositeOperation = 'lighter';
        const rings = s.f1 === 'a' ? 3 : 2;
        for (let i = 0; i < rings; i++) {
          const ph = ((t * .8 + i / rings) % 1);
          g.strokeStyle = rgba(col, .6 * (1 - ph)); g.lineWidth = 1.2; circ(g, 0, 0, 5 + ph * (s.f1 === 'a' ? 10.5 : 9)); g.stroke();
        }
        g.restore();
        g.fillStyle = metal(g, -5, -5, 5, 5, lv >= 6 ? '#808f87' : '#6a7871', '#1a2220'); circ(g, 0, 0, 5.2); g.fill();
        g.strokeStyle = '#060908'; g.lineWidth = .8; g.stroke();
        const dishCount = s.f4 === 'a' ? 2 : 1;
        for (let d = 0; d < dishCount; d++) {
          g.save(); g.rotate(t * (d ? -1.8 : 1.6) + d * Math.PI);
          const dw = s.f1 === 'a' ? 7.4 : (s.f1 === 'b' ? 5.2 : 6.2);
          g.fillStyle = metal(g, -2, -7, 2, 0, s.f4 === 'b' ? '#ffe6a8' : '#e8ece6', '#7b857f');
          g.beginPath(); g.ellipse(0, -2.2, dw, 3, 0, Math.PI, TAU); g.fill();
          g.strokeStyle = '#1a2220'; g.lineWidth = .8; g.stroke();
          g.strokeStyle = '#3a4741'; g.lineWidth = 1.1; g.beginPath(); g.moveTo(0, -2.2); g.lineTo(0, -6.8); g.stroke();
          if (s.f1 === 'b') {
            g.strokeStyle = col; g.lineWidth = 1;
            g.beginPath(); g.moveTo(-2.2, -4.5); g.lineTo(0, -7.8); g.lineTo(2.2, -4.5); g.stroke();
          }
          g.fillStyle = s.f4 === 'b' ? '#ffe082' : col; circ(g, 0, -7.2, 1.35); g.fill();
          g.restore();
        }
        lens(g, 0, 1.5, 1.9, col);
        break;
      }
      case 'cool': {
        // Radyatör: kanatçıklı plaka, ortada dönen fan, mavi soğutucu halkası
        plate(g, 4, 15, TAU / 8, col); screws(g, 4, 12.2, TAU / 8);
        g.fillStyle = '#0a1418'; g.beginPath(); g.roundRect(-10.5, -10.5, 21, 21, 3); g.fill();
        g.fillStyle = s.f1 === 'a' ? '#3d5866' : '#2c3b42';
        for (let i = -4; i <= 4; i++) g.fillRect(i * 2.3 - .6, -10, 1.2, 20);
        if (s.f1 === 'a') {
          g.strokeStyle = rgba(col, .55); g.lineWidth = 1.1;
          g.strokeRect(-11.4, -11.4, 22.8, 22.8);
        }
        g.save(); g.globalCompositeOperation = 'lighter';
        glow(g, 0, 0, s.abs0 ? 16 : 13, s.abs0 ? '#d2f5ff' : col, .35 + .25 * Math.sin(t * 3) + (st.oc ? .5 : 0)); g.restore();
        g.strokeStyle = s.thaw ? '#ffb347' : rgba(col, .95); g.lineWidth = lv >= 5 ? 2 : 1.6;
        circ(g, 0, 0, 8.2); g.stroke();
        if (s.f2 === 'a') {
          // Kırılgan buz altıgen kristal halkası
          g.strokeStyle = 'rgba(210,248,255,.85)'; g.lineWidth = 1;
          poly(g, 6, 9.6, 0); g.stroke();
        }
        g.fillStyle = metal(g, -6, -6, 6, 6, '#4f6a75', '#121c21'); circ(g, 0, 0, 7); g.fill();
        g.save(); g.rotate(t * (st.oc ? 14 : (s.f1 === 'b' ? 8 : 5)));
        g.fillStyle = s.abs0 ? '#eefbff' : '#b9e8ff';
        const blades = s.f1 === 'b' ? 7 : 5;
        for (let i = 0; i < blades; i++) { g.rotate(TAU / blades); g.beginPath(); g.ellipse(3.4, 0, 3.1, 1.25, .5, 0, TAU); g.fill(); }
        g.restore();
        g.fillStyle = '#1b2a31'; circ(g, 0, 0, s.f2 === 'b' ? 2.4 : 1.8); g.fill();
        g.fillStyle = s.f2 === 'b' ? '#e8fbff' : col; circ(g, 0, 0, s.f2 === 'b' ? 1.4 : .9); g.fill();
        break;
      }
      case 'rail': {
        // Çift paralel ray, arka tarafta şarj kondansatörü
        plate(g, 6, 15, 0, '#b9b1d6'); screws(g, 3, 12.3, Math.PI / 6);
        g.fillStyle = '#0b0d12'; circ(g, 0, 0, 9.6); g.fill();
        g.rotate(ang);
        const rc = kick * 3.6, charge = st.icon ? .85 : 1 - kick;
        const ry = s.wide ? 4.4 : 3.4, rLen = s.f1 === 'a' ? 23.5 : 22;
        for (const sy of [-ry, ry]) {
          g.fillStyle = metal(g, 0, sy - 1.6, 0, sy + 1.6, lv >= 6 ? '#e2ddf2' : '#c9c4dc', '#3a3850');
          g.fillRect(-3 - rc, sy - 1.6, rLen, 3.2);
          g.strokeStyle = '#08090c'; g.lineWidth = .7; g.strokeRect(-3 - rc, sy - 1.6, rLen, 3.2);
          if (s.shBreak) {
            g.fillStyle = '#7fe8ff'; g.fillRect(rLen - 5.5 - rc, sy - 1.1, 2.8, 2.2);
          }
        }
        if (s.twin) {
          // Çift ray orta ayırıcı
          g.fillStyle = '#8b88a8'; g.fillRect(-1 - rc, -.65, rLen - 4, 1.3);
        }
        g.save(); g.globalCompositeOperation = 'lighter';
        const lg = g.createLinearGradient(-2, 0, rLen - 3, 0); lg.addColorStop(0, rgba(col, 0)); lg.addColorStop(1, rgba(col, .95 * charge));
        g.fillStyle = lg; g.fillRect(-2 - rc, s.wide ? -2.3 : -1.4, rLen - 1, s.wide ? 4.6 : 2.8);
        if (kick > .4) glow(g, rLen - 1 - rc, 0, (s.wide ? 13 : 10) * kick, '#ffffff', 1.4);
        g.restore();
        if (s.f2 === 'b') {
          // Hızlı kondansatör yan hücreleri
          g.fillStyle = '#4e4b66';
          g.fillRect(-9, -8.8, 6, 2.2); g.fillRect(-9, 6.6, 6, 2.2);
          g.fillStyle = col; g.fillRect(-8, -8.3, 4, 1.2); g.fillRect(-8, 7.1, 4, 1.2);
        }
        g.fillStyle = metal(g, -9, -6, -2, 6, lv >= 6 ? '#74708f' : '#5d5a74', '#16151f');
        g.beginPath(); g.roundRect(-10, -6.5, 9, 13, 2.5); g.fill();
        g.strokeStyle = '#060608'; g.lineWidth = .8; g.stroke();
        const cells = lv >= 5 ? 4 : 3, step = cells === 4 ? 2.6 : 3.4;
        for (let i = 0; i < cells; i++) {
          g.fillStyle = i < Math.round(charge * cells) ? col : '#2a2838';
          g.fillRect(-8.6, -5 + i * step, 6, cells === 4 ? 1.8 : 2.2);
        }
        break;
      }
      case 'rollback': {
        // Saat kadranı ve geri yönde dönen ibre
        plate(g, 8, 14.5, TAU / 16, col); screws(g, 4, 11.6, TAU / 8);
        g.fillStyle = '#0f0a13'; circ(g, 0, 0, 9.8); g.fill();
        g.strokeStyle = s.freeze ? '#7fd4ff' : rgba(col, .88); g.lineWidth = lv >= 5 ? 1.8 : 1.4; circ(g, 0, 0, 9.8); g.stroke();
        for (let i = 0; i < 12; i++) {
          const a = i * TAU / 12, major = i % 3 === 0;
          g.fillStyle = major && lv >= 3 ? '#f4e9ff' : rgba(col, .8);
          const sz = major && lv >= 3 ? 1.5 : 1;
          g.fillRect(Math.cos(a) * 8 - sz / 2, Math.sin(a) * 8 - sz / 2, sz, sz);
        }
        const back = -(t * (st.oc ? 6 : (s.f2 === 'b' ? 2.8 : 1.6))) - kick * 2;
        g.save(); g.globalCompositeOperation = 'lighter';
        const arcs = s.f1 === 'a' ? [0, Math.PI] : [0];
        for (const off of arcs) {
          const b0 = back + off;
          g.strokeStyle = rgba(col, .6 + .35 * kick); g.lineWidth = s.f1 === 'b' ? 2.6 : 2;
          g.beginPath(); g.arc(0, 0, 6, b0, b0 + (s.f1 === 'a' ? 1.8 : 2.2)); g.stroke();
          g.fillStyle = rgba(col, .85); const ax = Math.cos(b0) * 6, ay = Math.sin(b0) * 6;
          g.beginPath(); g.moveTo(ax, ay); g.lineTo(ax + Math.cos(b0 + 2) * 3, ay + Math.sin(b0 + 2) * 3); g.lineTo(ax + Math.cos(b0 - .9) * 3, ay + Math.sin(b0 - .9) * 3); g.closePath(); g.fill();
        }
        g.restore();
        g.strokeStyle = '#f4e9ff'; g.lineWidth = s.f1 === 'b' ? 1.7 : 1.3; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(back * .5) * 5.5, Math.sin(back * .5) * 5.5); g.stroke();
        g.fillStyle = s.purge ? '#ffffff' : col; circ(g, 0, 0, s.purge ? 2.1 : 1.4); g.fill();
        break;
      }
      case 'wall': {
        g.rotate(st.icon ? -0.55 : 0);
        drawBarrier(g, 24, t, st.oc, false, s);
        break;
      }
      case 'sys': {
        g.fillStyle = 'rgba(0,0,0,.45)'; g.beginPath(); g.roundRect(-8.6, -7.4, 19, 19, 3); g.fill();
        g.fillStyle = lv >= 6 ? '#f0bf78' : '#c08a4a';
        const pins = lv >= 3 ? [-6.5, -3.25, 0, 3.25, 6.5] : [-5.2, 0, 5.2];
        for (const o of pins) {
          g.fillRect(o - .9, -12.5, 1.8, 3.5); g.fillRect(o - .9, 9, 1.8, 3.5);
          g.fillRect(-12.5, o - .9, 3.5, 1.8); g.fillRect(9, o - .9, 3.5, 1.8);
        }
        g.fillStyle = metal(g, -9, -9, 9, 9, lv >= 6 ? '#4c5e56' : '#3a4741', '#0f1513');
        g.beginPath(); g.roundRect(-9.5, -9.5, 19, 19, 2.5); g.fill();
        g.strokeStyle = '#060908'; g.lineWidth = .9; g.stroke();
        g.strokeStyle = lv >= 6 ? 'rgba(240,191,120,.45)' : 'rgba(255,240,215,.14)'; g.lineWidth = .8; g.strokeRect(-7.8, -7.8, 15.6, 15.6);
        g.save(); g.globalCompositeOperation = 'lighter'; glow(g, 0, 0, lv >= 6 ? 11.5 : 9, col, lv >= 6 ? .9 : .7); g.restore();
        g.fillStyle = metal(g, -4.5, -4.5, 4.5, 4.5, '#f0bf78', '#8a5a26'); g.fillRect(-4.6, -4.6, 9.2, 9.2);
        g.fillStyle = '#2a1a0a'; g.fillRect(-2.6, -2.6, 5.2, 5.2);
        g.fillStyle = lv >= 9 ? '#fff2b2' : '#f0bf78'; g.fillRect(-1.1, -1.1, 2.2, 2.2);
        g.fillStyle = '#6f7c76'; circ(g, -6.3, -6.3, .9); g.fill();
        break;
      }
    }
    g.restore();
  }

  function iconCanvas(type, size = 36) {
    const [c, g] = mkCanvas(size);
    drawUnit(g, type, size / 2, size / 2 - .5, size * .4, { icon:true, s: type === 'sys' ? sv.sysStats() : sv.dstats(type) });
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
    const dark = shade(col, -.7);
    g.lineJoin = 'round'; g.lineCap = 'round';
    switch (type) {
      case 'virus': {
        // Biyo-siber patojen: T-uçlu enjektör dikenleri + çokgen kapsid + DNA çekirdek
        for (let i = 0; i < 10; i++) {
          const a = i * TAU / 10, c = Math.cos(a), s = Math.sin(a), big = i % 2 === 0;
          const len = big ? r + 3.4 : r + 2.1;
          g.strokeStyle = shade(col, -.22); g.lineWidth = big ? 1.15 : .85;
          g.beginPath(); g.moveTo(c * r * .75, s * r * .75); g.lineTo(c * len, s * len); g.stroke();
          if (big) {
            // T-reseptör başlığı
            const px = -s * 1.4, py = c * 1.4;
            g.strokeStyle = '#ff9d91'; g.lineWidth = 1.1;
            g.beginPath(); g.moveTo(c * len - px, s * len - py); g.lineTo(c * len + px, s * len + py); g.stroke();
          } else {
            g.fillStyle = '#ff8a7d'; circ(g, c * (len + .3), s * (len + .3), .85); g.fill();
          }
        }
        g.fillStyle = bodyGrad(g, r, col); poly(g, 8, r + .2, TAU / 16); g.fill();
        g.strokeStyle = dark; g.lineWidth = .9; g.stroke();
        g.fillStyle = '#240505'; circ(g, 0, 0, r * .62); g.fill();
        g.strokeStyle = rgba('#ff8c7e', .75); g.lineWidth = .75; circ(g, 0, 0, r * .62); g.stroke();
        // İç sarmal / enfeksiyon çekirdeği
        g.strokeStyle = '#ffd1c9'; g.lineWidth = .9;
        g.beginPath(); g.moveTo(-r * .3, -r * .25); g.quadraticCurveTo(0, r * .28, r * .3, -r * .25); g.stroke();
        g.fillStyle = '#ff6d5e'; circ(g, 0, 0, r * .2); g.fill();
        break;
      }
      case 'worm': {
        // Hızlı 5 segmentli zırhlı siber solucan + ön kıskaç çeneler + kuyruk iğnesi
        g.strokeStyle = '#d4ff78'; g.lineWidth = .95;
        for (const sy of [-1, 1]) {
          g.beginPath(); g.moveTo(r * .55, sy * r * .45); g.quadraticCurveTo(r * 1.4, sy * r * .95, r * 1.85, sy * r * .3); g.stroke();
        }
        // Sivri kuyruk ucu
        g.fillStyle = shade(col, -.35);
        g.beginPath(); g.moveTo(-14.5, 0); g.lineTo(-10.5, -1.6); g.lineTo(-10.5, 1.6); g.closePath(); g.fill();
        for (const [sx, sk] of [[-10.6, .48], [-7.8, .65], [-4.8, .8], [-2.1, .92], [.4, 1.02]]) {
          const rr = r * sk;
          g.fillStyle = bodyGrad(g, rr, col, sx, 0); circ(g, sx, 0, rr); g.fill();
          g.strokeStyle = dark; g.lineWidth = .7; g.stroke();
          // Hız oku şeridi
          g.strokeStyle = 'rgba(235,255,175,.55)'; g.lineWidth = .65;
          g.beginPath(); g.moveTo(sx - rr * .2, -rr * .45); g.lineTo(sx + rr * .35, 0); g.lineTo(sx - rr * .2, rr * .45); g.stroke();
        }
        g.fillStyle = '#152106'; g.beginPath(); g.roundRect(r * .3, -r * .58, r * .62, r * 1.16, 1.2); g.fill();
        for (const sy of [-1, 1]) { g.fillStyle = '#f2ffba'; circ(g, r * .62, sy * r * .3, r * .22); g.fill(); }
        break;
      }
      case 'trojan': {
        // Zırhlı siber Truva Atı miğferi / koçbaşı + gövdedeki çatlaktan sızan kırmızı virüs
        g.fillStyle = metal(g, -r, -r, r, r, '#f5c76e', '#5c360b');
        g.beginPath();
        g.moveTo(r + 2.4, -r * .25); g.lineTo(r + 1.4, r * .55);
        g.lineTo(r * .25, r * .95); g.lineTo(-r, r * .88);
        g.lineTo(-r * .78, 0); g.lineTo(-r, -r * .92);
        g.lineTo(r * .15, -r * 1.05); g.lineTo(r * .72, -r * .72);
        g.closePath(); g.fill();
        g.strokeStyle = '#291503'; g.lineWidth = .95; g.stroke();
        // Yele plakaları (arka üst)
        g.fillStyle = '#a8691e';
        for (let i = 0; i < 3; i++) {
          g.fillRect(-r * .82 + i * r * .3, -r * .95, r * .2, r * .38);
        }
        // Çatlaktan sızan gizli zararlı çekirdek (Truva'nın içi!)
        g.fillStyle = '#1a0604';
        g.beginPath(); g.moveTo(-r * .55, .2); g.lineTo(-r * .05, -r * .25); g.lineTo(-r * .1, r * .48); g.closePath(); g.fill();
        g.fillStyle = '#ff4838'; circ(g, -r * .25, r * .1, r * .18); g.fill();
        // Ön koçbaşı zırh vizörü + kızıl göz
        g.fillStyle = '#1c0e03'; g.beginPath(); g.roundRect(r * .22, -r * .56, r * .68, r * 1.02, 1.3); g.fill();
        g.fillStyle = '#ff4d36'; g.fillRect(r * .44, -r * .38, r * .32, r * .66);
        g.fillStyle = '#ffd5c8'; g.fillRect(r * .54, -r * .24, r * .1, r * .38);
        break;
      }
      case 'spy': {
        // Hayalet optik-kamuflajlı casus kanat + kesikli gizlilik konturu + gözetleme kamera merceği
        g.save();
        g.strokeStyle = 'rgba(115,238,255,.55)'; g.lineWidth = .75; g.setLineDash([2.2, 1.8]);
        g.beginPath();
        g.moveTo(r + 4.4, 0); g.lineTo(-r * .15, -r * 1.28); g.lineTo(-r * 1.05, -r * .95);
        g.lineTo(-r * .45, 0);
        g.lineTo(-r * 1.05, r * .95); g.lineTo(-r * .15, r * 1.28);
        g.closePath(); g.stroke();
        g.restore();
        g.fillStyle = metal(g, -r, -r, r + 3, r, '#d9e3de', '#2f3a36');
        g.beginPath();
        g.moveTo(r + 3.4, 0); g.lineTo(-r * .15, -r * 1.05); g.lineTo(-r * .85, -r * .78);
        g.lineTo(-r * .25, 0);
        g.lineTo(-r * .85, r * .78); g.lineTo(-r * .15, r * 1.05);
        g.closePath(); g.fill();
        g.strokeStyle = '#151c1a'; g.lineWidth = .85; g.stroke();
        // Gözetleme optik lensi
        g.fillStyle = '#071317'; circ(g, r * .35, 0, r * .46); g.fill();
        g.strokeStyle = '#73eeff'; g.lineWidth = .7; g.stroke();
        g.fillStyle = '#73eeff'; circ(g, r * .42, 0, r * .24); g.fill();
        g.fillStyle = '#ffffff'; circ(g, r * .32, -r * .1, r * .09); g.fill();
        break;
      }
      case 'bot': {
        // 3'e bölünen Bot Ağı: merkez çekirdeğe bağlı 3 adet belirgin mini-bot kümesi!
        g.strokeStyle = rgba(col, .75); g.lineWidth = 1.2;
        for (let i = 0; i < 3; i++) {
          const a = i * TAU / 3 - Math.PI / 2, px = Math.cos(a) * r * .72, py = Math.sin(a) * r * .72;
          g.beginPath(); g.moveTo(0, 0); g.lineTo(px, py); g.stroke();
        }
        g.fillStyle = '#1c0f28'; circ(g, 0, 0, r * .52); g.fill();
        g.strokeStyle = '#e8c4ff'; g.lineWidth = .75; g.stroke();
        for (let i = 0; i < 3; i++) {
          const a = i * TAU / 3 - Math.PI / 2, px = Math.cos(a) * r * .74, py = Math.sin(a) * r * .74;
          g.fillStyle = bodyGrad(g, r * .46, col, px, py); circ(g, px, py, r * .46); g.fill();
          g.strokeStyle = dark; g.lineWidth = .7; g.stroke();
          g.fillStyle = '#f5e0ff'; circ(g, px, py, r * .17); g.fill();
        }
        g.fillStyle = '#ffffff'; circ(g, 0, 0, r * .16); g.fill();
        break;
      }
      case 'mini': {
        // Bot Ağı'ndan kopan tekli üç kanatçıklı mikro-bot
        g.strokeStyle = shade(col, -.35); g.lineWidth = .9;
        for (let i = 0; i < 3; i++) {
          const a = i * TAU / 3;
          g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * (r + 1.5), Math.sin(a) * (r + 1.5)); g.stroke();
        }
        g.fillStyle = bodyGrad(g, r, col); circ(g, 0, 0, r * .95); g.fill();
        g.strokeStyle = dark; g.lineWidth = .7; g.stroke();
        g.fillStyle = '#f5e0ff'; circ(g, 0, 0, r * .36); g.fill();
        break;
      }
      case 'rootkit': {
        // Kalkanlı derin çekirdek: dış parlak altıgen enerji kalkanı + kök damarlı zırh
        g.strokeStyle = 'rgba(125,255,214,.65)'; g.lineWidth = 1.15;
        poly(g, 6, r + 2.2, 0); g.stroke();
        g.fillStyle = metal(g, -r, -r, r, r, shade(col, .28), '#132922');
        poly(g, 6, r + .2, 0); g.fill(); g.strokeStyle = '#091712'; g.lineWidth = .95; g.stroke();
        // Kök (root) dallanma devre izleri
        g.strokeStyle = rgba('#7dffd6', .65); g.lineWidth = .7;
        g.beginPath();
        g.moveTo(-r * .65, 0); g.lineTo(r * .1, 0);
        g.moveTo(-r * .3, 0); g.lineTo(-r * .58, -r * .42);
        g.moveTo(-r * .3, 0); g.lineTo(-r * .58, r * .42);
        g.stroke();
        g.fillStyle = '#091a15'; g.beginPath(); g.moveTo(r * .9, 0); g.lineTo(r * .15, -r * .46); g.lineTo(-r * .15, 0); g.lineTo(r * .15, r * .46); g.closePath(); g.fill();
        g.fillStyle = '#8affdf'; circ(g, r * .36, 0, r * .2); g.fill();
        break;
      }
      case 'miner': {
        // Çevre iyileştiren Kripto Madenci: dişli altın çark + yeşil onarım halkası ve '+' noktaları
        g.strokeStyle = 'rgba(125,255,122,.6)'; g.lineWidth = .95;
        circ(g, 0, 0, r + 2.3); g.stroke();
        g.fillStyle = shade(col, -.4);
        for (let i = 0; i < 6; i++) {
          const a = i * TAU / 6;
          g.save(); g.rotate(a);
          g.fillRect(r * .72, -1.2, r * .45, 2.4);
          g.restore();
        }
        g.fillStyle = bodyGrad(g, r, col); circ(g, 0, 0, r * .92); g.fill(); g.strokeStyle = dark; g.lineWidth = .85; g.stroke();
        g.fillStyle = '#201604'; circ(g, 0, 0, r * .65); g.fill();
        g.strokeStyle = '#f5cf64'; g.lineWidth = .8; g.stroke();
        g.fillStyle = '#ffe07a'; g.font = `800 ${r * .95}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('₿', 0, r * .05);
        // Sağ üstte küçük yeşil onarım artısı (heal göstergesi)
        const hx = r * .72, hy = -r * .72;
        g.fillStyle = '#0a2412'; circ(g, hx, hy, 2.6); g.fill();
        g.fillStyle = '#7dff7a'; g.fillRect(hx - 1.6, hy - .55, 3.2, 1.1); g.fillRect(hx - .55, hy - 1.6, 1.1, 3.2);
        break;
      }
      case 'lbomb': {
        // EMP Mantık Bombası: 4 dış EMP bobin ucu + uyarı şeritleri + dijital '00' + kıvılcımlı fitil
        g.strokeStyle = '#ff9248'; g.lineWidth = 1.05;
        for (const a of [Math.PI * .22, Math.PI * .78, Math.PI * 1.22, Math.PI * 1.78]) {
          g.beginPath(); g.moveTo(Math.cos(a) * r * .85, Math.sin(a) * r * .85); g.lineTo(Math.cos(a) * (r + 2.6), Math.sin(a) * (r + 2.6)); g.stroke();
          g.fillStyle = '#7fe8ff'; circ(g, Math.cos(a) * (r + 2.8), Math.sin(a) * (r + 2.8), .9); g.fill();
        }
        g.fillStyle = metal(g, -r, -r, r, r, '#7d8580', '#181d1b'); circ(g, 0, 0, r * .95); g.fill();
        g.strokeStyle = '#080b0a'; g.lineWidth = .9; g.stroke();
        g.fillStyle = '#222825'; g.fillRect(-r * .32, -r * 1.32, r * .64, r * .46);
        g.strokeStyle = '#d4aa5a'; g.lineWidth = 1.05;
        g.beginPath(); g.moveTo(0, -r * 1.3); g.quadraticCurveTo(r * .55, -r * 1.65, r * .22, -r * 2); g.stroke();
        g.fillStyle = '#ff6a2b'; circ(g, r * .22, -r * 2.02, 1.75); g.fill();
        g.fillStyle = '#fff5b8'; circ(g, r * .22, -r * 2.02, .8); g.fill();
        g.fillStyle = '#140804'; g.beginPath(); g.roundRect(-r * .72, -r * .28, r * 1.44, r * .56, 1.2); g.fill();
        g.strokeStyle = col; g.lineWidth = .75; g.stroke();
        g.fillStyle = '#ff8a4c'; g.font = `800 ${r * .5}px monospace`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('00', 0, r * .03);
        break;
      }
      case 'c2': {
        // PATRON (Bot Üretici): Çift yayın antenli komuta sunucusu + altta açık bot üretim hangarı!
        g.fillStyle = 'rgba(0,0,0,.45)'; g.beginPath(); g.roundRect(-r + 2, -r + 3, 2 * r, 2 * r, 3.5); g.fill();
        // Çift anten + yayın dalgası
        for (const ax of [-r * .48, r * .48]) {
          g.strokeStyle = '#c5b0ff'; g.lineWidth = 1.4;
          g.beginPath(); g.moveTo(ax, -r); g.lineTo(ax, -r - 5.5); g.stroke();
          g.fillStyle = '#c29eff'; circ(g, ax, -r - 6.2, 1.65); g.fill();
          g.strokeStyle = 'rgba(194,158,255,.55)'; g.lineWidth = .85;
          g.beginPath(); g.arc(ax, -r - 6.2, 3.3, -Math.PI * .85, -Math.PI * .15); g.stroke();
        }
        g.fillStyle = metal(g, -r, -r, r, r, shade(col, .24), '#1a1226');
        g.beginPath(); g.roundRect(-r, -r, 2 * r, 2 * r, 3.5); g.fill();
        g.strokeStyle = '#0b0712'; g.lineWidth = 1.25; g.stroke();
        // Üst 3 sunucu bıçağı
        for (let i = 0; i < 3; i++) {
          const bh = (2 * r - 12) / 3.8, y = -r + 3.5 + i * (bh + 1.2);
          g.fillStyle = '#120c1c'; g.beginPath(); g.roundRect(-r + 3.8, y, 2 * r - 7.6, bh, 1.2); g.fill();
          g.strokeStyle = rgba(col, .4); g.lineWidth = .6; g.stroke();
          g.fillStyle = i % 2 ? '#7dff9a' : '#ffb84d'; circ(g, r - 6.6, y + bh * .5, 1.25); g.fill();
          g.fillStyle = '#c2a6ff'; circ(g, r - 10.4, y + bh * .5, 1.1); g.fill();
          g.fillStyle = 'rgba(180,150,255,.26)';
          for (let x = -r + 6; x < r - 14; x += 2.8) g.fillRect(x, y + 1.6, 1.3, bh - 3.2);
        }
        // Alt bölüm: açık bot üretim hangarı (içinde 2 hazır mini-bot görünür!)
        const hy = r - 9.2;
        g.fillStyle = '#09050f'; g.beginPath(); g.roundRect(-r + 3.8, hy, 2 * r - 7.6, 6.2, 1.4); g.fill();
        g.strokeStyle = '#b48eff'; g.lineWidth = .8; g.stroke();
        for (const bx of [-5.2, 0, 5.2]) {
          g.fillStyle = '#b07cc6'; circ(g, bx, hy + 3.1, 2); g.fill();
          g.fillStyle = '#f5e0ff'; circ(g, bx, hy + 3.1, .8); g.fill();
        }
        break;
      }
      case 'ransom': {
        // PATRON (Şifreleyici): Zırhlı sekizgen kasa + çapraz kilit zincirleri + ağır altın asma kilit
        g.fillStyle = shade(col, -.35);
        for (let i = 0; i < 8; i++) {
          const a = i * TAU / 8;
          g.beginPath();
          g.moveTo(Math.cos(a - .22) * r * .88, Math.sin(a - .22) * r * .88);
          g.lineTo(Math.cos(a) * (r + 4.2), Math.sin(a) * (r + 4.2));
          g.lineTo(Math.cos(a + .22) * r * .88, Math.sin(a + .22) * r * .88);
          g.closePath(); g.fill();
          g.strokeStyle = '#24050e'; g.lineWidth = .65; g.stroke();
        }
        g.fillStyle = metal(g, -r, -r, r, r, shade(col, .24), '#380715');
        poly(g, 8, r, TAU / 16); g.fill(); g.strokeStyle = '#180208'; g.lineWidth = 1.15; g.stroke();
        // Çapraz şifreleme zincirleri
        g.strokeStyle = 'rgba(232,195,106,.55)'; g.lineWidth = 1.3; g.setLineDash([2.2, 1.6]);
        g.beginPath();
        g.moveTo(-r * .75, -r * .75); g.lineTo(r * .75, r * .75);
        g.moveTo(r * .75, -r * .75); g.lineTo(-r * .75, r * .75);
        g.stroke(); g.setLineDash([]);
        g.fillStyle = '#1a030a'; circ(g, 0, 0, r * .62); g.fill();
        g.strokeStyle = 'rgba(255,115,145,.6)'; g.lineWidth = .85; g.stroke();
        g.strokeStyle = '#f0cc72'; g.lineWidth = 2.2;
        g.beginPath(); g.arc(0, -2.3, 3.8, Math.PI, 0); g.lineTo(3.8, 0); g.moveTo(-3.8, 0); g.lineTo(-3.8, -2.3); g.stroke();
        g.fillStyle = metal(g, -5.5, -1, 5.5, 7.5, '#f9e19d', '#996a1a');
        g.beginPath(); g.roundRect(-5.6, -.4, 11.2, 8.4, 1.6); g.fill();
        g.strokeStyle = '#2a1604'; g.lineWidth = .75; g.stroke();
        g.fillStyle = '#ff4d6a'; circ(g, 0, 2.6, 1.45); g.fill();
        g.fillStyle = '#2a1604'; g.fillRect(-.55, 3, 1.1, 2.7);
        break;
      }
      case 'echo': {
        // Çift yaşamlı Yankı: arkada yarı saydam hayalet ikiz izi + yankı dalga yayları
        g.save();
        g.globalAlpha = .38;
        g.fillStyle = col; circ(g, -r * .68, 0, r * .78); g.fill();
        g.strokeStyle = '#b5f6ff'; g.lineWidth = .7; circ(g, -r * .68, 0, r * .78); g.stroke();
        g.restore();
        g.strokeStyle = rgba(col, .72); g.lineWidth = 1.05;
        for (const rr of [r + 1.8, r + 3.8]) {
          g.beginPath(); g.arc(r * .15, 0, rr, -.8, .8); g.stroke();
        }
        g.fillStyle = bodyGrad(g, r, col, r * .15, 0); circ(g, r * .15, 0, r * .92); g.fill();
        g.strokeStyle = dark; g.lineWidth = .85; g.stroke();
        g.fillStyle = '#091f26'; circ(g, r * .15, 0, r * .6); g.fill();
        g.strokeStyle = '#9ef0ff'; g.lineWidth = .75; g.stroke();
        g.fillStyle = '#d4faff'; circ(g, r * .15, 0, r * .26); g.fill();
        break;
      }
      case 'bootkit': {
        // Zırhlı BIOS tankı: üst üste binen kalın çelik kalkan plakaları + 6 perçin + kızıl BIOS şeridi
        g.fillStyle = metal(g, -r, -r, r, r, '#dce4ee', '#2b3440');
        g.beginPath();
        g.moveTo(r + 2.8, 0); g.lineTo(r * .36, -r * 1.08); g.lineTo(-r, -r * .86);
        g.lineTo(-r * .72, 0); g.lineTo(-r, r * .86); g.lineTo(r * .36, r * 1.08);
        g.closePath(); g.fill();
        g.strokeStyle = '#11161d'; g.lineWidth = 1.1; g.stroke();
        // İkinci kat ön zırh plakası
        g.fillStyle = metal(g, 0, -r * .8, r + 2, r * .8, '#edf2f7', '#546173');
        g.beginPath(); g.moveTo(r + 2.2, 0); g.lineTo(r * .32, -r * .82); g.lineTo(r * .05, -r * .65); g.lineTo(r * .05, r * .65); g.lineTo(r * .32, r * .82); g.closePath(); g.fill();
        g.strokeStyle = '#18202b'; g.lineWidth = .8; g.stroke();
        g.fillStyle = '#f0f5fa';
        for (const [px, py] of [[-.64, -.55], [-.64, .55], [-.28, -.62], [-.28, .62], [.22, -.5], [.22, .5]]) { circ(g, px * r, py * r, .8); g.fill(); }
        g.fillStyle = '#140c0d'; g.fillRect(r * .42, -r * .28, r * .72, r * .56);
        g.fillStyle = '#ff5a40'; g.fillRect(r * .5, -r * .16, r * .56, r * .32);
        break;
      }
      case 'surge': {
        // Ani hız patlaması yapan Aşırı Gerilim: ileri ok biçimli yüksek voltaj gövde + kıvılcım izi
        g.strokeStyle = 'rgba(255,235,110,.8)'; g.lineWidth = 1;
        g.beginPath();
        g.moveTo(-r * 1.5, -r * .38); g.lineTo(-r * .9, -r * .15); g.lineTo(-r * 1.35, 0);
        g.lineTo(-r * .9, r * .15); g.lineTo(-r * 1.5, r * .38);
        g.stroke();
        g.fillStyle = bodyGrad(g, r * 1.15, col);
        g.beginPath();
        g.moveTo(r + 2.8, 0); g.lineTo(-r * .2, -r * 1.05); g.lineTo(-r * .95, -r * .65);
        g.lineTo(-r * .5, 0);
        g.lineTo(-r * .95, r * .65); g.lineTo(-r * .2, r * 1.05);
        g.closePath(); g.fill();
        g.strokeStyle = '#3b2c03'; g.lineWidth = .95; g.stroke();
        g.fillStyle = '#1c1503'; poly(g, 6, r * .62, 0); g.fill();
        g.fillStyle = '#fff8b8';
        g.beginPath(); g.moveTo(r * .2, -r * .55); g.lineTo(-r * .32, r * .05); g.lineTo(0, r * .05); g.lineTo(-r * .16, r * .55); g.lineTo(r * .35, -r * .1); g.lineTo(.04 * r, -r * .1); g.closePath(); g.fill();
        break;
      }
      case 'ddos': {
        // Ağ veri paketi zarfı: başlık şeridi + paket oku
        g.fillStyle = bodyGrad(g, r * 1.25, col); g.beginPath(); g.roundRect(-r * 1.1, -r * .9, r * 2.2, r * 1.8, 1.2); g.fill();
        g.strokeStyle = dark; g.lineWidth = .65; g.stroke();
        g.fillStyle = '#2e0818'; g.fillRect(-r * .85, -r * .55, r * 1.7, r * .38);
        g.fillStyle = '#ffd1e4';
        g.beginPath(); g.moveTo(r * .55, r * .28); g.lineTo(-r * .25, -r * .05); g.lineTo(-r * .25, r * .6); g.closePath(); g.fill();
        break;
      }
      case 'replica': {
        // Mitoz kopyalayıcı: ana hücreden tomurcuklanan kopya + ikiz DNA köprüsü
        g.fillStyle = bodyGrad(g, r, col, -r * .32, 0);
        g.beginPath(); g.ellipse(-r * .32, 0, r * .88, r * .84, 0, 0, TAU); g.fill();
        g.strokeStyle = dark; g.lineWidth = .85; g.stroke();
        g.fillStyle = bodyGrad(g, r * .76, shade(col, .18), r * .56, 0);
        circ(g, r * .56, 0, r * .68); g.fill(); g.stroke();
        // İki çekirdek arası parlak kopyalama DNA köprüsü
        g.strokeStyle = '#c8fff0'; g.lineWidth = 1.1;
        g.beginPath(); g.moveTo(-r * .32, 0); g.lineTo(r * .56, 0); g.stroke();
        g.fillStyle = '#09261d'; circ(g, -r * .38, 0, r * .36); g.fill(); circ(g, r * .56, 0, r * .28); g.fill();
        g.fillStyle = '#b5ffea'; circ(g, -r * .38, 0, r * .17); g.fill(); circ(g, r * .56, 0, r * .13); g.fill();
        break;
      }
      case 'zeroday': {
        // SON PATRON (Zırh + Evre Kalkanı + EMP): 4 yüzen kalkan plakası + kırık krom elmas + glitch '0'
        g.fillStyle = 'rgba(0,0,0,.48)';
        g.beginPath(); g.moveTo(2, -r + 3); g.lineTo(r + 2, 3); g.lineTo(2, r + 3); g.lineTo(-r + 2, 3); g.closePath(); g.fill();
        // 4 köşede yüzen zırh/kalkan kanatları
        for (let i = 0; i < 4; i++) {
          const a = i * TAU / 4 + TAU / 8;
          g.save(); g.rotate(a);
          g.fillStyle = metal(g, r * .78, -3, r * 1.18, 3, '#eef5fa', '#5c6a75');
          g.strokeStyle = '#0c0f11'; g.lineWidth = .8;
          g.beginPath(); g.moveTo(r * .78, -3.4); g.lineTo(r * 1.16, -1.6); g.lineTo(r * 1.16, 1.6); g.lineTo(r * .78, 3.4); g.closePath();
          g.fill(); g.stroke();
          g.fillStyle = '#7fe0ff'; g.fillRect(r * .88, -1.2, 1.2, 2.4);
          g.restore();
        }
        // Dış elmas şasi
        g.fillStyle = metal(g, -r, -r, r, r, '#ffffff', '#4a5560');
        g.beginPath(); g.moveTo(0, -r); g.lineTo(r, 0); g.lineTo(0, r); g.lineTo(-r, 0); g.closePath(); g.fill();
        g.strokeStyle = '#0a0d10'; g.lineWidth = 1.4; g.stroke();
        // İç kara çekirdek + faz kalkan çerçevesi
        g.fillStyle = '#090d11';
        g.beginPath(); g.moveTo(0, -r * .72); g.lineTo(r * .72, 0); g.lineTo(0, r * .72); g.lineTo(-r * .72, 0); g.closePath(); g.fill();
        g.strokeStyle = '#7fe0ff'; g.lineWidth = 1.2; g.stroke();
        // Kırmızı/camgöbeği glitch tarama çizgileri
        g.fillStyle = 'rgba(255,70,105,.9)'; g.fillRect(-r * .56, -r * .22, r * .28, 1.4); g.fillRect(r * .24, r * .22, r * .34, 1.4);
        g.fillStyle = 'rgba(127,224,255,.9)'; g.fillRect(r * .18, -r * .36, r * .26, 1.2); g.fillRect(-r * .48, r * .3, r * .3, 1.2);
        for (let i = 0; i < 4; i++) {
          const a = i * TAU / 4;
          g.fillStyle = i % 2 ? '#ff4f6d' : '#7fe0ff';
          circ(g, Math.cos(a) * r * .86, Math.sin(a) * r * .86, 1.75); g.fill();
        }
        g.fillStyle = '#f2f7fa'; g.font = `800 ${r * .95}px monospace`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('0', 0, r * .05);
        break;
      }
    }
  }

  function buildSprites() {
    for (const [type, d] of Object.entries(ENEMY)) {
      const pad = type === 'worm' ? 16 : type === 'lbomb' ? 10 : type === 'c2' ? 11 : type === 'echo' ? 10 : type === 'zeroday' ? 9 : 7;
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
      g.font = `600 4px ${UIF}`; g.fillText(H404.L('3V LİTYUM'), -17, 6.2);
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
      g.fillStyle = '#ffb347'; g.font = `600 3.8px ${UIF}`; g.fillText(H404.L('AKTİF'), -34.5, 4);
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
    drawDrone, drawBarrier, drawUnit, iconCanvas,
    SPR, buildSprites, drawHW,
  });
})(window.H404);
