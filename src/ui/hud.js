/* =====================================================================
 *  ARAYÜZ — SOL/SAĞ RAYLAR, 7-SEGMENT HUD, BİLGİ ŞERİDİ VE BİLDİRİM
 * ===================================================================== */
((H404) => {
  'use strict';

  const { state, util, data, save: sv, audio, view: vw, sim, gfx, ui } = H404;
  const { $, UIF, fmtTime, setHTML } = util;
  const { DEF, stageCode } = data;
  const { Snd } = audio;
  const { L } = H404;

  const slots = {};
  let toastTimer = 0;
  let hudKey = '';
  let hudAcc = 0;

  function buildRail() {
    const box = $('defs');
    box.innerHTML = '';
    for (const [type, d] of Object.entries(DEF)) {
      const b = document.createElement('button');
      b.className = 'key dkey';
      b.title = `${d.name} (${d.key})`;
      const cnt = document.createElement('span');
      cnt.className = 'cnt';
      b.dataset.type = type;
      b.insertAdjacentHTML('beforeend', `${matchMedia('(hover:hover)').matches ? `<span class="k">${d.key}</span>` : ''}<span class="lk">${ui.ICON.lock}</span>`);
      b.append(gfx.iconCanvas(type, 32), cnt);
      b.addEventListener('pointerdown', ev => {
        ev.stopPropagation();
        Snd.init();
        if (H404.ui.startRailDrag) H404.ui.startRailDrag(type, ev);
      });
      b.onclick = () => {
        if (b._skipClick) { b._skipClick = false; return; }
        sim.selectBuild(type);
      };
      box.appendChild(b);
      slots[type] = { b, cnt };
    }
  }

  function setInfo() {
    const el = $('infoIn'), G = state.G;
    if (!G) { el.innerHTML = ''; return; }
    const tut = ui.tutor?.msg();
    if (tut) { el.innerHTML = tut; return; }
    if (G.mode === 'prep' || (G.mode === 'battle' && G.build)) {
      if (G.build) {
        const d = DEF[G.build];
        el.innerHTML = '';
        el.append(gfx.iconCanvas(G.build, 38));
        el.insertAdjacentHTML('beforeend',
          `<div class="iBody"><span class="iT"><b>${d.name}</b><i class="iJ"> · ${d.job}</i></span><div class="iD">${d.desc}</div><div class="chips">${
            [{ l:L('Fiyat'), txt:`${sim.priceOf(G.build)} ${L('Bayt')}` }, { l:'RAM', txt:`${util.num(sim.memOf(G.build))} GB` }, ...sv.statList(G.build)]
              .map(x => `<span>${x.l} <b>${x.txt}</b></span>`).join('')
          }</div></div>`);
      } else {
        el.innerHTML = L('<div>Sağdan savunma seç, haritaya dokunarak yerleştir. Hazır olunca <b>Başlat</b>.</div>');
      }
    } else if (G.mode === 'battle' && G.ocHint) {
      el.innerHTML = L('<div>Savunmaya <b>dokun: {s} sn hız aşırt</b> · <b>basılı tut: sat</b></div>', { s:G.sys.ocDur });
    } else {
      el.innerHTML = '';
    }
  }

  function toast(msg) {
    const t = $('toast');
    const changed = t._m !== msg || t.style.display !== 'block';
    t._m = msg;
    t.innerHTML = msg;
    t.style.display = 'block';
    if (changed) {
      t.classList.remove('pop');
      void t.offsetWidth;
      t.classList.add('pop');
    }
    toastTimer = 3.2;
  }

  function hideToast() {
    toastTimer = 0;
    $('toast').style.display = 'none';
  }

  function showPop(d) {
    const p = $('pop');
    p._def = d;
    p.style.display = 'block';
    tickPop();
  }

  // Menü savunmanın üstünde durur (ekranın üst kenarından taşmaz); savaşta satış değeri güncel kalır
  function tickPop() {
    const p = $('pop'), d = p._def, G = state.G;
    if (!d || p.style.display !== 'block') return;
    if (!G || !G.defs.includes(d)) { hidePop(); return; }
    const sp = vw.toScreen(d.x, d.y - 20 * vw.view.dv);
    p.style.left = sp.x + 'px';
    p.style.top = Math.max(p.offsetHeight + 4, sp.y) + 'px';
    const v = G.mode === 'battle' ? sim.sellValue(d) : 0;
    setHTML($('popBtn'), `${ui.ICON.trash}<span>${v ? L('Sat · +{n} Bayt', { n:v }) : L('Kaldır')}</span>`);
  }

  function hidePop() {
    const p = $('pop');
    p.style.display = 'none';
    p._def = null;
  }

  // Sol ray göstergesi: 7-segment sayaçlar + LED bütünlük çubuğu
  function drawHud() {
    const G = state.G;
    const c = $('hud'), W = c.clientWidth || 72, Hh = c.clientHeight || 160;
    const pct = Math.max(0, G.integ / G.integMax), val = Math.ceil(G.integ);
    const left = G.endless ? G.wave : (G.spawns.length - G.si + G.enemies.length);
    const tm = fmtTime(G.endless ? G.time : Math.max(0, G.st.duration - G.time));
    const key = `${G.st.id}|${val}|${left}|${tm}|${G.wave}|${W}|${Hh}|${G.integMax}|${H404.lang}`;
    if (key === hudKey) return;
    hudKey = key;

    const k = 3;
    c.width = W * k;
    c.height = Hh * k;
    const g = c.getContext('2d');
    g.scale(k, k);

    const col = pct > .5 ? '#7dff7a' : pct > .25 ? '#ffb347' : '#ff5a4a';
    const u = Hh / 160;
    const label = (txt, y) => {
      g.fillStyle = 'rgba(230,238,224,.78)';
      // Etiket en az 9.5 px; uzun sözcük rayı taşarsa harf aralığı ve boyut kısılır
      let fs = Math.max(9.5, 8.5 * Math.min(1.1, u + .05));
      if ('letterSpacing' in g) g.letterSpacing = '.6px';
      g.font = `700 ${fs}px ${UIF}`;
      const tw = g.measureText(txt).width;
      if (tw > W - 3) { fs *= (W - 3) / tw; g.font = `700 ${fs}px ${UIF}`; }
      g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.fillText(txt, 2, y + 1);
      if ('letterSpacing' in g) g.letterSpacing = '0px';
    };
    const panel = (y, h) => {
      g.fillStyle = '#040605'; g.beginPath(); g.roundRect(1, y, W - 2, h, 3); g.fill();
      g.strokeStyle = '#2f5440'; g.lineWidth = 1; g.stroke();
    };

    // Bütünlük
    label(L('BÜTÜNLÜK'), 10 * u);
    panel(14 * u, 30 * u);
    gfx.drawSeg(g, String(val).padStart(3, ' '), W - 7, 19 * u, 20 * u, col, 'right');
    const n = 10, on = Math.ceil(pct * n - 1e-6), lw = (W - 2 - (n - 1) * 2) / n;
    for (let i = 0; i < n; i++) {
      const x = 1 + i * (lw + 2), y = 48 * u, c2 = i < 3 ? '#ff5a4a' : i < 5 ? '#ffb347' : '#7dff7a';
      g.fillStyle = i < on ? c2 : '#14241a';
      if (i < on) { g.shadowColor = c2; g.shadowBlur = 5; }
      g.fillRect(x, y, lw, 6 * u);
      g.shadowBlur = 0;
    }

    // Kalan (sonsuz modda Dalga)
    label(L(G.endless ? 'DALGA' : 'KALAN'), 72 * u);
    panel(76 * u, 26 * u);
    gfx.drawSeg(g, String(Math.min(9999, left)).padStart(4, ' '), W - 7, 81 * u, 16 * u, G.endless ? '#6ee2ff' : '#ffb347', 'right');

    // Kampanyada dalga (geçerli/toplam; tire bölüm numarasıyla karışıyordu), sonsuz modda geçen süre
    if (G.endless) {
      label(L('SÜRE'), 116 * u);
      panel(120 * u, 26 * u);
      gfx.drawSeg(g, tm.padStart(5, ' '), W - 7, 125 * u, 16 * u, '#ffb347', 'right');
    } else {
      label(L('DALGA'), 116 * u);
      panel(120 * u, 26 * u);
      gfx.drawSeg(g, `${Math.max(1, G.wave)}/${G.nW}`, W - 7, 125 * u, 16 * u, '#6ee2ff', 'right');
    }
  }

  // RAM göstergesi: kullanılan bellek çubuğu (savunmalar + tehditlerin yediği), eşik çizgileri,
  // seçili savunmanın ekleyeceği bellek önizlemesi ve boş yüzde. Değer değişmedikçe yeniden çizilmez.
  function drawRam(c) {
    const G = state.G;
    if (!c) return;
    const W = c.clientWidth, Hh = c.clientHeight;
    if (!W || !Hh) return;
    const cap = G.ramCap, used = Math.min(cap, G.ramUsed), eat = Math.min(used, G.ramEat);
    const add = G.build && sv.isUnlocked(G.build) ? sim.memOf(G.build) : 0;
    const free = Math.round(G.ramFree * 100), after = Math.round((1 - (used + add) / cap) * 100);
    const key = `${Math.round(used / cap * 200)}|${Math.round(eat / cap * 200)}|${add}|${free}|${W}|${Hh}|${H404.lang}`;
    if (c._k === key) return;
    c._k = key;
    const k = 3;
    c.width = W * k; c.height = Hh * k;
    const g = c.getContext('2d');
    g.scale(k, k);
    const f = G.ramFree, okAt = G.ms.okAt, col = f >= okAt ? '#7dff7a' : f > .2 ? '#ffb347' : '#ff5a4a';
    const th = Math.max(9, Math.round(Hh * .42)), fs = 9.5;
    g.font = `700 ${fs}px ${UIF}`;
    g.textBaseline = 'middle';
    if ('letterSpacing' in g) g.letterSpacing = '1px';
    g.fillStyle = 'rgba(230,238,224,.75)';
    g.textAlign = 'left';
    g.fillText('RAM', 1, th / 2 + .5);
    if ('letterSpacing' in g) g.letterSpacing = '0px';
    g.textAlign = 'right';
    g.fillStyle = col;
    g.fillText(add && after !== free ? `${L('%{p}', { p:free })} → ${L('%{p}', { p:Math.max(0, after) })}` : L('%{p} boş', { p:free }), W - 1, th / 2 + .5);
    // Çubuk: 16 hücreli bellek modülü
    const y = th + 2, bh = Hh - y - 1, n = 16, gap = 1.5, cw = (W - 2 - gap * (n - 1)) / n;
    g.fillStyle = '#040605'; g.beginPath(); g.roundRect(0, y - 1, W, bh + 2, 2); g.fill();
    const uC = used / cap * n, eC = (used - eat) / cap * n, aC = (used + add) / cap * n;
    for (let i = 0; i < n; i++) {
      const x = 1 + i * (cw + gap);
      let fill = '#14241a';
      if (i < eC - .5) fill = col;
      else if (i < uC - .5) fill = '#d86bff';
      else if (add && i < aC - .5) fill = aC > n + .01 ? 'rgba(255,90,74,.55)' : 'rgba(230,238,224,.38)';
      g.fillStyle = fill;
      g.fillRect(x, y, cw, bh);
    }
    // Eşikler: %60 ve %80 kullanım (boş %40 / %20)
    g.fillStyle = 'rgba(230,238,224,.55)';
    for (const t of [1 - okAt, .8]) g.fillRect(1 + t * (W - 2) - .5, y - 2, 1, bh + 4);
  }

  function hudTick(dt, force) {
    if (toastTimer > 0) {
      toastTimer -= dt;
      if (toastTimer <= 0) $('toast').style.display = 'none';
    }
    const G = state.G;
    hudAcc += dt;
    if ((!force && hudAcc < .1) || !G) return;
    hudAcc = 0;

    const sn = $('stageName');
    const code = stageCode(G.idx);
    const stName = G.endless ? L(G.st.name) : G.st.name;
    const snHTML = `<span class="code">${code}</span><span class="nm">${stName}</span>`;
    setHTML(sn, snHTML);
    sn.title = `${code} · ${stName} — ${G.endless ? L(G.st.sub) : G.st.sub}`;

    drawHud();
    $('bSpeed').textContent = G.speed + '×';
    $('bSpeed').classList.toggle('down', G.speed > 1);

    gfx.paintDisp($('bayt'), Math.floor(G.bayt), '#7dff7a', 5, 'b');
    if (G.mode !== 'battle') sim.ramCalc(G);
    drawRam($('ram'));
    // Panel kapalıyken harita köşesindeki küçük Bayt/RAM göstergesi
    gfx.paintDisp($('mBayt'), Math.floor(G.bayt), '#7dff7a', 5, 'b');
    drawRam($('mRam'));
    for (const [type, sl] of Object.entries(slots)) {
      const un = sv.isUnlocked(type), pr = sim.priceOf(type);
      sl.b.classList.toggle('locked', !un);
      sl.b.classList.toggle('down', G.build === type);
      sl.b.classList.toggle('full', G.bayt < pr || !sim.ramFits(G, type));
      setHTML(sl.cnt, String(pr));
    }

    ui.tutor?.tick();

    const prep = G.mode === 'prep', act = $('bAct'), scan = $('bScan');
    $('bClear').style.display = prep ? '' : 'none';
    // Başlat sağ panelde, Tam Tarama savaşta sol rayda (1× tuşunun üstünde)
    act.style.display = prep ? '' : 'none';
    scan.style.display = prep ? 'none' : '';
    if (prep) {
      setHTML(act, `${ui.ICON.play}<span>${L('Başlat')}</span>`);
      act.disabled = false;
    } else {
      setHTML(scan, `${ui.ICON.scan}<span class="lbl">${L('Tarama')}</span><span class="chg">${
        Array.from({ length:G.sys.charges }, (_, i) => `<i class="${i < G.charges ? '' : 'u'}"></i>`).join('')
      }</span>`);
      scan.disabled = G.charges <= 0 || G.mode !== 'battle';
    }
    // Hazırlığa dönünce sağ panel oyuncunun tercihine geri döner
    if (prep && lastMode !== 'prep') ui.setRailHidden?.(!!state.save.railHid);
    lastMode = G.mode;
  }
  let lastMode = '';

  // Duraklatmadan dil değişirse: ray başlıklarını ve gösterge yazılarını yenile
  H404.onLang(() => { hudKey = ''; if (state.G) { buildRail(); setInfo(); hudTick(0, true); } });

  Object.assign(H404.ui, { buildRail, setInfo, toast, hideToast, showPop, hidePop, tickPop, drawHud, hudTick });
})(window.H404);
