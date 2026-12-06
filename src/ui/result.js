/* =====================================================================
 *  ARAYÜZ — SONUÇ EKRANLARI (YAZICI RAPORU VE ÇEKİRDEK HATASI TERMİNALİ)
 * ===================================================================== */
((H404) => {
  'use strict';

  const { state, util, data, save: sv } = H404;
  const { $, fmtTime, esc } = util;
  const { ENEMY, LEAK_TIP, DEF, TREE_KEYS, STAGES, stageCode } = data;

  const lead = (a, b, n = 32) => a + ' ' + '.'.repeat(Math.max(2, n - a.length - String(b).length - 2)) + ' ' + b;

  function renderWin(earned) {
    const G = state.G, pct = Math.round(G.integ / G.integMax * 100), d = new Date();
    const lines = [
      lead('BÖLÜM', `${stageCode(G.idx)} ${G.st.name.toLocaleUpperCase('tr-TR')}`),
      lead('TARİH', d.toLocaleDateString('tr-TR')),
      '',
      lead('TEMİZLENEN', G.kills.toLocaleString('tr-TR')),
      lead('BÜTÜNLÜK', `%${pct}`),
      lead('SÜRE', fmtTime(G.time)),
      '-'.repeat(32),
      lead('KAZANILAN', `+${earned} P`),
      lead('TOPLAM', `${state.save.pts} P`),
    ];
    if (G.firstClear) {
      const un = Object.values(DEF).filter(x => x.unlock === G.st.id).map(x => x.name);
      if (un.length || STAGES[G.idx + 1]) lines.push('');
      for (const n of un) lines.push(`+ SAVUNMA: ${n}`);
      if (STAGES[G.idx + 1]) lines.push(`+ BÖLÜM: ${stageCode(G.idx + 1)} ${STAGES[G.idx + 1].name}`);
    }
    $('resBody').innerHTML = `<div class="paper"><div class="ph">HATA 404 · TOWER DEFENSE<br>TARAMA RAPORU · #${String(G.idx + 1).padStart(4, '0')}</div><pre>${esc(lines.join('\n'))}</pre><div class="stamp">TEMİZ</div></div>`;
  }

  function renderLose(earned) {
    const G = state.G, tok = state.resToken;
    const top = Object.entries(G.leaks).sort((a, b) => b[1] - a[1]).slice(0, 3);
    const pr = Math.min(99, Math.round(G.time / G.st.duration * 100));
    const code = (0xC0000000 + ((G.kills * 2654435761) >>> 8 & 0xffffff)).toString(16).toUpperCase();
    const L = [
      ['r', '*** ÇEKİRDEK HATASI ***'],
      ['',  `STOP 0x${code}  SYS_INTEGRITY_LOST`],
      ['d', ''],
      ['',  `bölüm ........ ${stageCode(G.idx)} ${G.st.name}`],
      ['',  `süre ......... ${fmtTime(G.time)}  (%${pr} ilerleme)`],
      ['',  `temizlenen ... ${G.kills.toLocaleString('tr-TR')}`],
      ['d', ''],
      ['d', '-- sızıntı dökümü --'],
      ...top.map(([t, n]) => ['', `  ${ENEMY[t].name.padEnd(17, ' ')} x${n}`]),
      ['d', ''],
      ['a', `kurtarılan puan: +${earned}`],
    ];
    const tip = top.length && LEAK_TIP[top[0][0]] ? LEAK_TIP[top[0][0]]() : 'Savunmaları girişlerin birleştiği noktalara topla.';
    L.push(['a', `> öneri: ${tip}`]);
    if (TREE_KEYS.some(sv.canAffordNext)) L.push(['a', '> yetenek ağacında harcanabilir puan var.']);
    L.push(['cur', '> yeniden başlatmaya hazır ']);

    const box = document.createElement('div');
    box.className = 'term';
    $('resBody').innerHTML = '';
    $('resBody').append(box);

    let i = 0;
    const step = () => {
      if (tok !== state.resToken || i >= L.length) return;
      const [c, t] = L[i++], el = document.createElement('div');
      if (c) el.className = c;
      el.textContent = t;
      box.querySelector('.cur')?.classList.remove('cur');
      box.append(el);
      setTimeout(step, i < 3 ? 160 : 75);
    };
    step();
  }

  Object.assign(H404.ui, { renderWin, renderLose });
})(window.H404);
