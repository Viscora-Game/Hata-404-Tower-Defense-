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

  function clampCam() {
    cam.z = Math.max(cam.min, Math.min(cam.max, cam.z));
    view.s = cam.baseS * cam.z;
    const mw = W * view.s, mh = H * view.s;
    if (mw <= cam.aw) view.ox = cam.l + (cam.aw - mw) / 2;
    else view.ox = Math.max(cam.r - mw, Math.min(cam.l, view.ox));
    if (mh <= cam.ah) view.oy = (cam.ah - mh) / 2;
    else view.oy = Math.max(cam.ah - mh, Math.min(0, view.oy));
  }

  function layoutView() {
    view.dpr = Math.min(2, state.dprCap || 2, window.devicePixelRatio || 1);
    cv.width = Math.round(innerWidth * view.dpr);
    cv.height = Math.round(innerHeight * view.dpr);
    view.gen = (view.gen || 0) + 1;
    const inGame = !!state.G;
    const l = inGame ? $('railL').getBoundingClientRect().right : 0;
    // Harita sağ panelin altına uzanır: panel açılıp kapanınca boyut değişmez
    const r = innerWidth;
    const aw = Math.max(100, r - l), ah = innerHeight;
    const prevS = view.s || 1;
    const cx = (l + r) / 2, cy = ah / 2;
    const wx = (cx - view.ox) / prevS, wy = (cy - view.oy) / prevS;
    cam.l = l; cam.r = r; cam.aw = aw; cam.ah = ah;
    cam.baseS = Math.min(aw / W, ah / H);
    if (!inGame || cam.z <= 1.001) {
      cam.z = 1;
      view.s = cam.baseS;
      view.ox = l + (aw - W * view.s) / 2;
      view.oy = (ah - H * view.s) / 2;
    } else {
      view.s = cam.baseS * cam.z;
      view.ox = cx - wx * view.s;
      view.oy = cy - wy * view.s;
      clampCam();
    }
    // Küçük ekranlarda birimler okunur ve kolay dokunulur kalsın diye görsel büyütme (taban ölçeğe göre)
    view.ev = Math.min(1.75, Math.max(1, .68 / cam.baseS));
    view.dv = Math.min(2.05, Math.max(1, .76 / cam.baseS));
    // Telefon ölçeği (harita çok küçük çiziliyor): düşmanlara en küçük ekran boyutu uygulanır
    view.small = cam.baseS < .45;
  }

  function zoomAt(newZ, cx, cy) {
    if (!state.G) return;
    const wx = (cx - view.ox) / view.s;
    const wy = (cy - view.oy) / view.s;
    cam.z = Math.max(cam.min, Math.min(cam.max, newZ));
    view.s = cam.baseS * cam.z;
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

  Object.assign(H404.view, { cv, ctx, view, cam, layoutView, zoomAt, panBy, resetZoom, toWorld, toScreen });
})(window.H404);
