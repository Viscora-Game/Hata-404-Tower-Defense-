/* =====================================================================
 *  ARAYÜZ — AYARLAR (CMOS KURULUM EKRANI), GİZLİLİK VE HAKKINDA
 * ===================================================================== */
((H404) => {
  'use strict';

  const { state, util, data, save: sv, audio, ui } = H404;
  const { $, esc, L } = util;
  const { STAGES } = data;
  const { Snd } = audio;

  const VERSION = '1.2.65';
  const STUDIO = 'CyberCore Interactive';
  const DEV = 'Hamza Eren KARKIN';
  const MAIL = 'viscoragames@gmail.com';

  // Gizlilik metni: privacy.html ile aynı içerik (Play Store için herkese açık adres o sayfa)
  const PRIVACY_TR = [
    ['Toplanan veriler', 'Hiçbiri. Oyun; ad, e-posta, konum, rehber veya cihaz kimliği gibi hiçbir kişisel veriyi istemez, toplamaz ve paylaşmaz.'],
    ['Cihazda saklananlar', 'İlerlemen (geçilen bölümler, yama puanı, yetenek ağacı, en iyi süreler) ve ayarların yalnızca bu cihazın yerel depolamasında tutulur. Hiçbir sunucuya gönderilmez. Uygulamayı silmek ya da Veri sekmesindeki sıfırlama tuşu bu kaydı tamamen siler.'],
    ['İnternet', 'Oynamak için internet gerekmez; oyun sırasında hiçbir ağ isteği yapılmaz. Yalnızca uygulama dosyaları ilk açılışta ve güncellemelerde indirilir; bu sırada barındırma sağlayıcısı standart sunucu kayıtları (ör. IP adresi) tutabilir.'],
    ['Analiz ve satın alma', 'Analiz/izleme aracı ve uygulama içi satın alma yoktur.'],
    ['İzinler', 'Yalnızca titreşim (dokunsal geri bildirim). Sistem sekmesinden kapatılabilir.'],
    ['Çocuklar', 'Hiçbir kullanıcıdan, dolayısıyla çocuklardan da veri toplanmaz.'],
    ['Değişiklikler', 'Bu politika değişirse güncel hali uygulamada ve gizlilik sayfasında yayımlanır.'],
    ['İletişim', `${STUDIO} · ${DEV} — <a href="mailto:${MAIL}">${MAIL}</a>`],
  ];
  const PRIVACY_EN = [
    ['Data collected', 'None. The game does not ask for, collect or share any personal data such as name, email, location, contacts or device ID.'],
    ['Stored on device', 'Your progress (cleared stages, patch points, skill tree, best scores) and settings are kept only in this device\'s local storage. Nothing is sent to any server. Deleting the app or using the reset button in the Data tab removes this record completely.'],
    ['Internet', 'No internet connection is needed to play, and the game makes no network requests while playing. Only the app files are downloaded on first launch and on updates; the hosting provider may keep standard server logs (e.g. IP address) at that time.'],
    ['Analytics and purchases', 'There are no analytics/tracking tools or in-app purchases.'],
    ['Permissions', 'Vibration only (haptic feedback). It can be turned off in the System tab.'],
    ['Children', 'No data is collected from any user, and therefore none from children.'],
    ['Changes', 'If this policy changes, the current version is published in the app and on the privacy page.'],
    ['Contact', `${STUDIO} · ${DEV} — <a href="mailto:${MAIL}">${MAIL}</a>`],
  ];
  const privacy = () => (H404.lang === 'en' ? PRIVACY_EN : PRIVACY_TR);

  const TABS = [
    { id:'sys',  label:'Sistem',   code:'01' },
    { id:'data', label:'Veri',     code:'02' },
    { id:'priv', label:'Gizlilik', code:'03' },
    { id:'about',label:'Hakkında', code:'04' },
  ];

  let tab = 'sys';
  let from = 'home';
  let armT = 0;

  const canVibrate = () => typeof navigator.vibrate === 'function';

  // DIP anahtarı: kart üstündeki kırmızı yapılandırma anahtarı görünümünde aç/kapa
  const dip = (key, on) =>
    `<button class="dip${on ? ' on' : ''}" data-set="${key}" role="switch" aria-checked="${on}">
      <span class="dipOn">ON</span><span class="dipSlot"><i></i></span>
    </button>`;

  const row = (label, sub, ctl) =>
    `<div class="setRow"><div class="setL"><b>${label}</b>${sub ? `<small>${sub}</small>` : ''}</div><div class="setC">${ctl}</div></div>`;

  function fullRow() {
    if (ui.appMode()) return row(L('Tam ekran'), L('Uygulama modunda oyun zaten tam ekran.'), `<span class="setTag">${L('AKTİF')}</span>`);
    if (ui.fsOk()) {
      const on = !!ui.fsEl();
      return row(L('Tam ekran'), L('Tarayıcı çubuklarını gizler, ekranı yatay kilitler.'), dip('full', on));
    }
    return row(L('Tam ekran'), L('Bu tarayıcı desteklemiyor. iPhone\'da: Paylaş → <b>Ana Ekrana Ekle</b> ile tam ekran açılır.'), `<span class="setTag off">${L('YOK')}</span>`);
  }

  // Dil seçici: iki tuşlu anahtar (TR / EN); seçim kayda yazılır, anında uygulanır
  const langSel = () =>
    `<span class="langSel">${['tr', 'en'].map(l =>
      `<button class="key dark sm${H404.lang === l ? ' on' : ''}" data-lang="${l}">${l.toUpperCase()}</button>`).join('')}</span>`;

  function setLang(l) {
    if (l === H404.lang) return;
    Snd.play('ui');
    state.save.lang = l;
    sv.store();
    // Sayfa yeniden yüklenmez: metinler yerinde değişir, ekran aynı kalır
    H404.setLang(l);
    $('setBack').innerHTML = `${ui.ICON.back}<span>${L('Geri')}</span>`;
    render();
  }

  function panel() {
    const s = state.save;
    if (tab === 'sys') {
      return `<div class="setHead">&gt; ${L('SİSTEM YAPILANDIRMASI')}</div>` +
        row(L('Dil'), L('Varsayılan: cihaz dili.'), langSel()) +
        row(L('Ses efektleri'), L('Kule, patlama ve arayüz sesleri.'), dip('sound', !s.muted)) +
        row(L('Müzik'), L('Savaşta çalar, patron gelince gerginleşir.'), dip('music', s.music !== false)) +
        (canVibrate() ? row(L('Titreşim'), L('Çekirdeğe hasar ve satın almada kısa titreşim.'), dip('vib', s.vib !== false)) : '') +
        row(L('Ekran sarsıntısı'), L('Patron ve büyük patlamalarda kamera sarsılır.'), dip('shake', s.shake !== false)) +
        fullRow();
    }
    if (tab === 'data') {
      const n = STAGES.filter(st => s.cleared[st.id]).length;
      return `<div class="setHead">&gt; ${L('KAYIT BELLEĞİ (CMOS)')}</div>` +
        row(L('Kayıt yeri'), L('Yalnızca bu cihaz · yerel depolama'), `<span class="setTag">${L('YEREL')}</span>`) +
        row(L('İlerleme'), L('{n} / {t} bölüm geçildi · {p} yama puanı', { n, t:STAGES.length, p:s.pts }), `<span class="setTag">${Math.round(n / STAGES.length * 100)}%</span>`) +
        row(L('İlerlemeyi sıfırla'), L('Bölümler, puanlar ve yetenek ağacı silinir. Ayarlar korunur. Geri alınamaz.'),
          `<button class="key red sm" id="setWipe">${ui.ICON.reset}<span>${L('Sıfırla')}</span></button>`);
    }
    if (tab === 'priv') {
      return `<div class="setHead">&gt; ${L('GİZLİLİK POLİTİKASI')} <span>· ${L('10 Aralık 2026')}</span></div>
        <div class="privTxt">${privacy().map(([h, t], i) => `<p><b>${i + 1}. ${h}.</b> ${t}</p>`).join('')}
        <p class="privLink"><a href="privacy.html" target="_blank" rel="noopener">${L('Tam metni ayrı sayfada aç ›')}</a></p></div>`;
    }
    return `<div class="setHead">&gt; ${L('SİSTEM BİLGİSİ')}</div>` +
      row(L('Oyun'), 'HATA 404 · Tower Defense', `<span class="setTag" id="setVer" style="cursor:default;user-select:none">v${VERSION}${sv.testOpen() ? ' · TEST' : ''}</span>`) +
      row(L('Stüdyo'), STUDIO, '') +
      row(L('Geliştirici'), DEV, '') +
      row(L('İletişim'), `<a href="mailto:${MAIL}">${MAIL}</a>`, '') +
      errRow();
  }

  // Hata kaydı: cihazda tutulur; oyuncu isterse kopyalayıp e-postayla gönderebilir
  function errRow() {
    const list = util.errLog();
    if (!list.length) return row(L('Hata kaydı'), L('Kayıtlı hata yok.'), `<span class="setTag">${L('TEMİZ')}</span>`);
    const lastT = new Date(list[list.length - 1].t).toLocaleString(util.loc());
    return row(L('Hata kaydı'), L('{n} kayıt · son: {t}. Kopyalayıp e-postayla gönderebilirsin.', { n:list.length, t:lastT }),
      `<span class="langSel"><button class="key dark sm" id="errCopy">${L('Kopyala')}</button><button class="key dark sm" id="errClear">${L('Temizle')}</button></span>`);
  }
  function errText() {
    const head = `HATA 404 v${VERSION} · ${H404.lang} · ${navigator.userAgent}`;
    return [head, ...util.errLog().map(e =>
      `[${new Date(e.t).toISOString()}] ${e.w}${e.n > 1 ? ` ×${e.n}` : ''}: ${e.m}${e.s ? `\n    ${e.s}` : ''}`)].join('\n');
  }
  async function errCopy() {
    Snd.play('ui');
    try { await navigator.clipboard.writeText(errText()); ui.toast(L('Hata kaydı panoya kopyalandı.')); }
    catch (e) { ui.toast(L('Kopyalanamadı.')); }
  }

  function render() {
    $('setTabs').innerHTML = TABS.map(t =>
      `<button class="key dark sm setTab${t.id === tab ? ' on' : ''}" data-tab="${t.id}"><i class="led"></i><em>${t.code}</em><span>${L(t.label)}</span></button>`
    ).join('');
    $('setPanel').innerHTML = panel();
    $('setPanel').scrollTop = 0;
  }

  function toggle(key) {
    const s = state.save;
    Snd.init();
    if (key === 'sound') s.muted = !s.muted;
    else if (key === 'music') s.music = s.music === false;
    else if (key === 'vib') { s.vib = s.vib === false; if (s.vib) audio.buzz(30); }
    else if (key === 'shake') s.shake = s.shake === false;
    else if (key === 'full') { $('bFull').onclick(); setTimeout(render, 350); return; }
    sv.store();
    Snd.sync();
    Snd.play('ui');
    render();
  }

  // Sıfırlama: iki adımlı onay (yanlışlıkla basmaya karşı)
  function wipe(btn) {
    if (!armT || performance.now() - armT > 3000) {
      armT = performance.now();
      btn.classList.add('armed');
      btn.innerHTML = `${ui.ICON.reset}<span>${L('Emin misin? Tekrar bas')}</span>`;
      Snd.play('deny');
      setTimeout(() => { if (btn.isConnected && armT && performance.now() - armT >= 2990) render(); }, 3000);
      return;
    }
    armT = 0;
    const keep = { muted:state.save.muted, vib:state.save.vib, shake:state.save.shake, music:state.save.music, lang:state.save.lang };
    state.save = Object.assign(sv.freshSave(), keep);
    sv.store();
    Snd.play('ui');
    ui.toast(L('İlerleme sıfırlandı.'));
    render();
  }

  function openSettings(src, startTab) {
    from = src || 'home';
    tab = TABS.some(t => t.id === startTab) ? startTab : 'sys';
    armT = 0;
    ui.show('sSet');
    $('setBack').innerHTML = `${ui.ICON.back}<span>${L('Geri')}</span>`;
    render();
  }

  function closeSettings() {
    Snd.play('ui');
    armT = 0;
    if (from === 'pause') ui.show('sPause');
    else ui.openHome();
  }

  $('setBack').onclick = closeSettings;
  $('setTabs').onclick = ev => {
    const b = ev.target.closest('[data-tab]');
    if (!b || b.dataset.tab === tab) return;
    Snd.play('ui');
    tab = b.dataset.tab;
    armT = 0;
    render();
  };
  $('setPanel').onclick = ev => {
    const lb = ev.target.closest('[data-lang]');
    if (lb) { setLang(lb.dataset.lang); return; }
    const d = ev.target.closest('[data-set]');
    if (d) { toggle(d.dataset.set); return; }
    const w = ev.target.closest('#setWipe');
    if (w) wipe(w);
    if (ev.target.closest('#setVer')) tapVersion();
    if (ev.target.closest('#errCopy')) errCopy();
    if (ev.target.closest('#errClear')) { util.clearErrLog(); Snd.play('ui'); render(); }
  };

  // Gizli test modu: sürüm etiketine 2 sn içinde 5 kez dokun → tüm bölümler açık/kapalı
  let verTaps = 0, verT0 = 0;
  function tapVersion() {
    if (!sv.testOk) return;
    const now = performance.now();
    if (now - verT0 > 2000) verTaps = 0;
    verT0 = now;
    if (++verTaps < 5) return;
    verTaps = 0;
    const s = state.save;
    s.testOpen = s.testOpen !== true;
    H404.save.store();
    Snd.init(); Snd.play('ui');
    ui.toast(s.testOpen ? L('Test modu açık: tüm bölümler açıldı') : L('Test modu kapalı'));
    render();
  }

  Object.assign(H404.ui, { openSettings, closeSettings, VERSION });
})(window.H404);
