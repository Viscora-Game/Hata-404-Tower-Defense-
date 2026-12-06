/* =====================================================================
 *  ARAYÜZ — YETENEK AĞACI EKRANI VE DEVRE İZİ BAĞLANTILARI
 * ===================================================================== */
((H404) => {
  'use strict';

  const { state, util, data, save: sv, audio, gfx, ui } = H404;
  const { TAU, $ } = util;
  const { DEF, TREE, TREE_KEYS, TIER_GATE, STAGES, gateCode } = data;
  const { Snd, buzz } = audio;
  const { circ, paintDisp, iconCanvas, nodeIcon, drawBarrier, drawUnit, drawDrone } = gfx;

  let upReturn = 'menu';
  let upTab = 'scan';
  let upSel = null;

  const treeName = k => k === 'sys' ? 'Sistem' : DEF[k].name;
  const treeColor = k => k === 'sys' ? '#d19a52' : DEF[k].color;

  function openUpgrades(from) {
    upReturn = from;
    upSel = null;
    ui.show('sUp');
    renderUpgrades();
  }

  function closeUpgrades() {
    Snd.play('ui');
    if (upReturn === 'result') ui.show('sResult');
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
    state.save.tree[k] = { l:0, f1:null, f2:null, f3:null };
    sv.store();
    Snd.play('ui');
    upSel = sv.defaultSel(k);
    renderUpgrades();
  }

  function renderUpgrades() {
    paintDisp($('uPts'), state.save.pts, '#ffb347', 4);
    $('bUpBack').innerHTML = `${ui.ICON.back}<span>Geri</span>`;

    const tabs = $('tabs');
    tabs.innerHTML = '';
    for (const k of TREE_KEYS) {
      const b = document.createElement('button');
      b.className = 'key tab' + (k === upTab ? ' down' : '') + (sv.isUnlocked(k) ? '' : ' locked');
      b.title = treeName(k);
      b.appendChild(iconCanvas(k, 28));
      if (sv.canAffordNext(k)) b.insertAdjacentHTML('beforeend', '<span class="dot"></span>');
      b.onclick = () => { upTab = k; upSel = null; Snd.play('ui'); renderUpgrades(); };
      tabs.appendChild(b);
    }

    const k = upTab, tr = TREE[k], col = treeColor(k);
    const hero = $('hero'), grid = $('treeGrid'), card = $('card');
    const un = sv.isUnlocked(k);
    const sub = k === 'sys' ? 'Çekirdek · Tam Tarama · hız aşırtma' : `${DEF[k].job} · ${DEF[k].desc}`;
    const refund = sv.spentOn(k);

    hero.innerHTML = `<canvas id="heroCv"></canvas><div class="hInfo"><div class="hTop"><div style="min-width:0"><h2>${treeName(k)}</h2><span class="silk">${sub}</span></div>
      ${un ? `<button class="key dark sm" id="bRespec" ${refund ? '' : 'disabled'}>${ui.ICON.reset}<span>Sıfırla${refund ? ` +${refund}` : ''}</span></button>` : ''}</div>
      <div class="bars">${un ? sv.statList(k).map(x => {
        const n = 10, f = Math.round(Math.max(.05, Math.min(1, x.f)) * n);
        return `<div class="bar"><span class="silk">${x.l}</span><span class="tr" style="--hc:${col}">${'<i class="f"></i>'.repeat(f)}${'<i></i>'.repeat(n - f)}</span><span class="v">${x.txt}</span></div>`;
      }).join('') : ''}</div></div>`;

    if (un) $('bRespec').onclick = () => resetTree(k);

    const hc = $('heroCv'), hs = hc.clientWidth || 62;
    hc.width = hc.height = hs * 3;
    state.heroDraw = () => {
      const clock = state.clock;
      const g = hc.getContext('2d');
      g.setTransform(3, 0, 0, 3, 0, 0);
      g.clearRect(0, 0, hs, hs);
      const cx = hs / 2, cy = hs / 2;
      g.fillStyle = '#06100a'; circ(g, cx, cy, hs * .47); g.fill();
      g.strokeStyle = '#c9a35a'; g.lineWidth = 1.5; circ(g, cx, cy, hs * .47); g.stroke();
      if (!un) g.globalAlpha = .25;
      const cyc = (clock * .8) % 1.6, kick = cyc < .2 ? 1 - cyc / .2 : 0;
      if (k === 'wall') {
        g.save(); g.translate(cx, cy); g.scale(hs / 60, hs / 60); g.rotate(-.5);
        drawBarrier(g, 34, clock, kick > .5, false);
        g.restore();
      } else {
        drawUnit(g, k, cx, cy, hs * .3, { t:clock, ang:-0.7 + Math.sin(clock * .7) * .8, kick, s: k === 'sys' ? {} : sv.dstats(k) });
      }
      if (k === 'hunt' && un) {
        const n = sv.dstats('hunt').agents;
        for (let i = 0; i < n; i++) {
          const a = clock * 1.3 + i * TAU / n;
          drawDrone(g, cx + Math.cos(a) * hs * .38, cy + Math.sin(a) * hs * .38, a + Math.PI / 2, col, .75);
        }
      }
      g.globalAlpha = 1;
    };
    state.heroDraw();

    grid.innerHTML = '';
    if (!un) {
      const st = STAGES.find(s => s.id === DEF[k].unlock), code = `${st.name} ${gateCode(st.id)}`;
      grid.innerHTML = `<div class="lockMsg">${ui.ICON.lock}<div><b style="color:var(--text)">${code}</b> bölümünü geçince açılır.</div></div>`;
      $('treeSvg').innerHTML = '';
      card.innerHTML = `<span class="silk">Kilitli</span><div class="eff">Bu savunmanın dalı, ${code} bölümünü temizleyince açılır.</div>`;
      return;
    }

    if (!upSel || upSel.k !== k) upSel = sv.defaultSel(k);
    tr.nodes.forEach((node, tier) => {
      const opts = Array.isArray(node) ? node : [node];
      opts.forEach((o, oi) => {
        const choice = Array.isArray(node) ? (oi ? 'b' : 'a') : null;
        const st = sv.nodeState(k, tier, choice), cost = sv.nodeCost(k, tier);
        const sel = upSel.tier === tier && upSel.choice === choice;
        const cell = document.createElement('div');
        cell.className = 'ncell' + (choice ? '' : ' single');
        cell.style.gridColumn = tier + 1;
        if (choice) cell.style.gridRow = oi + 1;

        const b = document.createElement('button');
        b.className = `nd ${choice ? 'fork' : 'round'} ${st.owned ? 'own' : st.excl ? 'excl' : st.next ? 'next' + (st.can ? ' can' : '') : 'lock'}${st.gated ? ' gated' : ''}${sel ? ' sel' : ''}`;
        b.dataset.tier = tier;
        b.dataset.own = st.owned ? 1 : 0;
        b.title = o.name;
        b.append(nodeIcon(o.ic, 32, st.owned ? '#3a2408' : st.next ? '#ebe5d6' : '#76827c'));
        if (/\+1 (yerleştirme )?hak/.test(o.eff)) b.insertAdjacentHTML('beforeend', '<span class="plus">+1</span>');
        b.onclick = () => { upSel = { k, tier, choice }; Snd.play('ui'); renderUpgrades(); };
        cell.append(b);

        cell.insertAdjacentHTML('beforeend',
          st.owned ? `<span class="ncost own">${ui.ICON.check}</span>`
          : st.excl ? '<span class="ncost dim">—</span>'
          : st.gated ? `<span class="ncost dim">${ui.ICON.lock}${gateCode(TIER_GATE[tier])}</span>`
          : `<span class="ncost ${st.next ? '' : 'dim'}"><i class="led${st.can ? ' on' : ''}" style="--c:#ffb347"></i>${cost}</span>`);
        grid.append(cell);
      });
    });

    // Seçili düğüm bilgi kartı
    const { tier, choice } = upSel, o = sv.nodeOf(k, tier, choice), st = sv.nodeState(k, tier, choice), cost = sv.nodeCost(k, tier);
    const tag = choice ? `Seçim ${['I', 'II', 'III'][(tier - 1) / 2]} · iki yoldan biri` : `Kademe ${tier + 1}`;
    let action;
    if (st.owned) {
      action = `<div class="state ok">${ui.ICON.check} Kurulu</div>`;
    } else if (st.excl) {
      action = '<div class="state">Diğer yol seçildi. Dalı sıfırlayıp değiştirebilirsin.</div>';
    } else if (st.next) {
      action = `<button class="key amber" id="bBuy" ${st.can ? '' : 'disabled'}>Kur · ${cost} puan</button>` + (st.can ? '' : `<div class="state">${cost - state.save.pts} puan eksik</div>`);
    } else if (st.gated) {
      const gateSt = STAGES.find(x => x.id === TIER_GATE[tier]);
      action = `<div class="state">${ui.ICON.lock} ${gateSt.name} ${gateCode(gateSt.id)} bölümünü geçince açılır · ${cost} puan</div>`;
    } else {
      action = `<div class="state">${ui.ICON.lock} Önce önceki kademe · ${cost} puan</div>`;
    }

    card.innerHTML = `<div class="ch"></div><div class="eff">${o.eff}</div>${action}`;
    card.querySelector('.ch').append(nodeIcon(o.ic, 46, st.owned ? '#ffd796' : col));
    card.querySelector('.ch').insertAdjacentHTML('beforeend', `<div><span class="silk">${tag}</span><h3>${o.name}</h3></div>`);
    if (st.next && st.can) $('bBuy').onclick = () => buyNode(k, tier, choice);
    requestAnimationFrame(drawTreeLines);
  }

  // Devre izi bağlantıları: yatay → 45° → yatay
  function drawTreeLines() {
    const area = $('treeArea'), svg = $('treeSvg');
    if (!area || !svg || !$('sUp').classList.contains('show')) return;
    const ar = area.getBoundingClientRect();
    svg.setAttribute('viewBox', `0 0 ${ar.width} ${ar.height}`);
    const cols = [];
    area.querySelectorAll('.nd').forEach(b => {
      const r = b.getBoundingClientRect();
      (cols[+b.dataset.tier] ||= []).push({ x1:r.left - ar.left, x2:r.right - ar.left, y:r.top + r.height / 2 - ar.top, own:b.dataset.own === '1' });
    });
    let base = '', on = '';
    for (let i = 0; i < cols.length - 1; i++) {
      for (const a of cols[i] || []) {
        for (const b of cols[i + 1] || []) {
          const x1 = a.x2 + 1, x2 = b.x1 - 1, dx = x2 - x1, dy = Math.abs(b.y - a.y);
          const h = Math.max(4, (dx - dy) / 2);
          const p = Math.abs(b.y - a.y) < 1 ? `M${x1} ${a.y}H${x2}` : `M${x1} ${a.y}H${x1 + h}L${x2 - h} ${b.y}H${x2}`;
          if (a.own && b.own) on += p;
          else base += p;
        }
      }
    }
    svg.innerHTML = `<path class="tr" d="${base}"/><path class="tr on" d="${on}"/><path class="tr flow" d="${on}"/>`;
  }

  Object.assign(H404.ui, { openUpgrades, closeUpgrades, buyNode, resetTree, renderUpgrades, drawTreeLines });
})(window.H404);
