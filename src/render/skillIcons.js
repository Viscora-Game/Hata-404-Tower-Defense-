/* =====================================================================
 *  ÇİZİM — YETENEK AĞACI SİMGELERİ (HER YETENEĞE ÖZGÜN TEKNİK SİMGE)
 *  Aynı ağaç içinde hiçbir iki farklı yetenek aynı simgeyi paylaşmaz.
 *  TREE verisine dokunmadan (v10 birebirliği korunur) düğüm koordinatından
 *  özgün simge kimliğini çözer.
 * ===================================================================== */
((H404) => {
  'use strict';

  const { util, gfx } = H404;
  const { TAU } = util;
  const { poly, circ, mkCanvas } = gfx;

  // (dal, kademe, çatal) → özgün simge eşlemesi
  const SKILL_ICON_MAP = {
    scan:    { '0':'dmg',     '1a':'pierce',    '1b':'twin',        '2':'dmg3',    '3a':'mark',      '3b':'snipe',       '4':'dmgrng',  '5a':'rapid',       '5b':'shell',       '6':'dmgbig' },
    hunt:    { '0':'dmg',     '1a':'swarm',     '1b':'heavy_drone', '2':'dmg3',    '3a':'prey',      '3b':'patrol',      '4':'dmgrng',  '5a':'spare_drone', '5b':'agile_drone', '6':'dmgbig' },
    wall:    { '0':'wall_s2', '1a':'thick',     '1b':'fire',        '2':'wall_s3', '3a':'repair',    '3b':'freeze',      '4':'wall_s4', '5a':'steel_core',  '5b':'meltdown',    '6':'wall_s5' },
    bomb:    { '0':'dmg',     '1a':'wide',      '1b':'cluster',     '2':'dmg3',    '3a':'linger',    '3b':'quick_load',  '4':'dmgrng',  '5a':'shockwave',   '5b':'belt_feed',   '6':'dmgbig' },
    heur:    { '0':'dmg',     '1a':'wideeye',   '1b':'sigbreak',    '2':'dmg3',    '3a':'ray',       '3b':'multi',       '4':'dmgrng',  '5a':'far_sight',   '5b':'dense_beam',  '6':'dmgbig' },
    zap:     { '0':'dmg',     '1a':'longchain', '1b':'surge',       '2':'dmg3',    '3a':'stun',      '3b':'stack',       '4':'dmgrng',  '5a':'arc_web',     '5b':'high_volt',   '6':'dmgbig' },
    sandbox: { '0':'cap',     '1a':'deep',      '1b':'sticky',      '2':'cap3',    '3a':'burst',     '3b':'fast_proc',   '4':'capfast', '5a':'mega_pool',   '5b':'instant_proc','6':'cap5' },
    boost:   { '0':'buff',    '1a':'wideband',  '1b':'focus',       '2':'buff3',   '3a':'cool_net',  '3b':'dmgpatch',    '4':'buff4',   '5a':'strong_sig',  '5b':'wide_cov',    '6':'buff5' },
    sys:     { '0':'shield',  '1a':'battery',   '1b':'coins',       '2':'fan',     '3a':'sink',      '3b':'turbo',       '4':'shield2', '5a':'backup_core', '5b':'scan_charge', '6':'full_guard' },
    // Genişleme ağaçları (Sıvı Soğutma, Manyetik Ray, Sistem Geri Yükleme)
    cool:    { '0':'freeze',  '1a':'wide',      '1b':'sink',        '2':'dmg3',    '3a':'mark',      '3b':'shockwave',   '4':'dmgrng',  '5a':'fan',         '5b':'sticky',      '6':'dmgbig' },
    rail:    { '0':'dmg',     '1a':'shell',     '1b':'twin',        '2':'dmg3',    '3a':'sigbreak',  '3b':'battery',     '4':'dmgrng',  '5a':'stun',        '5b':'prey',        '6':'dmgbig' },
    rollback:{ '0':'buff',    '1a':'multi',     '1b':'shockwave',   '2':'buff3',   '3a':'freeze',    '3b':'quick_load',  '4':'buff4',   '5a':'prey',        '5b':'fire',        '6':'buff5' },
  };
  // Seçim IV (7a / 7b) ve Sürüm 6 (8): her ağaçta o ağaçta kullanılmamış simgeler
  const LATE_ICONS = {
    scan:    { '7a':'sigbreak',  '7b':'fast_lock',  '8':'dmg6' },
    hunt:    { '7a':'cool_net',  '7b':'stun',       '8':'dmg6' },
    wall:    { '7a':'shield',    '7b':'surge',      '8':'wall_s6' },
    bomb:    { '7a':'twin',      '7b':'stun',       '8':'dmg6' },
    heur:    { '7a':'deep',      '7b':'rapid',      '8':'dmg6' },
    zap:     { '7a':'sigbreak',  '7b':'battery',    '8':'dmg6' },
    sandbox: { '7a':'linger',    '7b':'turbo',      '8':'cap6' },
    boost:   { '7a':'twin',      '7b':'sigbreak',   '8':'buff6' },
    sys:     { '7a':'surge',     '7b':'fast_proc',  '8':'core3' },
    cool:    { '7a':'shield',    '7b':'sigbreak',   '8':'dmg6' },
    rail:    { '7a':'dense_beam','7b':'rapid',      '8':'dmg6' },
    rollback:{ '7a':'wide_cov',  '7b':'repair',     '8':'buff6' },
  };
  for (const k in LATE_ICONS) Object.assign(SKILL_ICON_MAP[k], LATE_ICONS[k]);

  function skillIconKey(treeKey, tier, choice, fallbackIc) {
    const slot = String(tier) + (choice || '');
    return (SKILL_ICON_MAP[treeKey] && SKILL_ICON_MAP[treeKey][slot]) || fallbackIc;
  }

  // ------------------ 24×24 çok renkli teknik simge çizici ------------------
  function drawIcon(g, name, x, y, size) {
    g.save();
    g.translate(x, y);
    g.scale(size / 24, size / 24);
    g.lineCap = 'round';
    g.lineJoin = 'round';

    const RED = '#ff6d54', AMB = '#ffb84d', GLD = '#ffe07a', WHT = '#f6f3e8';
    const CYN = '#6ee2ff', ICE = '#b0f2ff', GRN = '#7dff7a', LIM = '#b9e368';
    const PRP = '#d39ce6', COR = '#ff9a76', STL = '#cbd4cf', DRK = '#1c2721';

    const L = (col, lw, ...p) => {
      g.strokeStyle = col; g.lineWidth = lw;
      g.beginPath(); g.moveTo(p[0], p[1]);
      for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]);
      g.stroke();
    };
    const C = (cx, cy, r, col, fill = true, lw = 1.8) => {
      circ(g, cx, cy, r);
      if (fill) { g.fillStyle = col; g.fill(); }
      else { g.strokeStyle = col; g.lineWidth = lw; g.stroke(); }
    };
    const star = (pts, r0, r1, col, rot = -Math.PI / 2) => {
      g.fillStyle = col; g.beginPath();
      for (let i = 0; i < pts * 2; i++) {
        const r = i % 2 ? r0 : r1, a = rot + i * Math.PI / pts;
        g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      g.closePath(); g.fill();
    };
    const dart = (dx, dy, s, col = STL, tip = CYN) => {
      g.fillStyle = col; g.beginPath();
      g.moveTo(dx + s, dy); g.lineTo(dx - s * .75, dy - s * .78); g.lineTo(dx - s * .28, dy); g.lineTo(dx - s * .75, dy + s * .78);
      g.closePath(); g.fill();
      C(dx + s * .25, dy, Math.max(.8, s * .2), tip, true);
    };
    const shieldPath = () => {
      g.beginPath(); g.moveTo(0, -10.8); g.lineTo(8.8, -7.2); g.lineTo(8.2, 2);
      g.quadraticCurveTo(5.8, 8.4, 0, 11); g.quadraticCurveTo(-5.8, 8.4, -8.2, 2); g.lineTo(-8.8, -7.2); g.closePath();
    };
    const arrowArc = (r, a0, a1, col, lw = 2.1) => {
      g.strokeStyle = col; g.fillStyle = col; g.lineWidth = lw;
      g.beginPath(); g.arc(0, 0, r, a0, a1); g.stroke();
      const ex = Math.cos(a1) * r, ey = Math.sin(a1) * r, ta = a1 + Math.PI / 2;
      g.beginPath();
      g.moveTo(ex + Math.cos(ta) * 3.4, ey + Math.sin(ta) * 3.4);
      g.lineTo(ex + Math.cos(ta - 2.2) * 3.8, ey + Math.sin(ta - 2.2) * 3.8);
      g.lineTo(ex + Math.cos(ta + 2.2) * 3.8, ey + Math.sin(ta + 2.2) * 3.8);
      g.closePath(); g.fill();
    };
    const brickWall = (y, hh, rim = STL, fill = '#4b5a54') => {
      g.fillStyle = fill; g.beginPath(); g.roundRect(-10, y, 20, hh, 1.5); g.fill();
      g.strokeStyle = rim; g.lineWidth = 1.4; g.stroke();
      const mid = y + hh / 2;
      L(DRK, 1.2, -9.5, mid, 9.5, mid);
      L(DRK, 1.2, 0, y + .5, 0, mid);
      L(DRK, 1.2, -4.8, mid, -4.8, y + hh - .5);
      L(DRK, 1.2, 4.8, mid, 4.8, y + hh - .5);
    };

    switch (name) {
      // ================================================================
      //  DOĞRUSAL SÜRÜM KADEMELERİ (Sürüm 2 → 3 → 4 → 5 görsel evrimi)
      // ================================================================
      case 'dmg':
        star(8, 4.2, 9.8, RED);
        star(8, 2.3, 5.8, AMB);
        C(0, 0, 2.2, WHT);
        break;

      case 'dmg3':
        // Sürüm 3 (+hasar & +1 hak): yeşil-altın rütbe çerçeveli kırmızı patlama
        g.strokeStyle = GRN; g.lineWidth = 1.6;
        g.beginPath(); g.arc(0, 0, 10.2, -2.55, -.59); g.stroke();
        g.beginPath(); g.arc(0, 0, 10.2, .59, 2.55); g.stroke();
        star(8, 3.6, 8.2, RED);
        star(8, 2, 5.2, GLD);
        C(0, 0, 2, WHT);
        break;

      case 'dmgrng':
        // Sürüm 4 (+hasar & +menzil)
        g.strokeStyle = CYN; g.lineWidth = 1.8;
        for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(0, 0, 10.2, i * Math.PI / 2 + .24, (i + 1) * Math.PI / 2 - .24); g.stroke(); }
        L(CYN, 1.4, 0, -11.5, 0, -8.5); L(CYN, 1.4, 0, 8.5, 0, 11.5);
        L(CYN, 1.4, -11.5, 0, -8.5, 0); L(CYN, 1.4, 8.5, 0, 11.5, 0);
        star(8, 2.8, 6.5, RED);
        star(8, 1.4, 3.6, GLD);
        break;

      case 'dmgbig':
        // Sürüm 5 (nihai hasar & +1 hak)
        star(8, 5.4, 11.4, RED);
        star(8, 3.8, 8.4, AMB, -Math.PI / 2 + Math.PI / 8);
        star(6, 2.2, 5.2, GLD);
        C(0, 0, 2.2, WHT);
        break;

      // ================================================================
      //  TARAYICI (SCAN)
      // ================================================================
      case 'pierce':
        // Çapraz zırhlı 2 hedefi tek hamlede delip geçen keskin camgöbeği-beyaz enerji mızrağı
        g.save(); g.rotate(-Math.PI / 6);
        for (const tx of [-3.2, 3.6]) {
          g.save(); g.translate(tx, 0);
          g.fillStyle = 'rgba(255,109,84,.28)';
          poly(g, 6, 4.6, Math.PI / 6); g.fill();
          g.strokeStyle = RED; g.lineWidth = 1.6;
          poly(g, 6, 4.6, Math.PI / 6); g.stroke();
          g.restore();
        }
        L(CYN, 3.2, -11, 0, 8.2, 0);
        L(WHT, 1.3, -10.5, 0, 7.6, 0);
        g.fillStyle = CYN; g.beginPath();
        g.moveTo(11.6, 0); g.lineTo(6.2, -3.4); g.lineTo(7.4, 0); g.lineTo(6.2, 3.4); g.closePath(); g.fill();
        C(-1, 0, 1.4, GLD); C(5.8, 0, 1.4, GLD);
        g.restore();
        break;

      case 'twin':
        // İki ayrı hedefe aynı anda ateş eden çift namlulu taret + iki ayrı vuruş parlaması
        L(AMB, 2.4, -3.2, -2.8, 6.2, -7.2); L(WHT, 1, -3.2, -2.8, 6.2, -7.2);
        L(AMB, 2.4, -3.2, 2.8, 6.2, 7.2); L(WHT, 1, -3.2, 2.8, 6.2, 7.2);
        for (const ty of [-7.2, 7.2]) {
          g.save(); g.translate(7.4, ty); star(4, 1.3, 3.6, RED, 0); C(0, 0, 1.3, GLD); g.restore();
        }
        // Çift çelik namlu gövdesi
        L(STL, 3.2, -6.2, -2.2, -.4, -4.6);
        L(STL, 3.2, -6.2, 2.2, -.4, 4.6);
        // Taret merkezi
        C(-6.5, 0, 4.8, '#283630'); C(-6.5, 0, 4.8, STL, false, 1.6);
        C(-6.5, 0, 1.9, CYN);
        break;

      case 'mark':
        C(0, 0, 7.6, RED, false, 1.8);
        L(AMB, 2, 0, -11.2, 0, -5); L(AMB, 2, 0, 5, 0, 11.2);
        L(AMB, 2, -11.2, 0, -5, 0); L(AMB, 2, 5, 0, 11.2, 0);
        C(0, 0, 2.6, RED); C(0, 0, 1.1, WHT);
        break;

      case 'snipe':
        C(0, 0, 9.8, 'rgba(110,226,255,.11)', true);
        C(0, 0, 9.8, CYN, false, 1.9);
        L(STL, 2.5, 0, -9.8, 0, -5.8); L(STL, 2.5, 0, 5.8, 0, 9.8);
        L(STL, 2.5, -9.8, 0, -5.8, 0); L(STL, 2.5, 5.8, 0, 9.8, 0);
        L(ICE, .9, 0, -6.2, 0, 6.2); L(ICE, .9, -6.2, 0, 6.2, 0);
        for (const o of [-3.8, 3.8]) { L(ICE, 1, o, -1.5, o, 1.5); L(ICE, 1, -1.5, o, 1.5, o); }
        g.strokeStyle = 'rgba(255,255,255,.45)'; g.lineWidth = 1.2;
        g.beginPath(); g.arc(0, 0, 7.4, -2.4, -1.7); g.stroke();
        C(0, 0, 1.9, RED); C(0, 0, .8, WHT);
        break;

      case 'rapid':
        L(AMB, 2.6, -10, -6.8, -3.5, 0, -10, 6.8);
        L(GLD, 2.6, -2.2, -6.8, 4.3, 0, -2.2, 6.8);
        L(WHT, 2.6, 5.4, -6.8, 11.2, 0, 5.4, 6.8);
        break;

      case 'shell':
        g.save(); g.rotate(-Math.PI / 4);
        L(RED, 2, -10.5, -2.5, -6.5, -2.5); L(AMB, 2.4, -11.5, 0, -6.5, 0); L(RED, 2, -10.5, 2.5, -6.5, 2.5);
        g.fillStyle = GLD; g.beginPath(); g.roundRect(-5.5, -4.2, 7.5, 8.4, [1.4, 0, 0, 1.4]); g.fill();
        g.strokeStyle = '#7a5214'; g.lineWidth = .9; g.stroke();
        g.fillStyle = RED; g.beginPath();
        g.moveTo(2, -4.2); g.quadraticCurveTo(9, -3.5, 11.2, 0); g.quadraticCurveTo(9, 3.5, 2, 4.2); g.closePath(); g.fill();
        g.fillStyle = 'rgba(255,255,255,.45)'; g.fillRect(-4, -2.8, 7, 1.4);
        g.restore();
        break;

      // ================================================================
      //  AVCI AJAN (HUNT) — 6 özgün çatal
      // ================================================================
      case 'swarm':
        dart(-5.2, -5.8, 4.4, STL, CYN);
        dart(3.6, 0, 5, WHT, AMB);
        dart(-5.2, 5.8, 4.4, STL, CYN);
        break;

      case 'heavy_drone':
      case 'heavy':
        g.save(); g.rotate(-Math.PI / 6);
        for (const [rx, ry] of [[-5, -6.5], [-5, 6.5], [4.5, -6.5], [4.5, 6.5]]) {
          C(rx, ry, 2.8, 'rgba(110,226,255,.22)', true);
          C(rx, ry, 2.8, CYN, false, 1);
        }
        L(STL, 1.5, -5, -6.5, 4.5, 6.5); L(STL, 1.5, -5, 6.5, 4.5, -6.5);
        dart(1, 0, 7.8, AMB, RED);
        g.restore();
        break;

      case 'prey':
        // Büyük av (ağır/boss hedeflere 2×): taçlı ağır kırmızı hedefe kilitlenen altın nişan köşeleri
        L(AMB, 1.8, -10.5, -5.5, -10.5, -10.5, -5.5, -10.5);
        L(AMB, 1.8, 5.5, -10.5, 10.5, -10.5, 10.5, -5.5);
        L(AMB, 1.8, 10.5, 5.5, 10.5, 10.5, 5.5, 10.5);
        L(AMB, 1.8, -5.5, 10.5, -10.5, 10.5, -10.5, 5.5);
        // Ağır boss gövdesi + üstünde altın taç
        g.save(); g.translate(0, 2.4);
        g.fillStyle = 'rgba(255,109,84,.28)'; poly(g, 6, 5.6, Math.PI / 6); g.fill();
        g.strokeStyle = RED; g.lineWidth = 1.7; poly(g, 6, 5.6, Math.PI / 6); g.stroke();
        C(0, 0, 1.7, WHT);
        g.restore();
        g.fillStyle = GLD; g.beginPath();
        g.moveTo(-4.8, -4.4); g.lineTo(-5.4, -8.6); g.lineTo(-2, -6.5); g.lineTo(0, -9.4);
        g.lineTo(2, -6.5); g.lineTo(5.4, -8.6); g.lineTo(4.8, -4.4); g.closePath(); g.fill();
        break;

      case 'patrol':
        // Geniş devriye: camgöbeği yörünge halkasında devriye gezen avcı dron + merkez kule noktası
        C(0, 0, 8.8, 'rgba(110,226,255,.1)', true);
        g.strokeStyle = CYN; g.lineWidth = 1.8; g.setLineDash([3.2, 2.4]);
        g.beginPath(); g.arc(0, 0, 8.8, .35, Math.PI * 1.65); g.stroke(); g.setLineDash([]);
        g.strokeStyle = CYN; g.lineWidth = 2;
        g.beginPath(); g.arc(0, 0, 8.8, Math.PI * 1.15, Math.PI * 1.68); g.stroke();
        C(0, 0, 2.5, GLD); C(0, 0, 1, WHT);
        // Yörünge üzerinde teğet uçan dron oku
        g.save(); g.translate(6.8, -5.6); g.rotate(Math.PI * .22);
        dart(0, 0, 4.4, WHT, AMB);
        g.restore();
        break;

      case 'spare_drone':
        // Yedek ajan (+1 ajan): açılan hangar yuvasından havalanan dron + yeşil '+'
        g.strokeStyle = STL; g.lineWidth = 1.6;
        g.beginPath(); g.roundRect(-10.5, -5.5, 13.5, 14.5, 2.5); g.stroke();
        g.fillStyle = 'rgba(125,255,122,.12)'; g.fill();
        g.save(); g.translate(-3.5, 1.5); g.rotate(-Math.PI / 4); dart(0, 0, 5.8, WHT, CYN); g.restore();
        C(6.8, -6.5, 4.4, '#133a1e'); C(6.8, -6.5, 4.4, GRN, false, 1.5);
        L(WHT, 1.8, 4.6, -6.5, 9, -6.5); L(WHT, 1.8, 6.8, -8.7, 6.8, -4.3);
        break;

      case 'agile_drone':
        // Çevik ajan (%40 daha sık vurur): hız çizgileri ve seri lazer atan atik dron
        L(CYN, 1.7, -10.6, -4.5, -5.2, -4.5); L(GLD, 1.9, -11, 0, -4.2, 0); L(CYN, 1.7, -10.6, 4.5, -5.2, 4.5);
        dart(.2, 0, 6.2, WHT, AMB);
        L(AMB, 2, 6.8, -3.2, 10.6, -5.2); L(GLD, 2, 7.2, 0, 10.8, 0); L(AMB, 2, 6.8, 3.2, 10.6, 5.2);
        break;

      // ================================================================
      //  GÜVENLİK DUVARI (WALL) — 4 evrimli sürüm + 6 özgün çatal
      // ================================================================
      case 'wall_s2':
      case 'wallup':
        brickWall(2, 8.5);
        g.fillStyle = RED; g.beginPath(); g.moveTo(0, 1); g.bezierCurveTo(-6, -1, -5, -7.5, -.8, -10.5); g.bezierCurveTo(1, -6.5, 5.2, -6.5, 4.2, -2); g.bezierCurveTo(4.2, 0, 2, 1, 0, 1); g.fill();
        g.fillStyle = GLD; g.beginPath(); g.moveTo(0, .5); g.bezierCurveTo(-2.8, -1, -2, -4.5, 0, -6.8); g.bezierCurveTo(2.2, -4.5, 2.4, -1, 0, .5); g.fill();
        break;

      case 'wall_s3':
        // Sürüm 3 (+1 hak): zümrüt kenarlı güçlendirilmiş duvar + yüksek alev + zırh rozeti
        brickWall(2, 8.5, GRN, '#3e5c4a');
        g.fillStyle = RED; g.beginPath(); g.moveTo(0, 1); g.bezierCurveTo(-7.2, -1, -6.2, -8, -1, -11.2); g.bezierCurveTo(1.2, -7.2, 6, -7.2, 5.2, -2); g.bezierCurveTo(5, 0, 2.2, 1, 0, 1); g.fill();
        g.fillStyle = AMB; g.beginPath(); g.moveTo(0, .6); g.bezierCurveTo(-4.2, -1, -3.2, -5.4, 0, -8.2); g.bezierCurveTo(3.2, -5.4, 3.6, -1, 0, .6); g.fill();
        g.fillStyle = WHT; g.beginPath(); g.moveTo(0, .2); g.bezierCurveTo(-1.8, -1, -1.4, -3.2, 0, -4.6); g.bezierCurveTo(1.5, -3.2, 1.6, -1, 0, .2); g.fill();
        L(GRN, 1.6, -3.2, 7.6, 0, 4.8, 3.2, 7.6);
        break;

      case 'wall_s4':
        // Sürüm 4 (+%40): ikiz alevli fırın bariyeri
        brickWall(1.5, 9, GLD, '#5c4b3a');
        for (const fx of [-4.8, 4.8]) {
          g.fillStyle = RED; g.beginPath(); g.moveTo(fx, 1); g.bezierCurveTo(fx - 4.2, -1, fx - 3.5, -6.8, fx, -10.5); g.bezierCurveTo(fx + 3.5, -6.8, fx + 4.2, -1, fx, 1); g.fill();
          g.fillStyle = GLD; g.beginPath(); g.moveTo(fx, .5); g.bezierCurveTo(fx - 2, -1, fx - 1.5, -4, fx, -6.5); g.bezierCurveTo(fx + 1.5, -4, fx + 2, -1, fx, .5); g.fill();
        }
        break;

      case 'wall_s5':
        // Sürüm 5 (nihai): altın kale duvarı + plazma taç alevi
        brickWall(2, 8.5, GLD, '#6e5226');
        g.fillStyle = GLD; for (const bx of [-8.4, -2.8, 2.8, 8.4]) g.fillRect(bx - 1.6, -.8, 3.2, 3);
        g.save(); g.translate(0, -6.2); star(8, 2.5, 5.4, RED); star(8, 1.6, 3.6, AMB); C(0, 0, 1.6, WHT); g.restore();
        break;

      case 'thick':
        brickWall(-7.6, 15.2, STL, '#4d5d57');
        C(-7, -3.8, 1, GLD); C(7, -3.8, 1, GLD); C(-2.4, 3.8, 1, GLD); C(6.8, 3.8, 1, GLD);
        break;

      case 'fire':
        g.fillStyle = RED; g.beginPath(); g.moveTo(0, -11.5); g.bezierCurveTo(7.5, -4, 10, 2.5, 6.5, 8); g.bezierCurveTo(4, 11.5, -4, 11.5, -6.5, 8);
        g.bezierCurveTo(-10, 2.5, -5.5, -2.5, -3, -6); g.bezierCurveTo(-2, -2, 0, -1, 1, -3); g.bezierCurveTo(2, -5.5, 1, -8.5, 0, -11.5); g.fill();
        g.fillStyle = AMB; g.beginPath(); g.moveTo(0, -5.5); g.bezierCurveTo(5, 0, 5.5, 6, 2.5, 8.8); g.bezierCurveTo(0, 10, -3.5, 9, -4, 5.5); g.bezierCurveTo(-4.5, 2, -1.5, -1.5, 0, -5.5); g.fill();
        g.fillStyle = GLD; g.beginPath(); g.moveTo(.3, 1); g.bezierCurveTo(3, 3.8, 2.8, 7.5, 0, 8.5); g.bezierCurveTo(-2.5, 8, -2.5, 4, .3, 1); g.fill();
        break;

      case 'repair':
        arrowArc(8.8, -.2, Math.PI * 1.58, GRN, 2.2);
        L(WHT, 2.8, -3.8, 0, 3.8, 0); L(WHT, 2.8, 0, -3.8, 0, 3.8);
        break;

      case 'freeze':
        for (let i = 0; i < 3; i++) {
          const a = i * Math.PI / 3 + Math.PI / 2, c = Math.cos(a), s = Math.sin(a);
          L(CYN, 2, -c * 10.2, -s * 10.2, c * 10.2, s * 10.2);
          for (const sg of [-1, 1]) {
            const bx = sg * c * 6.6, by = sg * s * 6.6;
            L(ICE, 1.5, bx + (-s) * 2.8 + sg * c * 2.2, by + c * 2.8 + sg * s * 2.2, bx, by, bx - (-s) * 2.8 + sg * c * 2.2, by - c * 2.8 + sg * s * 2.2);
          }
        }
        C(0, 0, 2.3, WHT);
        break;

      case 'steel_core':
        // Çelik çekirdek (+%70 dayanıklılık): perçinli altıgen titanyum zırh bloğu
        g.fillStyle = '#4e5d58'; poly(g, 6, 10.4, Math.PI / 6); g.fill();
        g.strokeStyle = STL; g.lineWidth = 1.9; poly(g, 6, 10.4, Math.PI / 6); g.stroke();
        g.fillStyle = '#25312d'; poly(g, 6, 5.6, Math.PI / 6); g.fill();
        g.strokeStyle = CYN; g.lineWidth = 1.3; poly(g, 6, 5.6, Math.PI / 6); g.stroke();
        C(0, 0, 2, WHT);
        for (let i = 0; i < 6; i++) {
          const a = Math.PI / 6 + i * TAU / 6;
          C(Math.cos(a) * 8, Math.sin(a) * 8, .95, GLD);
        }
        break;

      case 'meltdown':
        // Erime (2× yakma): akkor magma havuzundan fışkıran üçlü cehennem alevi + uçuşan kor kıvılcımları
        g.fillStyle = 'rgba(255,109,84,.36)'; g.beginPath(); g.ellipse(0, 8.2, 10.4, 2.9, 0, 0, TAU); g.fill();
        g.strokeStyle = AMB; g.lineWidth = 1.4; g.stroke();
        // Üç dilli yoğun kırmızı-amber-beyaz magma patlaması
        g.fillStyle = RED; g.beginPath();
        g.moveTo(-8.5, 7.5); g.quadraticCurveTo(-9.5, .5, -5.8, -5.2); g.quadraticCurveTo(-4.5, -1, -3, -2.5);
        g.quadraticCurveTo(-2.5, -7.8, 0, -11.2); g.quadraticCurveTo(2.5, -7.8, 3, -2.5);
        g.quadraticCurveTo(4.5, -1, 5.8, -5.2); g.quadraticCurveTo(9.5, .5, 8.5, 7.5); g.closePath(); g.fill();
        g.fillStyle = AMB; g.beginPath();
        g.moveTo(-5.6, 7.5); g.quadraticCurveTo(-5.8, 1.5, -3.2, -2); g.quadraticCurveTo(-1.8, 0, 0, -7.2);
        g.quadraticCurveTo(1.8, 0, 3.2, -2); g.quadraticCurveTo(5.8, 1.5, 5.6, 7.5); g.closePath(); g.fill();
        g.fillStyle = WHT; g.beginPath();
        g.moveTo(-2.6, 7.4); g.quadraticCurveTo(-2.2, 2.6, 0, -.5); g.quadraticCurveTo(2.2, 2.6, 2.6, 7.4); g.closePath(); g.fill();
        C(-7.8, -7.8, 1.2, GLD); C(7.6, -7.2, 1.2, GLD); C(0, 8.2, 1.4, WHT);
        break;

      // ================================================================
      //  KARANTİNA (BOMB) — 6 özgün çatal
      // ================================================================
      case 'wide':
        C(0, 0, 10.4, 'rgba(211,156,230,.15)', true);
        g.setLineDash([2.8, 2.8]); C(0, 0, 10.4, PRP, false, 1.7); g.setLineDash([]);
        C(0, 0, 6.6, AMB, false, 1.8);
        C(0, 0, 3.2, WHT);
        break;

      case 'cluster':
        // Parçalı paket: merkezde parçalanan bomba + 3 yöne hızla saçılan mini bombacıklar
        star(8, 2.5, 6.2, RED);
        star(6, 1.6, 3.8, AMB);
        C(0, 0, 1.7, WHT);
        for (const [bx, by] of [[-7.6, -6.6], [7.6, -6.6], [0, 8.6]]) {
          L(GLD, 1.4, bx * .42, by * .42, bx * .72, by * .72);
          C(bx, by, 3.1, PRP); C(bx, by, 3.1, WHT, false, .8); C(bx - .7, by - .7, 1, GLD);
        }
        break;

      case 'linger':
        g.fillStyle = 'rgba(211,156,230,.32)'; g.beginPath(); g.ellipse(0, 6.2, 10.4, 4.2, 0, 0, TAU); g.fill();
        g.strokeStyle = PRP; g.lineWidth = 1.8; g.stroke();
        g.fillStyle = 'rgba(255,184,77,.35)'; g.beginPath(); g.ellipse(0, 6.2, 5.6, 2, 0, 0, TAU); g.fill();
        C(-5.2, -.5, 2.1, PRP, false, 1.5); C(0, -6.2, 2.5, AMB, false, 1.6); C(5.4, -1.8, 1.8, PRP, false, 1.5);
        C(-2.4, -3.5, 1.1, GLD); C(3, -6.8, 1.1, GLD);
        break;

      case 'quick_load':
        // Hızlı yükleme (2× hız, -%25 hasar): karşılıklı 2 amber hızlı döndürme oku + merkezde eğik mor karantina kapsülü
        arrowArc(9.4, -2.6, -.55, AMB, 1.9);
        arrowArc(9.4, .55, 2.6, GLD, 1.9);
        g.save(); g.rotate(-Math.PI / 4);
        g.fillStyle = '#533566'; g.beginPath(); g.roundRect(-5.2, -3, 10.4, 6, 3); g.fill();
        g.fillStyle = PRP; g.beginPath(); g.roundRect(-3.6, -3, 8.8, 6, [1, 3, 3, 1]); g.fill();
        g.strokeStyle = WHT; g.lineWidth = .9; g.stroke();
        C(2.2, 0, 1.2, GLD);
        g.restore();
        break;

      case 'fast_lock':
        // Hızlı hedefleme (Tarayıcı): camgöbeği kilitlenme köşeleri + hızla dönen altın ok + kırmızı hedef
        for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
          L(CYN, 2.1, sx * 10.4, sy * 5.6, sx * 10.4, sy * 10.4, sx * 5.6, sy * 10.4);
        }
        arrowArc(6.4, -2.9, .35, GLD, 1.8);
        L(AMB, 1.2, -8.6, 3.2, -5.2, 3.2); L(AMB, 1.2, -9.4, 5.4, -6.6, 5.4);
        C(0, 0, 2.7, RED); C(0, 0, 1.1, WHT);
        break;

      case 'shockwave':
        // Şok dalgası (+%35 yarıçap): keskin sivri sismik şok dalgası patlaması
        g.strokeStyle = CYN; g.lineWidth = 1.8;
        g.beginPath();
        for (let i = 0; i < 16; i++) {
          const r = i % 2 ? 7.2 : 11, a = i * Math.PI / 8;
          i ? g.lineTo(Math.cos(a) * r, Math.sin(a) * r) : g.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        g.closePath(); g.stroke();
        C(0, 0, 5.2, 'rgba(211,156,230,.35)', true);
        C(0, 0, 5.2, PRP, false, 1.8);
        C(0, 0, 2.2, WHT);
        break;

      case 'belt_feed':
        // Seri yükleme (%40 hızlı): otomatik mühimmat bandında sıralı 3 mor karantina paketi
        L(STL, 1.8, -10.5, 6.2, 9.5, 6.2);
        L(AMB, 2, 6.5, 3.5, 10.5, 6.2, 6.5, 8.9);
        for (let i = 0; i < 3; i++) {
          const bx = -7.5 + i * 6.8;
          g.fillStyle = i === 2 ? GLD : PRP;
          g.beginPath(); g.roundRect(bx - 2.4, -7.2, 4.8, 10.5, 2.4); g.fill();
          g.strokeStyle = WHT; g.lineWidth = .8; g.stroke();
          C(bx, -4.4, 1, WHT);
        }
        break;

      // ================================================================
      //  SEZGİSEL ANALİZ (HEUR) — 6 özgün çatal
      // ================================================================
      case 'wideeye':
        L(GLD, 1.8, -11, -5.8, -11, -11, -5.8, -11); L(GLD, 1.8, 5.8, -11, 11, -11, 11, -5.8);
        L(GLD, 1.8, 11, 5.8, 11, 11, 5.8, 11); L(GLD, 1.8, -5.8, 11, -11, 11, -11, 5.8);
        g.fillStyle = 'rgba(110,226,255,.18)'; g.beginPath(); g.moveTo(-7.8, 0); g.quadraticCurveTo(0, -7, 7.8, 0); g.quadraticCurveTo(0, 7, -7.8, 0); g.fill();
        g.strokeStyle = GLD; g.lineWidth = 1.8; g.stroke();
        C(0, 0, 2.9, CYN); C(0, 0, 1.1, WHT);
        break;

      case 'sigbreak':
        g.fillStyle = 'rgba(184,194,189,.18)'; shieldPath(); g.fill();
        g.strokeStyle = STL; g.lineWidth = 1.7; shieldPath(); g.stroke();
        L(RED, 2.6, -1, -11, 2.5, -4, -2.2, .2, 2.8, 5.2, -.2, 11);
        L(GLD, 1.1, -1, -11, 2.5, -4, -2.2, .2, 2.8, 5.2, -.2, 11);
        break;

      case 'ray':
        // Delici ışın: çapraz -28° prizma vericiden fırlayan kesintisiz altın lazer 2 düşman hedef halkasını kesip geçer
        g.save(); g.rotate(-Math.PI / 6.5);
        for (const tx of [-1.2, 5.4]) {
          g.save(); g.translate(tx, 0);
          C(0, 0, 4.1, 'rgba(255,109,84,.24)', true);
          C(0, 0, 4.1, RED, false, 1.6);
          g.restore();
        }
        L(AMB, 4.4, -8.2, 0, 11.2, 0);
        L(GLD, 2.5, -8.2, 0, 11.2, 0);
        L(WHT, 1.1, -8.2, 0, 11.2, 0);
        // Sol prizma/mercek verici
        g.fillStyle = CYN; g.beginPath(); g.moveTo(-11, -3.6); g.lineTo(-6.2, 0); g.lineTo(-11, 3.6); g.closePath(); g.fill();
        C(-1.2, 0, 1.5, WHT); C(5.4, 0, 1.5, WHT);
        g.restore();
        break;

      case 'multi':
        for (const [tx, ty] of [[7.8, -7.8], [9.2, 0], [7.8, 7.8]]) {
          L(GLD, 2.2, -7.2, 0, tx, ty);
          L(WHT, .8, -7.2, 0, tx, ty);
          g.save(); g.translate(tx, ty); poly(g, 4, 2.8, 0); g.fillStyle = RED; g.fill(); g.restore();
        }
        C(-7.6, 0, 3.4, AMB); C(-7.6, 0, 1.5, WHT);
        break;

      case 'far_sight':
        // Geniş görüş (+%30 menzil & tarama): geniş açılı sonar/radar konisi ve içinde saptanan noktalar
        g.fillStyle = 'rgba(110,226,255,.18)';
        g.beginPath(); g.moveTo(-9, 0); g.arc(-9, 0, 18.5, -.62, .62); g.closePath(); g.fill();
        for (const [r, c] of [[8.5, GLD], [13.5, CYN], [18.5, CYN]]) {
          g.strokeStyle = c; g.lineWidth = 1.6;
          g.beginPath(); g.arc(-9, 0, r, -.6, .6); g.stroke();
        }
        C(-9, 0, 2.6, GLD);
        C(1.5, -3.5, 1.8, RED); C(5.5, 3, 1.8, RED); C(7.2, -2, 1.5, WHT);
        break;

      case 'dense_beam':
        // Yoğun ışın (+%70 hasar): soldaki odak konisinden çıkan kalın hiper-yoğun plazma ışını + enerji şevronları
        L(CYN, 1.5, -10.5, -7.2, -5.5, -2.2);
        L(CYN, 1.5, -10.5, 7.2, -5.5, 2.2);
        g.fillStyle = 'rgba(255,109,84,.34)'; g.beginPath();
        g.moveTo(-5.5, -3.4); g.lineTo(10.8, -5.8); g.lineTo(10.8, 5.8); g.lineTo(-5.5, 3.4); g.closePath(); g.fill();
        L(RED, 6.2, -5.2, 0, 10.6, 0);
        L(GLD, 3.5, -5.2, 0, 10.6, 0);
        L(WHT, 1.5, -5.2, 0, 10.6, 0);
        // Odak merceği
        g.fillStyle = STL; g.beginPath(); g.roundRect(-8.2, -4.8, 3.4, 9.6, 1.4); g.fill();
        g.strokeStyle = CYN; g.lineWidth = 1.2; g.stroke();
        // İleri yönlü enerji şok çizgileri
        L(GLD, 1.4, -.5, -5.5, 2.5, -7.4); L(GLD, 1.4, -.5, 5.5, 2.5, 7.4);
        L(AMB, 1.4, 5, -6.2, 8, -8); L(AMB, 1.4, 5, 6.2, 8, 8);
        break;

      // ================================================================
      //  KISA DEVRE (ZAP) — 6 özgün çatal
      // ================================================================
      case 'longchain':
        g.save(); g.rotate(-Math.PI / 4);
        g.strokeStyle = STL; g.lineWidth = 2.4;
        g.beginPath(); g.roundRect(-10.5, -3.8, 11.5, 7.6, 3.8); g.stroke();
        g.strokeStyle = CYN; g.lineWidth = 2.4;
        g.beginPath(); g.roundRect(-1, -3.8, 11.5, 7.6, 3.8); g.stroke();
        L(GLD, 1.6, -2, -7.2, .5, -4.8, 2.5, -7.4);
        L(GLD, 1.6, -2.5, 7.2, -.5, 4.8, 2, 7.4);
        g.restore();
        break;

      case 'surge':
        g.fillStyle = GLD; g.beginPath();
        g.moveTo(2.8, -11.4); g.lineTo(-7.8, 1.2); g.lineTo(-1, 1.2); g.lineTo(-3.2, 11.4); g.lineTo(7.8, -1.8); g.lineTo(1, -1.8);
        g.closePath(); g.fill();
        g.strokeStyle = CYN; g.lineWidth = 1.1; g.stroke();
        break;

      case 'stun':
        C(0, 0, 8.2, 'rgba(110,226,255,.16)', true);
        C(0, 0, 8.2, CYN, false, 1.9);
        for (let i = 0; i < 4; i++) {
          const a = i * Math.PI / 2 + Math.PI / 4;
          L(GLD, 1.7, Math.cos(a) * 8.4, Math.sin(a) * 8.4, Math.cos(a) * 11.2, Math.sin(a) * 11.2);
        }
        L(GLD, 3, -2.8, -4.2, -2.8, 4.2); L(GLD, 3, 2.8, -4.2, 2.8, 4.2);
        break;

      case 'stack':
        g.fillStyle = GLD; g.fillRect(-10, 3, 5, 7.5);
        g.fillStyle = AMB; g.fillRect(-2.5, -2.5, 5, 13);
        g.fillStyle = RED; g.fillRect(5, -8.5, 5, 19);
        L(WHT, 1.8, -10, -3.5, -2.5, -9.5); L(WHT, 1.8, -6.5, -9.5, -2.5, -9.5, -3, -5.5);
        break;

      case 'arc_web':
        // Ağ zinciri (+3 sıçrama): 4 dış düğüme elektrik arkı yayan merkezi Tesla düğümü
        for (const [nx, ny] of [[-7.8, -6.8], [7.8, -6.8], [-7.8, 6.8], [7.8, 6.8]]) {
          L(CYN, 1.7, 0, 0, nx * .5 - ny * .15, ny * .5 + nx * .15, nx, ny);
          C(nx, ny, 2.3, GLD); C(nx, ny, 1, WHT);
        }
        L(ICE, 1.1, -7.8, -6.8, 7.8, -6.8);
        L(ICE, 1.1, -7.8, 6.8, 7.8, 6.8);
        C(0, 0, 3.4, CYN); C(0, 0, 1.6, WHT);
        break;

      case 'high_volt':
        // Yüksek voltaj (+%60 hasar): yüksek gerilim uyarı üçgeni + şimşek
        g.fillStyle = 'rgba(255,224,122,.2)';
        g.beginPath(); g.moveTo(0, -10.5); g.lineTo(10.5, 8.8); g.lineTo(-10.5, 8.8); g.closePath(); g.fill();
        g.strokeStyle = GLD; g.lineWidth = 2; g.stroke();
        g.fillStyle = RED;
        g.beginPath(); g.moveTo(1.2, -5.2); g.lineTo(-3.2, 1.2); g.lineTo(.4, 1.2); g.lineTo(-1.2, 6.8); g.lineTo(3.6, 0); g.lineTo(0, 0); g.closePath(); g.fill();
        break;

      // ================================================================
      //  KUM HAVUZU (SANDBOX) — 4 evrimli sürüm + 6 özgün çatal
      // ================================================================
      case 'cap':
        L(STL, 2.2, -9.5, -1, -9.5, 9.5, 9.5, 9.5, 9.5, -1);
        g.fillStyle = 'rgba(185,227,104,.22)'; g.fillRect(-8.2, 1, 16.4, 7.2);
        L(LIM, 2.4, 0, -11, 0, 4.5); L(LIM, 2.4, -4.8, 0, 0, 4.8, 4.8, 0);
        break;

      case 'cap3':
        // Sürüm 3 (+2 kapasite · +1 hak): yeşil ızgaralı geniş hazne
        L(GRN, 2.1, -10, -2, -10, 9.5, 10, 9.5, 10, -2);
        g.fillStyle = 'rgba(185,227,104,.28)'; g.fillRect(-8.6, .5, 17.2, 7.8);
        L(LIM, 1.3, -3, .5, -3, 8.3); L(LIM, 1.3, 3, .5, 3, 8.3);
        L(GLD, 2.2, 0, -11, 0, -2.5); L(GLD, 2.2, -4, -6, 0, -2.2, 4, -6);
        break;

      case 'capfast':
        L(STL, 2, -9.8, 0, -9.8, 9.8, 9.8, 9.8, 9.8, 0);
        g.fillStyle = 'rgba(185,227,104,.25)'; g.fillRect(-8.5, 2, 17, 6.5);
        L(LIM, 2.2, -4, -11, -4, 4.5); L(LIM, 2.2, -7.5, 1, -4, 4.5, -.5, 1);
        L(GLD, 2.2, 4, -11, 4, 4.5); L(GLD, 2.2, .5, 1, 4, 4.5, 7.5, 1);
        break;

      case 'cap5':
        // Sürüm 5 (nihai kapasite): altın çerçeveli ağır hazne + dolu enerji bölmeleri + parlak çift yükleme şevronu
        L(GLD, 2.3, -10, -1, -10, 9.6, 10, 9.6, 10, -1);
        g.fillStyle = 'rgba(185,227,104,.34)'; g.fillRect(-8.4, 1.4, 16.8, 6.8);
        g.fillStyle = GLD; g.fillRect(-7.2, 3, 3.6, 4); g.fillRect(-1.8, 3, 3.6, 4); g.fillRect(3.6, 3, 3.6, 4);
        L(GLD, 2.2, -5, -10.2, 0, -5.6, 5, -10.2);
        L(WHT, 2.2, -5, -5.4, 0, -.8, 5, -5.4);
        break;

      case 'deep':
        g.fillStyle = 'rgba(255,184,77,.28)'; poly(g, 6, 5.4, 0); g.fill();
        g.strokeStyle = AMB; g.lineWidth = 1.6; poly(g, 6, 5.4, 0); g.stroke();
        L(LIM, 2.2, -10, -4, -10, -10, -4, -10); L(LIM, 2.2, 4, -10, 10, -10, 10, -4);
        L(LIM, 2.2, 10, 4, 10, 10, 4, 10); L(LIM, 2.2, -4, 10, -10, 10, -10, 4);
        break;

      case 'sticky':
        g.fillStyle = LIM; g.beginPath();
        g.moveTo(0, -11); g.bezierCurveTo(7, -2, 8, 3, 8, 5); g.arc(0, 5, 8, 0, Math.PI); g.bezierCurveTo(-8, 3, -7, -2, 0, -11); g.fill();
        g.strokeStyle = '#4e7523'; g.lineWidth = 1.1; g.stroke();
        C(-2.6, 3.6, 2.1, 'rgba(255,255,255,.55)');
        break;

      case 'burst':
        for (let i = 0; i < 8; i++) {
          const a = i * TAU / 8;
          L(i % 2 ? GLD : LIM, 2, Math.cos(a) * 5.2, Math.sin(a) * 5.2, Math.cos(a) * 10.8, Math.sin(a) * 10.8);
        }
        C(0, 0, 3.8, AMB); C(0, 0, 1.7, WHT);
        break;

      case 'fast_proc':
        // Hızlı işlem (süre yarıya iner): hızlı dönen kronometre/işlem saati
        L(STL, 2.1, -2.8, -10.2, 2.8, -10.2);
        L(STL, 1.8, 0, -10.2, 0, -7.2);
        g.save(); g.translate(0, 1.2);
        C(0, 0, 8.2, 'rgba(185,227,104,.16)', true);
        arrowArc(8.2, -Math.PI / 2, Math.PI * .95, LIM, 2);
        L(GLD, 2.1, 0, 0, 0, -4.4); L(WHT, 2, 0, 0, 4.2, 0);
        C(0, 0, 1.6, GLD);
        g.restore();
        break;

      case 'mega_pool':
        // Büyük havuz (+5 kapasite): 3×3 genişleyen hücre ızgarası + köşe büyütme okları
        for (let r = -1; r <= 1; r++) {
          for (let c = -1; c <= 1; c++) {
            g.fillStyle = (r === 0 && c === 0) ? GLD : LIM;
            g.fillRect(c * 5.4 - 2, r * 5.4 - 2, 4, 4);
          }
        }
        L(WHT, 1.7, -10.8, -6.8, -10.8, -10.8, -6.8, -10.8);
        L(WHT, 1.7, 6.8, -10.8, 10.8, -10.8, 10.8, -6.8);
        L(WHT, 1.7, 10.8, 6.8, 10.8, 10.8, 6.8, 10.8);
        L(WHT, 1.7, -6.8, 10.8, -10.8, 10.8, -10.8, 6.8);
        break;

      case 'instant_proc':
        // Anında işlem (%40 daha kısa): çip üstünde anlık yeşil-altın şimşek
        g.fillStyle = '#24352a'; g.beginPath(); g.roundRect(-8.5, -8.5, 17, 17, 2.8); g.fill();
        g.strokeStyle = LIM; g.lineWidth = 1.7; g.stroke();
        for (const o of [-4, 4]) {
          L(STL, 1.4, o, -11, o, -8.5); L(STL, 1.4, o, 8.5, o, 11);
          L(STL, 1.4, -11, o, -8.5, o); L(STL, 1.4, 8.5, o, 11, o);
        }
        g.fillStyle = GLD; g.beginPath();
        g.moveTo(1.6, -6.2); g.lineTo(-4.2, .8); g.lineTo(-.4, .8); g.lineTo(-1.8, 6.4); g.lineTo(4.4, -.8); g.lineTo(.4, -.8);
        g.closePath(); g.fill();
        break;

      // ================================================================
      //  GÜNCELLEME SUNUCUSU (BOOST) — 4 evrimli sürüm + 6 özgün çatal
      // ================================================================
      case 'buff':
        C(0, 0, 9.8, 'rgba(255,154,118,.2)', true);
        C(0, 0, 9.8, COR, false, 1.8);
        L(GLD, 2.5, 0, 5.2, 0, -5.2); L(GLD, 2.5, -4.6, -.8, 0, -5.5, 4.6, -.8);
        break;

      case 'buff3':
        // Sürüm 3 (+1 hak): çift yükseliş şevronu + yeşil rütbe halkası
        C(0, 0, 10, 'rgba(255,154,118,.18)', true);
        C(0, 0, 10, GRN, false, 1.7);
        L(GLD, 2.4, -5, .5, 0, -4.5, 5, .5);
        L(COR, 2.4, -5, 5.5, 0, .5, 5, 5.5);
        break;

      case 'buff4':
        // Sürüm 4 (+%15 & +%10 alan): çift halka radar destek yayını
        g.setLineDash([3, 3]); C(0, 0, 10.6, COR, false, 1.6); g.setLineDash([]);
        C(0, 0, 6.8, AMB, false, 1.8);
        L(WHT, 2.2, 0, 3.8, 0, -3.8); L(WHT, 2.2, -3.2, -.5, 0, -4, 3.2, -.5);
        break;

      case 'buff5':
        // Sürüm 5 (nihai destek): altın taçlı üçlü yükseliş
        C(0, 0, 10.4, 'rgba(255,224,122,.22)', true);
        C(0, 0, 10.4, GLD, false, 2);
        L(WHT, 2.2, -4.8, -2.8, 0, -7, 4.8, -2.8);
        L(GLD, 2.2, -4.8, 2, 0, -2.2, 4.8, 2);
        L(COR, 2.2, -4.8, 6.8, 0, 2.6, 4.8, 6.8);
        break;

      case 'wideband':
        L(STL, 2, 0, -3.5, 0, 10.5); L(STL, 2, -4.8, 10.5, 4.8, 10.5);
        C(0, -4.5, 2.4, COR); C(0, -4.5, 1, WHT);
        for (const [r, c] of [[5.8, AMB], [9.6, COR]]) {
          g.strokeStyle = c; g.lineWidth = 1.8;
          g.beginPath(); g.arc(0, -4.5, r, -.72, .72); g.stroke();
          g.beginPath(); g.arc(0, -4.5, r, Math.PI - .72, Math.PI + .72); g.stroke();
        }
        break;

      case 'focus':
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          L(COR, 2, dx * 10.8, dy * 10.8, dx * 4.4, dy * 4.4);
          L(GLD, 1.8, dx * 4.4 + dy * 2.8 + dx * 2.8, dy * 4.4 + dx * 2.8 + dy * 2.8, dx * 4.4, dy * 4.4, dx * 4.4 - dy * 2.8 + dx * 2.8, dy * 4.4 - dx * 2.8 + dy * 2.8);
        }
        C(0, 0, 2.4, WHT);
        break;

      case 'cool_net':
        // Soğutma ağı (desteklenen kuleler 2× hızlı soğur): 3 mavi soğutma düğümünden oluşan üçgen ağ
        L(CYN, 1.7, 0, -7.8, -7.8, 6.5, 7.8, 6.5, 0, -7.8);
        for (const [nx, ny] of [[0, -7.8], [-7.8, 6.5], [7.8, 6.5]]) {
          C(nx, ny, 3.1, '#102b38'); C(nx, ny, 3.1, CYN, false, 1.6); C(nx, ny, 1.1, WHT);
        }
        C(0, 1.2, 2, ICE);
        break;

      case 'dmgpatch':
        g.fillStyle = '#313d37'; g.beginPath(); g.roundRect(-8.5, -8.5, 17, 17, 3); g.fill();
        g.strokeStyle = COR; g.lineWidth = 1.6; g.stroke();
        for (const o of [-4.5, 0, 4.5]) {
          L(GLD, 1.5, o, -11, o, -8.5); L(GLD, 1.5, o, 8.5, o, 11);
          L(GLD, 1.5, -11, o, -8.5, o); L(GLD, 1.5, 8.5, o, 11, o);
        }
        star(6, 2.2, 5.4, RED); C(0, 0, 1.8, GLD);
        break;

      case 'strong_sig':
        // Güçlü sinyal (+%20 destek): 4 yükselen RF sinyal çubuğu + tepe kıvılcımı
        for (let i = 0; i < 4; i++) {
          const h = 4.4 + i * 4.2, sx = -9.4 + i * 5.2;
          g.fillStyle = i < 2 ? COR : i === 2 ? AMB : GLD;
          g.beginPath(); g.roundRect(sx, 9.8 - h, 3.6, h, 1); g.fill();
        }
        g.save(); g.translate(-5.8, -5.8); star(4, 1.2, 3.4, WHT, 0); g.restore();
        break;

      case 'wide_cov':
        // Geniş kapsam (+%40 alan): çapraz uydu çanağı + genişleyen eşmerkezli kapsam dalgaları
        L(STL, 2, -5.2, 5.2, -8.5, 9.8); L(STL, 2, -10.4, 9.8, -3.5, 9.8);
        g.save(); g.rotate(-Math.PI / 4);
        g.fillStyle = 'rgba(203,212,207,.16)';
        g.beginPath(); g.arc(1.5, 0, 7.2, Math.PI * .64, Math.PI * 1.36); g.closePath(); g.fill();
        g.strokeStyle = STL; g.lineWidth = 2.1;
        g.beginPath(); g.arc(1.5, 0, 7.2, Math.PI * .62, Math.PI * 1.38); g.stroke();
        L(COR, 1.7, -5.5, 0, .8, 0); C(1.2, 0, 1.7, GLD);
        for (const [r, c] of [[5, AMB], [8.8, COR]]) {
          g.strokeStyle = c; g.lineWidth = 1.7;
          g.beginPath(); g.arc(1.2, 0, r, -.68, .68); g.stroke();
        }
        g.restore();
        break;

      // ================================================================
      //  SİSTEM (SYS) — 10 düğümün tamamı benzersiz
      // ================================================================
      case 'shield':
        g.fillStyle = 'rgba(125,255,122,.16)'; shieldPath(); g.fill();
        g.strokeStyle = GRN; g.lineWidth = 2; shieldPath(); g.stroke();
        L(WHT, 2.5, -4, 0, 4, 0); L(WHT, 2.5, 0, -4, 0, 4);
        break;

      case 'battery':
        g.strokeStyle = STL; g.lineWidth = 1.8; g.strokeRect(-11, -6.2, 19, 12.4);
        g.fillStyle = STL; g.fillRect(8, -2.8, 3, 5.6);
        g.fillStyle = GRN; g.fillRect(-8.8, -3.8, 4.2, 7.6);
        g.fillStyle = GRN; g.fillRect(-3.6, -3.8, 4.2, 7.6);
        g.fillStyle = GLD; g.fillRect(1.6, -3.8, 4.2, 7.6);
        break;

      case 'coins':
        g.fillStyle = 'rgba(255,224,122,.22)'; poly(g, 6, 9, Math.PI / 6); g.fill();
        g.strokeStyle = GLD; g.lineWidth = 2; poly(g, 6, 9, Math.PI / 6); g.stroke();
        L(WHT, 2.2, -3.4, 0, 3.4, 0); L(WHT, 2.2, 0, -3.4, 0, 3.4);
        L(GRN, 1.7, 8.2, -10.6, 8.2, -5.8); L(GRN, 1.7, 5.8, -8.2, 10.6, -8.2);
        break;

      case 'fan':
        C(0, 0, 10.2, STL, false, 1.7);
        g.fillStyle = CYN;
        for (let i = 0; i < 3; i++) {
          g.save(); g.rotate(i * TAU / 3);
          g.beginPath(); g.moveTo(0, -1.5); g.quadraticCurveTo(5.2, -8.5, 1, -8.6); g.quadraticCurveTo(-2.6, -6, 0, -1.5); g.fill();
          g.restore();
        }
        C(0, 0, 2.4, WHT);
        break;

      case 'sink':
        g.fillStyle = STL; g.fillRect(-10.5, 5.5, 21, 4);
        for (let fx = -8.5; fx <= 8.5; fx += 4.25) L(STL, 2.1, fx, 5.5, fx, -4.5);
        L(CYN, 1.6, -6, -8, -4, -10.5, -2, -8); L(CYN, 1.6, 2, -8, 4, -10.5, 6, -8);
        break;

      case 'turbo':
        g.lineWidth = 2.4;
        g.strokeStyle = GRN; g.beginPath(); g.arc(0, 4, 9.6, Math.PI, Math.PI * 1.38); g.stroke();
        g.strokeStyle = AMB; g.beginPath(); g.arc(0, 4, 9.6, Math.PI * 1.4, Math.PI * 1.72); g.stroke();
        g.strokeStyle = RED; g.beginPath(); g.arc(0, 4, 9.6, Math.PI * 1.74, TAU); g.stroke();
        L(WHT, 2.4, 0, 4, 6.8, -3.2);
        C(0, 4, 2.4, GLD);
        break;

      case 'shield2':
        g.fillStyle = 'rgba(255,224,122,.18)'; shieldPath(); g.fill();
        g.strokeStyle = GLD; g.lineWidth = 2.1; shieldPath(); g.stroke();
        L(GRN, 2.3, -4.2, -.5, 0, -4.5, 4.2, -.5);
        L(GRN, 2.3, -4.2, 4.2, 0, .2, 4.2, 4.2);
        break;

      case 'backup_core':
        // Yedek çekirdek (+75 bütünlük): altın pinli ve zümrüt çekirdekli yedek CPU çipi
        for (const o of [-5, 0, 5]) {
          L(GLD, 1.8, o, -11, o, -8); L(GLD, 1.8, o, 8, o, 11);
          L(GLD, 1.8, -11, o, -8, o); L(GLD, 1.8, 8, o, 11, o);
        }
        g.fillStyle = '#25382e'; g.beginPath(); g.roundRect(-8, -8, 16, 16, 2.4); g.fill();
        g.strokeStyle = GLD; g.lineWidth = 1.6; g.stroke();
        g.fillStyle = GRN; g.fillRect(-3.8, -3.8, 7.6, 7.6);
        C(0, 0, 1.7, WHT);
        break;

      case 'scan_charge':
        // Ek şarj (+1 Tam Tarama): parlayan tarama radarı + yeşil '+' şarj rozeti
        C(-1, 1, 8.8, 'rgba(255,224,122,.14)', true);
        C(-1, 1, 8.8, GLD, false, 1.7);
        C(-1, 1, 4.8, CYN, false, 1.2);
        L(WHT, 2.1, -1, 1, 4.4, -4.4);
        C(-1, 1, 1.9, GLD);
        C(6.8, -6.8, 4.1, '#133a1e'); C(6.8, -6.8, 4.1, GRN, false, 1.4);
        L(WHT, 1.7, 4.8, -6.8, 8.8, -6.8); L(WHT, 1.7, 6.8, -8.8, 6.8, -4.8);
        break;

      case 'full_guard':
        // Tam koruma (+60 bütünlük · -%20 soğuma): camgöbeği soğutma halkasıyla çevrili altın kalkan
        g.strokeStyle = CYN; g.lineWidth = 1.6; g.setLineDash([4, 3]);
        circ(g, 0, 0, 10.6); g.stroke(); g.setLineDash([]);
        g.save(); g.scale(.76, .76);
        g.fillStyle = 'rgba(125,255,122,.22)'; shieldPath(); g.fill();
        g.strokeStyle = GLD; g.lineWidth = 2.5; shieldPath(); g.stroke();
        star(4, 1.6, 4.8, WHT, 0);
        g.restore();
        break;
      // ================================================================
      //  SÜRÜM 6 (9. kademe): Sürüm 5 simgelerinin taçlı son evrimi
      // ================================================================
      case 'dmg6':
        // Sürüm 6 (nihai hasar): camgöbeği yörünge halkası içinde çift katmanlı altın patlama
        g.strokeStyle = CYN; g.lineWidth = 1.5;
        for (let i = 0; i < 6; i++) { g.beginPath(); g.arc(0, 0, 11, i * TAU / 6 + .18, (i + 1) * TAU / 6 - .18); g.stroke(); }
        star(10, 4.6, 9.6, RED);
        star(10, 3.2, 7, GLD, -Math.PI / 2 + Math.PI / 10);
        star(5, 1.6, 4, WHT);
        break;
      case 'wall_s6':
        // Sürüm 6: altın kale duvarı + camgöbeği kalkan halesi + beyaz çekirdek alev
        brickWall(2.4, 8.2, GLD, '#6e5226');
        g.fillStyle = GLD; for (const bx of [-8.4, -2.8, 2.8, 8.4]) g.fillRect(bx - 1.6, -.4, 3.2, 3);
        g.strokeStyle = CYN; g.lineWidth = 1.6; g.beginPath(); g.arc(0, -4.6, 6.6, Math.PI * 1.05, Math.PI * 1.95); g.stroke();
        g.save(); g.translate(0, -5.6); star(6, 2, 4.4, WHT); C(0, 0, 1.3, CYN); g.restore();
        break;
      case 'cap6':
        // Sürüm 6: çift katlı altın hazne, dört dolu bölme ve üçlü yükleme şevronu
        L(GLD, 2.3, -10.4, 1, -10.4, 10, 10.4, 10, 10.4, 1);
        g.fillStyle = 'rgba(110,226,255,.3)'; g.fillRect(-8.8, 2.8, 17.6, 5.8);
        g.fillStyle = CYN; for (const bx of [-7.6, -3.6, .4, 4.4]) g.fillRect(bx, 4, 3.2, 3.6);
        L(GLD, 2, -5, -11, 0, -7.2, 5, -11);
        L(WHT, 2, -5, -7, 0, -3.2, 5, -7);
        L(CYN, 2, -5, -3, 0, .8, 5, -3);
        break;
      case 'buff6':
        // Sürüm 6: çift halkalı taç ve dörtlü yükseliş
        C(0, 0, 11, 'rgba(110,226,255,.16)', true);
        C(0, 0, 11, CYN, false, 1.5);
        C(0, 0, 8.6, GLD, false, 1.8);
        L(WHT, 2, -4.4, -3.6, 0, -7.4, 4.4, -3.6);
        L(GLD, 2, -4.4, .2, 0, -3.6, 4.4, .2);
        L(COR, 2, -4.4, 4, 0, .2, 4.4, 4);
        L(CYN, 2, -4.4, 7.6, 0, 3.8, 4.4, 7.6);
        break;
      case 'core3':
        // Çekirdek zırhı III: işlemci çekirdeğini saran üçlü altın kalkan katmanı
        g.save(); g.scale(.98, .98);
        g.fillStyle = 'rgba(255,224,122,.16)'; shieldPath(); g.fill();
        g.strokeStyle = GLD; g.lineWidth = 2; shieldPath(); g.stroke();
        g.restore();
        g.save(); g.scale(.7, .7); g.strokeStyle = AMB; g.lineWidth = 2.2; shieldPath(); g.stroke(); g.restore();
        g.fillStyle = DRK; g.beginPath(); g.roundRect(-3.6, -4.4, 7.2, 7.2, 1.2); g.fill();
        g.strokeStyle = CYN; g.lineWidth = 1.3; g.stroke();
        C(0, -.8, 1.6, CYN);
        L(WHT, 1.4, -2.4, 6, -2.4, 8); L(WHT, 1.4, 0, 6, 0, 8.6); L(WHT, 1.4, 2.4, 6, 2.4, 8);
        break;

      // ================================================================
      //  BELLEK AĞACI (2. sayfa) — her düğüme özgün donanım simgesi
      // ================================================================
      case 'mem_mk': {
        // Mikrokod: mor kalıplı nadir çip, altın bacaklar, ortada parlayan elmas çekirdek
        for (let i = -1; i <= 1; i++) {
          L(GLD, 1.5, i * 3.6, -11, i * 3.6, -7.6); L(GLD, 1.5, i * 3.6, 7.6, i * 3.6, 11);
          L(GLD, 1.5, -11, i * 3.6, -7.6, i * 3.6); L(GLD, 1.5, 7.6, i * 3.6, 11, i * 3.6);
        }
        g.fillStyle = '#2a1d3a'; g.beginPath(); g.roundRect(-7.8, -7.8, 15.6, 15.6, 2.2); g.fill();
        g.strokeStyle = '#c79bff'; g.lineWidth = 1.6; g.stroke();
        g.fillStyle = '#c79bff'; g.beginPath(); g.moveTo(0, -4.8); g.lineTo(4.8, 0); g.lineTo(0, 4.8); g.lineTo(-4.8, 0); g.closePath(); g.fill();
        g.fillStyle = WHT; g.beginPath(); g.moveTo(0, -2.2); g.lineTo(2.2, 0); g.lineTo(0, 2.2); g.lineTo(-2.2, 0); g.closePath(); g.fill();
        C(-5.4, -5.4, .9, GLD);
        break;
      }
      case 'mem_ctl': {
        // Bellek denetleyicisi: dört yana kanal izleri açılan ana yonga
        for (const [dx, dy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
          L('rgba(199,155,255,.75)', 1.3, dx * 6.8, dy * 6.8, dx * 10.6, dy * 10.6);
          C(dx * 10.8, dy * 10.8, 1.3, '#c79bff');
        }
        for (let i = -1; i <= 1; i++) {
          L(GLD, 1.3, i * 3, -9.6, i * 3, -7); L(GLD, 1.3, i * 3, 7, i * 3, 9.6);
          L(GLD, 1.3, -9.6, i * 3, -7, i * 3); L(GLD, 1.3, 7, i * 3, 9.6, i * 3);
        }
        g.fillStyle = '#232e29'; g.beginPath(); g.roundRect(-7, -7, 14, 14, 1.8); g.fill();
        g.strokeStyle = STL; g.lineWidth = 1.4; g.stroke();
        g.fillStyle = '#3b2a52'; g.beginPath(); g.roundRect(-4, -4, 8, 8, 1); g.fill();
        g.strokeStyle = '#c79bff'; g.lineWidth = 1.2; g.stroke();
        L('#c79bff', 1, -2, 0, 2, 0); L('#c79bff', 1, 0, -2, 0, 2);
        C(-5, -5, .8, WHT);
        break;
      }
      case 'mem_cap1': {
        // Çift kanal: üst üste iki RAM modülü, kanal başına bir yeşil LED
        for (const [oy, led] of [[-5.6, GRN], [3.2, GRN]]) {
          g.save(); g.translate(0, oy);
          g.fillStyle = '#1f5a34'; g.beginPath(); g.roundRect(-10.5, -3.4, 21, 6.8, 1); g.fill();
          g.strokeStyle = '#2f8a4f'; g.lineWidth = 1; g.stroke();
          g.fillStyle = DRK; for (const cx of [-7.2, -2.6, 2]) g.fillRect(cx, -2.2, 3.4, 3.4);
          g.fillStyle = GLD; for (let x = -9.5; x < 9; x += 1.9) g.fillRect(x, 2.2, 1.1, 1.2);
          C(7.6, -.6, 1.3, led);
          g.restore();
        }
        break;
      }
      case 'mem_cap2': {
        // Ek modül: RAM modülü + yuvaya takılan yeni modül için yeşil artı
        g.fillStyle = '#1f5a34'; g.beginPath(); g.roundRect(-11, 0, 17, 7.4, 1); g.fill();
        g.strokeStyle = '#2f8a4f'; g.lineWidth = 1; g.stroke();
        g.fillStyle = DRK; for (const cx of [-9, -4.6, -.2]) g.fillRect(cx, 1.2, 3.4, 3.6);
        g.fillStyle = GLD; for (let x = -10; x < 5.5; x += 1.9) g.fillRect(x, 6.2, 1.1, 1.2);
        C(6.6, -5.4, 5.2, '#163322'); C(6.6, -5.4, 5.2, GRN, false, 1.6);
        L(GRN, 2.2, 6.6, -8.4, 6.6, -2.4); L(GRN, 2.2, 3.6, -5.4, 9.6, -5.4);
        break;
      }
      case 'mem_cap3': {
        // Dört kanal: yan yana dört dikey modül, her birinin üstünde kanal LED'i
        for (let i = 0; i < 4; i++) {
          const x = -9.6 + i * 5.2;
          g.fillStyle = '#1f5a34'; g.beginPath(); g.roundRect(x, -9, 4, 17, .8); g.fill();
          g.strokeStyle = '#2f8a4f'; g.lineWidth = .9; g.stroke();
          g.fillStyle = DRK; g.fillRect(x + .9, -6, 2.2, 3.2); g.fillRect(x + .9, -1.4, 2.2, 3.2);
          g.fillStyle = GLD; g.fillRect(x + .6, 8.2, 2.8, 2.2);
          C(x + 2, -10.6, 1, [GRN, CYN, GRN, CYN][i]);
        }
        break;
      }
      case 'mem_eff1': {
        // Sıkıştırma: iki yandan bastırılan veri bloğu, ortada sıkışmış katmanlar
        g.fillStyle = '#1d3a44'; g.beginPath(); g.roundRect(-4.6, -7.4, 9.2, 14.8, 1.4); g.fill();
        g.strokeStyle = CYN; g.lineWidth = 1.5; g.stroke();
        for (const y of [-4.2, -1.4, 1.4, 4.2]) L(ICE, 1.1, -2.8, y, 2.8, y);
        for (const s of [-1, 1]) {
          L(CYN, 2.2, s * 11.4, 0, s * 7.2, 0);
          g.fillStyle = CYN; g.beginPath(); g.moveTo(s * 5.8, 0); g.lineTo(s * 8.6, -3); g.lineTo(s * 8.6, 3); g.closePath(); g.fill();
          L(STL, 1.6, s * 11.6, -6, s * 11.6, 6);
        }
        break;
      }
      case 'mem_eff2': {
        // Ortak kütüphane: üç savunmanın tek bir paylaşılan kitaplık bloğuna bağlanması
        for (const [x, y] of [[-8.6, -8], [8.6, -8], [0, 9.2]]) {
          L('rgba(110,226,255,.65)', 1.3, x * .45, y * .45, x, y);
          C(x, y, 2.4, '#20302a'); C(x, y, 2.4, STL, false, 1.2); C(x, y, 1, AMB);
        }
        for (const [y, col] of [[-3.4, '#3f86a0'], [-.4, '#2e6e86'], [2.6, '#245a6e']]) {
          g.fillStyle = col; g.beginPath(); g.roundRect(-5.4, y - 1.3, 10.8, 2.6, .8); g.fill();
        }
        g.strokeStyle = CYN; g.lineWidth = 1.2; g.beginPath(); g.roundRect(-5.8, -5.2, 11.6, 9.6, 1.4); g.stroke();
        L(ICE, 1, -3.6, -3.4, 2.6, -3.4);
        break;
      }
      case 'mem_eff3': {
        // XMP profili: hız profilli RAM modülü + üstünde turuncu yıldırım
        g.fillStyle = '#1f5a34'; g.beginPath(); g.roundRect(-10.5, 1, 21, 7.6, 1); g.fill();
        g.strokeStyle = '#2f8a4f'; g.lineWidth = 1; g.stroke();
        g.fillStyle = DRK; for (const cx of [-8, -3.4, 1.2, 5.8]) g.fillRect(cx, 2.2, 3, 3.6);
        g.fillStyle = GLD; for (let x = -9.5; x < 9.5; x += 1.9) g.fillRect(x, 7.4, 1.1, 1.2);
        g.fillStyle = AMB; g.beginPath();
        g.moveTo(1.6, -11.4); g.lineTo(-5.6, -2.6); g.lineTo(-.6, -2.6); g.lineTo(-2.4, 3.4); g.lineTo(5.4, -5.8); g.lineTo(.4, -5.8); g.closePath(); g.fill();
        g.strokeStyle = GLD; g.lineWidth = .8; g.stroke();
        break;
      }
      case 'mem_ecc1': {
        // ECC bellek: modülün üstünde hata düzeltme kalkanı
        g.fillStyle = '#1f5a34'; g.beginPath(); g.roundRect(-11, 2.4, 22, 7, 1); g.fill();
        g.strokeStyle = '#2f8a4f'; g.lineWidth = 1; g.stroke();
        g.fillStyle = DRK; for (const cx of [-9.4, -5, 2, 6.4]) g.fillRect(cx, 3.6, 3, 3.4);
        g.fillStyle = GLD; for (let x = -10; x < 10; x += 1.9) g.fillRect(x, 8.2, 1.1, 1.2);
        g.save(); g.translate(0, -3.6); g.scale(.62, .62);
        g.fillStyle = 'rgba(255,184,77,.22)'; shieldPath(); g.fill();
        g.strokeStyle = AMB; g.lineWidth = 2.6; shieldPath(); g.stroke();
        L(GRN, 3, -4.2, .4, -1, 3.8); L(GRN, 3, -1, 3.8, 5, -3.6);
        g.restore();
        break;
      }
      case 'mem_ecc2': {
        // Önbellek: çekirdeğe yakın üç kademe (L1 küçük ve hızlı, L3 büyük)
        const lv = [[-7.4, 7, GLD], [-1.6, 12, AMB], [4.6, 18, '#c98a3a']];
        for (const [y, w, col] of lv) {
          g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.roundRect(-w / 2, y - 2.3, w, 4.6, 1); g.fill();
          g.strokeStyle = col; g.lineWidth = 1.5; g.stroke();
        }
        L(WHT, 1.2, -1.8, -7.4, 1.8, -7.4);
        L(STL, 1.2, 0, -10.8, 0, -9.8);
        C(0, -11.2, 1.2, CYN);
        break;
      }
      case 'mem_ecc3': {
        // Hata düzeltme: bit ızgarasında bozuk (kırmızı) bitin yeşile döndürülmesi
        for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
          const x = -5.6 + c * 5.6, y = -4.6 + r * 5.6, bad = r === 1 && c === 2;
          g.fillStyle = bad ? GRN : (r + c) % 2 ? '#3a4a43' : '#53635b';
          g.beginPath(); g.roundRect(x - 2, y - 2, 4, 4, .8); g.fill();
        }
        g.strokeStyle = WHT; g.lineWidth = 1.1; g.beginPath(); g.roundRect(5.6 - 2.9, 1 - 2.9, 5.8, 5.8, 1.2); g.stroke();
        arrowArc(11.4, -2.5, -.62, AMB, 1.5);
        break;
      }
      case 'mem_gc1': {
        // Çöp toplayıcı: içine sökülen bitleri toplayan çelik kutu
        g.fillStyle = '#2b3732'; g.beginPath(); g.moveTo(-6.6, -3.4); g.lineTo(6.6, -3.4); g.lineTo(5.2, 10.4); g.lineTo(-5.2, 10.4); g.closePath(); g.fill();
        g.strokeStyle = STL; g.lineWidth = 1.5; g.stroke();
        L(STL, 1.1, -2.4, -.8, -2, 8); L(STL, 1.1, 2.4, -.8, 2, 8);
        L(STL, 2, -8.2, -5.4, 8.2, -5.4); L(STL, 2, -2, -7.4, 2, -7.4);
        g.fillStyle = '#d86bff'; g.fillRect(-7.8, -11.4, 2.4, 2.4); g.fillRect(-1.2, -12, 2.4, 2.4); g.fillRect(5.6, -10.6, 2.4, 2.4);
        break;
      }
      case 'mem_gc2': {
        // Sızıntı avcısı: bellek modülünden damlayan mor sızıntı + nişangah
        g.fillStyle = '#1f5a34'; g.beginPath(); g.roundRect(-11, -10.4, 15, 5.6, 1); g.fill();
        g.fillStyle = DRK; g.fillRect(-9.4, -9.4, 3, 3.4); g.fillRect(-4.8, -9.4, 3, 3.4);
        g.fillStyle = '#d86bff'; g.beginPath();
        g.moveTo(-2.6, -4.4); g.quadraticCurveTo(1.6, 1, -2.6, 2.8); g.quadraticCurveTo(-6.8, 1, -2.6, -4.4); g.fill();
        C(5.4, 5.2, 5.4, RED, false, 1.6);
        L(RED, 1.5, 5.4, -1.8, 5.4, 1.2); L(RED, 1.5, 5.4, 9.2, 5.4, 12);
        L(RED, 1.5, -1.6, 5.2, 1.4, 5.2); L(RED, 1.5, 9.4, 5.2, 12.2, 5.2);
        C(5.4, 5.2, 1.3, AMB);
        break;
      }
      case 'mem_gc3': {
        // Önden yükleme: dolmakta olan yükleme çubuğu + ileri ok
        g.fillStyle = 'rgba(0,0,0,.4)'; g.beginPath(); g.roundRect(-10.6, 1.4, 21.2, 6.4, 1.6); g.fill();
        g.strokeStyle = STL; g.lineWidth = 1.3; g.stroke();
        g.fillStyle = GRN; g.beginPath(); g.roundRect(-9.2, 2.8, 12.4, 3.6, 1); g.fill();
        g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(-9.2, 2.8, 12.4, 1.1);
        for (const x of [-6.4, 1]) {
          g.fillStyle = [AMB, GLD][x > 0 ? 1 : 0]; g.beginPath();
          g.moveTo(x, -11); g.lineTo(x + 6.4, -5.6); g.lineTo(x, -.2); g.lineTo(x, -3.2); g.lineTo(x + 2.9, -5.6); g.lineTo(x, -8); g.closePath(); g.fill();
        }
        break;
      }
    }

    g.restore();
  }

  function nodeIcon(ic, size) {
    const [c, g] = mkCanvas(size);
    drawIcon(g, ic, size / 2, size / 2, size * .84);
    return c;
  }

  Object.assign(H404.gfx, { skillIconKey, drawIcon, nodeIcon });
})(window.H404);
