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

  let lang = detect();
  const EN = {};
  // Dil değişince çalışan kancalar (veri çevirisi, sabit HTML metinleri, önbellekler)
  const hooks = [];

  const fill = (s, v) => v ? s.replace(/\{(\w+)\}/g, (m, k) => (k in v ? v[k] : m)) : s;
  const L = (s, v) => fill(lang === 'en' && EN[s] != null ? EN[s] : s, v);
  // Sayı / tarih biçimi için yerel ayar (her çağrıda güncel dili okur)
  const loc = () => (lang === 'en' ? 'en-US' : 'tr-TR');
  const up = s => String(s).toLocaleUpperCase(loc());

  function apply() {
    H404.lang = lang;
    document.documentElement.lang = lang;
    for (const f of hooks) f(lang);
  }
  const onLang = f => { hooks.push(f); f(lang); };
  // Sayfayı yeniden yüklemeden dili değiştirir
  function setLang(l) {
    if (l !== 'tr' && l !== 'en') return;
    lang = l;
    apply();
  }

  document.documentElement.lang = lang;

  Object.assign(H404, { lang, L, EN, onLang, setLang });
  const num = n => (+n).toLocaleString(loc(), { maximumFractionDigits:1 });
  Object.assign(H404.util, { L, up, loc, num });
})(window.H404);
