/* =====================================================================
 *  ÇEKİRDEK — OYUN SİMÜLASYONU (DALGA, YERLEŞTİRME, ÇATIŞMA, FİZİK)
 * ===================================================================== */
((H404) => {
  'use strict';

  const { state, util, data, save: sv, map: mp, audio, view: vw } = H404;
  const { W, H, TAU, $, d2 } = util;
  const { ENEMY, DEF, OC, STAGES, BENCH_STAGE, gateCode, stageCode, PRICE, ECON, WAVE, MEM, RAM } = data;
  const { Snd, buzz } = audio;
  const { L } = H404;

  // ------------------ dalga ve bölüm yaşam döngüsü ------------------
  function crowd(st) {
    const n0 = Math.max(1, Math.round(st.total * WAVE.spawnK));
    const n = n0 <= WAVE.soft ? n0 : Math.round(WAVE.soft + (n0 - WAVE.soft) * WAVE.thin);
    return { n, ck:n0 / n };
  }
  function makeSpawns(st) {
    const list = [];
    const pick = frac => {
      const pool = st.mix.filter(m => m[2] <= frac);
      let tot = 0;
      pool.forEach(m => { tot += m[1]; });
      let r = Math.random() * tot;
      for (const m of pool) {
        r -= m[1];
        if (r <= 0) return m[0];
      }
      return pool[0][0];
    };
    // Dalgalar: süre nW pencereye bölünür, aralarına WAVE.gap sn mola girer.
    // Düşman sayısı spawnK ile azalır, canları aynı oranda artar (toplam can korunur).
    const nW = Math.max(WAVE.min, Math.min(WAVE.max, Math.round(st.duration / WAVE.per)));
    const win = st.duration / nW, { n, ck } = crowd(st);
    const at = f => {
      const w = Math.min(nW - 1, Math.floor(f * nW)), lf = f * nW - w;
      return w * (win + WAVE.gap) + win * lf;
    };
    for (let i = 0; i < n; i++) {
      const f = i / n;
      list.push({ time: at(f) + Math.random() * .4, frac:f, type:pick(f), hpK:Math.pow(ck, 1 + WAVE.heft) / WAVE.spawnK, ck });
    }
    // Patronlar bulundukları dalganın sonuna doğru gelir
    for (const [f, type] of st.events) {
      const w = Math.min(nW - 1, Math.floor(f * nW));
      list.push({ time: w * (win + WAVE.gap) + win * .8, frac:f, type, hpK:1, ck:1 });
    }
    list.sort((a, b) => a.time - b.time);
    list.waves = Array.from({ length:nW }, (_, w) => ({ start:w * (win + WAVE.gap), end:w * (win + WAVE.gap) + win }));
    return list;
  }

  // ------------------ Bayt ekonomisi ------------------
  const priceAt = (type, owned) => Math.round(PRICE[type] * (1 + ECON.esc * owned) / 5) * 5;
  const priceOf = type => priceAt(type, countOf(type));
  // Ağaçtaki haklarla kurulabilecek ordunun Bayt değeri: bütçenin ölçeği
  function armyValue() {
    let v = 0;
    for (const type in DEF) {
      if (!sv.isUnlocked(type)) continue;
      const c = sv.dstats(type).count;
      for (let i = 0; i < c; i++) v += priceAt(type, i);
    }
    return v;
  }
  // ------------------ RAM ------------------
  // Ağaçta açılan ordunun belleği: kapasite bundan türetilir
  function armyMem() {
    let m = 0;
    for (const type in DEF) if (sv.isUnlocked(type)) m += MEM[type] * sv.dstats(type).count;
    return m;
  }
  // Bir savunmanın gerçek bellek kullanımı (bellek ağacı verimi dahil)
  const memOf = type => MEM[type] * (state.G ? state.G.ms.useK : 1);
  const memStatic = G => { let m = 0; for (const d of G.defs) m += memOf(d.type); return m; };
  // Anlık kullanım: kurulu savunmalar + hız aşırtma fazlası + belleği yiyen tehditler
  function ramCalc(G) {
    let m = 0;
    const ocK = G.ms.ocFree ? 0 : RAM.ocK;
    for (const d of G.defs) m += memOf(d.type) * (d.ocT > 0 ? 1 + ocK : 1);
    let eat = 0;
    if (G.mode === 'battle') for (const e of G.enemies) { const k = RAM.eat[e.type]; if (k && !e.dead) eat += k * e.ck; }
    eat = Math.min(eat * G.ms.eatK, RAM.eatMax) * G.ramCap;
    G.ramUsed = m + eat;
    G.ramEat = eat;
    G.ramFree = 1 - G.ramUsed / G.ramCap;
    const f = G.ramFree;
    const ok = G.ms.okAt, sk = G.ms.slowK;
    G.ramM = f >= ok ? 1 : f <= RAM.low ? 1 - sk : 1 - sk * (ok - f) / (ok - RAM.low);
  }
  const ramFits = (G, type) => memStatic(G) + memOf(type) <= G.ramCap + 1e-6;
  // Bellek darlığında takılmalar: önce uyarı (lagW), sonra kısa donma (lagF)
  function ramLag(G, dt) {
    if (G.ramFree > RAM.low) { G.lagT = Math.max(G.lagT, 2); return; }
    G.lagT -= dt;
    if (G.lagT > 0) return;
    const k = Math.max(0, G.ramFree) / RAM.low;
    G.lagT = (RAM.every[1] + (RAM.every[0] - RAM.every[1]) * k) * G.ms.lagK;
    const pool = G.defs.filter(d => d.type !== 'wall' && !(d.lagW > 0) && !(d.lagF > 0));
    if (!pool.length) return;
    const d = pool[Math.floor(Math.random() * pool.length)];
    d.lagW = RAM.warn;
    if (!G.seenLag) {
      G.seenLag = true;
      H404.ui.toast(L('Bellek doldu: savunmalar ara ara takılıyor. Bir savunmaya basılı tutup sat ya da belleği yiyen tehditleri temizle.'));
    }
  }

  function earn(n) {
    const G = state.G;
    if (!G || n <= 0) return;
    G.bayt += n;
  }

  // Bölüm zemini önbelleği: brifing/sonuç ekranındayken boşta çizilir, Başlat'ta takılma olmaz
  let bgCache = null;
  const bgKey = idx => `${idx}|${H404.lang}`;
  function boardFor(idx, map, st) {
    if (bgCache && bgCache.k === bgKey(idx)) return bgCache.bg;
    // Brifingde çizilen harita savaşta da kullanılır (aynı tohum, aynı görüntü)
    const bg = idx === 'bench' ? H404.gfx.renderBoard(map, 11 + 404 * 977, st) : H404.gfx.renderBoardCached(st);
    bgCache = { k:bgKey(idx), bg };
    return bg;
  }
  function prewarm(idx) {
    if (idx == null || (bgCache && bgCache.k === bgKey(idx))) return;
    const st = idx === 'bench' ? BENCH_STAGE : STAGES[idx];
    if (!st) return;
    const run = () => { if (!(bgCache && bgCache.k === bgKey(idx))) boardFor(idx, mp.buildMap(st.map), st); };
    if (window.requestIdleCallback) requestIdleCallback(run, { timeout:600 });
    else setTimeout(run, 120);
  }

  // Bölüme başlarken verilen Bayt ve RAM (yetenek ağacı da 'yükseltince değişim' için bunu kullanır).
  // Parça ilerledikçe başlangıç Baytı büyür (her parça +%10); fazlası dalga ödüllerinden düşülür,
  // bölüm boyunca gelen toplam Bayt (ve botla kurulan denge) değişmez
  function startBudget(idx) {
    const endless = idx === 'bench', ms = sv.memStats();
    // Parça içinde de her bölümde biraz artar (1-2, 1-1'den zengin başlar)
    const part = endless ? '' : STAGES[idx].part, inPart = endless ? 0 : idx - STAGES.findIndex(s => s.part === part);
    const partK = endless ? 1 : 1 + ECON.partStep * Math.max(0, data.PARTS.findIndex(p => p.id === part)) + ECON.stageStep * inPart;
    return {
      partK,
      ram: Math.round(Math.max(RAM.min, Math.ceil(armyMem() / RAM.ref * 2) / 2) * ms.capK * 2) / 2,
      bayt: Math.round(armyValue() * (endless ? ECON.bench : ECON).start * partK * ms.startK),
    };
  }

  function startStage(idx) {
    const endless = idx === 'bench';
    const st = endless ? BENCH_STAGE : STAGES[idx], map = mp.buildMap(st.map), sys = sv.sysStats();
    const spawns = endless ? [] : makeSpawns(st), val = armyValue();
    const ms = sv.memStats();
    const E = endless ? ECON.bench : ECON;
    const { ram:ramCap, bayt, partK } = startBudget(idx);
    const extra = endless ? 0 : val * E.start * (partK - 1);
    const bosses = spawns.filter(sp => ENEMY[sp.type].boss).length;
    state.G = {
      idx, st, map, sys, endless, mode:'prep', time:0, spawns, si:0,
      waves:spawns.waves || [], nW:endless ? 0 : spawns.waves.length, paidW:0,
      bayt, ms,
      waveBonus:Math.round(endless ? val * E.wave : Math.max(val * E.wave * .3, val * E.wave - extra) / Math.max(1, spawns.waves.length - 1)),
      killPay:endless ? val * E.kill : val * E.kill / Math.max(1, spawns.length + 9 * bosses),
      wave:endless ? 1 : 0, benchSpawnT:0, benchBossT:40, benchBossN:0,
      enemies:[], defs:[], proj:[], fx:[], zones:[],
      ramCap, ramUsed:0, ramEat:0, ramFree:1, ramM:1, lagT:2, seenLag:false,
      integ:sys.core, integMax:sys.core, kills:0, killW:0,
      charges:sys.charges, revealT:0, build:null, sel:null, mouse:null, ghost:null,
      speed:1, paused:false, coreFlash:0, trauma:0, hitstop:0, seen:{}, ocHint:true, leaks:{}, dmgBy:{},
      bg: boardFor(idx, map, st),
    };
    $('game').classList.remove('menu');
    H404.ui.hideScreens();
    H404.ui.hidePop();
    H404.ui.buildRail();
    // Önce göstergeler: sağ panel oyuncunun tercihine döner, harita ona göre yerleşir
    H404.ui.hudTick(1, true);
    vw.resetZoom();
    vw.layoutView(true);
    H404.ui.setInfo();
  }

  function leaveGame() {
    H404.ui.tutor?.closeCard();
    state.G = null;
    $('game').classList.add('menu');
    H404.ui.hidePop();
    vw.resetZoom();
    vw.layoutView();
  }

  // ------------------ savunma yerleştirme & yönetimi ------------------
  const countOf = type => state.G.defs.filter(d => d.type === type).length;

  // Savunmalar arası en az mesafe (harita birimi): her cihazda aynı, dizilim üstünlüğü olmasın
  const DEF_GAP = 54;
  function placeCheck(type, x, y) {
    const G = state.G;
    if (!sv.isUnlocked(type)) return { ok:false, why:L('Kilitli') };
    if (G.bayt < priceOf(type)) return { ok:false, why:L('Yetersiz Bayt') };
    if (!ramFits(G, type)) return { ok:false, why:L('Yetersiz RAM') };
    if (DEF[type].place === 'channel') {
      const n = mp.nearestEdge(G.map, x, y);
      if (!n || n.dd > n.E.w / 2 + 10) return { ok:false, why:L('Kanalın içine kur') };
      if (n.sa < 34 || n.sa > n.E.len - 34) return { ok:false, why:L('Kavşağa çok yakın') };
      if (n.E.walls.concat(n.E.traps).some(w => Math.abs(w.sa - n.sa) < 40)) return { ok:false, why:L('Başka bir kanal birimine yakın') };
      return { ok:true, x:n.qx, y:n.qy, E:n.E, sa:n.sa };
    }
    if (x < 20 || x > W - 20 || y < 60 || y > H - 20) return { ok:false, why:L('Alan dışı') };
    {
      const n = mp.nearestEdge(G.map, x, y);
      if (n && n.dd < n.E.w / 2 + 16) return { ok:false, why:L('Yolun üstüne kurulamaz') };
    }
    for (const d of G.defs) {
      if (DEF[d.type].place !== 'channel' && Math.hypot(d.x - x, d.y - y) < DEF_GAP) {
        return { ok:false, why:L('Çok yakın') };
      }
    }
    for (const n of G.map.nodes) {
      if ((n.core || n.entry) && Math.hypot(n.x - x, n.y - y) < 52) return { ok:false, why:L('Port/çekirdeğe yakın') };
    }
    return { ok:true, x, y };
  }

  function placeDef(type, c, silent) {
    const G = state.G, s = sv.dstats(type);
    G.bayt -= priceOf(type);
    const d = { type, s, x:c.x, y:c.y, cd:Math.random() * .3, ang:-Math.PI / 2, ocT:0, heatT:0, cool:0, pop:.25, kick:0, seed:Math.random() * 10 };
    if (type === 'wall') {
      d.E = c.E; d.sa = c.sa; d.hp = s.hp; d.rebuild = 0; d.ang = Math.atan2(c.E.uy, c.E.ux);
      c.E.walls.push(d);
    }
    if (type === 'sandbox') {
      d.E = c.E; d.sa = c.sa; d.n = 0; d.proc = 0; d.ang = Math.atan2(c.E.uy, c.E.ux);
      c.E.traps.push(d);
    }
    if (type === 'hunt') {
      d.agents = [];
      for (let i = 0; i < s.agents; i++) {
        const a = i / s.agents * TAU;
        d.agents.push({ x:c.x + Math.cos(a) * 18, y:c.y + Math.sin(a) * 18, tgt:null, cd:0, rt:0, i, dir:a });
      }
    }
    G.defs.push(d);
    ramCalc(G);
    if (!silent) { fxRing(c.x, c.y, 24, DEF[type].color); Snd.play('place'); }
    if (G.bayt < priceOf(type)) G.build = null;
    H404.ui.setInfo();
  }

  function removeDef(d) {
    const G = state.G;
    G.defs = G.defs.filter(x => x !== d);
    if (d.E) {
      d.E.walls = d.E.walls.filter(w => w !== d);
      d.E.traps = d.E.traps.filter(w => w !== d);
    }
    if (G.sel === d) G.sel = null;
    ramCalc(G);
    // Hazırlıkta kaldırma/taşıma tam iade: son kopyanın fiyatı geri gelir (yeniden kurmak aynı tutar)
    if (G.mode === 'prep') G.bayt += priceOf(d.type);
  }

  // Savaşta satış: son kopyanın fiyatının ECON.sell kadarı geri gelir; aşınan duvar kalan dayanıklılığı oranında.
  function sellValue(d) {
    const hpK = d.type === 'wall' ? Math.max(0, d.hp / d.s.hp) : 1;
    return Math.floor(priceAt(d.type, countOf(d.type) - 1) * ECON.sell * hpK / 5) * 5;
  }
  function sellDef(d) {
    const G = state.G;
    if (!G || G.mode !== 'battle' || !G.defs.includes(d)) return;
    const v = sellValue(d);
    removeDef(d);
    G.bayt += v;
    fxRing(d.x, d.y, 24, DEF[d.type].color);
    Snd.play('place');
    buzz(15);
  }

  function defAt(x, y, rad = 26) {
    let best = null, bd = rad * rad;
    for (const d of state.G.defs) {
      const q = d2(d, { x, y });
      if (q < bd) { bd = q; best = d; }
    }
    return best;
  }

  // Yeni savunma hazırlıkta ve savaş sırasında eklenebilir (taşıma yalnız hazırlıkta; savaşta basılı tutup satılır)
  const canBuild = G => !!G && (G.mode === 'prep' || G.mode === 'battle');

  function selectBuild(type) {
    const G = state.G;
    if (!canBuild(G)) return;
    if (!sv.isUnlocked(type)) {
      H404.ui.toast(L('{n}: {c} bölümünü geçince açılır.', { n:DEF[type].name, c:gateCode(DEF[type].unlock) }));
      Snd.play('deny');
      return;
    }
    if (G.bayt < priceOf(type)) {
      H404.ui.toast(L('{n}: {p} Bayt gerekiyor. Dalgaları temizledikçe ve tehdit yok ettikçe Bayt kazanırsın.', { n:DEF[type].name, p:priceOf(type) }));
      Snd.play('deny');
      return;
    }
    if (G.build !== type && !ramFits(G, type)) {
      H404.ui.toast(L('{n}: {m} GB RAM gerekiyor, bellek dolu. Bir savunmaya basılı tutup kaldır ya da daha az bellek kullananı seç.', { n:DEF[type].name, m:util.num(memOf(type)) }));
      Snd.play('deny');
      return;
    }
    G.build = G.build === type ? null : type;
    G.sel = null;
    H404.ui.hidePop();
    Snd.play('ui');
    H404.ui.setInfo();
  }

  function beginBattle() {
    const G = state.G;
    if (!G || G.mode !== 'prep') return;
    if (!G.defs.length) {
      H404.ui.toast(L('Önce en az bir savunma yerleştir.'));
      Snd.play('deny');
      return;
    }
    G.mode = 'battle';
    G.build = null;
    G.sel = null;
    H404.ui.hidePop();
    Snd.play('oc');
    H404.ui.setInfo();
  }

  // ------------------ hız aşırtma (imza mekaniği) ------------------
  function overclock(d) {
    const G = state.G;
    if (d.cool > 0) { Snd.play('deny'); d.pop = .15; return; }
    d.ocT = state.G.sys.ocDur;
    d.cool = G.sys.ocCool;
    d.pop = .3;
    fxRing(d.x, d.y, 34, '#f0a04b');
    Snd.play('oc');
    buzz(15);
    if (G.ocHint) {
      G.ocHint = false;
      // İlk birkaç bölümden sonra haritadaki 'DOKUN' halkası artık gösterilmez
      state.save.ocUses = (state.save.ocUses || 0) + 1;
      sv.store();
      H404.ui.setInfo();
    }
  }
  const ocMult = d => d.ocT > 0 ? state.G.sys.ocMult : 1;
  const disabled = d => d.heatT > 0 || d.lagF > 0;

  // ------------------ düşmanlar ------------------
  function placeEnemy(e) {
    const E = e.e, fwd = e.from === E.a, sa = fwd ? e.t : E.len - e.t, lane = e.f * (E.w / 2 - 4);
    e.x = E.a.x + E.ux * sa - E.uy * lane;
    e.y = E.a.y + E.uy * sa + E.ux * lane;
    e.dir = fwd ? Math.atan2(E.uy, E.ux) : Math.atan2(-E.uy, -E.ux);
    e.sa = sa;
    e.dc = e.to.d + (E.len - e.t);
  }

  // ck: kalabalık azaltma ağırlığı (bkz. WAVE.thin); bu düşman kaç eski düşmanın yerini tutuyor
  function makeEnemy(type, from, to, edge, t, hpScale, ck = 1) {
    const d = ENEMY[type];
    const e = {
      type, d, hp:d.hp * hpScale, max:d.hp * hpScale, hs:hpScale, ck,
      sh:(d.shield || 0) * hpScale, shMax:(d.shield || 0) * hpScale,
      from, to, e:edge, t, f:(Math.random() * 2 - 1) * .75,
      spd:.9 + Math.random() * .2, rot:Math.random() * TAU,
      slow:1, revealed:false, flash:0, mark:0, stun:0, stunImm:0, chill:0, brit:0, thaw:0, dashT:0, gen:0,
      x:0, y:0, rx:0, ry:0, dir:0, dc:0, sa:0,
    };
    placeEnemy(e);
    e.rx = e.x;
    e.ry = e.y;
    state.G.enemies.push(e);
    return e;
  }

  function spawnEnemy(type, entry, hpScale, ck) {
    const G = state.G, nx = mp.chooseNext(entry), n = ENEMY[type].swarm || 1;
    for (let i = 0; i < n; i++) makeEnemy(type, entry, nx.n, nx.e, i * 5, hpScale, ck);
    if (!G.seen[type]) {
      if (type === 'echo')    H404.ui.toast(L('Yankı: yok edilince bir kez yarı canla geri döner.'));
      if (type === 'bootkit') H404.ui.toast(L('Bootkit: zırhlı. Zayıf vuruşlar az işler; Manyetik Ray zırhı deler.'));
      if (type === 'surge')   H404.ui.toast(L('Aşırı gerilim: ara ara ani hız patlaması yapar.'));
      if (type === 'ddos')    H404.ui.toast(L('DDoS: beşli sıkışık sürüler. Alan hasarı kullan.'));
      if (type === 'replica') H404.ui.toast(L('Kopyalayıcı: çabuk öldürülmezse kendini çoğaltır.'));
      G.seen[type] = true;
      if (type === 'spy')     H404.ui.toast(L('Casus yazılım: görünmez. Sezgisel Analiz ya da Tam Tarama ile ortaya çıkar.'));
      if (type === 'bot')     H404.ui.toast(L('Bot ağı: yok edilince 3 küçük bota bölünür.'));
      if (type === 'trojan')  H404.ui.toast(L('Truva atı: yavaş ama dayanıklı.'));
      if (type === 'rootkit') H404.ui.toast(L('Rootkit: önce kalkanı kırılmalı. Kalkanı varken yavaşlamaz.'));
      if (type === 'miner')   H404.ui.toast(L('Kripto madenci: çevresindeki tehditleri onarır. Önce onu vur.'));
      if (type === 'lbomb')   H404.ui.toast(L('Mantık bombası: yok edildiği yerde yakındaki savunmaları 2 sn bozar. Uzakta patlat.'));
    }
    if (type === 'c2') {
      H404.ui.toast(L('Komuta sunucusu geldi: ilerlerken sürekli bot üretir.'));
      G.trauma = Math.min(1, G.trauma + .25);
    }
    if (type === 'ransom') {
      H404.ui.toast(L('Fidye yazılımı geldi. Çekirdeğe ulaşırsa 25 bütünlük götürür.'));
      G.trauma = Math.min(1, G.trauma + .25);
    }
    if (type === 'zeroday') {
      H404.ui.toast(L('SIFIRINCI GÜN geldi: zırhlı, evre değiştirdikçe kalkanlanır ve yakındaki savunmaları bozar.'));
      G.trauma = Math.min(1, G.trauma + .5);
      Snd.play('boss');
    }
  }

  const visible = e => !e.d.stealth || e.revealed;

  // Hasar kaynağı: o an işlenen savunma türü. Sonuç raporundaki 'en etkili savunma' için
  // her türün verdiği gerçek hasar (kalkan dahil, can üstü sayılmaz) toplanır.
  let by = null;
  function hurt(e, dmg, dot, ap) {
    if (!by || e.dead) { hurtRaw(e, dmg, dot, ap); return; }
    const b = Math.max(0, e.hp) + (e.sh || 0);
    hurtRaw(e, dmg, dot, ap);
    const got = b - Math.max(0, e.hp) - (e.sh || 0);
    if (got > 0) state.G.dmgBy[by] = (state.G.dmgBy[by] || 0) + got;
  }
  function hurtRaw(e, dmg, dot, ap) {
    if (e.dead) return;
    if (e.mark > 0) dmg *= 1.25;
    if (e.brit > 0) dmg *= 1.2;
    // Zırh: her doğrudan vuruştan sabit miktar düşer (en çok %75); sürekli hasar ve zırh delici atışlar etkilenmez
    if (e.d.armor && !dot && !ap) {
      const a = e.d.armor * Math.sqrt(e.hs / e.ck) * (e.thaw > 0 ? .5 : 1);
      dmg = Math.max(dmg * .25, dmg - a);
    }
    if (e.sh > 0) {
      const a = Math.min(e.sh, dmg);
      e.sh -= a;
      dmg -= a;
      if (e.sh <= 0 && state.G.fx.length < 600) {
        state.G.fx.push({ kind:'ring', x:e.x, y:e.y, r:e.d.r + 10, t:0, life:.3, color:'#9fe8ff' });
      }
      if (dmg <= 0) { if (!dot) e.flash = .05; return; }
    }
    e.hp -= dmg;
    if (!dot) e.flash = .07;
    if (e.hp <= 0) { kill(e); return; }
    if (e.d.phase && e.hp < e.max * (1 - ((e.ph || 0) + 1) / 3)) phaseShift(e);
  }

  // Sıfırıncı Gün: canının her üçte biri gittiğinde kalkan kazanır ve çevresindeki savunmaları bozar
  function phaseShift(e) {
    const G = state.G;
    e.ph = (e.ph || 0) + 1;
    e.sh = e.shMax = e.max * .16;
    const r2 = 175 * 175;
    for (const d of G.defs) {
      if (d2(d, e) >= r2 || d.type === 'sandbox') continue;
      // Duvarlar bozulmaz ama dayanıklılıklarının %30'unu kaybeder
      if (d.type === 'wall') { if (d.hp > 0) { d.hp = Math.max(1, d.hp - d.s.hp * .3); d.pop = .2; } continue; }
      d.heatT = Math.max(d.heatT, 2.5); d.pop = .2;
    }
    fxRing(e.x, e.y, 175, '#e8ecef');
    G.fx.push({ kind:'ring', x:e.x, y:e.y, r:110, t:0, life:.6, color:'#7fe0ff' });
    G.trauma = Math.min(1, G.trauma + .5);
    G.hitstop = .08;
    Snd.play('boss');
    H404.ui.toast(L('Sıfırıncı Gün evre {p}: kalkan açıldı, yakındaki savunmalar bozuldu.', { p:e.ph + 1 }));
  }

  // Tehdidi geldiği yola geri sarar (bir önceki kenara kadar)
  function pushBack(e, px) {
    e.t -= px;
    while (e.t < 0 && e.back) {
      const b = e.back;
      e.back = null;
      e.from = b.from; e.to = b.to; e.e = b.e;
      e.t += e.e.len;
    }
    if (e.t < 0) e.t = 0;
    placeEnemy(e);
  }

  function kill(e) {
    const G = state.G;
    e.dead = true;
    G.kills++;
    G.killW += e.ck;
    if (!e.ghost && !e.gen && e.type !== 'mini') earn(G.killPay * (e.d.boss ? 10 : 1) * (RAM.eat[e.type] ? G.ms.eaterPay : 1));
    if (e.d.emp) emp(e);
    if (e.d.echo && !e.ghost) {
      const g = makeEnemy(e.type, e.from, e.to, e.e, e.t, e.hs * .5, e.ck);
      g.ghost = true;
      g.back = e.back;
      if (G.fx.length < 600) G.fx.push({ kind:'ring', x:e.x, y:e.y, r:22, t:0, life:.45, color:e.d.color });
    }
    if (e.d.split) {
      for (let i = 0; i < e.d.split; i++) {
        makeEnemy('mini', e.from, e.to, e.e, Math.max(0, e.t - i * 6), e.hs, e.ck);
      }
    }
    if (e.d.boss) {
      G.hitstop = .09;
      G.trauma = Math.min(1, G.trauma + .6);
      Snd.play('boss');
      buzz(40);
      fxRing(e.x, e.y, 90, e.d.color);
      fxRing(e.x, e.y, 50, '#ffffff');
    } else {
      Snd.play('pop');
    }
    if (G.fx.length < 600) {
      G.fx.push({ kind:'pop', x:e.x, y:e.y, r:e.d.r + 4, t:0, life:.22, color:e.d.color });
      const n = e.d.boss ? 18 : 4;
      for (let i = 0; i < n; i++) {
        const a = Math.random() * TAU, v = 40 + Math.random() * 80;
        G.fx.push({ kind:'bit', x:e.x, y:e.y, vx:Math.cos(a) * v, vy:Math.sin(a) * v, t:0, life:.5, color:e.d.color });
      }
    }
  }

  function emp(e) {
    const G = state.G, r2 = 105 * 105;
    for (const d of G.defs) {
      if (d.type !== 'wall' && d2(d, e) < r2) {
        d.heatT = Math.max(d.heatT, 2.2);
        d.pop = .15;
      }
    }
    fxRing(e.x, e.y, 105, '#ff7a3d');
    G.fx.push({ kind:'ring', x:e.x, y:e.y, r:60, t:0, life:.5, color:'#ffd0a0' });
    Snd.play('zap');
    G.trauma = Math.min(1, G.trauma + .12);
  }

  function capture(p, e) {
    const G = state.G;
    e.dead = true;
    G.kills++;
    G.killW += e.ck;
    if (!e.ghost && !e.gen && e.type !== 'mini') earn(G.killPay * (RAM.eat[e.type] ? G.ms.eaterPay : 1));
    G.dmgBy.sandbox = (G.dmgBy.sandbox || 0) + Math.max(0, e.hp) + (e.sh || 0);
    p.n += e.ck;
    p.kick = 1;
    if (G.fx.length < 600) {
      G.fx.push({ kind:'pop', x:e.x, y:e.y, r:e.d.r + 6, t:0, life:.25, color:DEF.sandbox.color });
    }
    Snd.play('pop');
    if (p.n >= p.s.cap) p.proc = p.s.reload;
  }

  function coreHit(e) {
    const G = state.G;
    G.leaks[e.type] = (G.leaks[e.type] || 0) + 1;
    e.dead = true;
    G.integ -= e.d.dmg * e.ck;
    G.coreFlash = .35;
    G.trauma = Math.min(1, G.trauma + (e.d.boss ? .8 : .22));
    Snd.play('core');
    buzz(e.d.boss ? 60 : 20);
    if (G.integ <= 0) {
      G.integ = 0;
      endStage(false);
    }
  }

  function useAbility() {
    const G = state.G;
    if (!G || G.mode !== 'battle' || G.charges <= 0) return;
    G.charges--;
    G.revealT = 6;
    G.hitstop = .06;
    G.trauma = Math.min(1, G.trauma + .4);
    for (const e of G.enemies) if (!e.dead) hurt(e, e.d.boss ? e.max * .15 : e.max * .75, false, true);
    G.fx.push({ kind:'sweep', t:0, life:.7 });
    Snd.play('sweep');
    buzz(30);
  }

  function fxRing(x, y, r, color) {
    state.G.fx.push({ kind:'ring', x, y, r, t:0, life:.35, color });
  }

  // ------------------ hedef seçimi ve saldırı yardımcıları ------------------
  function inRange(d, range, filter) {
    const r2 = range * range, out = [];
    for (const e of state.G.enemies) {
      if (!e.dead && visible(e) && d2(d, e) <= r2 && (!filter || filter(e))) out.push(e);
    }
    return out;
  }
  function frontmost(d, range) {
    const r2 = range * range;
    let best = null;
    for (const e of state.G.enemies) {
      if (e.dead || !visible(e) || d2(d, e) > r2) continue;
      if (!best || e.dc < best.dc) best = e;
    }
    return best;
  }
  const frontN = (d, range, n) => inRange(d, range).sort((a, b) => a.dc - b.dc).slice(0, n);
  function toughest(d, range) {
    let best = null;
    for (const e of inRange(d, range)) if (!best || e.hp > best.hp) best = e;
    return best;
  }

  const rateM = d => ocMult(d) * (1 + (d.rB || 0)) * state.G.ramM;
  const dmul = d => 1 + (d.dB || 0);

  function updateHunt(d, dt) {
    const G = state.G, s = d.s, leash2 = s.range * s.range, m = rateM(d), off = disabled(d);
    for (const a of d.agents) {
      a.cd -= dt * m;
      a.rt -= dt;
      if (a.tgt && (a.tgt.dead || !visible(a.tgt) || d2(d, a.tgt) > leash2 || off)) a.tgt = null;
      if (!a.tgt && a.rt <= 0 && !off) {
        a.rt = .2;
        let best = null, bd = Infinity;
        for (const e of G.enemies) {
          if (e.dead || !visible(e) || d2(d, e) > leash2) continue;
          const q = d2(a, e);
          if (q < bd) { bd = q; best = e; }
        }
        a.tgt = best;
      }
      let tx, ty;
      if (a.tgt) { tx = a.tgt.x; ty = a.tgt.y; }
      else {
        const ang = G.time * 1.5 + a.i * 2.1;
        tx = d.x + Math.cos(ang) * 20;
        ty = d.y + Math.sin(ang) * 20;
      }
      const dx = tx - a.x, dy = ty - a.y, L = Math.hypot(dx, dy), step = s.speed * (m > 1 ? 1.4 : 1) * dt;
      if (L > step) { a.x += dx / L * step; a.y += dy / L * step; }
      else { a.x = tx; a.y = ty; }
      if (L > .5) {
        const na = Math.atan2(dy, dx);
        let df = na - a.dir;
        df = Math.atan2(Math.sin(df), Math.cos(df));
        a.dir += df * Math.min(1, dt * 14);
      }
      if (a.tgt && L < 10 + a.tgt.d.r && a.cd <= 0) {
        a.cd = s.rate;
        hurt(a.tgt, s.dmg * dmul(d) * (s.f2 === 'a' && a.tgt.d.heavy ? 2 : 1), false, !!d.aB);
        if (s.shock && !a.tgt.dead) stunE(a.tgt, a.tgt.d.boss ? .1 : .3);
      }
    }
  }

  function boltHit(p) {
    const t = p.tgt;
    if (!t || t.dead) return;
    hurt(t, p.dmg, false, p.ap);
    if (p.mark) t.mark = 2;
    if (p.pierce) {
      const others = state.G.enemies
        .filter(o => o !== t && !o.dead && visible(o) && d2(o, t) < 34 * 34 * t.ck)
        .sort((a, b) => d2(a, t) - d2(b, t))
        .slice(0, 2);
      for (const o of others) {
        hurt(o, p.dmg * .6, false, p.ap);
        if (p.mark) o.mark = 2;
      }
    }
  }

  // Sersemletme: bir sersemletme bittikten sonra kısa bağışıklık; üst üste binen
  // etkiler düşmanı kalıcı kilitleyemez (en fazla ~%45 süre).
  function stunE(e, dur) {
    if (e.stun > 0 || e.stunImm > 0) return;
    e.stun = dur;
    e.stunImm = dur * 2.2 + .25;
  }

  function blast(x, y, radius, dmg, color, big, stun, ap) {
    const G = state.G, r2 = radius * radius, c = { x, y };
    for (const e of G.enemies) {
      if (e.dead || d2(e, c) >= r2) continue;
      hurt(e, dmg * e.ck, false, ap);
      if (stun && !e.dead) stunE(e, e.d.boss ? stun * .25 : stun);
    }
    fxRing(x, y, radius, color);
    if (big) {
      G.trauma = Math.min(1, G.trauma + .1);
      Snd.play('boom');
    }
  }

  // ------------------ ana simülasyon adımı ------------------
  function update(dt) {
    const G = state.G;
    if (!G || G.mode !== 'battle') return;
    G.time += dt;

    if (G.endless) {
      const w = Math.floor(G.time / 30) + 1;
      if (w > G.wave) {
        G.wave = w;
        earn(G.waveBonus);
        H404.ui.toast(L('Stres Testi · Dalga {w} · +{b} Bayt', { w, b:G.waveBonus }));
      }
      const hpScale = G.st.hpMul * Math.pow(1.22, G.wave - 1) * (1 + (G.time % 30) / 90);
      G.benchSpawnT -= dt;
      if (G.benchSpawnT <= 0) {
        const tiers = [
          ['virus', 'worm', 'trojan', 'spy'],
          ['bot', 'lbomb', 'miner', 'rootkit'],
          ['echo', 'bootkit'],
          ['surge', 'ddos', 'replica'],
        ];
        const pool = tiers.slice(0, Math.min(tiers.length, G.wave)).flat();
        const type = pool[Math.floor(Math.random() * pool.length)];
        const entry = G.map.entries[Math.floor(Math.random() * G.map.entries.length)];
        spawnEnemy(type, entry, hpScale);
        G.benchSpawnT = Math.max(.09, .54 / (1 + G.wave * .22)) * (.8 + Math.random() * .4);
      }
      G.benchBossT -= dt;
      if (G.benchBossT <= 0) {
        G.benchBossN++;
        G.benchBossT = Math.max(22, 40 - G.wave * 1.5);
        const bossType = G.benchBossN >= 3 && G.benchBossN % 3 === 0 ? 'zeroday' : G.benchBossN % 2 ? 'ransom' : 'c2';
        const entry = G.map.entries[Math.floor(Math.random() * G.map.entries.length)];
        spawnEnemy(bossType, entry, hpScale * .7);
      }
    } else {
      while (G.si < G.spawns.length && G.spawns[G.si].time <= G.time) {
        const sp = G.spawns[G.si++];
        const entry = G.map.entries[Math.floor(Math.random() * G.map.entries.length)];
        spawnEnemy(sp.type, entry, G.st.hpMul * (1 + .6 * sp.frac) * (sp.hpK || 1), sp.ck);
      }
      // Dalga başlangıcı ve bitişi: mola başında dalga ödülü verilir
      while (G.wave < G.nW && G.time >= G.waves[G.wave].start) {
        G.wave++;
        H404.ui.toast(L('Dalga {w}/{n}', { w:G.wave, n:G.nW }));
      }
      while (G.paidW < G.nW - 1 && G.time >= G.waves[G.paidW].end) {
        G.paidW++;
        earn(G.waveBonus);
        H404.ui.toast(L('Dalga {w} tamam · +{b} Bayt · sonraki dalga {s} sn', { w:G.paidW, b:G.waveBonus, s:WAVE.gap }));
        Snd.play('place');
      }
    }

    const E = G.enemies;
    ramCalc(G);
    ramLag(G, dt);
    G.revealT = Math.max(0, G.revealT - dt);
    for (const e of E) { e.slow = 1; e.revealed = G.revealT > 0; }
    for (const d of G.defs) { d.rB = 0; d.dB = 0; d.cB = 0; d.aB = false; }

    // Destek sunucuları
    for (const b of G.defs) {
      if (b.type !== 'boost' || disabled(b)) continue;
      const r2 = b.s.range * b.s.range, m = b.ocT > 0 ? 2 : 1;
      for (const d of G.defs) {
        if (d === b || d.type === 'boost' || d2(b, d) > r2) continue;
        d.rB = Math.max(d.rB, b.s.buff * m);
        if (b.s.dmgB) d.dB = Math.max(d.dB, b.s.dmgB);
        if (b.s.coolB) d.cB = 1;
        if (b.s.apB) d.aB = true;
      }
    }

    // Savunma zamanlayıcıları
    for (const d of G.defs) {
      d.ocT = Math.max(0, d.ocT - dt);
      if (d.ocT === 0 && d._wasOc) {
        d._wasOc = false;
        if (!G.sys.noHeat) d.heatT = OC.heat;
      }
      if (d.ocT > 0) d._wasOc = true;
      d.heatT = Math.max(0, d.heatT - dt);
      d.cool = Math.max(0, d.cool - dt * (1 + d.cB));
      if (d.lagW > 0 && (d.lagW -= dt) <= 0) { d.lagW = 0; d.lagF = RAM.freeze * G.ms.freezeK; }
      else if (d.lagF > 0) d.lagF = Math.max(0, d.lagF - dt);

      if (d.type === 'sandbox' && d.proc > 0) {
        d.proc -= dt * (1 + d.rB) * (d.ocT > 0 ? 3 : 1);
        if (d.proc <= 0) {
          d.proc = 0;
          d.n = 0;
          fxRing(d.x, d.y, 34, DEF.sandbox.color);
          if (d.s.burst) { by = 'sandbox'; blast(d.x, d.y, 80, d.s.burst * G.st.hpMul * dmul(d), DEF.sandbox.color, true); by = null; }
        }
      }
      if (d.type === 'heur' && !disabled(d)) {
        const r2 = d.s.reveal * d.s.reveal;
        for (const e of E) if (e.d.stealth && !e.revealed && d2(d, e) < r2) e.revealed = true;
      }
      if (d.type === 'wall' && d.hp <= 0 && d.rebuild > 0) {
        d.rebuild -= dt;
        if (d.rebuild <= 0) {
          d.hp = d.s.hp * .6;
          fxRing(d.x, d.y, 30, DEF.wall.color);
        }
      }
    }

    // Kalıcı alanlar
    by = 'bomb';
    for (const z of G.zones) {
      z.t += dt;
      const r2 = z.r * z.r;
      for (const e of E) {
        if (!e.dead && d2(e, z) < r2) {
          if (!(e.sh > 0)) e.slow = Math.min(e.slow, e.d.boss ? .8 : .6);
          hurt(e, z.dps * e.ck * dt, true);
        }
      }
    }
    G.zones = G.zones.filter(z => z.t < z.life);

    by = null;
    // Sıvı soğutma alanları
    for (const d of G.defs) {
      if (d.type !== 'cool' || disabled(d)) continue;
      by = 'cool';
      const s = d.s, oc = d.ocT > 0, r2 = s.range * s.range;
      let burst = false;
      if (s.frost) {
        d.ft = (d.ft ?? 3) - dt * rateM(d);
        if (d.ft <= 0) { d.ft = 3; burst = true; fxRing(d.x, d.y, s.range, '#bfe9ff'); }
      }
      for (const e of E) {
        if (e.dead || d2(d, e) > r2) continue;
        if (!(e.sh > 0) || s.abs0) {
          const sl = (oc ? Math.max(.85, s.slow) : s.slow) * (e.d.boss ? .5 : 1);
          e.slow = Math.min(e.slow, 1 - sl);
        }
        e.chill = .25;
        if (s.brittle) e.brit = .25;
        if (s.thaw) e.thaw = .25;
        if (burst) stunE(e, e.d.boss ? .12 : .5);
        hurt(e, s.dmg * e.ck * (oc ? 2 : 1) * (1 + d.rB) * dmul(d) * dt, true);
      }
    }

    by = null;
    // Düşman hareketi, tuzaklar ve duvarlar
    for (const e of E) {
      if (e.dead) continue;
      e.mark -= dt;
      e.stun -= dt;
      e.stunImm -= dt;
      e.chill -= dt;
      e.brit -= dt;
      e.thaw -= dt;

      if (e.d.dash) {
        e.dt = (e.dt ?? 1 + Math.random() * 2) - dt;
        e.dashT = (e.dashT || 0) - dt;
        if (e.dt <= 0) {
          e.dt = 2.4 + Math.random() * 1.4;
          e.dashT = .6;
          if (G.fx.length < 600) G.fx.push({ kind:'ring', x:e.x, y:e.y, r:16, t:0, life:.25, color:e.d.color });
        }
      }
      if (e.d.clone && !e.gen) {
        e.ct = (e.ct ?? 3.5) - dt;
        if (e.ct <= 0) {
          e.ct = 4.5;
          if (E.length < 180) {
            const c = makeEnemy(e.type, e.from, e.to, e.e, Math.max(0, e.t - 12), e.hs, e.ck);
            c.gen = 1;
            c.ct = 4.5;
            c.back = e.back;
            if (G.fx.length < 600) G.fx.push({ kind:'ring', x:e.x, y:e.y, r:14, t:0, life:.35, color:e.d.color });
          }
        }
      }

      if (e.d.heal) {
        e.ht = (e.ht ?? .6) - dt;
        if (e.ht <= 0) {
          e.ht = 1.2;
          const r2 = 85 * 85;
          for (const o of E) {
            if (!o.dead && o !== e && !o.d.boss && d2(o, e) < r2) {
              o.hp = Math.min(o.max, o.hp + o.max * .1);
            }
          }
          if (G.fx.length < 600) G.fx.push({ kind:'ring', x:e.x, y:e.y, r:85, t:0, life:.45, color:'#d9b44a' });
        }
      }
      if (e.d.spawner) {
        e.st = (e.st ?? 2) - dt;
        if (e.st <= 0) {
          e.st = 2.4;
          for (let i = 0; i < 2; i++) {
            makeEnemy('mini', e.from, e.to, e.e, Math.max(0, e.t - 8 - i * 6), e.hs);
          }
        }
      }

      const traps = e.e.traps;
      for (let i = 0; i < traps.length && !e.dead; i++) {
        const p = traps[i];
        if (Math.abs(p.sa - e.sa) >= 9 + e.d.r) continue;
        const busy = p.n >= p.s.cap || p.proc > 0 || disabled(p);
        if (!busy && !e.d.boss && (!e.d.heavy || p.s.deep) && e.hp + (e.sh || 0) <= p.s.hold * e.ck * dmul(p)) capture(p, e);
        else if (p.s.sticky) e.slow = Math.min(e.slow, e.d.boss ? .75 : .5);
      }
      if (e.dead) continue;

      const walls = e.e.walls;
      for (let i = 0; i < walls.length; i++) {
        const w = walls[i];
        if (w.hp <= 0) continue;
        if (Math.abs(w.sa - e.sa) < 10 + e.d.r) {
          const oc = w.ocT > 0;
          if (!(e.sh > 0)) e.slow = Math.min(e.slow, 1 - (oc ? Math.max(.95, w.s.slow) : w.s.slow) * (e.d.boss ? .5 : 1));
          by = 'wall';
          hurt(e, w.s.dmg * e.ck * (oc ? 2 : 1) * (1 + w.rB) * dmul(w) * dt, true);
          by = null;
          w.hp -= dt * (e.d.boss ? 40 : 3 * e.ck) * (w.s.tough ? .5 : 1);
          if (w.hp <= 0) {
            w.hp = 0;
            fxRing(w.x, w.y, 30, '#8b968f');
            if (w.s.f2 === 'a') { w.rebuild = 8; H404.ui.toast(L('Güvenlik duvarı çöktü, 8 sn sonra onarılacak.')); }
            else H404.ui.toast(L('Bir güvenlik duvarı aşındı ve çöktü.'));
          }
        }
      }
      if (e.dead) continue;

      if (e.stun <= 0) e.t += e.d.speed * e.spd * e.slow * (e.dashT > 0 ? 3 : 1) * dt;
      e.f += (Math.random() - .5) * dt * 1.2;
      if (e.f > .8) e.f = .8;
      if (e.f < -.8) e.f = -.8;

      while (e.t >= e.e.len && !e.dead) {
        e.t -= e.e.len;
        const node = e.to;
        if (node.core) { coreHit(e); break; }
        const nx = mp.chooseNext(node);
        e.back = { from:e.from, to:node, e:e.e };
        e.from = node;
        e.to = nx.n;
        e.e = nx.e;
      }
      if (e.dead) continue;

      placeEnemy(e);
      const k = Math.min(1, dt * 12);
      e.rx += (e.x - e.rx) * k;
      e.ry += (e.y - e.ry) * k;
      e.flash -= dt;
    }
    if (G.mode !== 'battle') return;

    // Savunma ateşleri
    for (const d of G.defs) {
      const s = d.s;
      by = d.type;
      d.pop = Math.max(0, d.pop - dt);
      d.kick = Math.max(0, (d.kick || 0) - dt * 5);
      if (d.type === 'wall' || d.type === 'sandbox' || d.type === 'boost' || d.type === 'cool') continue;
      if (d.type === 'hunt') { updateHunt(d, dt); continue; }
      if (disabled(d)) continue;
      d.cd -= dt * rateM(d);
      if (d.cd > 0) continue;

      if (d.type === 'bomb') {
        const inR = inRange(d, s.range);
        if (!inR.length) continue;
        let best = null, bc = -1;
        const rr = s.radius * s.radius;
        for (let i = 0; i < Math.min(30, inR.length); i++) {
          const c = inR[Math.floor(Math.random() * inR.length)];
          let n = 0;
          for (const o of inR) if (d2(c, o) < rr) n++;
          if (n > bc) { bc = n; best = c; }
        }
        d.cd = s.rate;
        d.ang = Math.atan2(best.y - d.y, best.x - d.x);
        d.kick = 1;
        const Tt = Math.max(.35, Math.hypot(best.x - d.x, best.y - d.y) / 420);
        G.proj.push({
          kind:'shell', x:d.x, y:d.y, sx:d.x, sy:d.y, tx:best.x, ty:best.y, t:0, T:Tt, h:0,
          dmg:s.dmg * dmul(d), radius:s.radius, color:DEF.bomb.color,
          cluster:s.f1 === 'b', zone:s.f2 === 'a', big:true, stun:s.stun, ap:d.aB,
        });
        if (s.twin) {
          // İkinci paket: başka hedef varsa ona, yoksa aynı hedefe
          const others = inR.filter(e => e !== best);
          const o = others.length ? others[Math.floor(Math.random() * others.length)] : best;
          G.proj.push({
            kind:'shell', x:d.x, y:d.y, sx:d.x, sy:d.y, tx:o.x, ty:o.y, t:0, T:Math.max(.35, Math.hypot(o.x - d.x, o.y - d.y) / 420), h:0,
            dmg:s.dmg * dmul(d) * .6, radius:s.radius * .8, color:DEF.bomb.color, big:true, stun:s.stun, ap:d.aB,
          });
        }
        continue;
      }

      if (d.type === 'scan') {
        const targets = s.f1 === 'b' ? frontN(d, s.range, 2) : [s.f2 === 'b' ? toughest(d, s.range) : frontmost(d, s.range)];
        if (!targets[0]) continue;
        d.cd = s.rate;
        d.ang = Math.atan2(targets[0].y - d.y, targets[0].x - d.x);
        d.kick = 1;
        for (const tg of targets) {
          const a = Math.atan2(tg.y - d.y, tg.x - d.x);
          G.proj.push({
            kind:'bolt', x:d.x + Math.cos(a) * 15, y:d.y + Math.sin(a) * 15, px:d.x, py:d.y,
            tgt:tg, tx:tg.x, ty:tg.y, spd:760, dmg:s.dmg * dmul(d),
            color:DEF.scan.color, pierce:s.f1 === 'a', mark:s.f2 === 'a', ap:!!(s.ap || d.aB),
          });
        }
        Snd.play('shot');
        continue;
      }

      if (d.type === 'heur') {
        const targets = s.f2 === 'b' ? frontN(d, s.range, 3) : [frontmost(d, s.range)];
        if (!targets[0]) continue;
        d.cd = s.rate;
        d.ang = Math.atan2(targets[0].y - d.y, targets[0].x - d.x);
        d.kick = 1;
        const mult = e => (s.f1 === 'b' && e.d.stealth ? 2.2 : 1) * dmul(d);
        for (const tg of targets) {
          if (s.f2 === 'a') {
            const a = Math.atan2(tg.y - d.y, tg.x - d.x), ex = d.x + Math.cos(a) * s.range, ey = d.y + Math.sin(a) * s.range;
            const ux = Math.cos(a), uy = Math.sin(a);
            for (const e of G.enemies) {
              if (e.dead || !visible(e)) continue;
              const px = e.x - d.x, py = e.y - d.y, along = px * ux + py * uy;
              if (along < 0 || along > s.range) continue;
              if (Math.abs(px * uy - py * ux) < 9 + e.d.r) hurt(e, s.dmg * mult(e) * (e === tg ? 1 : e.ck), false, !!(s.ap || d.aB));
            }
            G.fx.push({ kind:'beam', x:d.x, y:d.y, x2:ex, y2:ey, t:0, life:.2, color:DEF.heur.color, w:3 });
          } else {
            hurt(tg, s.dmg * mult(tg), false, !!(s.ap || d.aB));
            G.fx.push({ kind:'beam', x:d.x, y:d.y, x2:tg.x, y2:tg.y, t:0, life:.18, color:DEF.heur.color, w:2 });
          }
        }
        Snd.play('beam');
        continue;
      }

      if (d.type === 'rail') {
        const tg = toughest(d, s.range);
        if (!tg) continue;
        const second = s.twin && d.tw;
        d.tw = s.twin && !second;
        d.cd = d.tw ? .32 : s.rate;
        d.ang = Math.atan2(tg.y - d.y, tg.x - d.x);
        d.kick = 1;
        const ux = Math.cos(d.ang), uy = Math.sin(d.ang), half = s.wide ? 20 : 10, L = s.range * 1.15;
        const base = s.dmg * dmul(d) * (second ? .5 : 1);
        for (const e of G.enemies) {
          if (e.dead || !visible(e)) continue;
          const px = e.x - d.x, py = e.y - d.y, along = px * ux + py * uy;
          if (along < 0 || along > L || Math.abs(px * uy - py * ux) > half + e.d.r) continue;
          let dm = base * (s.bossX && e.d.boss ? 2 : 1) * (e === tg ? 1 : e.ck);
          if (s.shBreak && e.sh > 0) dm *= 3;
          hurt(e, dm, false, true);
          if (s.stunR && !e.dead) stunE(e, e.d.boss ? .15 : .5);
        }
        G.fx.push({ kind:'beam', x:d.x, y:d.y, x2:d.x + ux * L, y2:d.y + uy * L, t:0, life:.3, color:DEF.rail.color, w:s.wide ? 7 : 4 });
        G.trauma = Math.min(1, G.trauma + .05);
        Snd.play('beam');
        continue;
      }

      if (d.type === 'rollback') {
        const list = inRange(d, s.range).sort((a, b) => a.dc - b.dc).slice(0, s.targets);
        if (!list.length) continue;
        d.cd = s.rate;
        d.kick = 1;
        for (const e of list) {
          G.fx.push({ kind:'beam', x:d.x, y:d.y, x2:e.x, y2:e.y, t:0, life:.25, color:DEF.rollback.color, w:2 });
          if (s.purge && (e.ghost || e.gen > 0)) { kill(e); continue; }
          pushBack(e, s.push * (e.d.boss && !s.bossFull ? .3 : 1));
          if (s.freeze) stunE(e, e.d.boss ? .3 : 1);
          if (s.dmgPct) hurt(e, e.max * (e.d.boss ? .02 : s.dmgPct), false, true);
          if (G.fx.length < 600) G.fx.push({ kind:'ring', x:e.x, y:e.y, r:e.d.r + 10, t:0, life:.35, color:DEF.rollback.color });
        }
        fxRing(d.x, d.y, 30, DEF.rollback.color);
        Snd.play('sweep');
        continue;
      }

      if (d.type === 'zap') {
        const tgt = frontmost(d, s.range);
        if (!tgt) continue;
        d.cd = s.rate;
        d.kick = 1;
        const pts = [{ x:d.x, y:d.y }], hit = new Set();
        let cur = tgt, dmg = s.dmg * dmul(d);
        for (let b = 0; b <= s.bounces && cur; b++) {
          hurt(cur, dmg, false, !!(s.ap || d.aB));
          hit.add(cur);
          pts.push({ x:cur.x, y:cur.y });
          if (s.f2 === 'a') stunE(cur, cur.d.boss ? .15 : .4);
          if (s.f2 === 'b') dmg *= 1.15;
          let nb = null, nd = 95 * 95 * cur.ck;
          for (const o of G.enemies) {
            if (o.dead || hit.has(o) || !visible(o)) continue;
            const q = d2(cur, o);
            if (q < nd) { nd = q; nb = o; }
          }
          cur = nb;
        }
        G.fx.push({ kind:'chain', pts, t:0, life:.22, color:DEF.zap.color });
        Snd.play('zap');
      }
    }

    // Mermiler (bolt: Tarayıcı, shell: Karantina)
    for (const p of G.proj) {
      by = p.kind === 'bolt' ? 'scan' : 'bomb';
      if (p.kind === 'bolt') {
        if (p.tgt && !p.tgt.dead) { p.tx = p.tgt.x; p.ty = p.tgt.y; }
        const dx = p.tx - p.x, dy = p.ty - p.y, L = Math.hypot(dx, dy), st = p.spd * dt;
        p.px = p.x;
        p.py = p.y;
        if (L <= st) { p.done = true; boltHit(p); }
        else { p.x += dx / L * st; p.y += dy / L * st; }
      } else {
        p.t += dt;
        const k = Math.min(1, p.t / p.T);
        p.x = p.sx + (p.tx - p.sx) * k;
        p.y = p.sy + (p.ty - p.sy) * k;
        p.h = Math.sin(k * Math.PI) * (p.big ? 42 : 14);
        if (k >= 1) {
          p.done = true;
          blast(p.tx, p.ty, p.radius, p.dmg, p.color, p.big, p.stun, p.ap);
          if (p.zone) G.zones.push({ x:p.tx, y:p.ty, r:p.radius * .9, t:0, life:3, dps:p.dmg * .5 });
          if (p.cluster) {
            for (let i = 0; i < 3; i++) {
              const a = Math.random() * TAU, r = 40 + Math.random() * 20;
              G.proj.push({
                kind:'shell', x:p.tx, y:p.ty, sx:p.tx, sy:p.ty,
                tx:p.tx + Math.cos(a) * r, ty:p.ty + Math.sin(a) * r, t:0, T:.22, h:0,
                dmg:p.dmg * .5, radius:p.radius * .6, color:p.color, ap:p.ap,
              });
            }
          }
        }
      }
    }
    by = null;
    G.proj = G.proj.filter(p => !p.done);
    G.enemies = G.enemies.filter(e => !e.dead);

    if (!G.endless && G.si >= G.spawns.length && !G.enemies.length) endStage(true);
  }

  function updateFx(dt) {
    const G = state.G;
    if (!G) return;
    for (const f of G.fx) {
      f.t += dt;
      if (f.vx !== undefined) {
        f.x += f.vx * dt;
        f.y += f.vy * dt;
        f.vx *= .9;
        f.vy *= .9;
      }
    }
    G.fx = G.fx.filter(f => f.t < f.life);
    G.coreFlash = Math.max(0, G.coreFlash - dt);
    G.trauma = Math.max(0, G.trauma - dt * 1.6);
    if (G.mode === 'prep') for (const d of G.defs) d.pop = Math.max(0, d.pop - dt);
  }

  // ------------------ bölüm sonu ve duraklatma ------------------
  function endStage(win) {
    const G = state.G;
    if (!G || G.mode === 'end') return;
    G.mode = 'end';
    G.build = null;
    H404.ui.hidePop();
    H404.ui.setInfo();
    if (G.endless) {
      const earned = Math.floor(G.kills * .15 * G.sys.loot) + G.wave * 25;
      state.save.pts += earned;
      const prev = state.save.benchBest || { time:0, kills:0, wave:0 };
      const sec = Math.floor(G.time);
      G.newRecord = sec > prev.time;
      if (G.newRecord) state.save.benchBest = { time:sec, kills:G.kills, wave:G.wave };
      G.mkBench = sv.claimBench(G.wave);
      sv.store();
      Snd.play(G.newRecord ? 'win' : 'lose');
      $('rNext').style.display = 'none';
      $('rRetry').className = 'key amber';
      $('rRetry').textContent = L('Yeniden dene');
      const g0 = G;
      setTimeout(() => {
        if (state.G !== g0) return;
        H404.ui.show('sResult');
        H404.ui.renderBench(earned);
      }, 700);
      return;
    }
    const pct = Math.round(G.integ / G.integMax * 100);
    const prevBest = state.save.best[G.st.id] || 0;
    G.perfect = win && pct === 100;
    G.perfBonus = (G.perfect && prevBest < 100) ? Math.round(G.st.bonus * .25) : 0;
    let earned = Math.floor(G.killW / WAVE.spawnK * .12 * G.sys.loot) + (win ? G.st.bonus : 0) + G.perfBonus;
    // Yenilgi de ilerletir: en az, ağaçtaki en ucuz yükseltme kadar (ileri bölümlerde bonusun %25'i) Yama
    if (!win) earned = Math.max(earned, data.TIER_COST[0], Math.round(G.st.bonus * .25));
    state.save.pts += earned;
    G.firstClear = false;
    if (win) {
      G.firstClear = !state.save.cleared[G.st.id];
      state.save.cleared[G.st.id] = true;
      state.save.best[G.st.id] = Math.max(prevBest, pct);
      G.mkParts = sv.claimParts();
    }
    sv.store();
    Snd.play(win ? 'win' : 'lose');
    $('rNext').style.display = win && STAGES[G.idx + 1] ? '' : 'none';
    $('rRetry').className = win ? 'key dark' : 'key amber';
    $('rRetry').textContent = win ? L('Tekrar') : L('Yeniden dene');
    const g0 = G;
    setTimeout(() => {
      if (state.G !== g0) return;
      H404.ui.show('sResult');
      win ? H404.ui.renderWin(earned) : H404.ui.renderLose(earned);
    }, 700);
  }

  function pauseGame() {
    const G = state.G;
    if (!G || G.mode === 'end' || H404.ui.tutor?.cardOpen()) return;
    G.paused = true;
    H404.ui.hidePop();
    pauseText();
    H404.ui.show('sPause');
  }

  // Duraklat ekranı metinleri (dil değişince de yenilenir)
  function pauseText() {
    const G = state.G;
    if (!G) return;
    const ps = $('pauseStage');
    if (ps) ps.textContent = `${stageCode(G.idx)} · ${G.endless ? L(G.st.name) : G.st.name}`;
    // Hazırlıkta yetenek ağacına doğrudan geçilebilir; savaşta tuş gizlenir
    H404.ui.disarmRetry?.();
    const prep = G.mode === 'prep';
    $('pUp').style.display = prep ? '' : 'none';
    $('pauseSub').textContent = prep
      ? L('Yetenek ağacına bakıp kurduğun düzene geri dönebilirsin.')
      : L('Savaş sürerken yükseltme yapılamaz.');
  }
  H404.onLang(pauseText);

  // Hazırlıkta yetenek ağacından dönüş: bölüm yeni değerlerle yeniden kurulur,
  // oyuncunun yerleştirdiği savunmalar aynı yerlerine geri konur
  function refreshPrep() {
    const G = state.G;
    if (!G || G.mode !== 'prep') return;
    const keep = G.defs.map(d => ({ type:d.type, x:d.x, y:d.y }));
    const speed = G.speed;
    startStage(G.idx);
    state.G.speed = speed;
    for (const k of keep) {
      const c = placeCheck(k.type, k.x, k.y);
      if (c.ok) placeDef(k.type, c, true);
    }
    state.G.build = null;
    state.G.fx = [];
    H404.ui.setInfo();
    H404.ui.hudTick(0, true);
  }

  function resume() {
    const G = state.G;
    if (!G) return;
    G.paused = false;
    H404.ui.hideScreens();
  }

  Object.assign(H404.sim, { canBuild,
    makeSpawns, crowd, startBudget, startStage, leaveGame, countOf, priceOf, priceAt, armyValue, placeCheck, placeDef, removeDef, sellDef, sellValue, defAt,
    selectBuild, beginBattle, overclock, ocMult, disabled, visible,
    placeEnemy, makeEnemy, spawnEnemy, hurt, kill, emp, capture, coreHit, useAbility, fxRing, pushBack,
    update, updateFx, endStage, pauseGame, resume, refreshPrep, ramCalc, ramFits, armyMem, prewarm, memOf,
  });
})(window.H404);
