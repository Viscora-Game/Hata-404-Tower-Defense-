/* =====================================================================
 *  BAŞLATMA VE ANA OYUN DÖNGÜSÜ (requestAnimationFrame)
 * ===================================================================== */
((H404) => {
  'use strict';

  const { state, util, data, view: vw, sim, gfx, ui } = H404;
  const { $ } = util;

  gfx.buildSprites();
  state.menuBg = gfx.renderBoardCached(data.STAGES[1]);
  ui.openHome();

  // Dil değişince sayfa yeniden yüklenir: oyuncuyu ana ekran yerine ayarlara geri götür
  try {
    const reopen = sessionStorage.getItem('h404-reopen-settings');
    if (reopen) {
      sessionStorage.removeItem('h404-reopen-settings');
      ui.openSettings('home', reopen);
    }
  } catch (e) { /* oturum deposu yok */ }

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(.05, (now - last) / 1000);
    last = now;
    state.clock += dt;

    const G = state.G;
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
