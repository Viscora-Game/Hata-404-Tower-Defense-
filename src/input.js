/* =====================================================================
 *  GİRDİ — FARE, DOKUNMATİK, KLAVYE KISAYOLLARI VE ARAYÜZ OLAYLARI
 * ===================================================================== */
((H404) => {
  'use strict';

  const { state, util, data, save: sv, audio, view: vw, sim, ui } = H404;
  const { $ } = util;
  const { DEF } = data;
  const { Snd } = audio;
  const { L } = H404;
  const { cv, view, toWorld } = vw;

  // ------------------ ekran ve menü tuşları ------------------
  $('bUpgrades').onclick = () => { Snd.init(); Snd.play('ui'); ui.homeTransition('soft', () => ui.openUpgrades('home')); };
  $('mUp').onclick       = () => { Snd.init(); Snd.play('ui'); ui.openUpgrades('menu'); };
  $('mBench').onclick    = () => {
    Snd.init();
    if (!sv.benchOpen()) { Snd.play('deny'); ui.toast(L('Stres Testi: 6-3 İşlemci temizlenince açılır.')); return; }
    Snd.play('ui');
    sim.startStage('bench');
  };
  $('mBack').onclick     = () => { Snd.play('ui'); if (!ui.moboEscape()) ui.openHome(); };
  // Sağ savunma panelini gizle / göster (harita boşalan alana genişler)
  const paintRailTog = () => {
    const hid = $('game').classList.contains('railHid'), t = hid ? L('Paneli göster') : L('Paneli gizle');
    $('bRailTog').title = t; $('bRailTog').setAttribute('aria-label', t);
  };
  $('game').classList.toggle('railHid', !!state.save.railHid);
  paintRailTog();
  H404.onLang(paintRailTog);
  function setRailHidden(hid) {
    $('game').classList.toggle('railHid', hid);
    paintRailTog();
  }
  ui.setRailHidden = setRailHidden;
  $('bRailTog').onclick = () => {
    Snd.init(); Snd.play('ui');
    const hid = !$('game').classList.contains('railHid');
    setRailHidden(hid);
    // Elle seçim yalnız hazırlıkta tercih olarak saklanır
    if (!state.G || state.G.mode === 'prep') { state.save.railHid = hid; sv.store(); }
  };
  $('hStages').onclick   = () => { Snd.init(); Snd.play('ui'); ui.homeTransition('soft', () => ui.openMenu()); };

  $('bReset').onclick = () => {
    if (confirm(L('Tüm ilerleme ve Yama silinsin mi?'))) {
      const { muted, vib, shake, music, lang } = state.save;
      state.save = Object.assign(sv.freshSave(), { muted, vib, shake, music, lang });
      sv.store();
      ui.openHome();
    }
  };

  $('bSound').onclick = () => {
    Snd.init();
    state.save.muted = !state.save.muted;
    sv.store();
    Snd.sync();
    $('bSound').innerHTML = state.save.muted
      ? `${ui.ICON.sndOff}<span>${L('Ses kapalı')}</span>`
      : `${ui.ICON.sndOn}<span>${L('Ses')}</span>`;
    Snd.play('ui');
  };

  document.addEventListener('fullscreenchange', ui.paintFull);
  document.addEventListener('webkitfullscreenchange', ui.paintFull);
  $('bFull').onclick = async () => {
    Snd.init();
    Snd.play('ui');
    const de = document.documentElement;
    try {
      if (!ui.fsEl()) {
        if (de.requestFullscreen) await de.requestFullscreen({ navigationUI:'hide' });
        else de.webkitRequestFullscreen();
        try { await screen.orientation.lock('landscape'); } catch (e) {}
      } else {
        if (document.exitFullscreen) await document.exitFullscreen();
        else document.webkitExitFullscreen();
      }
    } catch (e) {
      ui.toast(L('Bu sayfada tam ekran açılamıyor.'));
    }
    ui.paintFull();
  };

  // Uygulama içinde (Play Store) bazı tabletlerde Chrome durum çubuğunu gizler ama yerini boş bir şerit
  // olarak bırakır. Şerit varsa OYNA / Başlat dokunuşunda tam ekran istenir; şerit yoksa hiçbir şey yapılmaz.
  // Her dokunuşta istenmez: Chrome'un bilgi kutusu ~10 sn alt ortayı kapatıp dokunuşu yutuyor, ana ekranda
  // OYNA tuşunun üstüne gelir. Brifing ve oyunda alt ortada tuş yoktur.
  addEventListener('click', ev => {
    if (!ev.isTrusted || !ev.target.closest?.('#hGo,#bStart,#rRetry,#rNext')) return;
    if (!ui.appMode() || ui.fsEl() || screen.height - innerHeight < 12) return;
    const de = document.documentElement;
    if (de.requestFullscreen) de.requestFullscreen({ navigationUI:'hide' }).catch(() => {});
  }, true);

  $('bUpBack').onclick = ui.closeUpgrades;
  $('rMenu').onclick   = ui.openHome;
  $('rUp').onclick     = () => ui.openUpgrades('result');
  $('rRetry').onclick  = () => sim.startStage(state.G.idx);
  $('rNext').onclick   = () => sim.startStage(state.G.idx + 1);
  $('pMenu').onclick   = ui.openHome;
  // Savaşın ortasında 'Baştan' iki dokunuş ister: yanlışlıkla basınca bütün savaş silinmesin
  let retryArm = 0;
  ui.disarmRetry = () => {
    clearTimeout(retryArm); retryArm = 0;
    $('pRetry').className = 'key'; $('pRetry').textContent = L('Baştan');
  };
  $('pRetry').onclick  = () => {
    if (state.G.mode === 'prep' || retryArm) { ui.disarmRetry(); sim.startStage(state.G.idx); return; }
    Snd.play('deny');
    $('pRetry').className = 'key red'; $('pRetry').textContent = L('Emin misin?');
    retryArm = setTimeout(ui.disarmRetry, 3000);
  };
  $('pResume').onclick = sim.resume;
  $('pSet').onclick    = () => { Snd.play('ui'); ui.openSettings('pause'); };
  $('pUp').onclick     = () => { Snd.play('ui'); ui.openUpgrades('prep'); };
  $('bSettings').onclick = () => { Snd.init(); Snd.play('ui'); ui.openSettings('home'); };

  $('bAct').onclick = () => {
    const G = state.G;
    if (!G) return;
    if (G.mode === 'prep') {
      sim.beginBattle();
      // Savaş gerçekten başladıysa sağ panel kendiliğinden kapanır (tercih kaydedilmez)
      if (state.G && state.G.mode !== 'prep') setRailHidden(true);
    } else sim.useAbility();
  };
  $('bScan').onclick = () => { if (state.G && state.G.mode !== 'prep') sim.useAbility(); };
  $('bClear').onclick = () => {
    const G = state.G;
    if (G && G.mode === 'prep') {
      [...G.defs].forEach(sim.removeDef);
      ui.hidePop();
      Snd.play('ui');
      ui.hudTick(0, true);
    }
  };
  $('bSpeed').onclick = () => {
    const G = state.G;
    if (G) {
      G.speed = G.speed === 1 ? 2 : G.speed === 2 ? 3 : 1;
      Snd.play('ui');
      ui.hudTick(0, true);
    }
  };
  $('bPause').onclick = sim.pauseGame;
  $('popBtn').onclick = () => {
    const d = $('pop')._def, G = state.G;
    if (d && G && G.mode === 'prep') {
      sim.removeDef(d);
      Snd.play('ui');
      ui.hudTick(0, true);
    } else if (d && G && G.mode === 'battle') {
      sim.sellDef(d);
      ui.hudTick(0, true);
    }
    ui.hidePop();
  };

  // ------------------ harita kanvası fare / dokunmatik ------------------
  // Birim tam basılan noktaya kurulur; hem sağ raydan doğrudan sürüklenebilir
  // hem de hazırlıkta haritadaki kurulu birimler sürüklenip taşınabilir.
  let drag = null;
  let moveDrag = null;
  let railDrag = null;
  let panDrag = null;
  // Savaşta savunmaya dokunma: kısa dokunuş hız aşırtır, basılı tutmak satış menüsünü açar
  let hold = null;
  const HOLD_MS = 420;
  function endHold() {
    if (hold) clearTimeout(hold.t);
    hold = null;
  }
  function startHold(ev, d) {
    endHold();
    const h = hold = { id:ev.pointerId, def:d, G:state.G, sx:ev.clientX, sy:ev.clientY };
    h.t = setTimeout(() => {
      if (hold !== h) return;
      hold = null;
      const G = state.G;
      if (G !== h.G || G.mode !== 'battle' || G.paused || ui.screenOpen() || !G.defs.includes(d)) return;
      G.sel = d;
      audio.buzz(15);
      Snd.play('ui');
      ui.showPop(d);
    }, HOLD_MS);
  }
  // İki parmakla yakınlaştırma / uzaklaştırma (pinch-to-zoom)
  const touches = new Map();
  let pinch = null;
  const ghostFrom = ev => toWorld(ev.clientX, ev.clientY);
  function snapSpot(type, x, y, touch) {
    const c = sim.placeCheck(type, x, y);
    if (c.ok || !touch || c.why === L('Kilitli') || c.why === L('Yetersiz Bayt') || c.why === L('Yetersiz RAM')) return c;
    const R = 34 / view.s;
    for (let r = 6 / view.s; r <= R; r += 6 / view.s) {
      const n = Math.max(8, Math.round(r * view.s / 2));
      for (let i = 0; i < n; i++) {
        const a = i / n * Math.PI * 2;
        const t = sim.placeCheck(type, x + Math.cos(a) * r, y + Math.sin(a) * r);
        if (t.ok) return t;
      }
    }
    return c;
  }

  // Savaşta ek savunma kurulunca seçim biter; sağ panel açık kalır (dalgalar arası sık kurulum yapılır)
  function afterBattlePlace() {
    const G = state.G;
    if (!G || G.mode !== 'battle') return;
    G.build = null; G.ghost = null;
  }

  // Sağ ray slotundan doğrudan haritaya sürükleyip bırakma
  function startRailDrag(type, ev) {
    const G = state.G;
    if (!sim.canBuild(G) || ui.screenOpen() || ev.button === 2) return;
    if (!sv.isUnlocked(type) || G.bayt < sim.priceOf(type) || !sim.ramFits(G, type)) return;
    railDrag = { id:ev.pointerId, type, btn:ev.currentTarget, sx:ev.clientX, sy:ev.clientY, active:false };
  }
  H404.ui.startRailDrag = startRailDrag;

  addEventListener('pointermove', ev => {
    if (!railDrag || railDrag.id !== ev.pointerId) return;
    const G = state.G;
    if (!sim.canBuild(G)) { railDrag = null; return; }
    if (!railDrag.active) {
      if (Math.hypot(ev.clientX - railDrag.sx, ev.clientY - railDrag.sy) < 8) return;
      railDrag.active = true;
      if (railDrag.btn) railDrag.btn._skipClick = true;
      G.build = railDrag.type;
      G.sel = null;
      ui.hidePop();
      ui.setInfo();
      ui.hudTick(0, true);
    }
    G.ghost = ghostFrom(ev);
    cv.style.cursor = 'grabbing';
  });

  function finishRailDrag(ev, cancel) {
    if (!railDrag || railDrag.id !== ev.pointerId) return;
    const rd = railDrag;
    railDrag = null;
    if (!rd.active) return;
    const G = state.G;
    cv.style.cursor = 'default';
    if (!sim.canBuild(G)) return;
    const railLeft = $('railR').getBoundingClientRect().left;
    if (!cancel && ev.clientX < railLeft && G.ghost) {
      const c = snapSpot(rd.type, G.ghost.x, G.ghost.y, ev.pointerType !== 'mouse');
      if (c.ok) { sim.placeDef(rd.type, c); afterBattlePlace(); }
      else { Snd.play('deny'); if (c.why) ui.toast(c.why); }
    }
    G.build = null;
    G.ghost = null;
    ui.hudTick(0, true);
    ui.setInfo();
  }
  addEventListener('pointerup', ev => {
    finishRailDrag(ev, false);
    if (ev.pointerType === 'touch' && touches.has(ev.pointerId)) clearTouch(ev);
  });
  addEventListener('pointercancel', ev => {
    finishRailDrag(ev, true);
    if (ev.pointerType === 'touch' && touches.has(ev.pointerId)) clearTouch(ev);
  });

  cv.addEventListener('pointerdown', ev => {
    Snd.init();
    const G = state.G;
    if (!G || G.mode === 'end' || ui.screenOpen()) return;
    if (ev.pointerType === 'touch') {
      touches.set(ev.pointerId, { x:ev.clientX, y:ev.clientY });
      if (touches.size === 2) {
        // 2. parmak gelince tek parmak sürükleme / taşımayı iptal et, pinch başlat
        if (moveDrag) finishMoveDrag({ pointerId: moveDrag.id }, true);
        drag = null; panDrag = null; G.ghost = null;
        endHold();
        ui.hidePop();
        const [a, b] = [...touches.values()];
        pinch = {
          dist: Math.max(10, Math.hypot(b.x - a.x, b.y - a.y)),
          mx: (a.x + b.x) / 2,
          my: (a.y + b.y) / 2,
        };
        return;
      }
      if (touches.size > 2) return;
    }
    const p = toWorld(ev.clientX, ev.clientY);
    if (ev.button === 2) {
      G.build = null; G.sel = null;
      ui.hidePop(); ui.setInfo();
      return;
    }
    if (sim.canBuild(G) && G.build) {
      drag = { id:ev.pointerId };
      G.ghost = ghostFrom(ev);
      cv.setPointerCapture(ev.pointerId);
      return;
    }
    ui.hidePop();
    const d = sim.defAt(p.x, p.y, (ev.pointerType === 'touch' ? 40 : 24) * view.dv);
    if (G.mode === 'battle') {
      if (d) { G.sel = d; startHold(ev, d); return; }
      G.sel = null;
      if (vw.cam.z > 1.001) {
        panDrag = { id:ev.pointerId, lx:ev.clientX, ly:ev.clientY };
        cv.setPointerCapture(ev.pointerId);
      }
      return;
    }
    if (G.mode === 'prep') {
      G.sel = d;
      if (d) {
        moveDrag = {
          id:ev.pointerId, def:d, type:d.type, sx:ev.clientX, sy:ev.clientY,
          orig:{ ok:true, x:d.x, y:d.y, E:d.E, sa:d.sa }, moved:false,
        };
        cv.setPointerCapture(ev.pointerId);
      } else if (vw.cam.z > 1.001) {
        panDrag = { id:ev.pointerId, lx:ev.clientX, ly:ev.clientY };
        cv.setPointerCapture(ev.pointerId);
      }
    }
  });

  cv.addEventListener('pointermove', ev => {
    const G = state.G;
    if (!G) return;
    if (ev.pointerType === 'touch' && touches.has(ev.pointerId)) {
      touches.set(ev.pointerId, { x:ev.clientX, y:ev.clientY });
      if (pinch && touches.size === 2) {
        const [a, b] = [...touches.values()];
        const dist = Math.max(10, Math.hypot(b.x - a.x, b.y - a.y));
        const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
        vw.panBy(mx - pinch.mx, my - pinch.my);
        vw.zoomAt(vw.cam.z * (dist / pinch.dist), mx, my);
        pinch.dist = dist; pinch.mx = mx; pinch.my = my;
        return;
      }
      if (pinch) return;
    }
    // Parmak kayarsa dokunuş sayılmaz (yakınken harita kaydırmaya döner)
    if (hold && hold.id === ev.pointerId && Math.hypot(ev.clientX - hold.sx, ev.clientY - hold.sy) > 12) {
      endHold();
      G.sel = null;
      if (vw.cam.z > 1.001) {
        panDrag = { id:ev.pointerId, lx:ev.clientX, ly:ev.clientY };
        cv.setPointerCapture(ev.pointerId);
      }
    }
    if (panDrag && panDrag.id === ev.pointerId) {
      vw.panBy(ev.clientX - panDrag.lx, ev.clientY - panDrag.ly);
      panDrag.lx = ev.clientX; panDrag.ly = ev.clientY;
      cv.style.cursor = 'grabbing';
      return;
    }
    G.mouse = toWorld(ev.clientX, ev.clientY);
    if (moveDrag && moveDrag.id === ev.pointerId) {
      if (!moveDrag.moved && Math.hypot(ev.clientX - moveDrag.sx, ev.clientY - moveDrag.sy) > 7) {
        moveDrag.moved = true;
        ui.hidePop();
        sim.removeDef(moveDrag.def);
        G.build = moveDrag.type;
        G.sel = null;
        ui.setInfo();
        ui.hudTick(0, true);
      }
      if (moveDrag.moved) {
        G.ghost = ghostFrom(ev);
        cv.style.cursor = 'grabbing';
      }
      return;
    }
    if (sim.canBuild(G) && G.build && (drag || ev.pointerType === 'mouse')) {
      G.ghost = ghostFrom(ev);
    }
    if (ev.pointerType === 'mouse' && !ui.screenOpen()) {
      if (sim.canBuild(G) && G.build) cv.style.cursor = 'crosshair';
      else if (sim.defAt(G.mouse.x, G.mouse.y, 24 * view.dv)) cv.style.cursor = G.mode === 'prep' ? 'grab' : 'pointer';
      else cv.style.cursor = 'default';
    }
  });

  function finishMoveDrag(ev, cancel) {
    if (!moveDrag || moveDrag.id !== ev.pointerId) return false;
    const md = moveDrag;
    moveDrag = null;
    const G = state.G;
    cv.style.cursor = 'default';
    if (!G || G.mode !== 'prep') return true;
    if (md.moved) {
      const overRail = !$('game').classList.contains('railHid') && ev.clientX >= $('railR').getBoundingClientRect().left;
      if (!cancel && !overRail && G.ghost) {
        const c = snapSpot(md.type, G.ghost.x, G.ghost.y, ev.pointerType !== 'mouse');
        if (c.ok) sim.placeDef(md.type, c);
        else { sim.placeDef(md.type, md.orig, true); Snd.play('deny'); if (c.why) ui.toast(c.why); }
      } else {
        sim.placeDef(md.type, md.orig, true);
      }
      G.build = null;
      G.ghost = null;
      ui.hudTick(0, true);
      ui.setInfo();
    } else if (!cancel) {
      G.sel = md.def;
      ui.showPop(md.def);
    }
    return true;
  }

  function clearTouch(ev) {
    if (ev.pointerType === 'touch') {
      touches.delete(ev.pointerId);
      if (touches.size < 2) pinch = null;
    }
    if (panDrag && panDrag.id === ev.pointerId) { panDrag = null; cv.style.cursor = 'default'; return true; }
    return false;
  }

  cv.addEventListener('pointerup', ev => {
    const wasPinch = !!pinch;
    const h = hold && hold.id === ev.pointerId ? hold : null;
    if (h) endHold();
    if (clearTouch(ev) || wasPinch) return;
    if (h) {
      if (state.G === h.G && h.G.mode === 'battle' && !h.G.paused && h.G.defs.includes(h.def)) sim.overclock(h.def);
      return;
    }
    if (finishMoveDrag(ev, false)) return;
    const G = state.G;
    if (!G || !drag || drag.id !== ev.pointerId) return;
    drag = null;
    if (sim.canBuild(G) && G.build && G.ghost) {
      const c = snapSpot(G.build, G.ghost.x, G.ghost.y, ev.pointerType !== 'mouse');
      if (c.ok) { sim.placeDef(G.build, c); afterBattlePlace(); ui.hudTick(0, true); ui.setInfo(); }
      else { Snd.play('deny'); if (c.why) ui.toast(c.why); }
    }
    if (ev.pointerType === 'touch') G.ghost = null;
  });

  cv.addEventListener('pointercancel', ev => {
    endHold();
    clearTouch(ev);
    if (finishMoveDrag(ev, true)) return;
    drag = null;
    if (state.G) state.G.ghost = null;
  });

  // Masaüstünde fare tekerleği ile yakınlaştırma / uzaklaştırma (1× – 2.6×)
  cv.addEventListener('wheel', ev => {
    const G = state.G;
    if (!G || G.mode === 'end' || ui.screenOpen()) return;
    ev.preventDefault();
    ui.hidePop();
    const factor = ev.deltaY < 0 ? 1.14 : 1 / 1.14;
    vw.zoomAt(vw.cam.z * factor, ev.clientX, ev.clientY);
  }, { passive:false });
  cv.addEventListener('pointerleave', ev => {
    if (state.G && ev.pointerType === 'mouse' && !drag) state.G.ghost = null;
    cv.style.cursor = 'default';
  });
  cv.addEventListener('contextmenu', ev => ev.preventDefault());

  // ------------------ klavye ve pencere olayları ------------------
  addEventListener('keydown', ev => {
    if ($('sUp').classList.contains('show')) {
      if (ev.key === 'Escape') {
        if ($('heroPop') && $('heroPop').classList.contains('show')) { Snd.play('ui'); ui.closeHeroPop(); $('hero').classList.remove('open'); }
        else ui.closeUpgrades();
      }
      return;
    }
    if ($('sSet').classList.contains('show')) {
      if (ev.key === 'Escape') ui.closeSettings();
      return;
    }
    if ($('sPause').classList.contains('show')) {
      if (ev.key === 'Escape') sim.resume();
      return;
    }
    if ($('sMenu').classList.contains('show')) {
      if (ev.key === 'ArrowRight') { ev.preventDefault(); ui.stepMoboSelection(1); }
      else if (ev.key === 'ArrowLeft') { ev.preventDefault(); ui.stepMoboSelection(-1); }
      else if (ev.key === 'Enter') { ev.preventDefault(); ui.openMoboBrief(); }
      else if (ev.key === 'Escape') { Snd.play('ui'); if (!ui.moboEscape()) ui.openHome(); }
      return;
    }
    const G = state.G;
    if (!G || G.mode === 'end' || ui.screenOpen()) return;
    const t = Object.keys(DEF).find(k => DEF[k].key === ev.key);
    if (t) { sim.selectBuild(t); return; }
    if (ev.code === 'Space') { ev.preventDefault(); $('bAct').onclick(); }
    else if (ev.key === 'q' || ev.key === 'Q') sim.useAbility();
    else if (ev.key === 'f' || ev.key === 'F') $('bSpeed').onclick();
    else if (ev.key === 'Escape') {
      if (G.build) { G.build = null; ui.setInfo(); }
      else sim.pauseGame();
    }
  });

  // Android geri tuşu (kendi kabuğumuz): açık ekranı bir adım geri alır; ana ekranda false döner, uygulama kapanır
  H404.nativeBack = () => {
    const on = id => $(id).classList.contains('show');
    if (ui.tutor?.cardOpen()) { ui.tutor.closeCard(true); return true; }
    if (on('sHome')) return false;
    if (on('sBrief')) { $('bBack2').click(); return true; }
    if (on('sResult')) { ui.openHome(); return true; }
    dispatchEvent(new KeyboardEvent('keydown', { key:'Escape' }));
    return true;
  };

  document.addEventListener('visibilitychange', () => {
    const G = state.G;
    if (document.hidden && G && G.mode === 'battle' && !G.paused) sim.pauseGame();
    Snd.sync();
  });

  // Telefon dik tutulunca 'yatay çevir' uyarısı haritayı kapatır: savaş arkada sürmesin
  // (sorgu styles/screens.css içindeki #rotate kuralıyla aynı olmalı)
  const upright = matchMedia('(orientation:portrait) and (max-width:700px)');
  upright.addEventListener?.('change', () => {
    const G = state.G;
    if (upright.matches && G && G.mode === 'battle' && !G.paused) sim.pauseGame();
  });

  addEventListener('resize', () => {
    vw.layoutView();
    if ($('sUp').classList.contains('show')) ui.renderUpgrades();
    if ($('sMenu').classList.contains('show')) ui.drawMoboCanvas();
    ui.refreshBriefMap();
  });
})(window.H404);
