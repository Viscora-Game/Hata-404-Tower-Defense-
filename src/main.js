/* =====================================================================
 *  BAŞLATMA VE ANA OYUN DÖNGÜSÜ (requestAnimationFrame)
 * ===================================================================== */
((H404) => {
  'use strict';

  const { state, util, view: vw, sim, gfx, ui } = H404;
  const { $ } = util;

  // Eski sayfa + yeni kod karışması (önbellek yarım güncellenmişse): bu sürümün beklediği öğeler
  // sayfada yoksa önbellekleri boşalt, dosyaları sunucudan tazele ve bir kez yeniden yükle.
  const NEED = ['mini', 'ram', 'uMk', 'mkBox', 'memView', 'memCard'];
  if (NEED.some(id => !$(id))) {
    const key = 'h404-repair';
    if (!sessionStorage.getItem(key)) {
      sessionStorage.setItem(key, '1');
      (async () => {
        try {
          if ('serviceWorker' in navigator) for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister();
          if (self.caches) for (const k of await caches.keys()) await caches.delete(k);
          const files = [...document.scripts].map(s => s.src).concat([...document.querySelectorAll('link[rel=stylesheet]')].map(l => l.href));
          await Promise.all(files.concat([location.href.split('#')[0]]).map(u => fetch(u, { cache:'reload' }).catch(() => {})));
        } catch (e) { /* onarım denemesi başarısızsa da yeniden yükle */ }
        location.replace(location.pathname + '?r=' + Date.now());
      })();
      return;
    }
  } else {
    sessionStorage.removeItem('h404-repair');
  }

  gfx.buildSprites();
  ui.openHome();
  ui.playIntro();
  $('game').classList.remove('boot');
  // Müzik girişten sonra, oyuncu menüdeyken arka planda üretilir: ilk savaşta hazır olur
  setTimeout(() => H404.audio.loadMusic(), 3200);

  // Uyarlanabilir kalite: kareler sürekli uzarsa (≈ 55 fps altı) çizim çözünürlüğü kademeli düşer,
  // uzun süre rahat kalırsa geri çıkar. Sekme arka plandayken / takılmalarda gelen uzun kareler sayılmaz.
  const Q_CAPS = [2, 1.5, 1.25, 1];
  let qLv = 0, qAvg = 1000 / 60, qBad = 0, qGood = 0;
  function qualityTick(ms) {
    if (ms > 120) return;
    qAvg += (ms - qAvg) * .05;
    const busy = !!state.G && state.G.mode === 'battle' && !state.G.paused;
    if (qAvg > 18.2 && busy) { qBad += ms; qGood = 0; } else { qBad = 0; }
    if (qAvg < 14 || (qAvg < 17.2 && !busy)) qGood += ms; else qGood = 0;
    let to = qLv;
    if (qBad > 1500 && qLv < Q_CAPS.length - 1) to = qLv + 1;
    else if (qGood > 8000 && qLv > 0) to = qLv - 1;
    if (to === qLv || Q_CAPS[to] >= (devicePixelRatio || 1) && Q_CAPS[qLv] >= (devicePixelRatio || 1)) { if (to !== qLv) qLv = to; return; }
    qLv = to; qBad = 0; qGood = 0; qAvg = 1000 / 60;
    state.dprCap = Q_CAPS[qLv];
    vw.layoutView();
  }

  let last = performance.now(), ambMode = '', errN = 0;
  // Bir karede çıkan hata oyun döngüsünü durdurmasın: sonraki kare yine çizilir
  function frame(now) {
    requestAnimationFrame(frame);
    try { step(now); }
    catch (e) { if (errN++ < 5) { console.error(e); util.logError(e, 'frame'); } }
  }
  function step(now) {
    qualityTick(now - last);
    const dt = Math.min(.05, (now - last) / 1000);
    last = now;
    state.clock += dt;

    const G = state.G;
    const am = G && G.mode === 'battle' && !G.paused ? 'b' : 'm';
    if (am !== ambMode) { ambMode = am; try { window.HataNative?.keepOn(am === 'b'); } catch (e) {} }
    // Müzik: hazırlıkta sakin, savaşta ritimli, patron varken ya da çekirdek kritikken gergin
    H404.audio.Snd.setMood(!G || G.mode === 'end' ? '' : G.paused ? 'calm' : G.mode !== 'battle' ? 'prep'
      : G.integ < G.integMax * .3 || G.enemies.some(e => e.d.boss && !e.dead) ? 'boss' : 'battle');
    if (G && !G.paused) {
      if (G.hitstop > 0) {
        G.hitstop -= dt;
      } else {
        const steps = G.mode === 'battle' ? G.speed : 1;
        for (let i = 0; i < steps; i++) {
          sim.update(dt);
          sim.updateFx(dt);
        }
      }
    }

    vw.tickView(dt);
    gfx.draw();
    ui.hudTick(dt);

    if (state.heroDraw && $('sUp').classList.contains('show')) state.heroDraw();
    if (state.moboDraw && $('sMenu').classList.contains('show')) state.moboDraw();
    if (state.homeDraw) state.homeDraw();

    ui.tickPop();
  }
  requestAnimationFrame(frame);

  // Çevrimdışı oynama: yalnızca gerçek bir sunucudan (https / localhost dışı) açıldığında
  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
  }
})(window.H404);
