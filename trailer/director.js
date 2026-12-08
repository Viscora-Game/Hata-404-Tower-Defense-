// Fragman yönetmeni: oyun yüklendikten sonra sayfaya eklenir. Sahne kurma, kamera
// hareketi, düşman çağırma ve ses olaylarını (efekt miksajı için) kaydetme yardımcıları.
(() => {
  const H = window.H404;
  const { state, sim, view: vw, data, save: sv } = H;
  const D = window.D = {};

  // Bildirimler fragmanda dağınık durur: yalnız izin verilenler gösterilir
  const realToast = H.ui.toast;
  D.allowToast = null;
  H.ui.toast = msg => { if (D.allowToast && D.allowToast(msg)) realToast(msg); };

  // Oyun seslerini zaman damgasıyla kaydet (kurguda efekt yerleştirmek için)
  D.sfx = [];
  const play = H.audio.Snd.play.bind(H.audio.Snd);
  H.audio.Snd.play = (name, ...a) => { D.sfx.push({ t:window.__now(), name }); return play(name, ...a); };

  vw.cam.max = 3.4;

  // ---------- sahte dokunuş imleci (başsız çekimde gerçek imleç görünmez) ----------
  const cur = document.createElement('div');
  cur.id = 'fakeTouch';
  cur.style.cssText = 'position:fixed;left:0;top:0;width:34px;height:34px;margin:-17px 0 0 -17px;border-radius:50%;' +
    'background:rgba(255,255,255,.28);border:2.5px solid rgba(255,255,255,.92);box-shadow:0 2px 10px rgba(0,0,0,.55);' +
    'pointer-events:none;z-index:2147483647;display:none;transition:none';
  document.body.append(cur);
  let curT = 0;
  addEventListener('pointermove', e => { cur.style.left = e.clientX + 'px'; cur.style.top = e.clientY + 'px'; }, true);
  addEventListener('pointerdown', e => { cur.style.transform = 'scale(.78)'; cur.style.background = 'rgba(255,255,255,.5)'; }, true);
  addEventListener('pointerup', e => { cur.style.transform = ''; cur.style.background = 'rgba(255,255,255,.28)'; }, true);
  D.cursor = on => { cur.style.display = on ? 'block' : 'none'; };

  // ---------- kamera ----------
  const ease = k => k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
  D.camSet = (z, wx, wy) => {
    const { cam, view } = vw;
    cam.z = z;
    view.s = cam.baseS * z;
    view.ox = (cam.l + cam.r) / 2 - wx * view.s;
    view.oy = cam.ah / 2 - wy * view.s;
    if (z > 1.001) vw.panBy(0, 0);
    else { cam.z = 1; vw.resetZoom(); vw.layoutView(); }
  };
  D.camCur = () => {
    const { cam, view } = vw;
    return { z:cam.z, x:((cam.l + cam.r) / 2 - view.ox) / view.s, y:(cam.ah / 2 - view.oy) / view.s };
  };
  let camTw = null;
  D.camTo = (z, wx, wy, dur) => {
    const a = D.camCur();
    camTw = { a, b:{ z, x:wx, y:wy }, t0:window.__now(), dur:dur * 1000 };
  };
  window.__onFrame.push(now => {
    if (!camTw || !state.G) return;
    const k = Math.min(1, (now - camTw.t0) / camTw.dur), e = ease(k), { a, b } = camTw;
    D.camSet(a.z + (b.z - a.z) * e, a.x + (b.x - a.x) * e, a.y + (b.y - a.y) * e);
    if (k >= 1) camTw = null;
  });

  // Kamerayı bir düşmana kilitle (yumuşak takip); z: yakınlık, ox/oy: kadraj kayması
  let fol = null;
  D.follow = (e, z, ox = 0, oy = 0, k = .08) => { fol = e ? { e, z, ox, oy, k } : null; camTw = null; };
  window.__onFrame.push(() => {
    if (!fol || !state.G) return;
    const c = D.camCur(), { e, z, ox, oy, k } = fol;
    D.camSet(c.z + (z - c.z) * k, c.x + (e.rx + ox - c.x) * k, c.y + (e.ry + oy - c.y) * k);
  });
  // Yola göre çekirdeğe kalan mesafe: d (düğümde) + kenarda kalan
  D.toCore = e => e.to.d + (e.e.len - e.t);
  D.bringNear = (e, dist) => { for (let i = 0; i < 400 && D.toCore(e) > dist; i++) D.advance(e, 8); };

  // ---------- zaman akışı (ağır çekim) ----------
  // Ana döngü dt'yi gerçek kare aralığından alır; ağır çekimde simülasyonu biz ilerletiriz.
  D.slow = 1;
  const origUpdate = sim.update, origFx = sim.updateFx;
  sim.update = dt => origUpdate(dt * D.slow);
  sim.updateFx = dt => origFx(dt * D.slow);

  // ---------- sahne kurulum ----------
  D.stage = idx => {
    sim.startStage(idx);
    const G = state.G;
    G.spawns = []; G.si = 0;
    return G;
  };
  D.place = (type, x, y, near = 60) => {
    const G = state.G;
    G.bayt = Math.max(G.bayt, 1e6);
    for (let r = 0; r <= near; r += 6) {
      for (let i = 0; i < Math.max(1, r); i++) {
        const a = i / Math.max(1, r) * Math.PI * 2;
        const c = sim.placeCheck(type, x + Math.cos(a) * r, y + Math.sin(a) * r);
        if (c.ok) { sim.placeDef(type, c, true); return G.defs[G.defs.length - 1]; }
      }
    }
    return null;
  };
  // Kanal birimi (duvar / kum havuzu) bir kenarın belli oranına
  D.placeOn = (type, edgeIdx, frac) => {
    const G = state.G, E = G.map.edges[edgeIdx];
    G.bayt = Math.max(G.bayt, 1e6);
    const c = sim.placeCheck(type, E.a.x + E.ux * E.len * frac, E.a.y + E.uy * E.len * frac);
    if (c.ok) sim.placeDef(type, c, true);
    return c.ok;
  };
  D.spawn = (type, n = 1, hpK = 1, entryIdx = -1) => {
    const G = state.G;
    for (let i = 0; i < n; i++) {
      const en = G.map.entries[entryIdx >= 0 ? entryIdx : i % G.map.entries.length];
      sim.spawnEnemy(type, en, G.st.hpMul * hpK);
    }
  };
  // Düşmanı yolda ileri sar (çekirdeğe yakın bir patron vb.)
  D.advance = (e, dist) => {
    let left = dist;
    while (left > 0 && !e.dead) {
      const room = e.e.len - e.t;
      if (left < room) { e.t += left; left = 0; break; }
      left -= room;
      const node = e.to;
      if (node.core) { e.t = e.e.len - 1; break; }
      const nx = H.map.chooseNext(node);
      e.from = node; e.to = nx.n; e.e = nx.e; e.t = 0;
    }
    sim.placeEnemy(e); e.rx = e.x; e.ry = e.y;
  };
  // Simülasyonu görüntü almadan ileri sar (sahne ortasından başlamak için)
  D.warm = (sec, slow = 1) => {
    const n = Math.round(sec * 60);
    for (let i = 0; i < n; i++) { origUpdate(1 / 60 * slow); origFx(1 / 60 * slow); }
  };
  // Yola yakın, çok yol gören noktalara otomatik yerleşim (center çevresinde, radius içinde)
  D.autoPlace = (types, cx, cy, radius = 420, n = types.length) => {
    const G = state.G, pts = [], b0 = G.bayt;
    for (const E of G.map.edges) for (let t = 0; t <= E.len; t += 20) pts.push([E.a.x + E.ux * t, E.a.y + E.uy * t]);
    const spots = [];
    for (let y = 70; y < 880; y += 18) for (let x = 40; x < 1560; x += 18) {
      const d = Math.hypot(x - cx, y - cy);
      if (d > radius) continue;
      const ne = H.map.nearestEdge(G.map, x, y);
      if (!ne || ne.dd < 42 || ne.dd > 95) continue;
      let cov = 0; for (const [px, py] of pts) if ((px - x) ** 2 + (py - y) ** 2 < 140 * 140) cov++;
      spots.push({ x, y, s:cov - d * .02 });
    }
    spots.sort((a, b) => b.s - a.s);
    const out = [];
    let k = 0;
    for (const sp of spots) {
      if (out.length >= n) break;
      const type = types[k % types.length];
      G.bayt = 1e6;
      const c = sim.placeCheck(type, sp.x, sp.y);
      if (c.ok) { sim.placeDef(type, c, true); out.push(G.defs[G.defs.length - 1]); k++; }
    }
    G.bayt = b0;
    G.ramCap = Math.max(G.ramCap, Math.ceil(G.ramUsed / .55));
    H.sim.ramCalc(G);
    return out.length;
  };
  // Arayüzü fragmana hazırla: ipucu kapalı, bilgi şeridi sade
  D.clean = () => {
    const G = state.G;
    if (G) { G.ocHint = false; G.build = null; H.ui.setInfo(); }
  };
  // Verilen noktaya en yakın geçerli kurulum yeri (dünya koordinatı)
  D.spot = (type, x, y) => {
    for (let r = 0; r <= 160; r += 8) {
      const n = Math.max(1, Math.round(r / 6));
      for (let i = 0; i < n; i++) {
        const a = i / n * Math.PI * 2, c = sim.placeCheck(type, x + Math.cos(a) * r, y + Math.sin(a) * r);
        if (c.ok) return { x:c.x, y:c.y };
      }
    }
    return { x, y };
  };
  // Düşmanı yol boyunca bir noktanın yakınına sar
  D.bringTo = (e, x, y, r = 160) => {
    for (let i = 0; i < 500 && !e.dead && Math.hypot(e.x - x, e.y - y) > r && D.toCore(e) > 60; i++) D.advance(e, 8);
  };
  D.center = () => {
    const G = state.G, n = G.defs.length || 1;
    return G.defs.reduce((a, d) => ({ x:a.x + d.x / n, y:a.y + d.y / n }), { x:0, y:0 });
  };
  D.info = () => {
    const G = state.G;
    return G ? { mode:G.mode, en:G.enemies.length, defs:G.defs.length, integ:G.integ, bayt:Math.round(G.bayt), free:+G.ramFree.toFixed(2) } : null;
  };
})();
