/* =====================================================================
 *  ÇEKİRDEK — EKRAN / KAMERA ÖLÇEKLEME VE KOORDİNAT DÖNÜŞÜMLERİ
 * ===================================================================== */
((H404) => {
  'use strict';

  const { state, util } = H404;
  const { W, H, $ } = util;

  const cv = $('cv');
  const ctx = cv.getContext('2d');
  const view = { s:1, ox:0, oy:0, dpr:1, ev:1, dv:1 };
  const cam = { z:1, min:1, max:2.6, baseS:1, l:0, r:0, aw:100, ah:100 };

  // Sağ panel açıkken çekirdek panelin altında kalmasın: harita önce sola kayar,
  // girişler de sığmıyorsa gerektiği kadar küçülür. fit.k: 0 = tam genişlik, 1 = panele göre.
  const fit = { k:0, e:0, s:1, pr:0, x0:0, x1:W };
  const panelOpen = () => !!state.G && !$('game').classList.contains('railHid');
  function measureFit() {
    const G = state.G;
    if (!G) { fit.k = fit.e = 0; fit.s = cam.baseS; return; }
    const xs = G.map.nodes.filter(n => n.entry).map(n => n.x), cs = G.map.nodes.filter(n => n.core).map(n => n.x);
    fit.x0 = Math.max(0, Math.min(...xs) - 45);
    fit.x1 = Math.min(W, Math.max(...cs) + 50);
    fit.pr = innerWidth - $('railR').offsetWidth;
    fit.s = Math.min(cam.baseS, (fit.pr - cam.l - 6) / (fit.x1 - fit.x0));
  }
  const lerp = (a, b, k) => a + (b - a) * k;
  const scaleAt = z => lerp(cam.baseS, fit.s, fit.e) * z;

  function clampCam() {
    cam.z = Math.max(cam.min, Math.min(cam.max, cam.z));
    view.s = scaleAt(cam.z);
    const mw = W * view.s, mh = H * view.s, mid = cam.l + (cam.aw - mw) / 2;
    // Panel kapalı sınırlar
    let lo = mid, hi = mid;
    if (mw > cam.aw) { lo = cam.r - mw; hi = cam.l; }
    if (fit.e > 0) {
      // Panel açık sınırlar: girişler ve çekirdek sığıyorsa sabit konum, sığmıyorsa kaydırılabilir
      const core = fit.pr - 3 - fit.x1 * view.s, ent = cam.l + 3 - fit.x0 * view.s;
      let flo, fhi;
      if (core >= ent - .5) flo = fhi = Math.max(ent, Math.min(core, mid));
      else { flo = Math.min(core, fit.pr - mw); fhi = ent; }
      lo = lerp(lo, flo, fit.e); hi = lerp(hi, fhi, fit.e);
    }
    view.ox = Math.max(lo, Math.min(hi, view.ox));
    if (mh <= cam.ah) view.oy = (cam.ah - mh) / 2;
    else view.oy = Math.max(cam.ah - mh, Math.min(0, view.oy));
  }

  // Panel açılıp kapanınca harita yumuşakça yerine kayar (her karede çağrılır)
  function tickView(dt) {
    const to = panelOpen() ? 1 : 0;
    if (fit.k === to) return;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    fit.k = still ? to : to ? Math.min(1, fit.k + dt / .26) : Math.max(0, fit.k - dt / .26);
    fit.e = fit.k * fit.k * (3 - 2 * fit.k);
    clampCam();
  }

  // snap: bölüm yeni açılırken panel konumu geçişsiz uygulanır
  function layoutView(snap) {
    view.dpr = Math.min(2, state.dprCap || 2, window.devicePixelRatio || 1);
    cv.width = Math.round(innerWidth * view.dpr);
    cv.height = Math.round(innerHeight * view.dpr);
    view.gen = (view.gen || 0) + 1;
    const inGame = !!state.G;
    const l = inGame ? $('railL').getBoundingClientRect().right : 0;
    const r = innerWidth;
    const aw = Math.max(100, r - l), ah = innerHeight;
    const prevS = view.s || 1;
    const cx = (l + r) / 2, cy = ah / 2;
    const wx = (cx - view.ox) / prevS, wy = (cy - view.oy) / prevS;
    cam.l = l; cam.r = r; cam.aw = aw; cam.ah = ah;
    cam.baseS = Math.min(aw / W, ah / H);
    measureFit();
    if (snap === true) fit.k = fit.e = panelOpen() ? 1 : 0;
    if (!inGame || cam.z <= 1.001) {
      cam.z = 1;
      clampCam();
    } else {
      view.s = scaleAt(cam.z);
      view.ox = cx - wx * view.s;
      view.oy = cy - wy * view.s;
      clampCam();
    }
    // Küçük ekranlarda birimler okunur ve kolay dokunulur kalsın diye görsel büyütme (taban ölçeğe göre)
    view.ev = Math.min(1.75, Math.max(1, .68 / cam.baseS));
    // Savunmalar her ekranda yola göre benzer boyda: tablet ve masaüstünde 1.8×, telefonda 2×
    view.dv = Math.min(2, Math.max(1.8, .8 / cam.baseS));
    // Telefon ölçeği (harita çok küçük çiziliyor): düşmanlara en küçük ekran boyutu uygulanır
    view.small = cam.baseS < .45;
  }

  function zoomAt(newZ, cx, cy) {
    if (!state.G) return;
    const wx = (cx - view.ox) / view.s;
    const wy = (cy - view.oy) / view.s;
    cam.z = Math.max(cam.min, Math.min(cam.max, newZ));
    view.s = scaleAt(cam.z);
    view.ox = cx - wx * view.s;
    view.oy = cy - wy * view.s;
    clampCam();
  }

  function panBy(dx, dy) {
    if (!state.G || cam.z <= 1.001) return;
    view.ox += dx;
    view.oy += dy;
    clampCam();
  }

  function resetZoom() {
    cam.z = 1;
    clampCam();
  }

  const toWorld  = (cx, cy) => ({ x:(cx - view.ox) / view.s, y:(cy - view.oy) / view.s });
  const toScreen = (x, y)   => ({ x:view.ox + x * view.s,    y:view.oy + y * view.s });

  Object.assign(H404.view, { cv, ctx, view, cam, layoutView, tickView, zoomAt, panBy, resetZoom, toWorld, toScreen });
})(window.H404);
