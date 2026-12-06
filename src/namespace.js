/* =====================================================================
 *  UYGULAMA KÖK AD ALANI VE PAYLAŞILAN YARDIMCILAR
 *  Tüm modüller tek global kök (window.H404) altında düzenli yaşar.
 * ===================================================================== */
(() => {
  'use strict';

  const W = 1600;
  const H = 900;
  const TAU = Math.PI * 2;
  const UIF = 'Bahnschrift,"DIN Alternate","Roboto Condensed","Arial Narrow",sans-serif-condensed,sans-serif';

  const $ = id => document.getElementById(id);
  const d2 = (a, b) => {
    const dx = a.x - b.x;
    const dy = a.y - b.y;
    return dx * dx + dy * dy;
  };
  const fmtTime = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  const esc = s => String(s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
  const setHTML = (el, html) => {
    if (el._h !== html) {
      el._h = html;
      el.innerHTML = html;
    }
  };

  window.H404 = {
    util: { W, H, TAU, UIF, $, d2, fmtTime, esc, setHTML },
    data: {},
    save: {},
    audio: {},
    map: {},
    view: {},
    sim: {},
    gfx: {},
    ui: {},
    // Değişken çalışma zamanı durumu (modüller her zaman state.X üzerinden okur/yazar)
    state: {
      save: null,
      G: null,
      clock: 0,
      menuBg: null,
      resToken: 0,
      heroDraw: null,
      homeDraw: null,
      moboDraw: null,
    },
  };
})();
