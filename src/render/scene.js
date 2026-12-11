/* =====================================================================
 *  ÇİZİM — ANA OYUN SAHNESİ (AKIŞ, ÇEKİRDEK, SAVUNMA, DÜŞMAN, EFEKT)
 * ===================================================================== */
((H404) => {
  'use strict';

  const { state, util, data, save: sv, view: vw, sim, gfx } = H404;
  const { W, H, TAU, UIF, d2 } = util;
  const { DEF, OC, SPIN } = data;
  const { ctx, view } = vw;
  const { rgba, circ, metal, glow, drawBarrier, drawUnit, drawDrone, SPR } = gfx;

  function drawFlow() {
    const G = state.G;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.setLineDash([2, 22]);
    ctx.lineDashOffset = -state.clock * 38;
    ctx.strokeStyle = G.mode === 'battle' ? 'rgba(209,154,82,.28)' : 'rgba(209,154,82,.14)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (const E of G.map.edges) {
      const fwd = E.b.d < E.a.d, A = fwd ? E.a : E.b, B = fwd ? E.b : E.a;
      ctx.moveTo(A.x, A.y);
      ctx.lineTo(B.x, B.y);
    }
    ctx.stroke();
    ctx.restore();
  }

  function drawCore(n) {
    const G = state.G, clock = state.clock;
    const s = 38, hitk = G.coreFlash / .35, pct = G.integ / G.integMax;
    const danger = pct < .3, pulse = danger ? (Math.sin(clock * 8) * .5 + .5) : 0;
    const hc = pct > .5 ? '#7fb069' : pct > .25 ? '#e0a33a' : '#e0574a';
    ctx.save();
    ctx.translate(n.x, n.y);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    glow(ctx, 0, 0, 100, danger || hitk > 0 ? '#e0574a' : '#d19a52', danger || hitk > 0 ? .6 * Math.max(pulse, hitk) + .15 : .25);
    ctx.restore();
    ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.beginPath(); ctx.roundRect(-s + 3, -s + 5, 2 * s, 2 * s, 6); ctx.fill();
    const pinGrad = metal(ctx, 0, -s - 8, 0, -s, '#f0bf78', '#8a5a26');
    ctx.fillStyle = pinGrad;
    for (let i = 0; i < 7; i++) {
      const o = -s + 9 + i * (2 * s - 18) / 6;
      ctx.fillRect(o - 2.2, -s - 8, 4.4, 8); ctx.fillRect(o - 2.2, s, 4.4, 8);
      ctx.fillRect(-s - 8, o - 2.2, 8, 4.4); ctx.fillRect(s, o - 2.2, 8, 4.4);
    }
    ctx.fillStyle = metal(ctx, -s, -s, s, s, hitk > 0 ? '#6a2b26' : '#34413b', '#0c1110');
    ctx.strokeStyle = '#060908'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.roundRect(-s, -s, 2 * s, 2 * s, 6); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,240,215,.13)'; ctx.lineWidth = 1; ctx.strokeRect(-s + 5, -s + 5, 2 * s - 10, 2 * s - 10);
    ctx.fillStyle = '#6f7c76'; circ(ctx, -s + 8, -s + 8, 2); ctx.fill();

    // Bütünlük halkası (segmentli)
    const N = 28;
    for (let i = 0; i < N; i++) {
      const a0 = -Math.PI / 2 + i * TAU / N + .05, a1 = a0 + TAU / N - .1;
      ctx.strokeStyle = i < Math.ceil(pct * N - 1e-6) ? hc : '#1c2522';
      ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(0, 0, 25, a0, a1); ctx.stroke();
    }
    ctx.fillStyle = metal(ctx, -13, -13, 13, 13, '#f0bf78', '#7a4f20'); ctx.fillRect(-13, -13, 26, 26);
    ctx.fillStyle = '#1e1307'; ctx.fillRect(-10, -10, 20, 20);
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, 0, 0, 16, hc, .5 + .25 * Math.sin(clock * 3)); ctx.restore();
    ctx.fillStyle = '#f3e7cf'; ctx.font = '800 11px "Segoe UI",sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('SYS', 0, 1);
    ctx.restore();
    ctx.textBaseline = 'alphabetic';
    ctx.textAlign = 'left';
  }

  function drawWall(w, alpha = 1) {
    const E = w.E, clock = state.clock;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(w.x, w.y);
    ctx.rotate(w.ang + Math.PI / 2);
    ctx.scale(1, view.dv * 1.35);
    const L = E.w + 10, alive = w.hp === undefined || w.hp > 0;
    if (w.ocT > 0 && alive) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, 0, 0, L * .75, '#f0a04b', .9); ctx.restore();
    }
    drawBarrier(ctx, L, clock + (w.seed || 0), w.ocT > 0, !alive, w.s);
    if (alive && w.hp !== undefined && w.hp < w.s.hp) {
      ctx.fillStyle = '#0b100e'; ctx.fillRect(-L / 2 + 4, 8, L - 8, 3);
      ctx.fillStyle = w.hp / w.s.hp > .4 ? '#e0a33a' : '#e0574a'; ctx.fillRect(-L / 2 + 4, 8, (L - 8) * w.hp / w.s.hp, 3);
    }
    if (!alive && w.rebuild > 0) {
      ctx.fillStyle = '#0b100e'; ctx.fillRect(-L / 2 + 4, 8, L - 8, 3);
      ctx.fillStyle = '#8a968f'; ctx.fillRect(-L / 2 + 4, 8, (L - 8) * (1 - w.rebuild / 8), 3);
    }
    ctx.restore();
  }

  // Kanal birimleri için ortak hız aşırtma / soğuma halkası
  function drawChannelRing(d, rad) {
    const G = state.G, clock = state.clock;
    if (G.mode !== 'battle') return;
    if (d.ocT > 0) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = 'rgba(255,215,160,.9)'; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.arc(d.x, d.y, rad + 2, -Math.PI / 2, -Math.PI / 2 + TAU * (d.ocT / G.sys.ocDur)); ctx.stroke();
      ctx.restore();
    } else if (d.cool <= 0) {
      ctx.strokeStyle = `rgba(240,170,90,${.35 + .3 * Math.sin(clock * 4)})`; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(d.x, d.y, rad, 0, TAU); ctx.stroke();
    } else {
      ctx.strokeStyle = 'rgba(135,146,139,.4)'; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.arc(d.x, d.y, rad, -Math.PI / 2, -Math.PI / 2 + TAU * (1 - d.cool / G.sys.ocCool)); ctx.stroke();
    }
  }

  // RAM takılması: uyarıda yanıp sönen kesik halka, donmada "yanıt vermiyor" dönen yükleme yayı
  function drawLag(d, R) {
    if (d.lagW > 0) {
      const a = .45 + .45 * Math.sin(state.clock * 22);
      ctx.strokeStyle = `rgba(216,107,255,${a})`; ctx.lineWidth = 2; ctx.setLineDash([3, 3]);
      ctx.beginPath(); ctx.arc(d.x, d.y, R + 4, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
    } else if (d.lagF > 0) {
      const a0 = state.clock * 7;
      ctx.strokeStyle = 'rgba(8,12,10,.7)'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(d.x, d.y, R * .55, 0, TAU); ctx.stroke();
      ctx.strokeStyle = '#d86bff'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(d.x, d.y, R * .55, a0, a0 + TAU * .7); ctx.stroke(); ctx.lineCap = 'butt';
    }
  }

  function drawDef(d) {
    const G = state.G, clock = state.clock;
    if (d.type === 'wall') {
      if (d.hp > 0) drawChannelRing(d, d.E.w / 2 + 12);
      drawWall(d);
      return;
    }
    if (d.type === 'sandbox') {
      drawChannelRing(d, d.E.w / 2 + 12);
      if (d.ocT > 0) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, d.x, d.y, 40, '#f0a04b', .9); ctx.restore(); }
      const hot = sim.disabled(d);
      ctx.globalAlpha = hot ? .55 : 1;
      drawUnit(ctx, 'sandbox', d.x, d.y, 14 * view.dv * .95, { ang:d.ang + Math.PI / 2, t:clock, kick:d.kick, n:d.n, proc:d.proc, s:d.s });
      ctx.globalAlpha = 1;
      if (d.heatT > 0) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, d.x, d.y, 18 * view.dv, '#e0574a', .45); ctx.restore(); }
      drawLag(d, 16 * view.dv);
      return;
    }
    if (d.type === 'cool' && G.mode === 'battle' && !sim.disabled(d)) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const rg = ctx.createRadialGradient(d.x, d.y, 0, d.x, d.y, d.s.range);
      rg.addColorStop(0, rgba(DEF.cool.color, d.ocT > 0 ? .2 : .1)); rg.addColorStop(1, rgba(DEF.cool.color, 0));
      ctx.fillStyle = rg; circ(ctx, d.x, d.y, d.s.range); ctx.fill();
      ctx.strokeStyle = rgba(DEF.cool.color, .2); ctx.lineWidth = 1; ctx.setLineDash([2, 6]); ctx.lineDashOffset = clock * 8; circ(ctx, d.x, d.y, d.s.range); ctx.stroke(); ctx.setLineDash([]);
      ctx.restore();
    }
    if (d.type === 'boost' && G.mode === 'battle' && !sim.disabled(d)) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const ph = (clock * .6 + d.seed) % 1;
      ctx.strokeStyle = rgba(DEF.boost.color, .35 * (1 - ph)); ctx.lineWidth = 2; circ(ctx, d.x, d.y, d.s.range * ph); ctx.stroke();
      ctx.strokeStyle = rgba(DEF.boost.color, .12); ctx.lineWidth = 1; ctx.setLineDash([3, 7]); circ(ctx, d.x, d.y, d.s.range); ctx.stroke(); ctx.setLineDash([]);
      for (const o of G.defs) {
        if (o.rB > 0 && o !== d && d2(o, d) < d.s.range * d.s.range) {
          ctx.strokeStyle = rgba(DEF.boost.color, .18);
          ctx.beginPath(); ctx.moveTo(d.x, d.y); ctx.lineTo(o.x, o.y); ctx.stroke();
        }
      }
      ctx.restore();
    }

    const sc = (1 + d.pop * .6) * view.dv, R = 15 * sc;
    if (G.mode === 'battle') {
      if (d.ocT > 0) {
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = 'rgba(255,170,80,.9)'; ctx.lineWidth = 2.2; ctx.setLineDash([5, 4]); ctx.lineDashOffset = -clock * 30;
        ctx.beginPath(); ctx.arc(d.x, d.y, R + 5, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
        ctx.strokeStyle = 'rgba(255,215,160,.95)'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(d.x, d.y, R + 9, -Math.PI / 2, -Math.PI / 2 + TAU * (d.ocT / G.sys.ocDur)); ctx.stroke();
        ctx.restore();
      } else if (d.cool <= 0) {
        const a = .45 + .35 * Math.sin(clock * 4 + d.seed);
        ctx.strokeStyle = `rgba(240,170,90,${a})`; ctx.lineWidth = 2;
        for (let i = 0; i < 4; i++) { const b = i * TAU / 4 + TAU / 8; ctx.beginPath(); ctx.arc(d.x, d.y, R + 7, b - .32, b + .32); ctx.stroke(); }
      } else {
        ctx.strokeStyle = 'rgba(135,146,139,.4)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(d.x, d.y, R + 6, -Math.PI / 2, -Math.PI / 2 + TAU * (1 - d.cool / G.sys.ocCool)); ctx.stroke();
      }
    }

    // Taban: koyu disk + savunmanın kendi renginde halka. Kuleyi karttaki süs parçalarından ayırır
    ctx.fillStyle = 'rgba(4,9,7,.72)';
    ctx.beginPath(); ctx.arc(d.x, d.y, R + 2, 0, TAU); ctx.fill();
    ctx.strokeStyle = rgba(DEF[d.type].color, .8); ctx.lineWidth = 2.2; ctx.stroke();

    const hot = sim.disabled(d);
    if (hot) ctx.globalAlpha = .55;
    drawUnit(ctx, d.type, d.x, d.y, 14 * sc, { ang:d.ang, t:clock + d.seed, kick:d.kick, oc:d.ocT > 0, s:d.s });
    ctx.globalAlpha = 1;
    const heat = d.heatT > 0;
    if (heat) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, d.x, d.y, R * 1.1, '#e0574a', .5); ctx.restore(); }
    drawLag(d, R);
    if (heat && Math.random() < .15 && G.fx.length < 600) {
      G.fx.push({ kind:'smoke', x:d.x + (Math.random() - .5) * 10, y:d.y - 8, vx:0, vy:-18, t:0, life:.8 });
    }
    if (d.type === 'hunt') {
      for (const a of d.agents) drawDrone(ctx, a.x, a.y, a.dir, DEF.hunt.color, 1.35 * view.dv, d.ocT > 0, d.s);
    }
  }

  // Ekranda görsel büyütme: telefonda gövde en az ENEMY_MIN_PX görünür (en çok 3×);
  // tablet ve masaüstünde yalnızca view.ev. Patronlar da hafif büyür ki sürüden ayırt edilsin.
  // Yalnızca çizim, vuruş alanı değişmez. ENEMY_SCALE: tüm düşmanlar genel olarak %15 küçük çizilir.
  const ENEMY_MIN_PX = 9, ENEMY_SCALE = .85;
  const enemyK = d => ENEMY_SCALE * (d.boss ? Math.min(1.35, view.ev)
    : view.small ? Math.min(3, Math.max(view.ev, ENEMY_MIN_PX / (2 * d.r * view.s))) : view.ev);

  function drawEnemy(e) {
    const d = e.d, hidden = d.stealth && !e.revealed, ek = enemyK(d);
    const spr = SPR[e.type + (e.flash > 0 ? '!' : '')], h = spr.size * ek;
    ctx.globalAlpha = hidden ? .16 : e.ghost ? .5 : 1;
    if (!hidden && (e.dashT > 0 || e.chill > 0)) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      if (e.dashT > 0) glow(ctx, e.rx, e.ry, d.r * 3.2, d.color, .8);
      if (e.chill > 0) glow(ctx, e.rx, e.ry, d.r * 2.2, '#7fd4ff', .35);
      ctx.restore();
    }
    const rot = d.dirFx ? e.dir : SPIN[e.type] ? e.rot + state.clock * SPIN[e.type] : 0;
    if (rot) { ctx.save(); ctx.translate(e.rx, e.ry); ctx.rotate(rot); ctx.drawImage(spr.c, -h / 2, -h / 2, h, h); ctx.restore(); }
    else ctx.drawImage(spr.c, e.rx - h / 2, e.ry - h / 2, h, h);
    if (e.sh > 0 && !hidden) {
      ctx.strokeStyle = `rgba(159,232,255,${.35 + .5 * e.sh / e.shMax})`; ctx.lineWidth = 1.6;
      circ(ctx, e.rx, e.ry, d.r * ek + 4); ctx.stroke();
    }
    if (e.mark > 0 && !hidden) {
      ctx.strokeStyle = 'rgba(143,179,217,.85)'; ctx.lineWidth = 1.2; ctx.setLineDash([3, 3]);
      ctx.beginPath(); ctx.arc(e.rx, e.ry, d.r * ek + 5, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
    }
    ctx.globalAlpha = 1;
    if (!hidden && e.hp < e.max && d.r >= 6) {
      const w = d.boss ? 48 : d.r * 2 * ek + 8, y = e.ry - d.r * ek - (d.boss ? 12 : 7), bh = d.boss ? 4.5 : 2.5;
      ctx.fillStyle = '#0a0f0d'; ctx.fillRect(e.rx - w / 2 - 1, y - 1, w + 2, bh + 2);
      ctx.fillStyle = e.hp / e.max > .5 ? '#7fb069' : e.hp / e.max > .25 ? '#e0a33a' : '#e0574a';
      ctx.fillRect(e.rx - w / 2, y, w * Math.max(0, e.hp / e.max), bh);
    }
  }

  function rangeCircle(x, y, r, color, alpha = .07) {
    ctx.save();
    ctx.fillStyle = color; ctx.globalAlpha = alpha; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
    ctx.globalAlpha = .55; ctx.strokeStyle = color; ctx.lineWidth = 1.2; ctx.setLineDash([6, 6]); ctx.lineDashOffset = -state.clock * 10; ctx.stroke();
    ctx.restore();
  }

  // Hız aşırtma ipucu: oyuncu henüz birkaç kez kullanmadıysa savaşta bir savunmanın
  // çevresinde nabız atan halka + 'DOKUN' etiketi (12 sn'de bir 5 sn görünür)
  const coarse = matchMedia('(pointer:coarse)');
  let menuKey = '';
  function drawOcTip() {
    const G = state.G;
    if (H404.ui.tutor?.active()) return;
    if (!G.ocHint || G.mode !== 'battle' || (state.save.ocUses || 0) >= 3 || G.time % 12 > 5) return;
    const d = G.defs.find(x => DEF[x.type].place !== 'channel' && !(x.cool > 0)) || G.defs.find(x => !(x.cool > 0));
    if (!d) return;
    drawTip(d.x, d.y);
  }
  // Nabız atan halka + 'DOKUN' etiketi (hız aşırtma ipucu ve 1-1 öğreticisi)
  function drawTip(px, py) {
    const d = { x:px, y:py };
    const ph = (state.clock * 1.6) % 1, R = 22 * view.dv;
    ctx.save();
    ctx.strokeStyle = '#ffb347';
    for (const o of [0, .5]) {
      const k = (ph + o) % 1;
      ctx.globalAlpha = .9 * (1 - k);
      ctx.lineWidth = 2.6 * (1 - k) + .8;
      ctx.beginPath(); ctx.arc(d.x, d.y, R * (.85 + k * .9), 0, TAU); ctx.stroke();
    }
    const txt = H404.L(coarse.matches ? 'DOKUN' : 'TIKLA');
    const fy = d.y - R * 1.55 - Math.sin(state.clock * 5) * 2;
    ctx.globalAlpha = 1;
    ctx.font = `700 ${Math.round(11 * view.dv)}px ${UIF}`;
    const w = ctx.measureText(txt).width + 12 * view.dv, h = 16 * view.dv;
    ctx.fillStyle = 'rgba(8,16,11,.88)';
    ctx.beginPath(); ctx.roundRect(d.x - w / 2, fy - h / 2, w, h, 4); ctx.fill();
    ctx.strokeStyle = '#ffb347'; ctx.lineWidth = 1.4; ctx.stroke();
    ctx.fillStyle = '#ffd38a'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(txt, d.x, fy + .5);
    // Halkaya inen küçük ok
    ctx.beginPath(); ctx.moveTo(d.x - 4, fy + h / 2); ctx.lineTo(d.x + 4, fy + h / 2); ctx.lineTo(d.x, fy + h / 2 + 5); ctx.closePath();
    ctx.fillStyle = '#ffb347'; ctx.fill();
    ctx.restore();
  }

  function draw() {
    const G = state.G, { s, ox, oy, dpr } = view;
    if (!G) {
      // Menü ekranlarında arkada oyun haritası parlamasın; düz koyu PCB zemini (yalnız boyut değişince çizilir)
      const mk = `${ctx.canvas.width}x${ctx.canvas.height}|${view.gen}`;
      if (menuKey === mk) return;
      menuKey = mk;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const bg = ctx.createRadialGradient(innerWidth * .5, innerHeight * .45, 40, innerWidth * .5, innerHeight * .5, Math.max(innerWidth, innerHeight) * .75);
      bg.addColorStop(0, '#0c2017'); bg.addColorStop(1, '#040906');
      ctx.fillStyle = bg; ctx.fillRect(0, 0, innerWidth, innerHeight);
      return;
    }
    menuKey = '';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#0f1714'; ctx.fillRect(0, 0, innerWidth, innerHeight);
    let sx = 0, sy = 0;
    if (G && G.trauma > 0 && state.save.shake !== false) {
      const t = G.trauma * G.trauma * 14;
      sx = (Math.random() * 2 - 1) * t;
      sy = (Math.random() * 2 - 1) * t;
    }
    ctx.setTransform(dpr * s, 0, 0, dpr * s, dpr * (ox + sx * s), dpr * (oy + sy * s));

    ctx.drawImage(G.bg, 0, 0, W, H);
    drawFlow();
    for (const z of G.zones) {
      const k = 1 - z.t / z.life;
      ctx.fillStyle = `rgba(180,142,173,${.16 * k})`; ctx.beginPath(); ctx.arc(z.x, z.y, z.r, 0, TAU); ctx.fill();
      ctx.strokeStyle = `rgba(180,142,173,${.5 * k})`; ctx.lineWidth = 1.5; ctx.stroke();
    }
    for (const n of G.map.cores) drawCore(n);

    const showR = G.sel;
    if (showR && showR.s.range) {
      rangeCircle(showR.x, showR.y, showR.s.range, DEF[showR.type].color);
      if (showR.type === 'heur') rangeCircle(showR.x, showR.y, showR.s.reveal, DEF.heur.color, .04);
    }

    for (const d of G.defs) if (DEF[d.type].place === 'channel') drawDef(d);
    for (const e of G.enemies) drawEnemy(e);
    for (const d of G.defs) if (DEF[d.type].place !== 'channel') drawDef(d);

    drawOcTip();
    const spot = H404.ui.tutor?.spot();
    if (spot && !G.ghost) drawTip(spot.x, spot.y);

    // Mermiler (parlak katman)
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (const p of G.proj) {
      ctx.strokeStyle = p.color; ctx.fillStyle = p.color;
      if (p.kind === 'bolt') {
        ctx.lineWidth = 2.4; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(p.px ?? p.x, p.py ?? p.y); ctx.lineTo(p.x, p.y); ctx.stroke();
        ctx.beginPath(); ctx.arc(p.x, p.y, 2.4, 0, TAU); ctx.fill();
      }
    }
    ctx.restore();
    for (const p of G.proj) {
      if (p.kind !== 'shell') continue;
      ctx.globalAlpha = .3; ctx.fillStyle = '#000'; ctx.beginPath(); ctx.ellipse(p.x, p.y, p.big ? 7 : 4, p.big ? 3.5 : 2, 0, 0, TAU); ctx.fill();
      ctx.globalAlpha = 1; ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y - p.h, p.big ? 5.5 : 3.5, 0, TAU); ctx.fill();
    }

    // Efektler
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (const f of G.fx) {
      const k = f.t / f.life;
      ctx.globalAlpha = 1 - k;
      if (f.kind === 'ring') {
        ctx.strokeStyle = f.color; ctx.lineWidth = 2.2 * (1 - k) + .6;
        ctx.beginPath(); ctx.arc(f.x, f.y, f.r * (.3 + .7 * Math.sqrt(k)), 0, TAU); ctx.stroke();
      } else if (f.kind === 'pop') {
        ctx.strokeStyle = f.color; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.arc(f.x, f.y, f.r * (.6 + k * .9), 0, TAU); ctx.stroke();
      } else if (f.kind === 'beam') {
        ctx.strokeStyle = f.color; ctx.lineWidth = (f.w || 2) * (1 - k * .5);
        ctx.beginPath(); ctx.moveTo(f.x, f.y); ctx.lineTo(f.x2, f.y2); ctx.stroke();
      } else if (f.kind === 'chain') {
        ctx.strokeStyle = f.color; ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.moveTo(f.pts[0].x, f.pts[0].y);
        for (let i = 1; i < f.pts.length; i++) {
          const a = f.pts[i - 1], b = f.pts[i];
          ctx.lineTo((a.x + b.x) / 2 + (Math.random() - .5) * 14, (a.y + b.y) / 2 + (Math.random() - .5) * 14);
          ctx.lineTo(b.x, b.y);
        }
        ctx.stroke();
      } else if (f.kind === 'bit') {
        ctx.fillStyle = f.color; ctx.fillRect(f.x - 1.3, f.y - 1.3, 2.6, 2.6);
      } else if (f.kind === 'sweep') {
        const x = -40 + (W + 80) * k;
        ctx.globalAlpha = .9 * (1 - k * .5); ctx.fillStyle = '#e5c07b'; ctx.fillRect(x - 2, 0, 4, H);
        ctx.globalAlpha = .07 * (1 - k); ctx.fillRect(0, 0, x, H);
      }
    }
    ctx.restore();
    for (const f of G.fx) {
      if (f.kind === 'smoke') {
        ctx.globalAlpha = .35 * (1 - f.t / f.life); ctx.fillStyle = '#87928b';
        ctx.beginPath(); ctx.arc(f.x, f.y, 3 + f.t * 6, 0, TAU); ctx.fill();
      }
    }
    ctx.globalAlpha = 1;

    // Yerleştirme hayaleti
    if (sim.canBuild(G) && G.build && G.ghost) {
      const gp = G.ghost, c = sim.placeCheck(G.build, gp.x, gp.y), col = DEF[G.build].color;
      if (G.build === 'wall') {
        const ws = sv.dstats('wall');
        if (c.ok) drawWall({ x:c.x, y:c.y, E:c.E, ang:Math.atan2(c.E.uy, c.E.ux), s:ws }, .8);
        else { ctx.globalAlpha = .45; drawUnit(ctx, 'wall', gp.x, gp.y, 13, { t:state.clock, s:ws }); ctx.globalAlpha = 1; }
      } else if (G.build === 'sandbox') {
        ctx.globalAlpha = c.ok ? .85 : .4;
        drawUnit(ctx, 'sandbox', c.ok ? c.x : gp.x, c.ok ? c.y : gp.y, 14 * view.dv * .95, {
          ang:(c.ok ? Math.atan2(c.E.uy, c.E.ux) : 0) + Math.PI / 2, t:state.clock, s:sv.dstats('sandbox'),
        });
        ctx.globalAlpha = 1;
      } else {
        const ds = sv.dstats(G.build);
        rangeCircle(gp.x, gp.y, ds.range, c.ok ? col : '#e0574a', c.ok ? .08 : .05);
        if (G.build === 'heur') rangeCircle(gp.x, gp.y, ds.reveal, c.ok ? col : '#e0574a', .04);
        ctx.globalAlpha = c.ok ? .9 : .4;
        drawUnit(ctx, G.build, gp.x, gp.y, 14 * view.dv, { t:state.clock, s:ds });
        ctx.globalAlpha = 1;
      }
      if (!c.ok) {
        // Telefonda da okunur: en az ~12 ekran pikseli, koyu kenarlıkla
        const fs = Math.max(15, 12 / view.s);
        ctx.font = `700 ${fs}px ${UIF}`; ctx.fillStyle = '#ff9a8c'; ctx.textAlign = 'center';
        ctx.strokeStyle = 'rgba(6,12,9,.9)'; ctx.lineWidth = fs * .28; ctx.lineJoin = 'round';
        ctx.strokeText(c.why, gp.x, gp.y - 20 * view.dv - 6);
        ctx.fillText(c.why, gp.x, gp.y - 20 * view.dv - 6); ctx.textAlign = 'left';
      }
    }
  }

  Object.assign(H404.gfx, { drawFlow, drawCore, drawWall, drawDef, drawEnemy, rangeCircle, draw });
})(window.H404);
