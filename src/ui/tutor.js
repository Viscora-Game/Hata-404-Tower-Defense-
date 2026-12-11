/* =====================================================================
 *  ARAYÜZ — 1-1 UYGULAMALI ÖĞRETİCİ
 *  Oyunu durdurmaz ve hiçbir tuşu kilitlemez: o an yapılacak işi bilgi şeridinde söyler,
 *  ilgili tuşu ya da haritadaki noktayı halkayla gösterir. Adım, oyunun durumundan çıkarılır.
 *  Oyuncu savaşta ilk savunmasını kurunca (ya da 1-1'i geçince) bir daha görünmez.
 * ===================================================================== */
((H404) => {
  'use strict';

  const { state, util, sim, save: sv, ui, L } = H404;
  const { $ } = util;

  // Önerilen yerler (1-1 haritası): kolların birleştiği yerin yanı ve çekirdeğe giden son hat
  const SPOT = { putScan:{ x:1245, y:365 }, putWall:{ x:1320, y:450 } };
  const BTN = {
    pickScan:'.dkey[data-type=scan]', pickWall:'.dkey[data-type=wall]',
    go:'#bAct', openRail:'#bRailTog', pickMore:'.dkey:not(.locked):not(.full)',
  };
  const MSG = {
    pickScan: () => L('<div><b>1/3</b> · Sağdan <b>Tarayıcı</b> seç.</div>'),
    putScan:  () => L('<div><b>1/3</b> · Halkaya dokun: Tarayıcı menzilindeki tehditleri vurur.</div>'),
    pickWall: () => L('<div><b>2/3</b> · Şimdi <b>Güvenlik Duvarı</b> seç: tehditleri yavaşlatır.</div>'),
    putWall:  () => L('<div><b>2/3</b> · Duvarı yolun üstündeki halkaya kur.</div>'),
    go:       () => L('<div><b>3/3</b> · Hazırsın: <b>Başlat</b> tuşuna bas.</div>'),
    openRail: () => L('<div>Bayt kazandın! Sağ üstteki oka dokun ve <b>yeni savunma kur</b>.</div>'),
    pickMore: () => L('<div>Işıklı savunmalardan birini seç: <b>savaşta da kurabilirsin</b>.</div>'),
    putMore:  () => L('<div>Yolun yakınına kur. Her dalga yeni Bayt getirir.</div>'),
  };

  function step() {
    const G = state.G, s = state.save;
    if (!G || G.idx !== 0 || s.tutDone || s.cleared[G.st.id]) return null;
    const has = t => G.defs.some(d => d.type === t), can = t => G.bayt >= sim.priceOf(t);
    if (G.mode === 'prep') {
      for (const [t, pick, put] of [['scan', 'pickScan', 'putScan'], ['wall', 'pickWall', 'putWall']]) {
        if (has(t) || !can(t)) continue;
        return G.build === t ? put : G.build ? null : pick;
      }
      return G.build ? null : G.defs.length ? 'go' : null;
    }
    // Savaş: ilk dalga ödülü gelince yeni savunma kurdur
    if (G.mode !== 'battle' || G.paidW < 1) return null;
    if (G.build) return 'putMore';
    if (!['scan', 'hunt', 'wall'].some(can)) return null;
    return $('game').classList.contains('railHid') ? 'openRail' : 'pickMore';
  }

  let cur = null;
  function tick() {
    const G = state.G;
    if (G && G.idx === 0 && G.mode === 'battle' && !state.save.tutDone) {
      const n = G.defs.length;
      if (G.tutN != null && n > G.tutN && G.paidW >= 1) { state.save.tutDone = true; sv.store(); }
      G.tutN = n;
    }
    const now = step();
    if (now !== cur) { cur = now; ui.setInfo(); }
    document.querySelectorAll('.tut').forEach(el => { if (!now || !BTN[now] || !el.matches(BTN[now])) el.classList.remove('tut'); });
    if (now && BTN[now]) document.querySelectorAll(BTN[now]).forEach(el => el.classList.add('tut'));
  }

  H404.ui.tutor = {
    tick,
    msg: () => { const s = step(); return s ? MSG[s]() : null; },
    spot: () => SPOT[step()] || null,
    active: () => !!step(),
  };
})(window.H404);
