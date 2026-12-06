/* =====================================================================
 *  DİL DESTEĞİ (TR / EN)
 *  Dil: kayıttaki tercih (lang) → yoksa tarayıcı/telefon dili.
 *  Türkçe ise 'tr', diğer tüm diller 'en'. Metinler Türkçe yazılır;
 *  L('Türkçe metin', {değişken}) İngilizce modda sözlükten karşılığını verir.
 * ===================================================================== */
((H404) => {
  'use strict';

  const SAVE_KEY = 'antivirus-savunmasi-v3';

  function detect() {
    try {
      const s = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
      if (s && (s.lang === 'tr' || s.lang === 'en')) return s.lang;
    } catch (e) { /* kayıt okunamadı */ }
    const list = (navigator.languages && navigator.languages.length) ? navigator.languages : [navigator.language || 'en'];
    return /^tr\b/i.test(String(list[0] || '')) ? 'tr' : 'en';
  }

  const lang = detect();
  const EN = {};

  const fill = (s, v) => v ? s.replace(/\{(\w+)\}/g, (m, k) => (k in v ? v[k] : m)) : s;
  const L = (s, v) => fill(lang === 'en' && EN[s] != null ? EN[s] : s, v);
  // Sayı / tarih biçimi için yerel ayar
  const LOC = lang === 'en' ? 'en-US' : 'tr-TR';
  const up = s => String(s).toLocaleUpperCase(LOC);

  document.documentElement.lang = lang;

  Object.assign(H404, { lang, L, EN, LOC });
  Object.assign(H404.util, { L, up, LOC });
})(window.H404);
