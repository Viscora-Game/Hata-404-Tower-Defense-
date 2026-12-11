/* =====================================================================
 *  ARAYÜZ — 1-1 UYGULAMALI ÖĞRETİCİ
 *  Oyunu durdurmaz ve hiçbir tuşu kilitlemez: o an yapılacak işi bilgi şeridinde söyler,
 *  ilgili tuşu ya da haritadaki noktayı halkayla gösterir. Adım, oyunun durumundan çıkarılır.
 *  Oyuncu savaşta ilk savunmasını kurunca (ya da 1-1'i geçince) bir daha görünmez.
 * ===================================================================== */
((H404) => {
  'use strict';

  const { state, util, data, sim, save: sv, ui, gfx, L } = H404;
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

  // ------------------ tanıtım kartı (yeni savunma, RAM) ------------------
  // Her biri oyuncuya bir kez gösterilir; savaştaysa oyun kart kapanana kadar bekler.
  let card = null;
  function closeCard(ok) {
    if (!card) return;
    const c = card;
    card = null;
    c.el.remove();
    if (c.paused && state.G === c.G) c.G.paused = false;
    if (ok && c.after) c.after();
  }
  function openCard({ tag, title, body, icon, after }) {
    const G = state.G, el = document.createElement('div');
    el.id = 'tipCard';
    el.innerHTML = `<div class="board tipIn" role="dialog" aria-label="${title}">
      <div class="tipHead"><span class="tipIc"></span><div><span class="silk">${tag}</span><h2>${title}</h2></div></div>
      <div class="tipBody">${body}</div>
      <button type="button" class="key amber">${L('Tamam')}</button></div>`;
    el.querySelector('.tipIc').append(icon);
    el.querySelector('button').onclick = () => { H404.audio.Snd.play('ui'); closeCard(true); };
    card = { el, G, after, paused:G.mode === 'battle' };
    if (card.paused) G.paused = true;
    $('game').append(el);
  }
  function ringKey(sel, ms) {
    document.querySelectorAll(sel).forEach(el => {
      el.classList.add('gd');
      const off = () => el.classList.remove('gd');
      el.addEventListener('pointerdown', off, { once:true });
      setTimeout(off, ms);
    });
  }
  function intros() {
    const G = state.G, s = state.save;
    if (card) { if (card.G !== G || G.mode === 'end') closeCard(); return; }
    if (G.paused || ui.screenOpen() || (G.mode !== 'prep' && G.mode !== 'battle')) return;
    // Yeni açılan savunma: hazırlıkta. Eski kayıtlarda açık olanlar görülmüş sayılır; test modunda çıkmaz
    const open = Object.keys(data.DEF).filter(sv.isUnlocked);
    if (!s.seenDef || sv.testOpen()) { if (!s.seenDef || s.seenDef.length !== open.length) { s.seenDef = open; sv.store(); } }
    const t = G.mode === 'prep' && open.find(x => !s.seenDef.includes(x));
    if (t) {
      const d = data.DEF[t];
      s.seenDef.push(t); sv.store();
      openCard({
        tag:L('Yeni savunma açıldı'), title:d.name, icon:gfx.iconCanvas(t, 48),
        body:`<p>${d.desc}</p><p class="tipSub">${d.place === 'channel' ? L('Yolun içine kurulur.') : L('Yolun yakınına kurulur.')} ${
          L('Fiyatı {p} Bayt, {m} GB RAM kullanır.', { p:sim.priceOf(t), m:util.num(sim.memOf(t)) })}</p>`,
        after:() => ringKey(`.dkey[data-type=${t}]`, 8000),
      });
      return;
    }
    if (!s.ramTip && G.ramFree < G.ms.okAt) {
      s.ramTip = true; sv.store();
      const ic = document.createElement('span');
      ic.innerHTML = ui.ICON.dimm;
      openCard({
        tag:'RAM', title:L('Bellek doluyor'), icon:ic,
        body:`<p>${L('Her savunma RAM kullanır, bazı tehditler de RAM yer. Boş RAM %{p} altına inince savunmalar yavaşlar, %20 altına inince ara ara takılır.', { p:Math.round(G.ms.okAt * 100) })}</p>
          <p class="tipSub">${L('Rahatlatmak için bir savunmayı kaldır ya da bu tehditleri önce yok et. Yetenek ağacı RAM kapasiteni büyütür.')}</p>`,
      });
    }
  }

  let cur = null;
  function tick() {
    const G = state.G;
    if (G) intros();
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
    cardOpen: () => !!card,
    closeCard,
  };
})(window.H404);
