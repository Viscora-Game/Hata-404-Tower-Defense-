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
      b.insertAdjacentHTML('beforeend', `<span class="k">${d.key}</span><span class="lk">${ui.ICON.lock}</span>`);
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
    if (G.mode === 'prep' || (G.mode === 'battle' && G.build)) {
      if (G.build) {
        const d = DEF[G.build];
        el.innerHTML = '';
        el.append(gfx.iconCanvas(G.build, 38));
        el.insertAdjacentHTML('beforeend',
          `<div><b>${d.name}</b> · ${d.job}<div>${d.desc}</div><div class="chips">${
            sv.statList(G.build).map(x => `<span>${x.l} <b>${x.txt}</b></span>`).join('')
          }</div></div>`);
      } else {
        el.innerHTML = L('<div>Sağdan savunma seç, haritaya dokunarak yerleştir. Hazır olunca <b>Başlat</b>.</div>');
      }
    } else if (G.mode === 'battle' && G.ocHint) {
      el.innerHTML = L('<div>Bir savunmaya <b>dokun: hız aşırt</b> — {s} sn boyunca hızlanır, sonra kısa süre ısınır.</div>', { s:G.sys.ocDur });
    } else {
      el.innerHTML = '';
    }
  }

  function toast(msg) {
    const t = $('toast');
    const changed = t.textContent !== msg || t.style.display !== 'block';
    t.textContent = msg;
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
    const p = $('pop'), sp = vw.toScreen(d.x, d.y - 26);
    p.style.left = sp.x + 'px';
    p.style.top = sp.y + 'px';
    p.style.display = 'block';
    p._def = d;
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
    const key = `${G.st.id}|${val}|${left}|${tm}|${W}|${Hh}|${G.integMax}|${H404.lang}`;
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
      g.font = `600 ${8.5 * Math.min(1.1, u + .05)}px ${UIF}`;
      if ('letterSpacing' in g) g.letterSpacing = '1.5px';
      g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.fillText(txt, 2, y);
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

    // Süre
    label(L('SÜRE'), 116 * u);
    panel(120 * u, 26 * u);
    gfx.drawSeg(g, tm.padStart(5, ' '), W - 7, 125 * u, 16 * u, '#ffb347', 'right');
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

    for (const [type, sl] of Object.entries(slots)) {
      const un = sv.isUnlocked(type), max = sv.dstats(type).count, used = sim.countOf(type), rem = Math.max(0, max - used);
      sl.b.classList.toggle('locked', !un);
      sl.b.classList.toggle('down', G.build === type);
      sl.b.classList.toggle('full', rem <= 0);
      setHTML(sl.cnt, rem > 0 ? `×${rem}` : '0');
    }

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

  Object.assign(H404.ui, { buildRail, setInfo, toast, hideToast, showPop, hidePop, drawHud, hudTick });
})(window.H404);
