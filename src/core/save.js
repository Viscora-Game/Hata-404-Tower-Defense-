/* =====================================================================
 *  ÇEKİRDEK — KAYIT, KİLİT KONTROLÜ VE İSTATİSTİK HESAPLAMALARI
 * ===================================================================== */
((H404) => {
  'use strict';

  const { state, data } = H404;
  const { DEF, TREE, TIER_COST, SYS_COST, TIER_GATE, OC, STAGES, MEM_CENTER, MEM_BRANCH, MK } = data;

  const SAVE_KEY = 'antivirus-savunmasi-v3';

  function freshSave() {
    return { v:3, pts:0, tree:{}, cleared:{}, best:{}, muted:false, vib:true, shake:true, music:true };
  }

  function loadSave() {
    try {
      const s = JSON.parse(localStorage.getItem(SAVE_KEY));
      if (s && s.v === 3) return s;
    } catch (e) {}
    return freshSave();
  }

  function store() {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(state.save));
    } catch (e) {}
  }

  // Başlangıç kaydını yükle
  state.save = loadSave();

  const T = key => state.save.tree[key] || (state.save.tree[key] = { l:0, f1:null, f2:null, f3:null, f4:null });
  // Test modu (ayarlar > sürüm etiketine 5 kez dokun): tüm bölümler, silahlar ve katmanlar açılır
  // Yalnız geliştiricide: bilgisayardaki yerel sunucu ya da 'HATA 404 Deneme' uygulaması. Yayındaki oyunda kapalı
  const testOk = (() => {
    try { if (window.HataNative && /deneme/.test(HataNative.version())) return true; } catch (e) {}
    return /^(localhost|127\.0\.0\.1|)$/.test(location.hostname);
  })();
  const testOpen = () => testOk && state.save.testOpen === true;
  const tierOpen = tier => testOpen() || !TIER_GATE[tier] || !!state.save.cleared[TIER_GATE[tier]];
  const nodeCost = (key, tier) => Math.round((TREE[key].sys ? SYS_COST : TIER_COST)[tier] * TREE[key].mul);
  const isUnlocked = t => testOpen() || !DEF[t] || !DEF[t].unlock || !!state.save.cleared[DEF[t].unlock];
  const benchOpen = () => testOpen() || !!state.save.cleared.cpu3;
  const stageOpen = i => testOpen() || i === 0 || !!state.save.cleared[STAGES[i - 1].id];
  const curStage = () => {
    const i = STAGES.findIndex((s, idx) => stageOpen(idx) && !state.save.cleared[s.id]);
    return i < 0 ? STAGES.length - 1 : i;
  };

  // ------------------ Bellek ağacı ve Mikrokod ------------------
  const memSave = () => {
    const s = state.save;
    s.mem ||= {}; s.mkPart ||= {};
    if (typeof s.mk !== 'number') s.mk = 0;
    return s;
  };
  const memHas = id => !!memSave().mem[id];
  const memNodes = () => [MEM_CENTER, ...MEM_BRANCH.flatMap(b => b.nodes)];
  const memNode = id => memNodes().find(n => n.id === id);
  // Önkoşul: ortadaki için yok, dalın ilki için orta, sonrakiler için daldaki önceki
  function memParent(id) {
    if (id === MEM_CENTER.id) return null;
    for (const b of MEM_BRANCH) {
      const i = b.nodes.findIndex(n => n.id === id);
      if (i >= 0) return i ? b.nodes[i - 1].id : MEM_CENTER.id;
    }
    return null;
  }
  function memState(id) {
    const n = memNode(id), s = memSave(), p = memParent(id);
    const owned = !!s.mem[id], open = !p || !!s.mem[p];
    return { owned, open, can:!owned && open && s.pts >= n.y && s.mk >= n.mk, needY:Math.max(0, n.y - s.pts), needMk:Math.max(0, n.mk - s.mk) };
  }
  function memBuy(id) {
    const n = memNode(id), st = memState(id), s = memSave();
    if (!st.can) return false;
    s.pts -= n.y; s.mk -= n.mk; s.mem[id] = 1;
    store();
    return true;
  }
  const memCanAny = () => memNodes().some(n => memState(n.id).can);
  // Kurulu düğümlerin oyun etkileri
  function memStats() {
    const h = memHas;
    return {
      capK:   1 + (h('ctl') ? .10 : 0) + (h('cap1') ? .15 : 0) + (h('cap2') ? .20 : 0) + (h('cap3') ? .30 : 0),
      useK:   1 - (h('eff1') ? .10 : 0) - (h('eff2') ? .10 : 0),
      ocFree: h('eff3'),
      freezeK:h('ecc1') ? .6 : 1,
      okAt:   h('ecc2') ? .3 : .4,
      slowK:  h('ecc3') ? .15 : .3,
      lagK:   h('ecc3') ? 1.5 : 1,
      eatK:   h('gc1') ? .7 : 1,
      eaterPay: h('gc2') ? 2 : 1,
      startK: h('gc3') ? 1.15 : 1,
    };
  }
  // Parça kusursuzluğu: 3 bölümünün en iyisi %100 olan ve ödülü alınmamış parçalar ödüllenir
  const partStages = part => STAGES.filter(s => s.part === part);
  const partPerfect = part => partStages(part).every(s => (state.save.best[s.id] || 0) >= 100);
  function claimParts() {
    const s = memSave(), got = [];
    for (const part of [...new Set(STAGES.map(x => x.part))]) {
      if (s.mkPart[part] || !partPerfect(part)) continue;
      s.mkPart[part] = 1; s.mk += 1; s.pts += MK.partYama;
      got.push(part);
    }
    if (got.length) store();
    return got;
  }
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
  const benchMkReady = () => memSave().mkDay !== today();
  function claimBench(wave) {
    const s = memSave();
    if (wave < MK.benchWave || !benchMkReady()) return false;
    s.mkDay = today(); s.mk += 1;
    store();
    return true;
  }

  // Ödüllü reklam (yalnız reklam içeren uygulama sürümünde): günde bir kez +1 Mikrokod
  const adMkReady = () => memSave().mkAdDay !== today();
  function claimAd() {
    const s = memSave();
    if (!adMkReady()) return false;
    s.mkAdDay = today(); s.mk += 1;
    store();
    return true;
  }

  function sysStats() {
    const t = T('sys');
    return {
      lv:      t.l,
      f1:      t.l >= 2 ? t.f1 : null,
      f2:      t.l >= 4 ? t.f2 : null,
      f3:      t.l >= 6 ? t.f3 : null,
      f4:      t.l >= 8 ? t.f4 : null,
      core:    100 + (t.l >= 1 ? 25 : 0) + (t.l >= 5 ? 50 : 0) + (t.l >= 6 && t.f3 === 'a' ? 75 : 0) + (t.l >= 7 ? 60 : 0) + (t.l >= 9 ? 80 : 0),
      charges: 1 + (t.l >= 2 && t.f1 === 'a' ? 1 : 0) + (t.l >= 6 && t.f3 === 'b' ? 1 : 0) + (t.l >= 8 && t.f4 === 'a' ? 1 : 0),
      ocDur:   t.l >= 8 && t.f4 === 'b' ? 6 : OC.dur,
      loot:    t.l >= 2 && t.f1 === 'b' ? 1.3 : 1,
      ocCool:  OC.cool * (t.l >= 3 ? .75 : 1) * (t.l >= 7 ? .8 : 1),
      noHeat:  t.l >= 4 && t.f2 === 'a',
      ocMult:  t.l >= 4 && t.f2 === 'b' ? 3.5 : 2.5,
    };
  }

  function dstats(type) {
    const t = T(type), b = DEF[type].base, s = { ...b, lv: t.l };
    let dm = 1, rm = 1;
    if (t.l >= 1) dm *= 1.25;
    if (t.l >= 3) { dm *= 1.25; s.count = b.count + 1; }
    if (t.l >= 5) { dm *= 1.4; rm *= 1.1; }
    if (t.l >= 7) { dm *= 1.5; s.count = b.count + 2; }
    if (t.l >= 9) dm *= 1.6;
    s.f1 = t.l >= 2 ? t.f1 : null;
    s.f2 = t.l >= 4 ? t.f2 : null;
    s.f3 = t.l >= 6 ? t.f3 : null;
    s.f4 = t.l >= 8 ? t.f4 : null;
    if (b.dmg) s.dmg = b.dmg * dm;
    if (b.range) s.range = b.range * rm;
    if (b.hp) s.hp = b.hp * dm;

    // Seçim III
    if (s.f3) switch (type) {
      case 'scan': if (s.f3 === 'a') s.rate *= .67; else { s.dmg *= 1.7; s.rate *= 1.15; } break;
      case 'hunt': if (s.f3 === 'a') s.agents += 1; else s.rate *= .6; break;
      case 'wall': if (s.f3 === 'a') s.hp *= 1.7; else s.dmg *= 2; break;
      case 'bomb': if (s.f3 === 'a') s.radius *= 1.35; else s.rate *= .6; break;
      case 'heur': if (s.f3 === 'a') { s.range *= 1.3; s.reveal *= 1.3; } else s.dmg *= 1.7; break;
      case 'zap':  if (s.f3 === 'a') s.bounces += 3; else s.dmg *= 1.6; break;
    }

    // Seçim IV (MB-02 kademesi)
    if (s.f4) switch (type) {
      case 'scan': if (s.f4 === 'a') s.ap = true; else s.rate /= 1.35; break;
      case 'hunt': if (s.f4 === 'a') s.agents += 2; else s.shock = true; break;
      case 'wall': if (s.f4 === 'a') s.tough = true; else s.dmg *= 1.8; break;
      case 'bomb': if (s.f4 === 'a') s.twin = true; else s.stun = .6; break;
      case 'heur': if (s.f4 === 'a') { s.ap = true; s.dmg *= 1.3; } else s.rate /= 1.5; break;
      case 'zap':  if (s.f4 === 'a') s.ap = true; else s.dmg *= 1.7; break;
    }

    // Seçim I–II ve özel ölçeklenen birimler
    switch (type) {
      case 'cool':
        s.slow = b.slow + (t.l >= 1 ? .05 : 0) + (t.l >= 3 ? .05 : 0) + (t.l >= 5 ? .05 : 0) + (t.l >= 9 ? .05 : 0);
        if (s.f1 === 'a') s.range *= 1.4;
        if (s.f1 === 'b') s.slow += .15;
        if (s.f2 === 'a') s.brittle = true;
        if (s.f2 === 'b') s.frost = true;
        if (s.f3 === 'a') s.range *= 1.3;
        if (s.f3 === 'b') s.dmg *= 2;
        if (s.f4 === 'a') s.abs0 = true;
        if (s.f4 === 'b') s.thaw = true;
        s.slow = Math.min(.8, s.slow);
        break;
      case 'rail':
        if (s.f1 === 'a') { s.dmg *= 1.6; s.rate *= 1.25; }
        if (s.f1 === 'b') s.twin = true;
        if (s.f2 === 'a') s.shBreak = true;
        if (s.f2 === 'b') s.rate *= .7;
        if (s.f3 === 'a') s.stunR = true;
        if (s.f3 === 'b') s.bossX = true;
        if (s.f4 === 'a') s.wide = true;
        if (s.f4 === 'b') s.rate *= .65;
        break;
      case 'rollback':
        s.push = b.push * (1 + (t.l >= 1 ? .25 : 0) + (t.l >= 3 ? .25 : 0) + (t.l >= 5 ? .3 : 0) + (t.l >= 7 ? .4 : 0) + (t.l >= 9 ? .5 : 0));
        if (s.f1 === 'a') s.targets += 2;
        if (s.f1 === 'b') { s.push *= 2; s.targets -= 1; }
        if (s.f2 === 'a') s.freeze = true;
        if (s.f2 === 'b') s.rate *= .65;
        if (s.f3 === 'a') s.bossFull = true;
        if (s.f3 === 'b') s.dmgPct = .08;
        if (s.f4 === 'a') s.range *= 1.35;
        if (s.f4 === 'b') s.purge = true;
        break;
      case 'scan': if (s.f2 === 'b') s.range *= 1.6; break;
      case 'hunt':
        if (s.f1 === 'a') { s.agents += 2; s.dmg *= .8; }
        if (s.f1 === 'b') { s.agents = Math.max(2, s.agents - 1); s.dmg *= 2.2; }
        if (s.f2 === 'b') { s.speed *= 1.5; s.range *= 1.3; }
        break;
      case 'wall':
        if (s.f1 === 'a') s.hp *= 2;
        if (s.f1 === 'b') s.dmg *= 3;
        if (s.f2 === 'b') s.slow = .88;
        break;
      case 'bomb':
        if (s.f1 === 'a') s.radius *= 1.5;
        if (s.f2 === 'b') { s.rate /= 2; s.dmg *= .75; }
        break;
      case 'heur': if (s.f1 === 'a') s.reveal *= 1.5; break;
      case 'sandbox':
        s.hold = b.hold * dm;
        s.cap = b.cap + (t.l >= 1 ? 2 : 0) + (t.l >= 3 ? 2 : 0) + (t.l >= 5 ? 3 : 0);
        if (t.l >= 5) s.reload *= .8;
        if (s.f1 === 'a') s.deep = true;
        if (s.f1 === 'b') s.sticky = true;
        if (s.f2 === 'a') s.burst = 70;
        if (s.f2 === 'b') s.reload *= .5;
        if (s.f3 === 'a') s.cap += 5;
        if (s.f3 === 'b') s.reload *= .6;
        if (t.l >= 7) s.cap += 4;
        if (s.f4 === 'a') s.cap += 6;
        if (s.f4 === 'b') s.reload *= .5;
        if (t.l >= 9) s.cap += 5;
        break;
      case 'boost':
        s.buff = b.buff + (t.l >= 1 ? .1 : 0) + (t.l >= 3 ? .1 : 0) + (t.l >= 5 ? .15 : 0);
        if (s.f1 === 'a') s.range *= 1.5;
        if (s.f1 === 'b') { s.buff += .25; s.range *= .7; }
        if (s.f2 === 'a') s.coolB = 1;
        if (s.f2 === 'b') s.dmgB = .25;
        if (s.f3 === 'a') s.buff += .2;
        if (s.f3 === 'b') s.range *= 1.4;
        if (t.l >= 7) s.buff += .2;
        if (s.f4 === 'a') s.buff += .25;
        if (s.f4 === 'b') s.apB = true;
        if (t.l >= 9) { s.buff += .2; s.range *= 1.15; }
        break;
      case 'zap':
        if (s.f1 === 'a') s.bounces += 4;
        if (s.f1 === 'b') { s.dmg *= 1.8; s.bounces -= 2; }
        break;
    }
    return s;
  }

  // Bilgi şeridi ve yetenek ağacı LED çubukları (9 kademe üst sınırlarına kalibreli)
  const curve = (v, max, p) => Math.pow(Math.min(1, v / max), p);

  // İstatistik etiketleri ve birimleri seçili dile çevrilir
  const localize = list => H404.lang !== 'en' ? list : list.map(x => ({
    ...x,
    l: H404.L(x.l),
    txt: typeof x.txt !== 'string' ? x.txt
      : x.txt.replace(/ sn$/, ' s').replace('/sn', '/s').replace(/ can$/, ' HP').replace(/%(\d+)/, '$1%'),
  }));

  function statList(type) {
    if (type === 'sys') {
      const s = sysStats();
      return localize([
        { l:'Bütünlük', f:s.core / 390,                 txt:s.core },
        { l:'Şarj',     f:s.charges / 4,                txt:s.charges },
        { l:'Aşırtma',  f:s.ocMult / 3.5,               txt:s.ocMult + '×' },
        { l:'Bekleme',  f:(OC.cool / s.ocCool) * .6,    txt:+s.ocCool.toFixed(1) + ' sn' },
      ]);
    }
    const s = dstats(type), b = DEF[type].base, o = [];
    if (type === 'wall') {
      o.push(
        { l:'Yavaşlatma',   f:s.slow,                         txt:`%${Math.round(s.slow * 100)}` },
        { l:'Yakma',        f:curve(s.dmg, b.dmg * 19.7, .55), txt:`${Math.round(s.dmg)}/sn` },
        { l:'Dayanıklılık', f:curve(s.hp,  b.hp * 11.2, .62),  txt:Math.round(s.hp) },
      );
    } else if (type === 'sandbox') {
      o.push(
        { l:'Tutma',    f:curve(s.hold, b.hold * 10.5, .55), txt:`${Math.round(s.hold)} can` },
        { l:'Kapasite', f:s.cap / 21,                  txt:s.cap },
        { l:'İşlem',    f:(b.reload / s.reload) / 4.2, txt:`${s.reload.toFixed(1)} sn` },
      );
    } else if (type === 'cool') {
      o.push(
        { l:'Yavaşlatma', f:s.slow / .8,                        txt:`%${Math.round(s.slow * 100)}` },
        { l:'Soğutma',    f:curve(s.dmg, b.dmg * 21, .55),       txt:`${s.dmg.toFixed(1)}/sn` },
        { l:'Alan',       f:s.range / (b.range * 2),             txt:Math.round(s.range) },
      );
    } else if (type === 'rollback') {
      o.push(
        { l:'İtme',   f:s.push / (b.push * 5.4),       txt:Math.round(s.push) },
        { l:'Hedef',  f:s.targets / 5,                 txt:s.targets },
        { l:'Menzil', f:s.range / (b.range * 1.6),     txt:Math.round(s.range) },
        { l:'Hız',    f:(b.rate / s.rate) / 1.6,       txt:`${s.rate.toFixed(1)} sn` },
      );
    } else if (type === 'boost') {
      o.push(
        { l:'Destek', f:s.buff / 1.3,              txt:`+%${Math.round(s.buff * 100)}` },
        { l:'Alan',   f:s.range / (b.range * 2.31), txt:Math.round(s.range) },
      );
    } else {
      o.push(
        { l:'Hasar',  f:curve(s.dmg, b.dmg * 10.5, .65), txt:+s.dmg.toFixed(1) },
        { l:'Menzil', f:s.range / (b.range * 1.8),      txt:Math.round(s.range) },
        { l:'Hız',    f:(b.rate / s.rate) / 3.4,        txt:`${(1 / s.rate).toFixed(1)}/sn` },
      );
      if (s.agents)  o.push({ l:'Ajan',    f:s.agents / 6,                txt:s.agents });
      if (s.radius)  o.push({ l:'Yarıçap', f:s.radius / (b.radius * 2.05), txt:Math.round(s.radius) });
      if (s.bounces) o.push({ l:'Sıçrama', f:s.bounces / 12,              txt:s.bounces });
    }
    return localize(o);
  }

  // Yetenek ağacı düğüm sorguları
  function spentOn(k) {
    const t = T(k);
    let sum = 0;
    for (let i = 0; i < t.l; i++) sum += nodeCost(k, i);
    return sum;
  }
  const forkKey = tier => tier === 1 ? 'f1' : tier === 3 ? 'f2' : tier === 5 ? 'f3' : tier === 7 ? 'f4' : null;
  function canAffordNext(k) {
    const t = T(k);
    return t.l < TREE[k].nodes.length && tierOpen(t.l) && isUnlocked(k) && state.save.pts >= nodeCost(k, t.l);
  }
  function nodeState(k, tier, choice) {
    const t = T(k), fk = forkKey(tier), chosen = fk ? t[fk] : null;
    const owned = t.l > tier && (!choice || chosen === choice);
    const excl = t.l > tier && !!choice && chosen !== choice;
    const gated = !tierOpen(tier);
    const next = t.l === tier && isUnlocked(k) && !gated;
    return { owned, excl, next, gated, can: next && state.save.pts >= nodeCost(k, tier) };
  }
  const nodeOf = (k, tier, choice) => {
    const n = TREE[k].nodes[tier];
    return Array.isArray(n) ? n[choice === 'b' ? 1 : 0] : n;
  };
  function defaultSel(k) {
    const t = T(k), tier = Math.min(t.l, TREE[k].nodes.length - 1), fk = forkKey(tier);
    return { k, tier, choice: fk ? (t[fk] || 'a') : null };
  }

  Object.assign(H404.save, {
    SAVE_KEY, freshSave, loadSave, store, T, tierOpen, nodeCost, isUnlocked, benchOpen,
    stageOpen, curStage, sysStats, dstats, statList,
    memSave, memHas, memNodes, memNode, memParent, memState, memBuy, memCanAny, memStats,
    partStages, partPerfect, claimParts, claimBench, benchMkReady, testOk, testOpen, adMkReady, claimAd,
    spentOn, forkKey, canAffordNext, nodeState, nodeOf, defaultSel,
  });
})(window.H404);
