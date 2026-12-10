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

  // Cihazda hata kaydı: yakalanmayan hatalar son 20 kayıt olarak saklanır,
  // Ayarlar → Hakkında'dan kopyalanıp temizlenebilir. Hiçbir yere gönderilmez.
  const ERR_KEY = 'h404-errlog';
  const errLog = () => {
    try { return JSON.parse(localStorage.getItem(ERR_KEY)) || []; } catch (e) { return []; }
  };
  const clearErrLog = () => { try { localStorage.removeItem(ERR_KEY); } catch (e) {} };
  function logError(err, where) {
    try {
      const m = String((err && err.message) || err || '?').slice(0, 300);
      const st = err && err.stack ? String(err.stack).split('\n').slice(0, 4).join(' | ').slice(0, 600) : '';
      const list = errLog(), last = list[list.length - 1];
      if (last && last.m === m && last.w === (where || '')) { last.n = (last.n || 1) + 1; last.t = Date.now(); }
      else list.push({ t:Date.now(), m, w:where || '', s:st });
      localStorage.setItem(ERR_KEY, JSON.stringify(list.slice(-20)));
    } catch (e) {}
  }
  addEventListener('error', ev => {
    const f = ev.filename ? `${String(ev.filename).split('/').pop()}:${ev.lineno}` : 'kaynak';
    logError(ev.error || ev.message, f);
  });
  addEventListener('unhandledrejection', ev => logError(ev.reason, 'promise'));

  window.H404 = {
    util: { W, H, TAU, UIF, $, d2, fmtTime, esc, setHTML, logError, errLog, clearErrLog },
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
