/* =====================================================================
 *  ARAYÜZ — YETENEK AĞACI EKRANI, CANLI ÖNİZLEME VE DEVRE İZLERİ
 * ===================================================================== */
((H404) => {
  'use strict';

  const { state, util, data, save: sv, audio, gfx, ui } = H404;
  const { TAU, $, L } = util;
  const { DEF, TREE, TREE_KEYS, TIER_GATE, STAGES, PARTS, MEM_CENTER, MEM_BRANCH, MK, gateCode } = data;
  const { Snd, buzz } = audio;
  const { circ, paintDisp, iconCanvas, nodeIcon, skillIconKey, drawBarrier, drawUnit, drawDrone } = gfx;

  let upReturn = 'menu';
  let upTab = 'scan';
  let upSel = null;
  // İki katman: 'grid' → savunma kartları, 'tree' → seçili savunmanın ağacı
  let upView = 'grid';
  let zoomFrom = null;      // yakınlaşma/uzaklaşma geçişinin başladığı kart merkezi
  // Çatal (iki yoldan biri) onayı: ilk basış kurmaz, onay ister
  let forkArm = null;
  // Sıfırla onayı: ilk basış kurar, 3 sn içinde ikinci basış sıfırlar
  let resetArm = null;
  let resetTimer = 0;
  // Telefonda (kısa ekran) ağaç iki sayfaya bölünür: kademe 1–5 ve 5–9.
  // 5. kademe iki sayfada da görünür, böylece bağlantı kopmaz.
  const PAGED = matchMedia('(max-height:430px)');
  // Döndürme / pencere boyutu telefon eşiğini geçince düzeni yeniden kur
  PAGED.addEventListener?.('change', () => {
    if ($('sUp')?.classList.contains('show') && upView === 'tree') renderUpgrades();
  });
  const PAGES = [[0, 4], [4, 8]];
  let upPage = 0;
  const pageFor = tier => (tier > 4 ? 1 : tier < 4 ? 0 : upPage);

  function tryBuy(k, tier, choice) {
    if (choice) {
      const key = `${k}|${tier}|${choice}`;
      if (!forkArm || forkArm.key !== key) {
        forkArm = { key };
        Snd.play('ui');
        buzz(10);
        renderUpgrades();
        return;
      }
    }
    forkArm = null;
    buyNode(k, tier, choice);
  }

  const treeName = k => k === 'sys' ? L('Sistem') : DEF[k].name;
  const treeColor = k => k === 'sys' ? '#d19a52' : DEF[k].color;

  // Seçili düğümün istatistik etkisini kaydı bozmadan (salt-okunur) simüle eder
  function computeDelta(k, tier, choice) {
    const curTree = sv.T(k);
    const snap = { ...curTree };
    const budget = () => H404.sim.startBudget(sv.curStage());
    let b0 = null, b1 = null;
    const fk = sv.forkKey(tier);
    let before = [], after = [], isNext = false;
    try {
      if (snap.l === tier) {
        isNext = true;
        before = sv.statList(k); b0 = budget();
        curTree.l = tier + 1;
        if (fk) curTree[fk] = choice;
        after = sv.statList(k); b1 = budget();
      } else if (snap.l < tier) {
        // Gelecek kademe önizlemesi: o kademeden hemen önceki hâl → sonrası
        curTree.l = tier;
        for (const f of ['f1', 'f2', 'f3', 'f4']) if (!curTree[f]) curTree[f] = 'a';
        before = sv.statList(k); b0 = budget();
        curTree.l = tier + 1;
        if (fk) curTree[fk] = choice;
        after = sv.statList(k); b1 = budget();
      } else {
        return { diffs:[], isNext:false, before:[], after:[] };
      }
    } finally {
      state.save.tree[k] = snap;
    }
    const diffs = [];
    for (let i = 0; i < Math.min(before.length, after.length); i++) {
      if (before[i].txt !== after[i].txt) {
        diffs.push({
          l: before[i].l,
          from: before[i].txt,
          to: after[i].txt,
          up: after[i].f >= before[i].f,
        });
      }
    }
    // '+Bayt ve RAM' yükseltmelerinin gerçek karşılığı
    if (b0 && b1) {
      if (b0.bayt !== b1.bayt) diffs.push({ l:L('Başlangıç Baytı'), from:b0.bayt, to:b1.bayt, up:b1.bayt > b0.bayt });
      if (b0.ram !== b1.ram) diffs.push({ l:'RAM', from:util.num(b0.ram), to:`${util.num(b1.ram)} GB`, up:b1.ram > b0.ram });
    }
    return { diffs, isNext, before, after };
  }

  let heroOpen = false;

  function closeHeroPop() {
    heroOpen = false;
    const pop = $('heroPop');
    if (pop) { pop.classList.remove('show'); pop.setAttribute('aria-hidden', 'true'); }
  }

  function openUpgrades(from) {
    upReturn = from;
    // Eski kayıtlarda önceden kusursuzlanmış parçaların Mikrokodu burada verilir
    const got = sv.claimParts();
    if (got.length && ui.toast) ui.toast(L('+{n} Mikrokod ve +{y} Yama: kusursuz parça ödülü', { n:got.length, y:got.length * MK.partYama }));
    upSel = null;
    heroOpen = false;
    upView = 'grid';
    zoomFrom = null;
    ui.show('sUp');
    renderUpgrades();
  }

  // Izgaradaki karttan ağaca yakınlaş
  function enterTree(k, fromEl) {
    upTab = k;
    upSel = null;
    forkArm = null;
    upView = 'tree';
    upPage = pageFor(sv.defaultSel(k).tier);
    zoomFrom = fromEl ? cardCenter(fromEl) : null;
    Snd.play('ui');
    renderUpgrades();
    playZoom('.upBody', 'upZoomIn');
  }

  // Ağaçtan ızgaraya uzaklaş
  function leaveTree() {
    upView = 'grid';
    upSel = null;
    forkArm = null;
    closeHeroPop();
    Snd.play('ui');
    renderUpgrades();
    const c = document.querySelector(`#defGrid [data-k="${upTab}"]`);
    zoomFrom = c ? cardCenter(c) : null;
    playZoom('#defGrid', 'upZoomOut');
  }

  function cardCenter(el) {
    const host = document.querySelector('#sUp .upBoard').getBoundingClientRect();
    const r = el.getBoundingClientRect();
    return [r.left + r.width / 2 - host.left, r.top + r.height / 2 - host.top];
  }

  function playZoom(sel, cls) {
    const el = document.querySelector('#sUp ' + sel);
    if (!el) return;
    if (zoomFrom) {
      const host = el.getBoundingClientRect(), board = document.querySelector('#sUp .upBoard').getBoundingClientRect();
      el.style.transformOrigin = `${zoomFrom[0] - (host.left - board.left)}px ${zoomFrom[1] - (host.top - board.top)}px`;
    } else el.style.transformOrigin = '';
    el.classList.remove('upZoomIn', 'upZoomOut');
    void el.offsetWidth;
    el.classList.add(cls);
  }

  function closeUpgrades() {
    if (upView === 'tree') { leaveTree(); return; }
    memSel = null;
    forkArm = null;
    closeHeroPop();
    Snd.play('ui');
    if (upReturn === 'result') { ui.show('sResult'); ui.loseKeys?.(); }
    else if (upReturn === 'prep') H404.sim.refreshPrep();
    else if (upReturn === 'home') ui.openHome();
    else ui.openMenu();
  }

  function buyNode(k, tier, choice) {
    const t = sv.T(k);
    if (t.l !== tier || !sv.isUnlocked(k) || !sv.tierOpen(tier)) return;
    const c = sv.nodeCost(k, tier);
    if (state.save.pts < c) { Snd.play('deny'); return; }
    state.save.pts -= c;
    t.l++;
    const fk = sv.forkKey(tier);
    if (fk) t[fk] = choice;
    sv.store();
    Snd.play('place');
    buzz(15);
    upSel = sv.defaultSel(k);
    renderUpgrades();
  }

  function resetTree(k) {
    const r = sv.spentOn(k);
    if (!r) return;
    state.save.pts += r;
    state.save.tree[k] = { l:0, f1:null, f2:null, f3:null, f4:null };
    forkArm = null;
    sv.store();
    Snd.play('ui');
    upSel = sv.defaultSel(k);
    renderUpgrades();
  }

  // İlk yükseltme rehberi: hiç yükseltme almamış ve Yaması yeten oyuncuya sırayla
  // savunma kartını, ilk düğümü ve Yükselt tuşunu halkayla gösterir. Alınca bir daha çıkmaz.
  const guide = () => Object.values(state.save.tree).every(t => !t.l) && sv.canAffordNext('scan');
  function renderUpgrades() {
    renderUpgradesCore();
    document.querySelectorAll('#sUp .gd').forEach(el => el.classList.remove('gd'));
    if (!guide()) return;
    const sel = upView === 'grid' ? '.defCard[data-k=scan]' : upView === 'tree' ? (upSel ? '#bBuy:not(:disabled)' : '.nd.next.can') : null;
    const el = sel && document.querySelector('#sUp ' + sel);
    if (el) el.classList.add('gd');
  }
  function renderUpgradesCore() {
    paintDisp($('uPts'), state.save.pts, '#ffb347', 4, 'y');
    if ($('uMk')) paintDisp($('uMk'), sv.memSave().mk, '#c79bff', 2);
    const mkIc = $('mkBox')?.querySelector('.mkIc');
    if (mkIc && !mkIc.firstChild) mkIc.append(nodeIcon('mem_mk', 22));

    const sUp = $('sUp');
    sUp.classList.toggle('gridMode', upView === 'grid');
    sUp.classList.toggle('memMode', upView === 'mem');
    $('bUpBack').innerHTML = `${ui.ICON.back}<span>${upView === 'tree' ? L('Savunmalar') : L('Geri')}</span>`;
    if (upView === 'grid') { renderDefGrid(); return; }
    if (upView === 'mem') { renderMem(); return; }

    // Başlık: ağaç adı + önceki/sonraki savunmaya hızlı geçiş
    const ti = TREE_KEYS.indexOf(upTab);
    const tabs = $('tabs');
    tabs.innerHTML = `<button type="button" class="key dark sm upStep" id="bUpPrev" title="${L('Önceki')}">‹</button>
      <span class="upCrumb"><span class="silk">${L('Yetenek ağacı')}</span><b>${ti + 1}/${TREE_KEYS.length}</b></span>
      <button type="button" class="key dark sm upStep" id="bUpNext" title="${L('Sonraki')}">›</button>`;
    const stepTree = d => {
      upTab = TREE_KEYS[(ti + d + TREE_KEYS.length) % TREE_KEYS.length];
      upSel = null; forkArm = null; closeHeroPop();
      upPage = pageFor(sv.defaultSel(upTab).tier);
      Snd.play('ui');
      renderUpgrades();
    };
    $('bUpPrev').onclick = () => stepTree(-1);
    $('bUpNext').onclick = () => stepTree(1);

    const k = upTab, tr = TREE[k], col = treeColor(k);
    const hero = $('hero'), colsEl = $('treeCols'), grid = $('treeGrid'), card = $('card');
    const un = sv.isUnlocked(k);
    const curLvl = sv.T(k).l, maxLvl = tr.nodes.length;

    if (upSel && upSel.k !== k) upSel = null;
    // Detay kartı yalnızca bir düğüm seçiliyken açılır; yoksa ağaç tam genişlik kullanır
    sUp.classList.toggle('noSel', un && !upSel);
    // Telefonda sayfalama yalnızca detay kartı açıkken gerekir; kart kapalıyken 9 kademe tek ekrana sığar
    const paged = PAGED.matches && un && !!upSel;
    const [pA, pB] = paged ? PAGES[upPage] : [0, tr.nodes.length - 1];
    const inPage = tier => tier >= pA && tier <= pB;
    $('upMain').classList.toggle('paged', paged);
    $('upMain').classList.toggle('p1', paged && upPage === 1);
    const preview = un && upSel ? computeDelta(k, upSel.tier, upSel.choice) : { diffs:[], isNext:false, before:[], after:[] };

    // Kompakt kahraman başlığı (tıklayınca tam açıklama + LED istatistik pop-up'ı açılır)
    const sub = k === 'sys' ? L('Çekirdek · Tam Tarama · hız aşırtma') : `${DEF[k].job} · ${DEF[k].desc}`;
    const role = k === 'sys' ? L('Çekirdek · Tam Tarama · hız aşırtma') : DEF[k].job;
    const refund = sv.spentOn(k);
    const stats = un ? sv.statList(k) : [];
    const barsHTML = stats.map((x, idx) => {
      const n = 10, f = Math.round(Math.max(.05, Math.min(1, x.f)) * n);
      const pf = preview.isNext && preview.after[idx]
        ? Math.round(Math.max(.05, Math.min(1, preview.after[idx].f)) * n)
        : f;
      const pTxt = preview.isNext && preview.after[idx] && preview.after[idx].txt !== x.txt ? preview.after[idx].txt : null;
      let segs = '';
      for (let i = 0; i < n; i++) {
        if (i < Math.min(f, pf)) segs += '<i class="f"></i>';
        else if (i >= f && i < pf) segs += '<i class="add"></i>';
        else if (i >= pf && i < f) segs += '<i class="sub"></i>';
        else segs += '<i></i>';
      }
      return `<div class="bar"><span class="silk">${x.l}</span><span class="tr" style="--hc:${col}">${segs}</span><span class="v">${pTxt ? `<em class="pv">${pTxt}</em>` : x.txt}</span></div>`;
    }).join('');

    hero.className = 'heroBar' + (heroOpen ? ' open' : '');
    hero.innerHTML = `<canvas id="heroCv"></canvas>
      <div class="hInfo">
        <div class="hTitleRow">
          <h2>${treeName(k)}</h2>
          ${un ? `<span class="lvlBadge">${curLvl}/${maxLvl}</span>` : ''}
          <span class="hHint">${L('Bilgi')} ▾</span>
        </div>
        <span class="silk hRole">${role}</span>
      </div>
      ${un ? (resetArm === k && refund
        ? `<button class="key red sm armed" id="bRespec">${ui.ICON.reset}<span>${L('Emin misin? +{r} iade', { r:refund })}</span></button>`
        : `<button class="key dark sm" id="bRespec" ${refund ? '' : 'disabled'}>${ui.ICON.reset}<span>${L('Sıfırla')}${refund ? ` +${refund}` : ''}</span></button>`) : ''}`;

    hero.onclick = ev => {
      if (ev.target.closest('#bRespec')) return;
      heroOpen = !heroOpen;
      Snd.play('ui');
      renderUpgrades();
    };
    if (un) $('bRespec').onclick = ev => {
      ev.stopPropagation();
      clearTimeout(resetTimer);
      if (resetArm !== k) {
        resetArm = k;
        Snd.play('ui');
        buzz(10);
        resetTimer = setTimeout(() => { if (resetArm) { resetArm = null; if ($('sUp').classList.contains('show')) renderUpgrades(); } }, 3000);
        renderUpgrades();
        return;
      }
      resetArm = null;
      resetTree(k);
    };
    if (resetArm && resetArm !== k) resetArm = null;

    // Tıklanınca açılan detaylı kahraman pop-up'ı
    const pop = $('heroPop');
    if (pop) {
      pop.classList.toggle('show', heroOpen);
      pop.setAttribute('aria-hidden', heroOpen ? 'false' : 'true');
      if (heroOpen) {
        pop.innerHTML = `<div class="heroPopCard" role="dialog" aria-label="${treeName(k)}">
          <div class="hpHead">
            <canvas id="heroPopCv"></canvas>
            <div class="hpMeta">
              <div class="hTitleRow"><h2>${treeName(k)}</h2>${un ? `<span class="lvlBadge">${curLvl}/${maxLvl}</span>` : ''}</div>
              <div class="hpDesc">${sub}</div>
            </div>
            <button type="button" class="key dark sm hpClose" id="bHeroClose" title="${L('Kapat')}">×</button>
          </div>
          ${stats.length ? `<div class="bars">${barsHTML}</div>` : ''}
        </div>`;
        pop.onclick = ev => { if (ev.target === pop) { Snd.play('ui'); closeHeroPop(); hero.classList.remove('open'); } };
        $('bHeroClose').onclick = () => { Snd.play('ui'); closeHeroPop(); hero.classList.remove('open'); };
      } else {
        pop.innerHTML = '';
      }
    }

    const paintHeroCv = cvEl => paintUnitCv(cvEl, k, un);
    const hc = $('heroCv');
    state.heroDraw = () => {
      paintHeroCv(hc);
      if (heroOpen) paintHeroCv($('heroPopCv'));
    };
    state.heroDraw();

    grid.innerHTML = '';
    if (!un) {
      colsEl.innerHTML = '';
      const st = STAGES.find(s => s.id === DEF[k].unlock), code = `${st.name} ${gateCode(st.id)}`;
      grid.innerHTML = `<div class="lockMsg">${ui.ICON.lock}<div>${L('<b style="color:var(--text)">{c}</b> bölümünü geçince açılır.', { c:code })}</div></div>`;
      $('treeSvg').innerHTML = '';
      card.innerHTML = `<span class="silk">${L('Kilitli')}</span><div class="eff">${L('Bu savunmanın dalı, {c} bölümünü temizleyince açılır.', { c:code })}</div>`;
      return;
    }

    // 9 sütun başlığı: Kademe / Seçim I-IV ve bölüm kilidi göstergesi
    colsEl.innerHTML = tr.nodes.map((node, tier) => {
      if (!inPage(tier)) return '';
      const isFork = Array.isArray(node);
      const gated = !sv.tierOpen(tier);
      const done = curLvl > tier;
      const active = curLvl === tier && !gated;
      const lbl = isFork ? `${L('SEÇİM')} ${['I', 'II', 'III', 'IV'][(tier - 1) / 2]}` : `${L('KADEME')} ${tier + 1}`;
      return `<div class="tCol${isFork ? ' fork' : ''}${done ? ' done' : active ? ' act' : ''}${gated ? ' gated' : ''}">
        <span>${lbl}</span>
        ${gated ? `<small>${ui.ICON.lock}${gateCode(TIER_GATE[tier])}</small>` : ''}
      </div>`;
    }).join('');

    // Ağaç düğümleri: çok renkli simge + okunur kısa ad + maliyet/durum
    tr.nodes.forEach((node, tier) => {
      if (!inPage(tier)) return;
      const opts = Array.isArray(node) ? node : [node];
      opts.forEach((o, oi) => {
        const choice = Array.isArray(node) ? (oi ? 'b' : 'a') : null;
        const st = sv.nodeState(k, tier, choice), cost = sv.nodeCost(k, tier);
        const sel = !!upSel && upSel.tier === tier && upSel.choice === choice;

        const cell = document.createElement('div');
        cell.className = 'ncell' + (choice ? '' : ' single') + (st.gated ? ' gatedCol' : '');
        cell.style.gridColumn = tier - pA + 1;
        if (choice) cell.style.gridRow = oi + 1;

        const b = document.createElement('button');
        b.className = `nd ${choice ? 'fork' : 'round'} ${st.owned ? 'own' : st.excl ? 'excl' : st.next ? 'next' + (st.can ? ' can' : '') : 'lock'}${st.gated ? ' gated' : ''}${sel ? ' sel' : ''}`;
        b.dataset.tier = tier;
        b.dataset.own = st.owned ? 1 : 0;
        b.dataset.fork = choice || '';
        b.dataset.excl = st.excl ? 1 : 0;
        b.dataset.next = st.next && !st.gated ? 1 : 0;
        b.title = `${o.name} — ${o.eff}`;

        const inner = document.createElement('span');
        inner.className = 'ndIn';
        inner.append(nodeIcon(skillIconKey(k, tier, choice, o.ic), 32));
        b.append(inner);

        if (/Bayt ve RAM|Bytes and RAM/.test(o.eff)) {
          b.insertAdjacentHTML('beforeend', `<span class="plus">${L('+BAYT')}</span>`);
        }
        b.onclick = () => {
          if (sel && st.next && st.can) { tryBuy(k, tier, choice); return; }
          upSel = { k, tier, choice };
          upPage = tier > 4 ? 1 : tier < 4 ? 0 : upPage;
          forkArm = null;
          Snd.play('ui');
          renderUpgrades();
        };
        cell.append(b);

        // Kısa düğüm adı (tıklamadan okunabilir)
        const nm = document.createElement('span');
        const isNext = st.next && !st.gated;
        nm.className = 'nname' + (st.owned ? ' own' : sel ? ' sel' : st.excl ? ' dim excl' : st.gated ? ' dim' : isNext ? ' next' : '');
        nm.textContent = (isNext && !sel ? '▸ ' : '') + o.name;
        if (st.excl) cell.classList.add('exclCell');
        cell.append(nm);

        // Durum / puan rozeti (telefonda düğümün alt kenarına oturur: satır yüksekliği taşmaz)
        (PAGED.matches ? b : cell).insertAdjacentHTML('beforeend',
          st.owned ? `<span class="ncost own">${ui.ICON.check}</span>`
          : st.excl ? `<span class="ncost dim">${L('kapalı')}</span>`
          : st.gated ? `<span class="ncost dim">${ui.ICON.lock}${gateCode(TIER_GATE[tier])}</span>`
          : `<span class="ncost ${cost > state.save.pts ? 'short' : st.next ? '' : 'dim'}"><i class="led${st.can ? ' on' : ''}" style="--c:#ffb347"></i>${cost}</span>`);
        grid.append(cell);
      });
    });

    // Sayfa değiştirme tuşu (yalnızca telefonda)
    if (paged) {
      const [nA, nB] = PAGES[1 - upPage];
      const pg = document.createElement('button');
      pg.className = 'pager';
      pg.innerHTML = upPage ? `<b>‹</b><span>${nA + 1}–${nB + 1}</span>` : `<span>${nA + 1}–${nB + 1}</span><b>›</b>`;
      pg.title = L('Kademe {a}–{b}', { a:nA + 1, b:nB + 1 });
      pg.onclick = () => flipPage(1 - upPage);
      grid.append(pg);
    }

    // Sağ detay kartı: çok renkli büyük simge + etki + canlı Önce→Sonra farkları + çatal karşılaştırması
    if (!upSel) {
      card.innerHTML = '';
      requestAnimationFrame(drawTreeLines);
      return;
    }
    const { tier, choice } = upSel;
    const o = sv.nodeOf(k, tier, choice), st = sv.nodeState(k, tier, choice), cost = sv.nodeCost(k, tier);
    const tag = choice ? L('Seçim {n} · iki yoldan biri', { n:['I', 'II', 'III', 'IV'][(tier - 1) / 2] }) : L('Kademe {n}', { n:tier + 1 });

    let deltaHTML = '';
    if (!st.owned && preview.diffs.length) {
      deltaHTML = `<div class="deltas">
        <span class="silk">${preview.isNext ? L('Yükseltince değişim') : L('Tahmini değişim')}</span>
        ${preview.diffs.map(d => `<div class="drow ${d.up ? 'up' : 'down'}"><span>${d.l}</span><b>${d.from} → ${d.to}</b></div>`).join('')}
      </div>`;
    } else if (!st.owned && choice) {
      deltaHTML = `<div class="specTag">${L('Özel davranış yükseltmesi')}</div>`;
    }

    // Çatal seçiliyse alternatif yolu tek tıkla karşılaştırma şeridi
    let altHTML = '';
    if (choice) {
      const otherChoice = choice === 'a' ? 'b' : 'a';
      const otherNode = sv.nodeOf(k, tier, otherChoice);
      altHTML = `<button type="button" class="altBox" id="bAltFork">
        <span class="silk">${L('Diğer seçenek ⇄')}</span>
        <b>${otherNode.name}</b>
        <small>${otherNode.eff}</small>
      </button>`;
    }

    let action;
    if (st.owned) {
      action = `<div class="state ok">${ui.ICON.check} ${L('Alındı')}</div>`;
    } else if (st.excl) {
      action = `<div class="state">${L('Diğer yol seçildi. Yukarıdan sıfırlayıp değiştirebilirsin.')}</div>`;
    } else if (st.next && st.can && choice && forkArm && forkArm.key === `${k}|${tier}|${choice}`) {
      const other = sv.nodeOf(k, tier, choice === 'a' ? 'b' : 'a');
      action = `<div class="forkWarn">${L('Bu seçim <b>{n}</b> yolunu kapatır. Değiştirmek için ağacı sıfırlaman gerekir.', { n:other.name })}</div>` +
        `<button class="key red" id="bBuy">${ui.ICON.check}<span>${L('Onayla · {c} Yama', { c:cost })}</span></button>` +
        `<button class="linkbtn" id="bBuyCancel">${L('Vazgeç')}</button>`;
    } else if (st.next) {
      action = `<button class="key amber" id="bBuy" ${st.can ? '' : 'disabled'}>${L(choice ? 'Bu yolu seç · {c} Yama' : 'Yükselt · {c} Yama', { c:cost })}</button>` +
        (st.can ? '' : `<div class="state">${L('{c} Yama eksik', { c:cost - state.save.pts })}</div>`);
    } else if (st.gated) {
      const gateSt = STAGES.find(x => x.id === TIER_GATE[tier]);
      action = `<div class="state">${ui.ICON.lock} ${L('{n} {g} geçilince açılır · {c} Yama', { n:gateSt.name, g:gateCode(gateSt.id), c:cost })}</div>`;
    } else {
      action = `<div class="state">${ui.ICON.lock} ${L('Önce bir önceki yükseltme · {c} Yama', { c:cost })}</div>`;
    }

    card.innerHTML = `<button type="button" class="cardX" id="bCardX" title="${L('Kapat')}">×</button><div class="ch"></div><div class="eff">${o.eff}</div>${deltaHTML}${altHTML}<div class="cAct">${action}</div>`;
    card.querySelector('.ch').append(nodeIcon(skillIconKey(k, tier, choice, o.ic), 48));
    card.querySelector('.ch').insertAdjacentHTML('beforeend', `<div><span class="silk">${tag}</span><h3>${o.name}</h3></div>`);

    if (choice) {
      $('bAltFork').onclick = () => {
        upSel = { k, tier, choice: choice === 'a' ? 'b' : 'a' };
        forkArm = null;
        Snd.play('ui');
        renderUpgrades();
      };
    }
    $('bCardX').onclick = () => { upSel = null; forkArm = null; Snd.play('ui'); renderUpgrades(); };
    if (st.next && st.can) $('bBuy').onclick = () => tryBuy(k, tier, choice);
    if ($('bBuyCancel')) $('bBuyCancel').onclick = () => { forkArm = null; Snd.play('ui'); renderUpgrades(); };
    requestAnimationFrame(drawTreeLines);
  }

  // Savunma kartının canlı birimi (kahraman bandı ve ızgara kartları ortak)
  function paintUnitCv(cvEl, k, un) {
    if (!cvEl) return;
    const hs = cvEl.clientWidth || 42;
    if (!hs) return;
    if (cvEl.width !== hs * 3) cvEl.width = cvEl.height = hs * 3;
    const clock = state.clock, col = treeColor(k);
    const g = cvEl.getContext('2d');
    g.setTransform(3, 0, 0, 3, 0, 0);
    g.clearRect(0, 0, hs, hs);
    const cx = hs / 2, cy = hs / 2;
    g.fillStyle = '#06100a'; circ(g, cx, cy, hs * .47); g.fill();
    g.strokeStyle = un ? '#c9a35a' : '#4b5249'; g.lineWidth = 1.5; circ(g, cx, cy, hs * .47); g.stroke();
    if (!un) g.globalAlpha = .25;
    const cyc = (clock * .8) % 1.6, kick = cyc < .2 ? 1 - cyc / .2 : 0;
    const st = k === 'sys' ? sv.sysStats() : sv.dstats(k);
    if (k === 'wall') {
      g.save(); g.translate(cx, cy); g.scale(hs / 60, hs / 60); g.rotate(-.5);
      drawBarrier(g, 34, clock, kick > .5, false, st);
      g.restore();
    } else {
      drawUnit(g, k, cx, cy, hs * .3, { t:clock, ang:-0.7 + Math.sin(clock * .7) * .8, kick, s:st });
    }
    if (k === 'hunt' && un) {
      const n = st.agents;
      for (let i = 0; i < n; i++) {
        const a = clock * 1.3 + i * TAU / n;
        drawDrone(g, cx + Math.cos(a) * hs * .38, cy + Math.sin(a) * hs * .38, a + Math.PI / 2, col, .75, false, st);
      }
    }
    g.globalAlpha = 1;
  }

  // ------------------ birinci katman: savunma kartları ızgarası ------------------
  function renderDefGrid() {
    closeHeroPop();
    const tabs = $('tabs');
    const ready = TREE_KEYS.filter(k => sv.canAffordNext(k)).length;
    tabs.innerHTML = segHTML('grid') + `<span class="upCrumb">
      <span class="silk">${ready ? guide() ? L('Işıklı savunmaya dokun ve ilk yükseltmeni al') : L('{n} savunma yükseltilebilir', { n:ready }) : L('Bir savunmaya dokun · ağacına yakınlaş')}</span></span>`;
    bindSeg();
    const box = $('defGrid');
    box.innerHTML = '';
    const cvs = [];
    for (const k of TREE_KEYS) {
      const un = sv.isUnlocked(k), lvl = sv.T(k).l, max = TREE[k].nodes.length;
      const can = sv.canAffordNext(k), full = lvl >= max;
      const b = document.createElement('button');
      b.type = 'button';
      b.dataset.k = k;
      b.className = 'defCard' + (un ? '' : ' locked') + (can ? ' can' : '') + (full ? ' full' : '') + (k === upTab ? ' last' : '');
      b.style.setProperty('--dc', treeColor(k));
      let status;
      if (!un) {
        const st = STAGES.find(x => x.id === DEF[k].unlock);
        status = `<span class="dcSt lock">${ui.ICON.lock}${gateCode(st.id)}</span>`;
      } else if (full) status = `<span class="dcSt ok">${ui.ICON.check}${L('TAMAM')}</span>`;
      else if (can) status = `<span class="dcSt can"><i class="led on blink" style="--c:#ffb347"></i>${L('YÜKSELT')}</span>`;
      else status = `<span class="dcSt">${lvl ? L('{l}/{m} yükseltme', { l:lvl, m:max }) : L('Başlanmadı')}</span>`;
      b.innerHTML = `<canvas class="dcCv"></canvas>
        <span class="dcName">${treeName(k)}</span>
        <span class="silk dcJob">${k === 'sys' ? L('Çekirdek') : DEF[k].job}</span>
        <span class="dcProg"><i style="width:${Math.round(lvl / max * 100)}%"></i></span>
        ${status}`;
      b.onclick = () => {
        Snd.init();
        if (!un) {
          Snd.play('deny'); buzz(10);
          const st = STAGES.find(x => x.id === DEF[k].unlock);
          if (ui.toast) ui.toast(L('{n} · {c} bölümünü geçince açılır.', { n:treeName(k), c:`${st.name} ${gateCode(st.id)}` }));
          return;
        }
        enterTree(k, b);
      };
      box.append(b);
      cvs.push([b.querySelector('canvas'), k, un]);
    }
    state.heroDraw = () => { for (const [c, k, un] of cvs) paintUnitCv(c, k, un); };
    state.heroDraw();
  }

  // ------------------ ikinci sayfa: bellek ağacı ------------------
  let memSel = null;
  // Sayfa seçici: Savunmalar | Bellek (bellekte kurulabilir düğüm varsa nokta yanar)
  function segHTML(cur) {
    const dot = sv.memCanAny() ? '<i class="led on" style="--c:#c79bff"></i>' : '';
    return `<div class="upSeg" role="tablist">
      <button type="button" role="tab" class="${cur === 'grid' ? 'on' : ''}" data-p="grid">${L('Savunmalar')}</button>
      <button type="button" role="tab" class="${cur === 'mem' ? 'on' : ''}" data-p="mem">${L('Bellek')}${dot}</button>
    </div>`;
  }
  function bindSeg() {
    $('tabs').querySelectorAll('.upSeg button').forEach(b => {
      b.onclick = () => {
        const p = b.dataset.p;
        if (p === upView) return;
        Snd.init(); Snd.play('ui');
        upView = p; memSel = null;
        renderUpgrades();
        const el = document.querySelector(p === 'mem' ? '#memView' : '#defGrid');
        if (el) { el.classList.remove('pgIn'); void el.offsetWidth; el.classList.add('pgIn'); }
      };
    });
  }

  // Yerleşim (% koordinat): orta çip (50,50); dallar çapraz çıkar, üst ve alt sırada dışa doğru uzar
  // 0 sol üst · 1 sağ üst · 2 sağ alt · 3 sol alt
  function memPos(bi, k) {
    if (bi < 0) return [50, 50];
    const sx = bi === 0 || bi === 3 ? -1 : 1, y = bi < 2 ? 23 : 77;
    return [50 + sx * 14 * k, y];
  }
  function memInfo(id) {
    if (id === MEM_CENTER.id) return { n:MEM_CENTER, b:null, bi:-1, k:0 };
    for (let bi = 0; bi < MEM_BRANCH.length; bi++) {
      const k = MEM_BRANCH[bi].nodes.findIndex(n => n.id === id);
      if (k >= 0) return { n:MEM_BRANCH[bi].nodes[k], b:MEM_BRANCH[bi], bi, k:k + 1 };
    }
    return null;
  }

  function renderMem() {
    closeHeroPop();
    state.heroDraw = null;
    const s = sv.memSave();
    const tabs = $('tabs');
    tabs.innerHTML = segHTML('mem') + `<span class="upCrumb"><span class="silk">${L('Yama ve Mikrokod ile kurulur')}</span></span>`;
    bindSeg();

    // Düğümler ve bağlantılar
    const all = [{ id:MEM_CENTER.id, bi:-1, k:0, col:'#c79bff', ic:MEM_CENTER.ic }];
    MEM_BRANCH.forEach((b, bi) => b.nodes.forEach((n, i) => all.push({ id:n.id, bi, k:i + 1, col:b.color, ic:b.ic })));
    let lines = '';
    let html = '';
    for (const a of all) {
      const { n } = memInfo(a.id), st = sv.memState(a.id), [x, y] = memPos(a.bi, a.k);
      const p = sv.memParent(a.id);
      if (p) {
        const pi = all.find(q => q.id === p), [px, py] = memPos(pi.bi, pi.k);
        const cls = st.owned ? 'on' : st.open ? 'open' : 'off';
        lines += `<path class="${cls}" style="--mc:${a.col}" d="M${px} ${py}L${x} ${y}"/>`;
      }
      const cls = ['mnd', a.k === 0 ? 'ctr' : '', st.owned ? 'own' : st.can ? 'can' : st.open ? 'open' : 'lock', memSel === a.id ? 'sel' : ''].join(' ');
      const cost = st.owned ? ui.ICON.check : `${n.y}<span class="mkI">${ui.ICON.mk}${n.mk}</span>`;
      html += `<button type="button" class="${cls}" data-id="${a.id}" style="left:${x}%;top:${y}%;--mc:${a.col}">
        <span class="mic"></span><span class="mnm">${L(n.name)}</span><span class="mco">${cost}</span></button>`;
    }
    // Dal adları: sıranın dış tarafında, ortadaki düğümün hizasında
    MEM_BRANCH.forEach((b, bi) => {
      const [x, y] = memPos(bi, 2);
      html += `<span class="mbr" style="left:${x}%;top:${y + (bi < 2 ? -17 : 17)}%;--mc:${b.color}">${L(b.name)}</span>`;
    });
    $('memSvg').innerHTML = lines;
    const box = $('memNodes');
    box.innerHTML = html;
    box.querySelectorAll('.mnd').forEach(b => {
      b.querySelector('.mic').append(nodeIcon('mem_' + b.dataset.id, b.classList.contains('ctr') ? 40 : 32));
      b.onclick = ev => {
        ev.stopPropagation();
        Snd.play('ui');
        memSel = memSel === b.dataset.id ? null : b.dataset.id;
        renderMem();
      };
    });
    $('memArea').onclick = () => { if (memSel) { memSel = null; Snd.play('ui'); renderMem(); } };
    renderMemCard();
  }

  function renderMemCard() {
    const card = $('memCard'), s = sv.memSave();
    if (!memSel) {
      // Genel bakış: Mikrokod nasıl kazanılır + parça ilerlemesi
      const parts = [...new Set(STAGES.map(x => x.part))];
      const chips = parts.map(p => {
        const sts = sv.partStages(p), per = sts.filter(x => (state.save.best[x.id] || 0) >= 100).length;
        const nm = (PARTS.find(x => x.id === p) || {}).name || p;
        return `<span class="mkPart${s.mkPart[p] ? ' got' : ''}" title="${nm}"><b>${nm}</b><i>${s.mkPart[p] ? ui.ICON.check : `${per}/${sts.length}`}</i></span>`;
      }).join('');
      const bench = !sv.benchOpen() ? L('Stres testi açılınca') : sv.benchMkReady() ? L('bugün hazır') : L('bugün alındı');
      card.innerHTML = `<div class="ch"><span class="mic big" style="--mc:#c79bff"></span><div><span class="silk">${L('Nadir yükseltme çipi')}</span><h3>${L('Mikrokod')} · ${s.mk}</h3></div></div>
        <div class="eff">${L('Bellek ağacını kurmak için Yamanın yanında gerekir.')}</div>
        <div class="mkWays">
          <div>${ui.ICON.check}<span>${L('Bir parçanın 3 bölümünü kusursuz bitir: <b>+1 Mikrokod, +{y} Yama</b>', { y:MK.partYama })}</span></div>
          <div>${ui.ICON.check}<span>${L('Stres testinde {w}. dalgaya ulaş: <b>günde +1</b> ({s})', { w:MK.benchWave, s:bench })}</span></div>
        </div>
        ${adHTML()}
        <div class="mkParts">${chips}</div>`;
      bindAd();
      card.querySelector('.mic.big').append(nodeIcon('mem_mk', 32));
      return;
    }
    const { n, b } = memInfo(memSel), st = sv.memState(memSel), col = b ? b.color : '#c79bff';
    const pid = sv.memParent(memSel), pn = pid ? memInfo(pid).n : null;
    let action;
    if (st.owned) action = `<div class="state ok">${ui.ICON.check} ${L('Alındı')}</div>`;
    else if (!st.open) action = `<div class="state">${ui.ICON.lock} ${L('Önce: {n}', { n:L(pn.name) })}</div>`;
    else {
      action = `<button class="key amber" id="bMemBuy" ${st.can ? '' : 'disabled'}>${L('Yükselt · {y} Yama + {m} Mikrokod', { y:n.y, m:n.mk })}</button>`;
      if (!st.can) {
        const miss = [st.needY ? L('{c} Yama', { c:st.needY }) : '', st.needMk ? L('{m} Mikrokod', { m:st.needMk }) : ''].filter(Boolean).join(' + ');
        action += `<div class="state">${L('{x} eksik', { x:miss })}</div>`;
        if (st.needMk) action += `<div class="mkHint">${L('Mikrokod: bir parçanın 3 bölümünü kusursuz bitir ya da stres testinde {w}. dalgaya ulaş (günde 1).', { w:MK.benchWave })}</div>`;
      }
    }
    card.innerHTML = `<button type="button" class="cardX" id="bMemX" title="${L('Kapat')}">×</button>
      <div class="ch"><span class="mic big" style="--mc:${col}"></span><div><span class="silk">${b ? L(b.name) : L('Merkez')}</span><h3>${L(n.name)}</h3></div></div>
      <div class="eff">${L(n.eff)}</div>
      <div class="mcost"><span>${L('Yama')} <b>${n.y}</b> <small>${L('sende {n}', { n:state.save.pts })}</small></span><span>${L('Mikrokod')} <b>${n.mk}</b> <small>${L('sende {n}', { n:s.mk })}</small></span></div>
      <div class="cAct">${action}</div>`;
    card.querySelector('.mic.big').append(nodeIcon('mem_' + memSel, 32));
    $('bMemX').onclick = () => { memSel = null; Snd.play('ui'); renderMem(); };
    if (st.can) $('bMemBuy').onclick = () => {
      if (!sv.memBuy(memSel)) { Snd.play('deny'); return; }
      Snd.play('place'); buzz(15);
      renderUpgrades();
    };
  }

  // Ödüllü reklam düğmesi: kabuk 'none' derse (web, reklamsız paket) hiç görünmez
  const adState = () => { try { return window.HataNative ? HataNative.adState() : 'none'; } catch (e) { return 'none'; } };
  let adPoll = 0;
  function adHTML() {
    // Günün ödülü alındıysa kabuğa sorulmaz: boşuna yeni reklam yüklenmez
    const done = !sv.adMkReady() && !!window.HataNative, st = done ? '' : adState();
    if (st === 'none') return '';
    return `<button type="button" class="key sm ${done ? 'dark' : 'amber'}" id="bAdMk" ${done || st !== 'ready' ? 'disabled' : ''}>${
      done ? L('Bugünkü reklam ödülü alındı') : st === 'ready' ? L('Reklam izle: +1 Mikrokod') : L('Reklam için internet gerekli')}</button>`;
  }
  function bindAd() {
    const b = $('bAdMk');
    clearTimeout(adPoll);
    if (!b) return;
    b.onclick = () => { b.disabled = true; Snd.play('ui'); HataNative.showAd(); };
    // Reklam yüklenince düğme kendiliğinden açılır
    if (sv.adMkReady() && adState() !== 'ready') adPoll = setTimeout(() => { if (upView === 'mem' && !memSel && $('sUp').classList.contains('show')) renderMem(); }, 1500);
  }
  H404.onAd = (earned, none) => {
    if (none && ui.toast) ui.toast(L('Şu an reklam yok. Biraz sonra yeniden dene.'));
    if (earned && sv.claimAd()) { Snd.play('win'); buzz(20); if (ui.toast) ui.toast(L('+1 Mikrokod: reklam ödülü')); }
    if ($('sUp').classList.contains('show')) renderUpgrades();
  };

  function flipPage(p) {
    if (p === upPage || !PAGED.matches) return;
    upPage = p;
    Snd.play('ui');
    renderUpgrades();
  }

  // Ağaç alanında yatay kaydırma ile sayfa değiştirme
  {
    let sx = null, sy = 0;
    const area = $('treeArea');
    area.addEventListener('pointerdown', ev => { sx = ev.clientX; sy = ev.clientY; });
    area.addEventListener('pointerup', ev => {
      if (sx === null) return;
      const dx = ev.clientX - sx, dy = ev.clientY - sy;
      sx = null;
      if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.5) flipPage(dx < 0 ? 1 : 0);
    });
    area.addEventListener('pointercancel', () => { sx = null; });
    // Boş alana dokununca seçim kalkar, ağaç tam genişliğe döner
    area.addEventListener('click', ev => {
      if (!upSel || ev.target.closest('.nd, .pager')) return;
      upSel = null; forkArm = null;
      Snd.play('ui');
      renderUpgrades();
    });
  }

  // Ağaç alanı boyut değiştirince (kart açılıp kapanınca, döndürme, animasyon sonu) çizgileri yeniden çiz
  let treeRO = null, treeRaf = 0;
  function watchTreeArea(area) {
    if (treeRO || typeof ResizeObserver === 'undefined') return;
    treeRO = new ResizeObserver(() => {
      cancelAnimationFrame(treeRaf);
      treeRaf = requestAnimationFrame(drawTreeLines);
    });
    treeRO.observe(area);
    const redraw = () => { cancelAnimationFrame(treeRaf); treeRaf = requestAnimationFrame(drawTreeLines); };
    document.querySelector('#sUp .upBody')?.addEventListener('animationend', redraw);
    $('card')?.addEventListener('animationend', redraw);
  }

  // Devre izi bağlantıları (yatay → 45° → yatay) + çatal sütunlarında 'VEYA' ayırıcısı
  function drawTreeLines() {
    const area = $('treeArea'), svg = $('treeSvg');
    if (!area || !svg || !$('sUp').classList.contains('show')) return;
    watchTreeArea(area);
    // Yakınlaşma/kart animasyonu sırasında ekran ölçüleri ölçeklenmiş olur: layout ölçüsüne çevir
    const ar = area.getBoundingClientRect();
    const W = area.clientWidth, H = area.clientHeight;
    if (!W || !H || !ar.width) return;
    const sx = ar.width / area.offsetWidth || 1, sy = ar.height / area.offsetHeight || 1;
    const X = v => (v - ar.left) / sx - area.clientLeft, Y = v => (v - ar.top) / sy - area.clientTop;
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.setAttribute('preserveAspectRatio', 'none');

    const cols = [];
    area.querySelectorAll('.nd').forEach(b => {
      const r = b.getBoundingClientRect();
      const cr = b.closest('.ncell').getBoundingClientRect();
      (cols[+b.dataset.tier] ||= []).push({
        cx: X(r.left + r.width / 2),
        x1: X(r.left),
        x2: X(r.right),
        y: Y(r.top + r.height / 2),
        cellTop: Y(cr.top),
        cellBot: Y(cr.bottom),
        own: b.dataset.own === '1',
        excl: b.dataset.excl === '1',
        next: b.dataset.next === '1',
      });
    });

    let base = '', on = '', dead = '', forks = '';
    for (let i = 0; i < cols.length - 1; i++) {
      for (const a of cols[i] || []) {
        for (const b of cols[i + 1] || []) {
          const x1 = a.x2 + 1, x2 = b.x1 - 1, dx = x2 - x1, dy = Math.abs(b.y - a.y);
          const h = Math.max(4, (dx - dy) / 2);
          const p = Math.abs(b.y - a.y) < 1 ? `M${x1} ${a.y}H${x2}` : `M${x1} ${a.y}H${x1 + h}L${x2 - h} ${b.y}H${x2}`;
          if (a.own && b.own) on += p;
          else if (a.excl || b.excl) dead += p;
          else base += p;
        }
      }
    }

    // Çatal sütunlarında üst hücre altı ile alt hücre üstü arasındaki boşluğa 'VEYA' rozeti
    for (const col of cols) {
      if (!col || col.length !== 2) continue;
      const top = col[0], bot = col[1];
      const cx = (top.cx + bot.cx) / 2;
      const midY = (top.cellBot + bot.cellTop) / 2;
      // Hap yüksekliği boşluğa sığar: komşu ad / rozetlerin üstüne binmez
      const ph = Math.min(15, Math.max(10, bot.cellTop - top.cellBot - 4));
      // Seçim yapıldıysa ayırıcıya gerek yok; sıradaki çatalda 'BİRİNİ SEÇ' vurgusu
      if (top.own || bot.own) continue;
      if (top.next || bot.next) {
        const roomy = bot.cellTop - top.cellBot > 22;
        const t = roomy ? L('BİRİNİ SEÇ') : L('VEYA'), w = roomy ? Math.max(56, t.length * 5.6 + 12) : 34;
        forks += `<line class="forkSep act" x1="${cx - w / 2 - 10}" y1="${midY}" x2="${cx + w / 2 + 10}" y2="${midY}"/>` +
          `<rect class="forkPill act" x="${cx - w / 2}" y="${midY - ph / 2}" width="${w}" height="${ph}" rx="3"/>` +
          `<text class="forkTxt act" x="${cx}" y="${midY + .5}" text-anchor="middle" dominant-baseline="middle">${t}</text>`;
        continue;
      }
      forks += `<line class="forkSep" x1="${cx - 24}" y1="${midY}" x2="${cx + 24}" y2="${midY}"/>` +
        `<rect class="forkPill" x="${cx - 17}" y="${midY - ph / 2}" width="34" height="${ph}" rx="3"/>` +
        `<text class="forkTxt" x="${cx}" y="${midY + .5}" text-anchor="middle" dominant-baseline="middle">${L('VEYA')}</text>`;
    }

    svg.innerHTML = `<path class="tr dead" d="${dead}"/><path class="tr" d="${base}"/><path class="tr on" d="${on}"/><path class="tr flow" d="${on}"/>${forks}`;
  }

  Object.assign(H404.ui, { openUpgrades, closeUpgrades, closeHeroPop, buyNode, resetTree, renderUpgrades, drawTreeLines });
})(window.H404);
