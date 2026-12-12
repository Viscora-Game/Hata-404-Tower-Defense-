/* =====================================================================
 *  ARAYÜZ — EKRAN YÖNETİCİSİ, ANA EKRAN, BÖLÜMLER VE BRİFİNG
 * ===================================================================== */
((H404) => {
  'use strict';

  const { state, util, data, save: sv, map: mp, audio, view: vw, sim, gfx, ui } = H404;
  const { W, H, UIF, $, fmtTime, L, loc } = util;
  const { ENEMY, ENEMY_INFO, STAGES, FIRST_SEEN, stageCode } = data;
  const { Snd } = audio;
  const { circ, metal, glow, mkCanvas, paintCanvas, paintDisp, pcbTexCanvas, renderBoardCached, SPR } = gfx;

  let homeBg = null;
  // Ana ekrandan çıkış geçişleri: 'play' işlemciye dalış, 'soft' kısa yakınlaşma + karartma
  // Not: parıltılar bilinçli olarak sade tutuldu (göz yormasın)
  let homeGo = null;
  // Ana ekrana dönüş: girişin tersi; karanlıktan açılır, tuşlar yerine kayar
  let homeBack = 0;
  const BACK_DUR = .36;
  const GO_DUR = { play: .7, soft: .36 };
  const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  let briefFrom = 'home';
  let briefIdx = null;

  // ------------------ ekran yönetimi ------------------
  function hideScreens() {
    document.querySelectorAll('.screen').forEach(s => s.classList.remove('show', 'leaving'));
    if (ui.hideToast) ui.hideToast();
    state.resToken++;
  }
  function show(id) {
    hideScreens();
    $(id).classList.add('show');
  }
  const screenOpen = () => !!document.querySelector('.screen.show');

  // Tam ekran: standart + webkit; desteklenmiyorsa tuş gizlenir
  const fsEl = () => document.fullscreenElement || document.webkitFullscreenElement;
  // Uygulama (Play Store / ana ekrana eklenmiş) modunda zaten tam ekrandayız
  const appMode = () => !!(matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches || navigator.standalone);
  const fsOk = () => !appMode() && !!(document.fullscreenEnabled || document.webkitFullscreenEnabled);
  function paintFull() {
    const b = $('bFull');
    b.style.display = fsOk() ? '' : 'none';
    b.innerHTML = fsEl() ? `${ui.ICON.unfull}<span>${L('Tam ekrandan çık')}</span>` : `${ui.ICON.full}<span>${L('Tam ekran')}</span>`;
  }

  // ------------------ ana ekran: imza işlemci ------------------
  function buildHomeBg(w, h, cx, cy, S, k) {
    const c = document.createElement('canvas');
    c.width = w * k;
    c.height = h * k;
    const g = c.getContext('2d');
    g.scale(k, k);

    const bg = g.createRadialGradient(cx, cy, S * .3, cx, cy, Math.max(w, h) * .75);
    bg.addColorStop(0, '#174a31'); bg.addColorStop(.55, '#0d2d1e'); bg.addColorStop(1, '#06140d');
    g.fillStyle = bg; g.fillRect(0, 0, w, h);

    // İşlemciden kenarlara uzanan bakır izler
    const tr = [];
    let sd = 404;
    const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    const half = S / 2 + 6;
    for (const side of [0, 1, 2, 3]) {
      const n = 9;
      for (let i = 0; i < n; i++) {
        const f = (i + .5) / n - .5, off = f * S * .86;
        let x, y, dx, dy;
        if (side === 0)      { x = cx + off;  y = cy - half; dx = 0;  dy = -1; }
        else if (side === 1) { x = cx + half; y = cy + off;  dx = 1;  dy = 0;  }
        else if (side === 2) { x = cx + off;  y = cy + half; dx = 0;  dy = 1;  }
        else                 { x = cx - half; y = cy + off;  dx = -1; dy = 0;  }
        const pts = [[x, y]];
        const L1 = 14 + rnd() * 40; x += dx * L1; y += dy * L1; pts.push([x, y]);
        const bend = (f < 0 ? -1 : 1), L2 = 20 + Math.abs(f) * S * .9;
        x += (dx ? dx : bend) * L2 * .7; y += (dy ? dy : bend) * L2 * .7; pts.push([x, y]);
        const L3 = 900; x += dx * L3; y += dy * L3; pts.push([x, y]);
        tr.push(pts);
      }
    }
    g.lineCap = 'round'; g.lineJoin = 'round';
    for (const pts of tr) {
      g.strokeStyle = 'rgba(201,163,90,.22)'; g.lineWidth = 2.2;
      g.beginPath(); pts.forEach(([x, y], j) => j ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke();
      const [vx, vy] = pts[2];
      g.fillStyle = 'rgba(201,163,90,.35)'; circ(g, vx, vy, 3); g.fill();
      g.fillStyle = '#06140d'; circ(g, vx, vy, 1.3); g.fill();
    }
    for (const [x, y] of [[18, h - 18], [w - 18, h - 18]]) {
      g.fillStyle = '#c9a35a'; circ(g, x, y, 7); g.fill();
      g.fillStyle = '#030805'; circ(g, x, y, 4); g.fill();
    }
    g.globalAlpha = .5; g.fillStyle = g.createPattern(pcbTexCanvas, 'repeat'); g.fillRect(0, 0, w, h); g.globalAlpha = 1;
    const v = g.createRadialGradient(cx, cy, Math.min(w, h) * .3, cx, cy, Math.max(w, h) * .7);
    v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.6)');
    g.fillStyle = v; g.fillRect(0, 0, w, h);
    return { c, tr };
  }

  function engrave(g, txt, x, y, font, spacing = 0) {
    g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle';
    if ('letterSpacing' in g) g.letterSpacing = spacing + 'px';
    g.fillStyle = 'rgba(255,255,255,.55)'; g.fillText(txt, x, y + 1);
    g.fillStyle = 'rgba(52,58,60,.88)'; g.fillText(txt, x, y);
    if ('letterSpacing' in g) g.letterSpacing = '0px';
  }

  // İşlemci her karede baştan çizilmez: gövde ve kazıma yazılar birer kez hazırlanır (ekran kartı yükü)
  function buildChip(w, h, cx, cy, S, k) {
    const layer = draw => {
      const M = S * .06 + 12, X = cx - S / 2 - M, Y = cy - S / 2 - M, D = S + M * 2;
      const c = document.createElement('canvas');
      c.width = c.height = Math.ceil(D * k);
      const g = c.getContext('2d');
      g.scale(k, k); g.translate(-X, -Y);
      draw(g);
      return { c, X, Y, D:c.width / k };
    };
    const I = S * .74, ix = cx - I / 2, iy = cy - I / 2;
    return {
      body: layer(g => {
        // İşlemci tabanı ve pinler
        g.fillStyle = 'rgba(0,0,0,.55)'; g.beginPath(); g.roundRect(cx - S / 2 + 6, cy - S / 2 + 10, S, S, S * .05); g.fill();
        g.fillStyle = metal(g, cx - S / 2, cy - S / 2, cx + S / 2, cy + S / 2, '#2f6a47', '#123321');
        g.beginPath(); g.roundRect(cx - S / 2, cy - S / 2, S, S, S * .05); g.fill();
        g.strokeStyle = '#0a1e13'; g.lineWidth = 1.5; g.stroke();

        g.fillStyle = '#d6ad5e';
        const np = 13, pw = S * .024, ph = S * .045;
        for (let i = 0; i < np; i++) {
          const o = -S * .4 + i * S * .8 / (np - 1);
          g.fillRect(cx + o - pw / 2, cy - S / 2 + 3, pw, ph);
          g.fillRect(cx + o - pw / 2, cy + S / 2 - 3 - ph, pw, ph);
          g.fillRect(cx - S / 2 + 3, cy + o - pw / 2, ph, pw);
          g.fillRect(cx + S / 2 - 3 - ph, cy + o - pw / 2, ph, pw);
        }

        // Isı dağıtıcı kapak (IHS)
        g.fillStyle = metal(g, ix, iy, ix + I, iy + I, '#f4f6f6', '#8c9496');
        g.beginPath(); g.roundRect(ix, iy, I, I, I * .07); g.fill();
        g.save(); g.clip();
        g.strokeStyle = 'rgba(255,255,255,.07)'; g.lineWidth = 1;
        for (let i = -I; i < I * 2; i += 3) { g.beginPath(); g.moveTo(ix + i, iy); g.lineTo(ix + i - I * .3, iy + I); g.stroke(); }
        g.restore();
      }),
      text: layer(g => {
        g.strokeStyle = 'rgba(40,46,48,.45)'; g.lineWidth = 1.2; g.beginPath(); g.roundRect(ix + .5, iy + .5, I - 1, I - 1, I * .07); g.stroke();

        // 1. pin işareti
        g.fillStyle = 'rgba(60,66,68,.45)';
        g.beginPath(); g.moveTo(ix + I * .05, iy + I * .95); g.lineTo(ix + I * .12, iy + I * .95); g.lineTo(ix + I * .05, iy + I * .88); g.fill();

        engrave(g, 'HATA', cx, cy - I * .27, `700 ${I * .12}px ${UIF}`, I * .04);
        g.fillStyle = 'rgba(52,58,60,.5)'; g.fillRect(cx - I * .34, cy + I * .24, I * .68, 1.2);
        engrave(g, 'TOWER DEFENSE', cx, cy + I * .33, `700 ${I * .075}px ${UIF}`, I * .022);
      }),
      t404: layer(g => engrave(g, '404', cx, cy + I * .03, `800 ${I * .36}px ${UIF}`, I * .01)),
    };
  }

  function drawHome(g, w, h, t, go = 0, kind = 'play', k = 2) {
    const soft = kind === 'soft';
    const S = Math.min(h * .56, w * .3), cx = w / 2, cy = h * .43;
    const key = `${w}x${h}x${k}`;
    if (!homeBg || homeBg.key !== key) { homeBg = buildHomeBg(w, h, cx, cy, S, k); homeBg.chip = buildChip(w, h, cx, cy, S, k); homeBg.key = key; }
    // Geçişte kamera işlemciye doğru hızlanarak yaklaşır
    const ez = go * go * go;
    // (büyütmeyi tuvale değil CSS'e yaptırırız: her karede dev resim çizmek takılıyordu)
    g.canvas.style.transform = go ? `scale(${soft ? 1 + (go * go) * .35 : 1 + ez * 2.4})` : '';
    g.save();
    g.drawImage(homeBg.c, 0, 0, w, h);

    // Enerji dalgası: işlemciden kenarlara doğru izler sırayla yanar (yalnız OYNA)
    if (go && !soft) {
      g.save(); g.globalCompositeOperation = 'lighter';
      g.lineCap = 'round'; g.lineJoin = 'round';
      const reach = Math.min(1, go * 1.6) * 900;
      g.beginPath();
      homeBg.tr.forEach(pts => {
        g.moveTo(pts[0][0], pts[0][1]);
        let left = reach;
        for (let j = 1; j < pts.length && left > 0; j++) {
          const [ax, ay] = pts[j - 1], [bx, by] = pts[j];
          const l = Math.hypot(bx - ax, by - ay), f = Math.min(1, left / l);
          g.lineTo(ax + (bx - ax) * f, ay + (by - ay) * f);
          left -= l;
        }
      });
      g.strokeStyle = `rgba(255,180,80,${.28 * Math.min(1, go * 3)})`; g.lineWidth = 2.6; g.stroke();
      g.strokeStyle = `rgba(255,236,200,${.22 * Math.min(1, go * 3)})`; g.lineWidth = 1; g.stroke();
      g.restore();
    }

    // İzlerde akan veri darbeleri
    g.save(); g.globalCompositeOperation = 'lighter';
    homeBg.tr.forEach((pts, i) => {
      const seg = []; let L = 0;
      for (let j = 1; j < pts.length; j++) { const l = Math.hypot(pts[j][0] - pts[j - 1][0], pts[j][1] - pts[j - 1][1]); seg.push(l); L += l; }
      const sp = 60 + (i * 37 % 50), dir = i % 3 ? 1 : -1;
      let d = (((t * sp * dir + i * 173) % 600) + 600) % 600;
      if (d > L) return;
      for (let j = 0; j < seg.length; j++) {
        if (d <= seg[j]) {
          const f = d / seg[j];
          glow(g, pts[j][0] + (pts[j + 1][0] - pts[j][0]) * f, pts[j][1] + (pts[j + 1][1] - pts[j][1]) * f, 9, i % 5 ? '#ffd98a' : '#ff6a50', .85);
          break;
        }
        d -= seg[j];
      }
    });
    g.restore();

    // İşlemci: hazır gövde + gezen parıltı + hazır yazılar
    const I = S * .74, ix = cx - I / 2, iy = cy - I / 2, put = (l, dx = 0) => g.drawImage(l.c, l.X + dx, l.Y, l.D, l.D);
    put(homeBg.chip.body);
    const sh = ((t * .18) % 1.6) - .3;
    const lg = g.createLinearGradient(ix + I * sh - I * .25, iy, ix + I * sh + I * .25, iy + I);
    lg.addColorStop(0, 'rgba(255,255,255,0)'); lg.addColorStop(.5, 'rgba(255,255,255,.28)'); lg.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = lg; g.beginPath(); g.roundRect(ix, iy, I, I, I * .07); g.fill();
    put(homeBg.chip.text);

    // Aralıklı glitch efekti
    const gl = (t % 3.4) < .16 || (t % 7.1) < .08;
    const f404 = `800 ${I * .36}px ${UIF}`;
    if (gl) {
      g.save(); g.globalCompositeOperation = 'multiply';
      g.font = f404; g.textAlign = 'center'; g.textBaseline = 'middle';
      const jx = (Math.random() - .5) * I * .06;
      g.fillStyle = 'rgba(255,40,40,.75)'; g.fillText('404', cx - I * .025 + jx, cy + I * .03);
      g.fillStyle = 'rgba(0,200,255,.6)';  g.fillText('404', cx + I * .025 + jx, cy + I * .03);
      g.restore();
    }
    put(homeBg.chip.t404, gl ? (Math.random() - .5) * 4 : 0);

    if (go && !soft) {
      // Kapak altından hafif sıcak ışık
      g.save(); g.globalCompositeOperation = 'lighter';
      glow(g, cx, cy, S * (.6 + go * .4), '#ffb347', .14 * Math.min(1, go * 2));
      g.restore();
    }
    g.restore();

    if (go) {
      // Karartma: hedef ekrana yumuşak bağlanır (parlama yok)
      const from = soft ? .25 : .5, dk = Math.max(0, (go - from) / (1 - from));
      if (dk) { g.fillStyle = `rgba(3,8,5,${Math.min(1, dk * dk * 1.1)})`; g.fillRect(0, 0, w, h); }
    }
  }

  // Ana ekrandan çıkış: animasyon biter, hedef ekran açılır ve hafifçe belirir
  function homeTransition(kind, open) {
    if (homeGo) return;
    if (reduceMotion() || !$('sHome').classList.contains('show')) { open(); return; }
    homeGo = { t0: performance.now(), kind };
    $('sHome').classList.add('going');
    if (kind === 'play') Snd.play('sweep');
    setTimeout(() => {
      const go = homeGo;
      homeGo = null;
      $('sHome').classList.remove('going');
      if (!go || !$('sHome').classList.contains('show')) return;
      open();
      const scr = document.querySelector('.screen.show');
      if (scr && scr.id !== 'sHome') {
        scr.classList.remove('softIn');
        void scr.offsetWidth;
        scr.classList.add('softIn');
        setTimeout(() => scr.classList.remove('softIn'), 500);
      }
    }, GO_DUR[kind] * 1000);
  }
  const playGo = idx => homeTransition('play', () => openBrief(idx, 'home'));

  // ------------------ açılış introsu ------------------
  // Uygulama açılırken (oturumda bir kez): kısa bir sistem açılışı → tehdit uyarısı → ana ekrana yumuşak geçiş.
  // Dokunma / tuş ile atlanır; hareket azaltma açıksa yalnızca kısa bir kararma geçişi.
  function playIntro() {
    if (sessionStorage.getItem('h404-intro') || /[?&]r=/.test(location.search)) return;
    sessionStorage.setItem('h404-intro', '1');
    const reduce = matchMedia('(prefers-reduced-motion:reduce)').matches;
    const el = document.createElement('div');
    el.id = 'intro';
    const lines = [
      ['dim', 'HATA-404 BIOS · ANTIVIRUS-DEFENSE'],
      ['',    L('> Bellek denetimi ............ OK')],
      ['',    L('> Çekirdek ................... OK')],
      ['',    L('> Ağ taraması ................ ')],
    ];
    el.innerHTML = `<div class="inTerm">${lines.map(([c, t], i) => `<div class="inL ${c}" data-i="${i}">${t}</div>`).join('')}` +
      `<div class="inL warn" data-i="${lines.length}">${L('TEHDİT ALGILANDI · SAVUNMA BAŞLATILIYOR')}</div></div>`;
    $('game').append(el);
    // Savaş panelleri giriş yazılarının arkasında bir kez çizdirilir: ilk Başlat'ta ekran kartı beklemez
    ui.buildRail();
    $('game').classList.add('warm');
    setTimeout(() => $('game').classList.remove('warm'), 1400);
    let done = false;
    const timers = [];
    const finish = () => {
      if (done) return;
      done = true;
      timers.forEach(clearTimeout);
      el.classList.add('out');
      if (!reduce) {
        const h = $('sHome');
        h.classList.add('back');
        setTimeout(() => h.classList.remove('back'), 450);
      }
      setTimeout(() => el.remove(), 420);
    };
    if (reduce) { timers.push(setTimeout(finish, 350)); return; }
    const show = (i, t) => timers.push(setTimeout(() => el.querySelector(`[data-i="${i}"]`)?.classList.add('on'), t));
    show(0, 150); show(1, 450); show(2, 700); show(3, 950); show(4, 1350);
    timers.push(setTimeout(() => el.classList.add('alert'), 1350));
    timers.push(setTimeout(finish, 2500));
    el.addEventListener('pointerdown', finish);
    addEventListener('keydown', finish, { once:true });
  }

  function openHome() {
    sim.leaveGame();
    const prev = document.querySelector('.screen.show');
    const back = !!prev && prev.id !== 'sHome' && !reduceMotion();
    show('sHome');
    const hs = $('sHome');
    hs.classList.remove('back');
    homeBack = 0;
    if (back) {
      // Çıkılan ekran girişin tersiyle kapanır: hafifçe küçülüp söner
      prev.classList.add('leaving');
      setTimeout(() => prev.classList.remove('leaving'), 300);
      void hs.offsetWidth;
      hs.classList.add('back');
      homeBack = performance.now();
      setTimeout(() => hs.classList.remove('back'), 450);
    }
    paintDisp($('hPts'), state.save.pts, '#ffb347', 5, 'y');
    const n = STAGES.filter(s => state.save.cleared[s.id]).length;
    const cur = sv.curStage();
    $('hGo').innerHTML = `${ui.ICON.play}<span>${n === STAGES.length ? L('Tekrar oyna') : n ? L('Devam') : L('Oyna')}</span><small>${stageCode(cur)}</small>`;
    $('hGo').onclick = () => { Snd.init(); Snd.play('ui'); playGo(cur); };
    $('hStages').innerHTML = `${ui.ICON.grid}<span>${L('Bölümler')}</span><small>${n}/${STAGES.length}</small>`;
    $('bUpgrades').innerHTML = `${ui.ICON.tree}<span>${L('Yetenek ağacı')}</span>`;
    $('bSound').innerHTML = state.save.muted ? `${ui.ICON.sndOff}<span>${L('Ses kapalı')}</span>` : `${ui.ICON.sndOn}<span>${L('Ses')}</span>`;
    $('bSettings').innerHTML = `${ui.ICON.gear}<span>${L('Ayarlar')}</span>`;
    paintFull();
    const c = $('homeCv');
    state.homeDraw = () => {
      if (!$('sHome').classList.contains('show')) return;
      const w = c.clientWidth, h = c.clientHeight;
      if (!w) return;
      const k = Math.min(2, vw.view.dpr || 1);
      if (c.width !== Math.round(w * k) || c.height !== Math.round(h * k)) {
        c.width = Math.round(w * k);
        c.height = Math.round(h * k);
      }
      const g = c.getContext('2d');
      g.setTransform(k, 0, 0, k, 0, 0);
      const go = homeGo ? Math.min(1, (performance.now() - homeGo.t0) / (GO_DUR[homeGo.kind] * 1000)) : 0;
      drawHome(g, w, h, state.clock, go, homeGo?.kind, k);
      if (homeBack) {
        const k = Math.min(1, (performance.now() - homeBack) / (BACK_DUR * 1000));
        if (k >= 1) homeBack = 0;
        else { g.fillStyle = `rgba(3,8,5,${(1 - k) * (1 - k) * .9})`; g.fillRect(0, 0, w, h); }
      }
    };
    state.homeDraw();
    // Sıradaki bölümün haritası ana ekranda boştayken hazırlanır: OYNA ve Başlat beklemez
    sim.prewarm(cur);
  }

  // ------------------ bölümler ekranı (etkileşimli anakart haritası) ------------------
  function openMenu() {
    sim.leaveGame();
    show('sMenu');
    ui.mountMoboMenu();
  }

  // ------------------ bölüm brifingi ------------------
  function drawBriefMap(c, st) {
    const w = c.clientWidth || 480, h = c.clientHeight || 270;
    paintCanvas(c, w, h, g => {
      g.drawImage(renderBoardCached(st), 0, 0, w, h);
      const m = mp.buildMap(st.map), k = w / W;
      g.save(); g.scale(k, k);
      g.strokeStyle = 'rgba(255,110,90,.55)'; g.lineWidth = 5; g.setLineDash([16, 16]);
      for (const E of m.edges) {
        const [a, b] = E.a.d > E.b.d ? [E.a, E.b] : [E.b, E.a];
        g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke();
      }
      g.setLineDash([]);
      g.globalCompositeOperation = 'lighter';
      for (const n of m.cores) glow(g, n.x, n.y, 150, '#7dff7a', .55);
      for (const n of m.entries) glow(g, n.x, n.y, 130, '#ff5a4a', .8);
      g.globalCompositeOperation = 'source-over';
      g.font = `700 30px ${UIF}`; g.textBaseline = 'middle';
      for (const n of m.entries) {
        const tx = n.entry, tw = g.measureText(tx).width + 20;
        const x = Math.min(W - tw - 10, n.x + 40), y = Math.max(30, Math.min(H - 30, n.y - 60));
        g.fillStyle = 'rgba(140,20,14,.9)'; g.beginPath(); g.roundRect(x, y - 20, tw, 40, 5); g.fill();
        g.fillStyle = '#ffe6df'; g.textAlign = 'left'; g.fillText(tx, x + 10, y + 1);
      }
      for (const n of m.cores) {
        g.fillStyle = 'rgba(14,60,30,.92)'; g.beginPath(); g.roundRect(n.x - 70, n.y + 52, 140, 40, 5); g.fill();
        g.fillStyle = '#c8ffc0'; g.textAlign = 'center'; g.fillText(L('ÇEKİRDEK'), n.x, n.y + 73);
      }
      g.restore();
    });
  }

  function refreshBriefMap() {
    if (briefIdx !== null && $('sBrief').classList.contains('show')) {
      drawBriefMap($('bMapCv'), STAGES[briefIdx]);
    }
  }

  function openBrief(i, from) {
    briefFrom = from || briefFrom;
    briefIdx = i;
    const st = STAGES[i], m = mp.buildMap(st.map);
    show('sBrief');
    const foes = [...new Set([...st.mix.map(x => x[0]), ...st.events.map(x => x[1])])];
    const ok = state.save.cleared[st.id];
    $('bInfo').innerHTML = `
      <div><span class="silk" style="opacity:.6">${stageCode(i)} · ${st.label}</span><h2>${st.name}</h2><div class="silk" style="text-transform:none;letter-spacing:.02em;font-size:11.5px;opacity:.7;margin-top:3px">${st.sub}</div></div>
      <div class="bStats">
        <span>${L('Tehdit')}</span><b>${(sim.crowd(st).n + st.events.length).toLocaleString(loc())}</b>
        <span>${L('Süre')}</span><b>${fmtTime(st.duration)}</b>
        <span>${L('Giriş portu')}</span><b>${m.entries.length}</b>
        <span>${L('Patron')}</span><b>${st.events.length || L('yok')}</b>
        <span>${L('En iyi')}</span><b>${ok ? L('%{p}', { p:state.save.best[st.id] ?? 0 }) : '—'}</b>
      </div>
      <div class="silk">${L('Tehditler')}</div>
      <div class="foes" id="bFoes"></div>
      <div class="foeInfo" id="bFoeInfo"></div>
      <div class="bKeys"><button class="key dark" id="bBack2">${ui.ICON.back}<span>${L('Geri')}</span></button><button class="key amber" id="bStart">${ui.ICON.play}<span>${L('Başlat')}</span></button></div>`;

    const box = $('bFoes'), info = $('bFoeInfo');
    const selectFoe = (type, btn) => {
      box.querySelectorAll('.foe').forEach(x => x.classList.remove('sel'));
      btn.classList.add('sel');
      const d = ENEMY[type];
      info.innerHTML = `<b>${d.name}:</b> ${ENEMY_INFO[type] || ''}`;
    };

    let initial = null;
    for (const t of foes) {
      const d = ENEMY[t], el = document.createElement('button');
      el.type = 'button';
      el.className = 'foe' + (d.boss ? ' boss' : '') + (FIRST_SEEN[t] === i ? ' new' : '');
      el.title = d.name;
      const [c, g] = mkCanvas(26);
      const sp = SPR[t];
      g.drawImage(sp.c, 0, 0, 26, 26);
      el.append(c);
      el.onclick = () => { Snd.init(); Snd.play('ui'); selectFoe(t, el); };
      box.append(el);
      if (!initial || (FIRST_SEEN[t] === i && FIRST_SEEN[initial.t] !== i)) initial = { t, el };
    }
    if (initial) selectFoe(initial.t, initial.el);

    $('bBack2').onclick = () => { Snd.play('ui'); briefFrom === 'menu' ? openMenu() : openHome(); };
    $('bStart').onclick = () => { Snd.init(); Snd.play('ui'); sim.startStage(i); };
    requestAnimationFrame(() => drawBriefMap($('bMapCv'), st));
    sim.prewarm(i);
  }

  Object.assign(H404.ui, {
    hideScreens, show, screenOpen, fsEl, fsOk, appMode, paintFull,
    openHome, openMenu, openBrief, refreshBriefMap, homeTransition, playIntro,
  });
})(window.H404);
