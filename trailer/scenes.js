// Fragman sahneleri. Her sahne: dur (sn), setup(page, step), actions [{ t, fn(page, step) }].
// Sayfa içinde window.D (director.js) ve window.H404 kullanılır.
const at = (t, fn, arg) => ({ t, fn: page => page.evaluate(fn, arg) });

// Fareyi (sahte parmakla) t0'dan itibaren dur sn içinde a → b taşıyan kare kare eylemler.
// a / b: { sel } (öğe merkezi) ya da { x, y } (CSS px) ya da { wx, wy } (oyun dünyası koordinatı)
function drag(t0, dur, a, b, { press = true } = {}) {
  const st = {};
  const pos = async (page, p) => {
    if (p.sel) { const bb = await page.locator(p.sel).first().boundingBox(); return { x:bb.x + bb.width / 2, y:bb.y + bb.height / 2 }; }
    if (p.spot) return page.evaluate(([t, x, y]) => { const s = D.spot(t, x, y); return H404.view.toScreen(s.x, s.y); }, [p.spot, p.wx, p.wy]);
    if (p.wx !== undefined) return page.evaluate(([x, y]) => H404.view.toScreen(x, y), [p.wx, p.wy]);
    return p;
  };
  const acts = [{ t:t0, fn: async page => {
    st.a = await pos(page, a); st.b = await pos(page, b);
    await page.evaluate(() => D.cursor(true));
    await page.mouse.move(st.a.x, st.a.y);
    if (press) await page.mouse.down();
  } }];
  const n = Math.round(dur * 60);
  for (let i = 1; i <= n; i++) {
    const k = i / n, e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
    acts.push({ t:t0 + i / 60, fn: page => page.mouse.move(st.a.x + (st.b.x - st.a.x) * e, st.a.y + (st.b.y - st.a.y) * e) });
  }
  if (press) acts.push({ t:t0 + dur + 1 / 60, fn: page => page.mouse.up() });
  return acts;
}
// Bir öğeye parmakla gidip dokun
function tap(t0, sel, from) {
  return [...drag(t0, .35, from || { x:900, y:560 }, { sel }, { press:false }),
    { t:t0 + .4, fn: page => page.mouse.down() }, { t:t0 + .5, fn: page => page.mouse.up() }];
}

module.exports = {
  // 1 · Açılış kancası: Sıfırıncı Gün çekirdeğe yürüyor, savunmalar ateşte, kamera yakın planda
  hook: {
    dur:3.6,
    setup: async page => {
      await page.evaluate(() => {
        const G = D.stage(32), core = G.map.cores[0];
        D.autoPlace(['rail', 'zap', 'heur', 'bomb', 'cool', 'scan', 'rollback', 'scan', 'zap', 'bomb'], core.x - 120, core.y, 560, 16);
        H404.sim.beginBattle(); D.clean();
        G.bayt = 1840;
        D.spawn('zeroday', 1, 1.6, 0);
        const boss = G.enemies[G.enemies.length - 1];
        D.bringNear(boss, 520);
        for (const [t, n] of [['bot', 6], ['virus', 10], ['worm', 4], ['trojan', 2]]) D.spawn(t, n, .8);
        G.enemies.forEach((e, i) => { if (e !== boss) D.bringNear(e, 380 + (i * 37) % 420); });
        D.warm(.8);
        D.camSet(2.6, boss.rx - 40, boss.ry);
        D.follow(boss, 3, 70, 0, .06);
      });
    },
    actions: [
      at(.3, () => { H404.state.G.trauma = .45; }),
      at(1.6, () => { H404.state.G.trauma = .35; }),
      at(2.8, () => { H404.state.G.trauma = .55; }),
    ],
  },

  // 2 · Dalgalar: portlardan sürü giriyor, kamera portlardan tüm karta açılıyor
  waves: {
    dur:4,
    setup: async page => {
      await page.evaluate(() => {
        const G = D.stage(4);
        D.autoPlace(['scan', 'bomb', 'zap', 'scan', 'heur', 'hunt', 'cool', 'scan'], 800, 450, 900, 14);
        H404.sim.beginBattle(); D.clean();
        G.bayt = 960; G.wave = 3; G.nW = 7;
        for (let i = 0; i < 3; i++) { D.spawn('virus', 6, .7); D.spawn('worm', 3, .7); D.warm(.5); }
        const en = G.map.entries[0];
        D.camSet(2.3, en.x + 260, en.y);
        D.camTo(1, 800, 450, 3.2);
        D.allowToast = m => /^(Wave|Dalga)/.test(m);
      });
    },
    actions: [
      at(.2, () => H404.ui.toast(H404.L('Dalga {w}/{n}', { w:4, n:7 }))),
      ...[0, .4, .8, 1.2, 1.6, 2, 2.4, 2.8, 3.2].map(t => at(t, () => { D.spawn('virus', 3, .7); D.spawn(Math.random() < .5 ? 'bot' : 'worm', 2, .7); })),
    ],
  },

  // 3 · Kurulum: sağ panelden savunma sürükleyip haritaya bırakma, Bayt düşüyor
  build: {
    dur:4,
    setup: async page => {
      await page.evaluate(() => {
        const G = D.stage(15);
        D.autoPlace(['scan', 'hunt', 'scan', 'cool', 'scan'], 800, 450, 900, 6);
        D.placeOn('wall', 2, .5);
        D.clean();
        G.bayt = 1280;
        // Sürüklerken geçersiz noktada çıkan kırmızı uyarı yazısı fragmanda gizli (kurulum kuralları aynı)
        const pc = H404.sim.placeCheck;
        H404.sim.placeCheck = (...a) => { const r = pc(...a); if (!r.ok) r.why = ''; return r; };
        H404.ui.setRailHidden?.(false);
        D.camSet(1.3, 800, 470);
      });
    },
    actions: [
      ...drag(.25, .9, { sel:'#defs [data-type="bomb"]' }, { spot:'bomb', wx:760, wy:330 }),
      ...drag(1.75, .9, { sel:'#defs [data-type="zap"]' }, { spot:'zap', wx:1000, wy:560 }),
      ...drag(3.05, .7, { sel:'#defs [data-type="heur"]' }, { spot:'heur', wx:560, wy:600 }),
    ],
  },

  // 4 · RAM baskısı: bellek dolarken savunmalar takılıyor (mor yükleme yayı)
  ram: {
    dur:4.4,
    setup: async page => {
      await page.evaluate(() => {
        const G = D.stage(22);
        D.autoPlace(['scan', 'bomb', 'zap', 'heur', 'rail', 'cool', 'rollback', 'boost'], 800, 450, 900, 16);
        H404.sim.beginBattle(); D.clean();
        G.bayt = 420;
        let m = 0; for (const d of G.defs) m += H404.sim.memOf(d.type);
        G.ramCap = Math.round(m * 1.32 * 2) / 2;
        const c = D.center();
        for (let i = 0; i < 3; i++) { D.spawn('miner', 3, 1.6); D.spawn('replica', 3, 1.6); D.spawn('ddos', 2, 1.4); D.spawn('virus', 4, 1.2); }
        G.enemies.forEach((e, i) => D.bringTo(e, c.x + (i % 5 - 2) * 70, c.y + (i % 3 - 1) * 60, 140));
        D.warm(.5);
        H404.ui.hudTick(0, true);
        D.camSet(1.35, c.x, c.y);
        D.camTo(1.7, c.x, c.y, 4.2);
        window._ramC = c;
      });
    },
    actions: [
      ...[.2, .9, 1.6, 2.3].map(t => at(t, () => { const c = D.center(), G = H404.state.G, n0 = G.enemies.length;
        D.spawn('miner', 2, 1.6); D.spawn('replica', 2, 1.6); D.spawn('ddos', 2, 1.4);
        G.enemies.slice(n0).forEach((e, i) => D.bringTo(e, c.x + (i - 2) * 80, c.y, 220)); })),
      at(1.2, () => { const G = H404.state.G; G.defs.filter(d => d.type !== 'wall').slice(0, 3).forEach((d, i) => { d.lagW = .5 + i * .35; }); }),
      at(2.6, () => { const G = H404.state.G; G.defs.filter(d => d.type !== 'wall').slice(3, 6).forEach((d, i) => { d.lagW = .3 + i * .3; }); }),
    ],
  },

  // 5 · Güç: hız aşırtma, ardından Tam Tarama ile toplu temizlik
  power: {
    dur:4,
    setup: async page => {
      await page.evaluate(() => {
        const G = D.stage(9);
        D.autoPlace(['scan', 'zap', 'bomb', 'heur', 'scan', 'rail', 'cool', 'scan'], 800, 450, 900, 12);
        H404.sim.beginBattle(); D.clean();
        G.bayt = 740; G.charges = 2;
        const c = D.center();
        for (let i = 0; i < 4; i++) { D.spawn('virus', 10, 2); D.spawn('worm', 5, 2); D.spawn('bot', 4, 2); }
        G.enemies.forEach((e, i) => D.bringTo(e, c.x + Math.cos(i) * 200, c.y + Math.sin(i * 1.7) * 160, 230));
        D.warm(.3);
        const d0 = G.defs[0];
        D.camSet(2.1, (d0.x + c.x) / 2, (d0.y + c.y) / 2);
        window._pw = G.defs.slice(0, 4);
      });
    },
    actions: [
      ...[.25, .5, .75].map((t, i) => at(t, j => { const d = window._pw[j]; if (d) { H404.sim.overclock(d); } }, i)),
      at(.9, () => { const G = H404.state.G, c = D.center(), n0 = G.enemies.length; for (let i = 0; i < 2; i++) { D.spawn('virus', 10, 2); D.spawn('bot', 4, 2); }
        G.enemies.slice(n0).forEach((e, i) => D.bringTo(e, c.x + Math.cos(i) * 260, c.y + Math.sin(i) * 180, 260)); }),
      at(1.3, () => { const c = D.center(); D.camTo(1.25, c.x, c.y, 1.1); }),
      at(1.9, () => H404.sim.useAbility()),
      at(2.9, () => { const c = D.center(); D.camTo(1.45, c.x, c.y, 1.1); }),
    ],
  },

  // 6 · Patron: Komuta Sunucusu yakın planda düşüyor, ağır çekim
  boss: {
    dur:3.8,
    setup: async page => {
      await page.evaluate(() => {
        const G = D.stage(29), core = G.map.cores[0];
        D.autoPlace(['rail', 'zap', 'bomb', 'heur', 'rail', 'cool', 'scan', 'zap', 'bomb', 'scan'], core.x - 160, core.y, 620, 16);
        H404.sim.beginBattle(); D.clean();
        G.bayt = 2110;
        D.spawn('zeroday', 1, 1.4, 0);
        const boss = G.enemies[G.enemies.length - 1];
        D.bringNear(boss, 460);
        D.spawn('bot', 6, .8); D.spawn('virus', 8, .8);
        G.enemies.forEach((e, i) => { if (e !== boss) D.bringTo(e, boss.x, boss.y, 200); });
        D.warm(.5);
        window._boss = boss;
        D.camSet(2.6, boss.rx, boss.ry);
        D.follow(boss, 3.1, 30, 0, .07);
      });
    },
    actions: [
      at(1.4, () => { D.slow = .35; }),
      at(2.0, () => { const b = window._boss; if (!b.dead) { b.hp = Math.min(b.hp, 6); b.sh = 0; } }),
      at(2.15, () => { const b = window._boss; if (!b.dead) H404.sim.kill(b); D.follow(null); }),
      at(3.0, () => { D.slow = 1; }),
    ],
  },

  // 7 · Gelişim: yetenek ağacı ekranı → savunma ağacına yakınlaşma → Bellek sekmesi → düğüm kurma
  tree: {
    dur:5,
    setup: async page => {
      await page.evaluate(() => { H404.ui.openUpgrades('home'); });
    },
    actions: [
      ...tap(.5, '#defGrid [data-k="rail"]', { x:700, y:520 }),
      ...tap(1.9, '#tabs .upStep#bUpNext', { x:640, y:380 }),
      at(2.8, () => { document.querySelector('#bUpBack')?.click(); }),
      ...tap(3.15, '.upSeg [data-p="mem"]', { x:500, y:200 }),
      ...tap(3.95, '.mnd[data-id="cap2"]', { x:300, y:150 }),
      ...tap(4.45, '#bMemBuy', { x:500, y:300 }),
    ],
  },

  // 8 · Kusursuz bitiş: tarama raporu ve KUSURSUZ damgası
  win: {
    dur:2.8,
    setup: async page => {
      await page.evaluate(() => {
        const G = D.stage(8);
        D.autoPlace(['scan', 'bomb', 'zap', 'heur'], 800, 450, 900, 8);
        H404.sim.beginBattle(); D.clean();
        G.kills = 412; G.time = 162; G.bayt = 640;
        G.integ = G.integMax;
        H404.sim.endStage(true);
      });
    },
  },

  // 9 · Kapanış: ana ekran (logo çipi), kurguda "Google Play" yazısı eklenir
  end: {
    dur:3.4,
    setup: async page => {
      await page.evaluate(() => {
        H404.sim.leaveGame?.(); H404.ui.openHome();
        const st = document.createElement('style');
        st.textContent = '#sHome .hKeys,#sHome .hCorner,#sHome .hTop,#bFull,#bSound,#bSettings{opacity:0!important}';
        document.head.append(st);
      });
    },
  },
};
