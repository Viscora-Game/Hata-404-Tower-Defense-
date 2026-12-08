/* =====================================================================
 *  BAŞLATMA VE ANA OYUN DÖNGÜSÜ (requestAnimationFrame)
 * ===================================================================== */
((H404) => {
  'use strict';

  const { state, util, data, view: vw, sim, gfx, ui } = H404;
  const { $ } = util;

  gfx.buildSprites();
  // Menü arka planı kart baskısı içerir: dil değişince yeniden çiz
  H404.onLang(() => { state.menuBg = gfx.renderBoardCached(data.STAGES[1]); });
  ui.openHome();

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

  let last = performance.now(), ambMode = '';
  function frame(now) {
    qualityTick(now - last);
    const dt = Math.min(.05, (now - last) / 1000);
    last = now;
    state.clock += dt;

    const G = state.G;
    const am = G && G.mode === 'battle' && !G.paused ? 'b' : 'm';
    if (am !== ambMode) { ambMode = am; H404.audio.Snd.syncAmb(); }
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

    gfx.draw();
    ui.hudTick(dt);

    if (state.heroDraw && $('sUp').classList.contains('show')) state.heroDraw();
    if (state.moboDraw && $('sMenu').classList.contains('show')) state.moboDraw();
    if (state.homeDraw) state.homeDraw();

    const pop = $('pop');
    if (pop.style.display === 'block' && pop._def) {
      const sp = vw.toScreen(pop._def.x, pop._def.y - 26);
      pop.style.left = sp.x + 'px';
      pop.style.top = sp.y + 'px';
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  // Çevrimdışı oynama: yalnızca gerçek bir sunucudan (https / localhost dışı) açıldığında
  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
  }
})(window.H404);
