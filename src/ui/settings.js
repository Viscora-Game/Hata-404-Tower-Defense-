/* =====================================================================
 *  ARAYÜZ — AYARLAR (CMOS KURULUM EKRANI), GİZLİLİK VE HAKKINDA
 * ===================================================================== */
((H404) => {
  'use strict';

  const { state, util, data, save: sv, audio, ui } = H404;
  const { $, esc } = util;
  const { STAGES } = data;
  const { Snd } = audio;

  const VERSION = '1.0.0';
  const PRIVACY_DATE = '7 Aralık 2026';
  const REPO = 'https://github.com/Viscora-Game/Hata-404-Tower-Defense-';

  // Gizlilik metni: privacy.html ile aynı içerik (Play Store için herkese açık adres o sayfa)
  const PRIVACY = [
    ['Toplanan veriler', 'Hiçbiri. Oyun; ad, e-posta, konum, rehber, cihaz kimliği veya reklam kimliği gibi hiçbir kişisel veriyi istemez, toplamaz ve paylaşmaz.'],
    ['Cihazda saklananlar', 'İlerlemen (geçilen bölümler, yama puanı, yetenek ağacı, en iyi süreler) ve ayarların yalnızca bu cihazın yerel depolamasında tutulur. Hiçbir sunucuya gönderilmez. Uygulamayı silmek ya da Veri sekmesindeki sıfırlama tuşu bu kaydı tamamen siler.'],
    ['İnternet', 'Oynamak için internet gerekmez; oyun sırasında hiçbir ağ isteği yapılmaz. Yalnızca uygulama dosyaları ilk açılışta ve güncellemelerde indirilir; bu sırada barındırma sağlayıcısı standart sunucu kayıtları (ör. IP adresi) tutabilir.'],
    ['Reklam ve analiz', 'Reklam, analiz/izleme aracı, üçüncü taraf SDK ve uygulama içi satın alma yoktur.'],
    ['İzinler', 'Yalnızca titreşim (dokunsal geri bildirim). Sistem sekmesinden kapatılabilir.'],
    ['Çocuklar', 'Hiçbir kullanıcıdan, dolayısıyla çocuklardan da veri toplanmaz.'],
    ['Değişiklikler', 'Bu politika değişirse güncel hali uygulamada ve gizlilik sayfasında yayımlanır.'],
    ['İletişim', `Soru ve talepler için proje sayfası: <a href="${REPO}/issues" target="_blank" rel="noopener">GitHub · Viscora-Game</a>`],
  ];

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
    if (ui.appMode()) return row('Tam ekran', 'Uygulama modunda oyun zaten tam ekran.', '<span class="setTag">AKTİF</span>');
    if (ui.fsOk()) {
      const on = !!ui.fsEl();
      return row('Tam ekran', 'Tarayıcı çubuklarını gizler, ekranı yatay kilitler.', dip('full', on));
    }
    return row('Tam ekran', 'Bu tarayıcı desteklemiyor. iPhone\'da: Paylaş → <b>Ana Ekrana Ekle</b> ile tam ekran açılır.', '<span class="setTag off">YOK</span>');
  }

  function panel() {
    const s = state.save;
    if (tab === 'sys') {
      return `<div class="setHead">&gt; SİSTEM YAPILANDIRMASI</div>` +
        row('Ses efektleri', 'Kule, patlama ve arayüz sesleri.', dip('sound', !s.muted)) +
        (canVibrate() ? row('Titreşim', 'Çekirdeğe hasar ve satın almada kısa titreşim.', dip('vib', s.vib !== false)) : '') +
        row('Ekran sarsıntısı', 'Patron ve büyük patlamalarda kamera sarsılır.', dip('shake', s.shake !== false)) +
        fullRow();
    }
    if (tab === 'data') {
      const n = STAGES.filter(st => s.cleared[st.id]).length;
      return `<div class="setHead">&gt; KAYIT BELLEĞİ (CMOS)</div>` +
        row('Kayıt yeri', 'Yalnızca bu cihaz · yerel depolama', '<span class="setTag">YEREL</span>') +
        row('İlerleme', `${n} / ${STAGES.length} bölüm geçildi · ${s.pts} yama puanı`, `<span class="setTag">${Math.round(n / STAGES.length * 100)}%</span>`) +
        row('İlerlemeyi sıfırla', 'Bölümler, puanlar ve yetenek ağacı silinir. Ayarlar korunur. Geri alınamaz.',
          `<button class="key red sm" id="setWipe">${ui.ICON.reset}<span>Sıfırla</span></button>`);
    }
    if (tab === 'priv') {
      return `<div class="setHead">&gt; GİZLİLİK POLİTİKASI <span>· ${PRIVACY_DATE}</span></div>
        <div class="privTxt">${PRIVACY.map(([h, t], i) => `<p><b>${i + 1}. ${h}.</b> ${t}</p>`).join('')}
        <p class="privLink"><a href="privacy.html" target="_blank" rel="noopener">Tam metni ayrı sayfada aç ›</a></p></div>`;
    }
    return `<div class="setHead">&gt; SİSTEM BİLGİSİ</div>` +
      row('Oyun', 'HATA 404 · Tower Defense', `<span class="setTag">v${VERSION}</span>`) +
      row('Geliştirici', 'Viscora Game', '') +
      row('Grafik ve ses', 'Tüm görseller kodla çizilir, sesler anlık sentezlenir. Hazır görsel/ses dosyası kullanılmaz.', '') +
      row('Kaynak', `<a href="${REPO}" target="_blank" rel="noopener">github.com/Viscora-Game</a>`, '');
  }

  function render() {
    $('setTabs').innerHTML = TABS.map(t =>
      `<button class="key dark sm setTab${t.id === tab ? ' on' : ''}" data-tab="${t.id}"><i class="led"></i><em>${t.code}</em><span>${t.label}</span></button>`
    ).join('');
    $('setPanel').innerHTML = panel();
    $('setPanel').scrollTop = 0;
  }

  function toggle(key) {
    const s = state.save;
    Snd.init();
    if (key === 'sound') s.muted = !s.muted;
    else if (key === 'vib') { s.vib = s.vib === false; if (s.vib) audio.buzz(30); }
    else if (key === 'shake') s.shake = s.shake === false;
    else if (key === 'full') { $('bFull').onclick(); setTimeout(render, 350); return; }
    sv.store();
    Snd.play('ui');
    render();
  }

  // Sıfırlama: iki adımlı onay (yanlışlıkla basmaya karşı)
  function wipe(btn) {
    if (!armT || performance.now() - armT > 3000) {
      armT = performance.now();
      btn.classList.add('armed');
      btn.innerHTML = `${ui.ICON.reset}<span>Emin misin? Tekrar bas</span>`;
      Snd.play('deny');
      setTimeout(() => { if (btn.isConnected && armT && performance.now() - armT >= 2990) render(); }, 3000);
      return;
    }
    armT = 0;
    const keep = { muted:state.save.muted, vib:state.save.vib, shake:state.save.shake };
    state.save = Object.assign(sv.freshSave(), keep);
    sv.store();
    Snd.play('ui');
    ui.toast('İlerleme sıfırlandı.');
    render();
  }

  function openSettings(src) {
    from = src || 'home';
    tab = 'sys';
    armT = 0;
    ui.show('sSet');
    $('setBack').innerHTML = `${ui.ICON.back}<span>Geri</span>`;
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
    const d = ev.target.closest('[data-set]');
    if (d) { toggle(d.dataset.set); return; }
    const w = ev.target.closest('#setWipe');
    if (w) wipe(w);
  };

  Object.assign(H404.ui, { openSettings, closeSettings, VERSION });
})(window.H404);
