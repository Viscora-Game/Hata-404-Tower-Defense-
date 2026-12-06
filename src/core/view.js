/* =====================================================================
 *  ÇEKİRDEK — EKRAN / KAMERA ÖLÇEKLEME VE KOORDİNAT DÖNÜŞÜMLERİ
 * ===================================================================== */
((H404) => {
  'use strict';

  const { state, util } = H404;
  const { W, H, $ } = util;

  const cv = $('cv');
  const ctx = cv.getContext('2d');
  const view = { s:1, ox:0, oy:0, dpr:1, ev:1, dv:1 };

  function layoutView() {
    view.dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = Math.round(innerWidth * view.dpr);
    cv.height = Math.round(innerHeight * view.dpr);
    const inGame = !!state.G;
    const l = inGame ? $('railL').getBoundingClientRect().right : 0;
    const r = inGame ? $('railR').getBoundingClientRect().left : innerWidth;
    const aw = Math.max(100, r - l), ah = innerHeight;
    view.s = Math.min(aw / W, ah / H);
    view.ox = l + (aw - W * view.s) / 2;
    view.oy = (ah - H * view.s) / 2;
    // Küçük ekranlarda birimler okunur kalsın diye görsel büyütme
    view.ev = Math.min(1.6, Math.max(1, .62 / view.s));
    view.dv = Math.min(1.9, Math.max(1, .7  / view.s));
  }

  const toWorld  = (cx, cy) => ({ x:(cx - view.ox) / view.s, y:(cy - view.oy) / view.s });
  const toScreen = (x, y)   => ({ x:view.ox + x * view.s,    y:view.oy + y * view.s });

  Object.assign(H404.view, { cv, ctx, view, layoutView, toWorld, toScreen });
})(window.H404);
