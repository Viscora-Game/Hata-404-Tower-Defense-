/* =====================================================================
 *  ARAYÜZ — SONUÇ EKRANLARI (YAZICI RAPORU VE ÇEKİRDEK HATASI TERMİNALİ)
 * ===================================================================== */
((H404) => {
  'use strict';

  const { state, util, data, save: sv } = H404;
  const { $, fmtTime, esc, L: T, up, loc } = util;
  const { ENEMY, LEAK_TIP, DEF, TREE_KEYS, STAGES, stageCode } = data;

  const lead = (a, b, n = 32) => a + ' ' + '.'.repeat(Math.max(2, n - a.length - String(b).length - 2)) + ' ' + b;

  // En çok hasar veren savunma türü ve toplam içindeki payı (yoksa null)
  function topDef(G) {
    const e = Object.entries(G.dmgBy || {}).filter(([k, v]) => v > 0 && DEF[k]);
    const tot = e.reduce((a, [, v]) => a + v, 0);
    if (!tot) return null;
    const [k, v] = e.sort((a, b) => b[1] - a[1])[0];
    return { name:DEF[k].name, p:Math.round(v / tot * 100) };
  }

  function renderWin(earned) {
    $('rUp').className = 'key dark';
    const G = state.G, pct = Math.round(G.integ / G.integMax * 100), d = new Date(), best = topDef(G);
    const lines = [
      lead(T('BÖLÜM'), `${stageCode(G.idx)} ${up(G.st.name)}`),
      lead(T('TARİH'), d.toLocaleDateString(loc())),
      '',
      lead(T('TEMİZLENEN'), G.kills.toLocaleString(loc())),
      lead(up(T('Bütünlük')), T('%{p}', { p:pct })),
      lead(T('SÜRE'), fmtTime(G.time)),
      ...(best ? [lead(T('EN ETKİLİ'), `${up(best.name)} ${T('%{p}', { p:best.p })}`)] : []),
      '-'.repeat(32),
      ...(G.perfBonus ? [lead(T('KUSURSUZ'), `+${G.perfBonus} ${T('Yama')}`)] : []),
      lead(T('KAZANILAN'), `+${earned} ${T('Yama')}`),
      ...(G.mkParts || []).flatMap(p => [
        lead(T('PARÇA ÖDÜLÜ'), `+${data.MK.partYama} ${T('Yama')}`),
        lead(T('MİKROKOD'), `+1 · ${up((data.PARTS.find(x => x.id === p) || {}).name || p)}`),
      ]),
      lead(T('TOPLAM'), `${state.save.pts} ${T('Yama')}`),
    ];
    if (G.firstClear) {
      const un = Object.values(DEF).filter(x => x.unlock === G.st.id).map(x => x.name);
      if (un.length || STAGES[G.idx + 1]) lines.push('');
      for (const n of un) lines.push(`+ ${T('SAVUNMA')}: ${n}`);
      if (STAGES[G.idx + 1]) lines.push(`+ ${T('BÖLÜM')}: ${stageCode(G.idx + 1)} ${STAGES[G.idx + 1].name}`);
    }
    if (STAGES[G.idx + 1]) H404.sim.prewarm(G.idx + 1);
    const stampCls = G.perfect ? 'stamp perf' : 'stamp';
    const stampTxt = G.perfect ? T('KUSURSUZ') : T('TEMİZ');
    $('resBody').innerHTML = `<div class="paper"><div class="ph">HATA 404 · TOWER DEFENSE<br>${T('TARAMA RAPORU')} · #${String(G.idx + 1).padStart(4, '0')}</div><pre>${esc(lines.join('\n'))}</pre><div class="${stampCls}">${stampTxt}</div></div>`;
  }

  // Yenilgide öne çıkan tuş: harcanacak Yama varsa Yetenek ağacı, yoksa Yeniden dene
  function loseKeys() {
    const G = state.G;
    if (!G || G.endless || G.mode !== 'end' || G.integ > 0) return;
    const up = TREE_KEYS.some(sv.canAffordNext);
    $('rUp').className = 'key ' + (up ? 'amber' : 'dark');
    $('rRetry').className = 'key' + (up ? '' : ' amber');
  }

  function renderLose(earned) {
    const G = state.G, tok = state.resToken, best = topDef(G);
    const top = Object.entries(G.leaks).sort((a, b) => b[1] - a[1]).slice(0, 3);
    const pr = Math.min(99, Math.round(G.si / Math.max(1, G.spawns.length) * 100));
    const code = (0xC0000000 + ((G.kills * 2654435761) >>> 8 & 0xffffff)).toString(16).toUpperCase();
    const L = [
      ['r', T('*** ÇEKİRDEK HATASI ***')],
      ['',  `STOP 0x${code}  SYS_INTEGRITY_LOST`],
      ['d', ''],
      ['',  T('bölüm ........ {c} {n}', { c:stageCode(G.idx), n:G.st.name })],
      ['',  T('süre ......... {t}  (%{p} ilerleme)', { t:fmtTime(G.time), p:pr })],
      ['',  T('temizlenen ... {k}', { k:G.kills.toLocaleString(loc()) })],
      ...(best ? [['', T('en etkili .... {n} (%{p})', { n:best.name, p:best.p })]] : []),
      ...(top.length ? [['d', ''], ['d', T('-- sızıntı dökümü --')]] : []),
      ...top.map(([t, n]) => ['', `  ${ENEMY[t].name.padEnd(17, ' ')} x${n}`]),
      ['d', ''],
      ['a', T('kazanılan Yama: +{e}', { e:earned })],
    ];
    const tip = top.length && LEAK_TIP[top[0][0]] ? LEAK_TIP[top[0][0]]() : T('Savunmaları girişlerin birleştiği noktalara topla.');
    L.push(['a', T('> öneri: {t}', { t:tip })]);
    // İlk yenilgiler oyunun parçası: oyuncuya bunu ve sıradaki adımı açıkça söyle
    if (!Object.keys(state.save.cleared).length) L.push(['ok', T('> yenilmek normal: Yama ile savunmalarını güçlendir, tekrar dene.')]);
    else if (TREE_KEYS.some(sv.canAffordNext)) L.push(['a', T('> yetenek ağacında harcanabilir Yaman var.')]);
    loseKeys();
    L.push(['cur', T('> yeniden başlatmaya hazır ')]);

    const box = document.createElement('div');
    box.className = 'term';
    $('resBody').innerHTML = '';
    $('resBody').append(box);

    // Tüm satırlar baştan yerleşir (görünmez), sonra sırayla belirir: kutu hiç büyümez
    const rows = L.map(([c, t]) => {
      const el = document.createElement('div');
      el.className = ((c === 'cur' ? '' : c) + ' wait').trim();
      el.textContent = t;
      box.append(el);
      return [c, el];
    });

    let i = 0;
    const step = () => {
      if (tok !== state.resToken || i >= rows.length) return;
      const [c, el] = rows[i++];
      el.classList.remove('wait');
      box.querySelector('.cur')?.classList.remove('cur');
      if (c === 'cur' || i === rows.length) el.classList.add('cur');
      setTimeout(step, i < 3 ? 160 : 75);
    };
    step();
  }

  function renderBench(earned) {
    $('rUp').className = 'key dark';
    const G = state.G, d = new Date(), best = topDef(G);
    const rec = state.save.benchBest || { time:Math.floor(G.time), kills:G.kills, wave:G.wave };
    const lines = [
      lead(T('BÖLÜM'), `∞ ${up(T(G.st.name))}`),
      lead(T('TARİH'), d.toLocaleDateString(loc())),
      '',
      lead(T('DALGA'), G.wave),
      lead(T('SÜRE'), fmtTime(G.time)),
      lead(T('TEMİZLENEN'), G.kills.toLocaleString(loc())),
      ...(best ? [lead(T('EN ETKİLİ'), `${up(best.name)} ${T('%{p}', { p:best.p })}`)] : []),
      lead(T('REKOR'), fmtTime(rec.time)),
      '-'.repeat(32),
      lead(T('KAZANILAN'), `+${earned} ${T('Yama')}`),
      ...(G.mkBench ? [lead(T('MİKROKOD'), T('+1 (günlük)'))] : []),
      lead(T('TOPLAM'), `${state.save.pts} ${T('Yama')}`),
    ];
    const stampCls = G.newRecord ? 'stamp perf' : 'stamp';
    const stampTxt = G.newRecord ? T('YENİ REKOR') : T('TEST BİTTİ');
    $('resBody').innerHTML = `<div class="paper"><div class="ph">HATA 404 · TOWER DEFENSE<br>${T('STRES TESTİ RAPORU')} · BENCH-01</div><pre>${esc(lines.join('\n'))}</pre><div class="${stampCls}">${stampTxt}</div></div>`;
  }

  Object.assign(H404.ui, { renderWin, renderLose, renderBench, loseKeys });
})(window.H404);
