/* =====================================================================
 *  ARAYÜZ — ETKİLEŞİMLİ ANAKART HARİTASI VE PARÇA İNCELEME PANELİ
 *  Her donanım kartı 8 yuvaya kadar ferah yerleşim sunar; 2+ kartta
 *  üst sekmeler otomatik açılır. Taslak (planned) parçalar Claude'un
 *  sonradan bölüm ekleyebilmesi için şematik görünümle sergilenir.
 * ===================================================================== */
((H404) => {
  'use strict';

  const { state, util, data, save: sv, audio, view: vw, gfx, ui } = H404;
  const { UIF, $, fmtTime, L: T, up, loc } = util;
  const { BOARDS, PARTS, PLANNED_PARTS, STAGES, TREE_KEYS, partOf, partStages, stageCode } = data;
  const { Snd } = audio;
  const { circ, metal, glow, paintCanvas, paintDisp, pcbTexCanvas, drawHW } = gfx;

  const MW = 640, MH = 380, TAU = Math.PI * 2;
  const NODE_W = 128, NODE_H = 84;
  const FALLBACK_SLOTS = [
    [92, 104], [92, 278], [244, 278], [244, 104],
    [396, 104], [396, 278], [548, 104], [548, 278],
  ];

  const baseCache = {};
  // Bölge ve lejant yazıları dile bağlı: dil değişince önbelleği boşalt
  H404.onLang(() => { for (const k in baseCache) delete baseCache[k]; });
  let activeBoardId = 'main';
  let selectedPartId = null;
  let hoveredPartId = null;
  let fit = { s:1, ox:0, oy:0 };
  let cvBound = false;

  // Parça inceleme görünümü (içi açık büyük model + konum işaretleri)
  const { partModel, drawPartModel } = gfx;
  const ZOOM_IN_MS = 720, ZOOM_OUT_MS = 600, PIN_H = 98;
  const PIN_DROP_MS = 420, PIN_STAGGER = 110;
  const MODEL_SPAN = 560;   // modelin anakart düğümüne oturan genişliği (sahne birimi)
  let partView = null;      // görüntülenen parçanın id'si (null → anakart)
  let pvStage = -1;         // seçili alt bölümün STAGES indeksi
  let pvHover = -1;         // fare altındaki işaret (0..2)
  let pvFuture = -1;        // seçili YAKINDA bileşeninin spot indeksi (yoksa -1)
  let zoomAnim = null;      // { dir:+1|-1, t0, node:{x,y} }
  let pinIntro = 0;         // işaretlerin düşmeye başladığı an (performance.now)
  let resumePart = null;    // brifingden dönünce yeniden açılacak parça

  // ------------------ kart & parça sorguları ------------------
  function allPartsForBoard(boardId) {
    const usedPos = [];
    const playable = PARTS
      .map((p, globalIdx) => ({ ...p, globalIdx, planned:false, ids: partStages(p.id) }))
      .filter(p => p.ids.length > 0 && (p.board || 'main') === boardId);

    const playableIds = new Set(playable.map(p => p.id));
    const planned = (PLANNED_PARTS || [])
      .filter(p => !playableIds.has(p.id) && (p.board || 'main') === boardId)
      .map((p, pi) => ({ ...p, globalIdx: PARTS.length + pi, planned:true, ids:[] }));

    return [...playable, ...planned].map(p => {
      let pos = p.pos;
      if (!pos) {
        pos = FALLBACK_SLOTS.find(([x, y]) => !usedPos.some(([ux, uy]) => Math.hypot(ux - x, uy - y) < 40))
          || [92 + (usedPos.length % 4) * 152, 104 + Math.floor(usedPos.length / 4) * 174];
      }
      usedPos.push(pos);
      return { ...p, x:pos[0], y:pos[1] };
    });
  }

  function activeBoards() {
    const list = BOARDS.filter(b => allPartsForBoard(b.id).length > 0);
    return list.length ? list : [BOARDS[0]];
  }

  function partStatus(p, curIdx) {
    if (p.planned) {
      return { planned:true, done:0, total:p.plannedStages || 3, open:false, isCur:false, allDone:false, nextIdx:-1 };
    }
    const done = p.ids.filter(i => state.save.cleared[STAGES[i].id]).length;
    const open = sv.stageOpen(p.ids[0]);
    const isCur = p.ids.includes(curIdx);
    const allDone = done === p.ids.length;
    const nextIdx = p.ids.find(i => !state.save.cleared[STAGES[i].id] && sv.stageOpen(i)) ?? p.ids[p.ids.length - 1];
    return { planned:false, done, total:p.ids.length, open, isCur, allDone, nextIdx };
  }

  // İki parça arası 45° PCB veri yolu rotası
  function routeTrace(a, b) {
    const dx = b.x - a.x, dy = b.y - a.y;
    if (Math.abs(dx) < 4) {
      const sg = dy > 0 ? 1 : -1;
      return [[a.x, a.y + sg * NODE_H / 2], [b.x, b.y - sg * NODE_H / 2]];
    }
    if (Math.abs(dy) < 4) {
      const sg = dx > 0 ? 1 : -1;
      return [[a.x + sg * NODE_W / 2, a.y], [b.x - sg * NODE_W / 2, b.y]];
    }
    const midY = MH / 2 + 1;
    const sy1 = midY > a.y ? 1 : -1, sy2 = midY > b.y ? 1 : -1;
    const y1 = a.y + sy1 * NODE_H / 2;
    const y2 = b.y + sy2 * NODE_H / 2;
    const ch = Math.min(22, Math.abs(midY - y1) * .55, Math.abs(dx) * .3);
    const sx = dx > 0 ? 1 : -1;
    return [
      [a.x, y1],
      [a.x, midY - sy1 * ch],
      [a.x + sx * ch, midY],
      [b.x - sx * ch, midY],
      [b.x, midY - sy2 * ch],
      [b.x, y2],
    ];
  }

  // ------------------ statik kart PCB zemini (kart temasına göre önbellekli) ------------------
  function buildMoboBase(board) {
    const k = 2, c = document.createElement('canvas');
    c.width = MW * k;
    c.height = MH * k;
    const g = c.getContext('2d');
    g.scale(k, k);

    const cols = board.colors || ['#143c28', '#0c281a', '#081b11'];
    const borderCol = board.border || '#3c7654';

    g.fillStyle = '#06100b';
    g.fillRect(0, 0, MW, MH);

    const bx = 12, by = 12, bw = MW - 24, bh = MH - 24;
    g.fillStyle = 'rgba(0,0,0,.55)';
    g.beginPath(); g.roundRect(bx + 2, by + 4, bw, bh, 10); g.fill();

    const bg = g.createLinearGradient(bx, by, bx + bw, by + bh);
    bg.addColorStop(0, cols[0]);
    bg.addColorStop(.55, cols[1]);
    bg.addColorStop(1, cols[2]);
    g.fillStyle = bg;
    g.beginPath(); g.roundRect(bx, by, bw, bh, 10); g.fill();

    g.save();
    g.beginPath(); g.roundRect(bx, by, bw, bh, 10); g.clip();

    // Bakır döküm taraması + devre dokusu
    g.strokeStyle = 'rgba(255,255,255,.024)';
    g.lineWidth = 1;
    g.beginPath();
    for (let i = -MH; i < MW; i += 8) { g.moveTo(i, 0); g.lineTo(i + MH, MH); }
    g.stroke();
    g.globalAlpha = .42;
    g.fillStyle = g.createPattern(pcbTexCanvas, 'repeat');
    g.fillRect(bx, by, bw, bh);
    g.globalAlpha = 1;

    // Arka I/O metal kalkan şeridi (sol kenar)
    g.fillStyle = metal(g, bx, 0, bx + 10, 0, '#78827d', '#2b322f');
    g.fillRect(bx, by + 36, 9, bh - 72);
    g.fillStyle = 'rgba(255,255,255,.15)';
    g.fillRect(bx + 1, by + 36, 1.5, bh - 72);
    g.fillStyle = '#090e0b';
    for (let y = by + 48; y < by + bh - 48; y += 16) g.fillRect(bx + 3, y, 4, 8);

    // Arka plan dekoratif paralel veri hatları
    let sd = 1337 + board.id.charCodeAt(0) * 31;
    const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    g.lineCap = 'round'; g.lineJoin = 'round';
    g.strokeStyle = 'rgba(130,210,180,.065)';
    g.lineWidth = 1.4;
    for (let y = 176; y <= 206; y += 6) {
      g.beginPath(); g.moveTo(42, y); g.lineTo(MW - 42, y); g.stroke();
    }
    for (let x = 164; x <= 476; x += 152) {
      for (let o = -4; o <= 4; o += 4) {
        g.beginPath(); g.moveTo(x + o, 44); g.lineTo(x + o, MH - 44); g.stroke();
      }
    }
    for (let i = 0; i < 28; i++) {
      const vx = 34 + rnd() * (MW - 68), vy = 44 + rnd() * (MH - 88);
      if (Math.abs(vy - 104) < 46 || Math.abs(vy - 278) < 46) continue;
      g.fillStyle = 'rgba(201,163,90,.28)'; circ(g, vx, vy, 2.2); g.fill();
      g.fillStyle = '#06110b'; circ(g, vx, vy, 1); g.fill();
    }

    // Alt kenar pin başlıkları
    const drawPins = (px, py, count, tag) => {
      g.fillStyle = '#070c09'; g.fillRect(px, py, count * 6 + 4, 11);
      g.strokeStyle = 'rgba(230,238,224,.24)'; g.lineWidth = .8; g.strokeRect(px, py, count * 6 + 4, 11);
      g.fillStyle = '#c9a35a';
      for (let i = 0; i < count; i++) {
        g.fillRect(px + 3 + i * 6, py + 2.5, 2, 2);
        g.fillRect(px + 3 + i * 6, py + 6.5, 2, 2);
      }
      g.fillStyle = 'rgba(230,238,224,.38)'; g.font = `600 7px ${UIF}`; g.textAlign = 'left'; g.textBaseline = 'alphabetic';
      g.fillText(tag, px, py - 3);
    };
    for (const [px, cnt, tag] of board.pins || [[56, 6, 'HD_AUDIO'], [128, 5, 'SYS_FAN'], [484, 8, 'F_PANEL']]) {
      drawPins(px, MH - 32, cnt, tag);
    }

    // Üst silkscreen başlık ve bölge etiketleri
    g.fillStyle = 'rgba(230,238,224,.48)';
    g.font = `700 10px ${UIF}`; g.textAlign = 'left'; g.textBaseline = 'middle';
    g.fillText(`HATA-404 · ${board.code} · ${board.rev}`, 42, 26);

    g.fillStyle = 'rgba(230,238,224,.28)';
    g.font = `600 8px ${UIF}`; g.textAlign = 'center';
    for (const [zx, zt] of board.zones || []) g.fillText(zt, zx, 47);

    // Alt orta durum lejantı
    g.font = `600 8px ${UIF}`; g.textAlign = 'left'; g.textBaseline = 'middle';
    const leg = [['#7dff7a', T('TEMİZ')], ['#ffb347', T('AKTİF')], ['#426352', T('KİLİTLİ')], ['#7ec8e3', T('TASLAK')]];
    let lx = 212;
    for (const [lc, lt] of leg) {
      g.fillStyle = lc; circ(g, lx, MH - 25, 2.8); g.fill();
      g.fillStyle = 'rgba(230,238,224,.52)'; g.fillText(lt, lx + 6.5, MH - 24.5);
      lx += 60;
    }

    const vg = g.createRadialGradient(MW * .5, MH * .5, 110, MW * .5, MH * .5, MW * .64);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.38)');
    g.fillStyle = vg; g.fillRect(bx, by, bw, bh);

    g.restore();

    // Kart kenarlığı ve 4 köşe pirinç montaj deliği
    g.strokeStyle = borderCol; g.lineWidth = 1.4;
    g.beginPath(); g.roundRect(bx, by, bw, bh, 10); g.stroke();
    g.strokeStyle = 'rgba(201,163,90,.28)'; g.lineWidth = 1;
    g.beginPath(); g.roundRect(bx + 3, by + 3, bw - 6, bh - 6, 8); g.stroke();

    for (const [hx, hy] of [[24, 24], [MW - 24, 24], [24, MH - 24], [MW - 24, MH - 24]]) {
      g.fillStyle = '#c9a35a'; circ(g, hx, hy, 6.2); g.fill();
      g.fillStyle = '#050b07'; circ(g, hx, hy, 3.4); g.fill();
    }
    return c;
  }

  // Merkez yonga seti soğutucusu (veri yollarının üstüne çizilir)
  function drawChipset(g, board) {
    const cx = MW / 2, cy = MH / 2 + 1, cw = 64, ch = 36;
    g.save();
    g.fillStyle = 'rgba(0,0,0,.5)';
    g.beginPath(); g.roundRect(cx - cw / 2 + 2, cy - ch / 2 + 3, cw, ch, 4); g.fill();
    g.fillStyle = metal(g, cx - cw / 2, cy - ch / 2, cx + cw / 2, cy + ch / 2, '#3d4843', '#151b18');
    g.beginPath(); g.roundRect(cx - cw / 2, cy - ch / 2, cw, ch, 4); g.fill();
    g.strokeStyle = '#0a0f0d'; g.lineWidth = 1; g.stroke();
    for (let fx = cx - cw / 2 + 5; fx < cx + cw / 2 - 4; fx += 5) {
      g.fillStyle = 'rgba(255,255,255,.08)'; g.fillRect(fx, cy - ch / 2 + 3, 1.5, ch - 6);
    }
    g.fillStyle = '#0b1811';
    g.beginPath(); g.roundRect(cx - 21, cy - 8, 42, 16, 2); g.fill();
    g.strokeStyle = 'rgba(201,163,90,.65)'; g.lineWidth = .9; g.stroke();
    g.fillStyle = '#e9c77e'; g.font = `700 8px ${UIF}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(board.chip || 'AV-PCH', cx, cy + .5);
    g.restore();
  }

  // ------------------ boş genişleme yuvası çizimi ------------------
  function drawEmptySlot(g, es) {
    const [x, y] = es.pos, w = NODE_W - 10, h = NODE_H - 12;
    const x0 = x - w / 2, y0 = y - h / 2;
    g.save();
    g.fillStyle = 'rgba(5,13,9,.36)';
    g.beginPath(); g.roundRect(x0, y0, w, h, 6); g.fill();
    g.strokeStyle = 'rgba(230,238,224,.16)'; g.lineWidth = 1.1; g.setLineDash([4, 4]);
    g.stroke();
    g.setLineDash([]);

    g.fillStyle = 'rgba(0,0,0,.45)';
    g.beginPath(); g.roundRect(x - 36, y - 5, 72, 10, 2); g.fill();
    g.strokeStyle = 'rgba(201,163,90,.24)'; g.lineWidth = .8; g.stroke();
    g.fillStyle = 'rgba(201,163,90,.28)';
    for (let px = x - 31; px <= x + 29; px += 5) {
      if (Math.abs(px - (x - 11)) < 3) continue;
      g.fillRect(px, y - 2.5, 2.2, 5);
    }

    g.fillStyle = 'rgba(230,238,224,.28)';
    g.font = `700 8.5px ${UIF}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(es.slot, x, y - 19);
    g.font = `600 7.5px ${UIF}`;
    g.fillStyle = 'rgba(230,238,224,.2)';
    g.fillText(T('BOŞ YUVA'), x, y + 19);
    g.restore();
  }

  // ------------------ veri yolu bağlantıları ve akan sinyal ------------------
  function drawTraces(g, parts, curIdx, t) {
    const playable = parts.filter(p => !p.planned);
    const planned = parts.filter(p => p.planned);

    // 1) Oynanabilir parçalar arası ana ilerleme veri yolu
    for (let i = 0; i < playable.length - 1; i++) {
      const a = playable[i], b = playable[i + 1];
      const stB = partStatus(b, curIdx);
      const pts = routeTrace(a, b);

      const strokePoly = (col, lw) => {
        g.strokeStyle = col; g.lineWidth = lw; g.lineCap = 'round'; g.lineJoin = 'round';
        g.beginPath();
        pts.forEach(([x, y], j) => j ? g.lineTo(x, y) : g.moveTo(x, y));
        g.stroke();
      };

      if (stB.open) {
        strokePoly('rgba(0,0,0,.45)', 7);
        strokePoly('#7a5b24', 4.6);
        strokePoly('#d8b062', 2.4);
      } else {
        strokePoly('rgba(0,0,0,.35)', 6);
        strokePoly('#183a28', 3.4);
        strokePoly('rgba(110,165,130,.18)', 1.2);
      }

      for (let j = 1; j < pts.length - 1; j++) {
        const [vx, vy] = pts[j];
        g.fillStyle = stB.open ? '#d8b062' : '#264d38'; circ(g, vx, vy, 2.8); g.fill();
        g.fillStyle = '#07140d'; circ(g, vx, vy, 1.2); g.fill();
      }

      if (stB.open) {
        let total = 0;
        const segs = [];
        for (let j = 1; j < pts.length; j++) {
          const l = Math.hypot(pts[j][0] - pts[j - 1][0], pts[j][1] - pts[j - 1][1]);
          segs.push(l); total += l;
        }
        g.save();
        g.globalCompositeOperation = 'lighter';
        for (let p = 0; p < 2; p++) {
          let d = ((t * 58 + i * 43 + p * total * .5) % total + total) % total;
          for (let j = 0; j < segs.length; j++) {
            if (d <= segs[j]) {
              const f = segs[j] ? d / segs[j] : 0;
              const px = pts[j][0] + (pts[j + 1][0] - pts[j][0]) * f;
              const py = pts[j][1] + (pts[j + 1][1] - pts[j][1]) * f;
              glow(g, px, py, 9, stB.allDone ? '#7dff7a' : '#ffcf70', .95);
              g.fillStyle = '#fff8dc'; circ(g, px, py, 1.8); g.fill();
              break;
            }
            d -= segs[j];
          }
        }
        g.restore();
      }
    }

    // 2) Taslak parçalar için şematik kesikli besleme hatları
    if (planned.length) {
      g.save();
      g.strokeStyle = 'rgba(126,200,227,.32)';
      g.lineWidth = 2;
      g.setLineDash([5, 5]);
      g.lineDashOffset = -t * 10;
      g.lineCap = 'round'; g.lineJoin = 'round';
      if (!playable.length) {
        // Tamamı taslak olan ikinci kartta sırayla birbirine bağla
        for (let i = 0; i < planned.length - 1; i++) {
          const pts = routeTrace(planned[i], planned[i + 1]);
          g.beginPath(); pts.forEach(([x, y], j) => j ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke();
        }
      } else {
        // Karma kartta taslak parçaları merkez yonga setine (PCH) şematik bağla
        const hub = { x:MW / 2, y:MH / 2 + 1 };
        for (const p of planned) {
          const sy = hub.y > p.y ? 1 : -1;
          const y0 = p.y + sy * NODE_H / 2;
          g.beginPath(); g.moveTo(p.x, y0); g.lineTo(p.x, hub.y); g.lineTo(hub.x, hub.y); g.stroke();
        }
      }
      g.restore();
    }
  }

  // ------------------ anakart üzerindeki donanım düğümü ------------------
  function drawPartNode(g, p, st, curIdx, isSel, isHov, t) {
    const x0 = p.x - NODE_W / 2, y0 = p.y - NODE_H / 2;

    g.save();
    if (st.isCur || isSel) {
      const pulse = .35 + .22 * Math.sin(t * 4);
      g.save();
      g.globalCompositeOperation = 'lighter';
      glow(g, p.x, p.y, 74, st.planned ? '#7ec8e3' : isSel ? '#ffb347' : '#e9c77e', isSel ? .52 : pulse);
      g.restore();
    }

    g.fillStyle = 'rgba(0,0,0,.52)';
    g.beginPath(); g.roundRect(x0 + 2, y0 + 3, NODE_W, NODE_H, 7); g.fill();

    const fillGrad = g.createLinearGradient(x0, y0, x0, y0 + NODE_H);
    if (st.planned) {
      fillGrad.addColorStop(0, isSel ? '#153442' : isHov ? '#122b36' : '#0b1e26');
      fillGrad.addColorStop(1, '#061117');
    } else {
      fillGrad.addColorStop(0, isSel ? '#193b28' : isHov ? '#153323' : '#0e2418');
      fillGrad.addColorStop(1, '#07140d');
    }
    g.fillStyle = fillGrad;
    g.beginPath(); g.roundRect(x0, y0, NODE_W, NODE_H, 7); g.fill();

    const borderCol = st.planned
      ? (isSel ? '#7ec8e3' : isHov ? 'rgba(126,200,227,.72)' : 'rgba(126,200,227,.38)')
      : isSel ? '#ffb347'
      : st.isCur ? '#e6a545'
      : st.allDone ? 'rgba(125,255,122,.58)'
      : isHov ? 'rgba(233,199,126,.65)'
      : st.open ? 'rgba(230,238,224,.3)'
      : 'rgba(230,238,224,.16)';
    g.strokeStyle = borderCol;
    g.lineWidth = isSel ? 2 : st.isCur ? 1.6 : 1.1;
    if ((st.planned || !st.open) && !isSel) g.setLineDash([4, 3]);
    g.stroke();
    g.setLineDash([]);

    // Seçim köşe nişangâhları
    if (isSel) {
      g.strokeStyle = st.planned ? '#9be0f7' : '#ffd07a'; g.lineWidth = 2;
      const m = 4, L = 10;
      const corners = [
        [x0 - m, y0 - m, 1, 1], [x0 + NODE_W + m, y0 - m, -1, 1],
        [x0 - m, y0 + NODE_H + m, 1, -1], [x0 + NODE_W + m, y0 + NODE_H + m, -1, -1],
      ];
      for (const [cx, cy, sx, sy] of corners) {
        g.beginPath(); g.moveTo(cx, cy + sy * L); g.lineTo(cx, cy); g.lineTo(cx + sx * L, cy); g.stroke();
      }
    }

    // Üst şerit: referans kodu + yuva adı + durum LED'i
    g.fillStyle = st.planned ? 'rgba(155,224,247,.75)' : st.open ? 'rgba(230,238,224,.65)' : 'rgba(230,238,224,.32)';
    g.font = `700 8.5px ${UIF}`; g.textAlign = 'left'; g.textBaseline = 'middle';
    const refTag = st.planned ? `T · ${p.slot || p.label}` : `P${p.globalIdx + 1} · ${p.slot || p.label}`;
    g.fillText(refTag, x0 + 7, y0 + 10);

    const ledCol = st.planned ? '#7ec8e3' : st.allDone ? '#7dff7a' : st.isCur ? '#ffb347' : st.open ? '#c9a35a' : '#23382c';
    const ledOn = st.planned || st.allDone || st.isCur || st.open;
    const ledBlink = st.isCur && Math.sin(t * 6) < 0;
    g.fillStyle = ledBlink ? '#3a2b14' : ledCol;
    if (ledOn && !ledBlink) { g.shadowColor = ledCol; g.shadowBlur = 6; }
    circ(g, x0 + NODE_W - 10, y0 + 10, 3); g.fill();
    g.shadowBlur = 0;

    // Donanım çizimi (merkez)
    g.save();
    g.translate(x0 + 8, y0 + 15);
    if (st.planned) g.globalAlpha = .72;
    else if (!st.open) g.globalAlpha = .34;
    drawHW(g, p.id, NODE_W - 16, 46);
    g.restore();

    // Kilitli düğümde küçük kilit simgesi (taslak düğümlerde kilit yerine rozet gösterilir)
    if (!st.planned && !st.open) {
      g.save();
      g.translate(p.x, p.y - 2);
      g.fillStyle = 'rgba(7,16,11,.78)'; circ(g, 0, 0, 12); g.fill();
      g.strokeStyle = 'rgba(230,238,224,.32)'; g.lineWidth = 1; g.stroke();
      g.strokeStyle = '#b9c4bc'; g.lineWidth = 1.6;
      g.beginPath(); g.roundRect(-5, -1, 10, 7, 1.5); g.stroke();
      g.beginPath(); g.arc(0, -1, 3.2, Math.PI, 0); g.stroke();
      g.restore();
    }

    // Alt şerit: parça adı + LED ilerleme veya TASLAK rozeti
    g.fillStyle = st.planned ? '#ccebf6' : st.open ? '#e6eee0' : 'rgba(230,238,224,.42)';
    const nmSz = st.planned && p.name.length > 12 ? 9.5 : 10.5;
    g.font = `700 ${nmSz}px ${UIF}`; g.textAlign = 'left'; g.textBaseline = 'middle';
    g.fillText(p.name, x0 + 7, y0 + NODE_H - 11.5);

    if (st.planned) {
      const bw = 34, bh = 11.5, bx2 = x0 + NODE_W - bw - 6, by2 = y0 + NODE_H - 17;
      g.fillStyle = 'rgba(126,200,227,.18)';
      g.beginPath(); g.roundRect(bx2, by2, bw, bh, 2.5); g.fill();
      g.strokeStyle = 'rgba(126,200,227,.55)'; g.lineWidth = .7; g.stroke();
      g.fillStyle = '#9be0f7'; g.font = `700 7px ${UIF}`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(T('TASLAK'), bx2 + bw / 2, by2 + bh / 2 + .4);
    } else {
      const pips = st.total, pipW = Math.min(7, Math.floor(38 / Math.max(1, pips)) - 2);
      const gap = 2.5, totalW = pips * pipW + (pips - 1) * gap;
      let px = x0 + NODE_W - 7 - totalW;
      for (let i = 0; i < pips; i++) {
        const si = p.ids[i], sid = STAGES[si].id, cleared = !!state.save.cleared[sid], perf = cleared && (state.save.best[sid] || 0) >= 100, isNext = si === curIdx;
        g.fillStyle = perf ? '#ffe07a' : cleared ? '#7dff7a' : isNext ? '#ffb347' : '#1b3426';
        if (cleared || isNext) { g.shadowColor = g.fillStyle; g.shadowBlur = perf ? 6 : 4; }
        g.fillRect(px, y0 + NODE_H - 14, pipW, 4.5);
        g.shadowBlur = 0;
        px += pipW + gap;
      }
    }

    g.restore();
  }

  // ------------------ anakart sahnesi (640×380 koordinatında) ------------------
  function drawBoardScene(g) {
    const board = BOARDS.find(b => b.id === activeBoardId) || BOARDS[0];
    const base = baseCache[board.id] || (baseCache[board.id] = buildMoboBase(board));
    g.drawImage(base, 0, 0, MW, MH);

    const parts = allPartsForBoard(board.id);
    const curIdx = sv.curStage();

    // Boş genişleme yuvaları (üzerine parça gelmemişse çizilir)
    for (const es of board.emptySlots || []) {
      const occupied = parts.some(p => Math.hypot(p.x - es.pos[0], p.y - es.pos[1]) < 50);
      if (!occupied) drawEmptySlot(g, es);
    }

    // Parçalar arası 45° veri yolları ve üstüne oturan yonga seti
    drawTraces(g, parts, curIdx, state.clock);
    drawChipset(g, board);

    // Donanım düğümleri
    for (const p of parts) {
      const st = partStatus(p, curIdx);
      drawPartNode(g, p, st, curIdx, p.id === selectedPartId, p.id === hoveredPartId, state.clock);
    }
  }

  // ------------------ parça inceleme sahnesi ------------------
  function spotState(stageIdx) {
    const s = STAGES[stageIdx];
    const ok = !!state.save.cleared[s.id];
    const best = state.save.best[s.id];
    return {
      ok, best,
      perf: ok && (best || 0) >= 100,
      open: sv.stageOpen(stageIdx),
      isNext: !ok && sv.stageOpen(stageIdx),
    };
  }

  function pvPart() {
    const p = partView && PARTS.find(x => x.id === partView);
    return p ? { ...p, ids: partStages(p.id) } : null;
  }

  function drawPin(g, sp, stageIdx, sel, hov, t, k = 1) {
    if (k <= 0) return;
    const ss = spotState(stageIdx);
    g.save();
    g.globalAlpha *= Math.min(1, k * 1.6);
    const [ax, ay] = sp.anchor;
    const col = ss.perf ? '#ffe07a' : ss.ok ? '#7dff7a' : ss.isNext ? '#ffb347' : '#7f8f86';
    const r = sel ? 19 : hov ? 17.5 : 16;
    const drop = (1 - easeBack(k)) * 34;
    const ph = sp.pinH || PIN_H;
    const hx = ax, hy = ay - ph - drop;

    // Bileşen üzerindeki hedef halkası
    g.save();
    g.strokeStyle = col; g.globalAlpha = sel ? .95 : .55; g.lineWidth = sel ? 2 : 1.4;
    g.setLineDash(sel ? [7, 5] : [4, 5]);
    g.lineDashOffset = -t * (sel ? 22 : 8);
    g.beginPath(); g.ellipse(ax, ay, sel ? 30 : 24, sel ? 13 : 10, 0, 0, TAU); g.stroke();
    g.restore();
    if (ss.isNext || sel) {
      const pu = (t * .9) % 1;
      g.save(); g.strokeStyle = col; g.globalAlpha = (1 - pu) * .7; g.lineWidth = 1.5;
      g.beginPath(); g.ellipse(ax, ay, 18 + pu * 26, 8 + pu * 11, 0, 0, TAU); g.stroke(); g.restore();
    }
    g.fillStyle = col; circ(g, ax, ay, 3.2); g.fill();

    // Sap
    g.strokeStyle = 'rgba(0,0,0,.55)'; g.lineWidth = 4;
    g.beginPath(); g.moveTo(ax, ay - 3); g.lineTo(hx, hy + r - 2); g.stroke();
    g.strokeStyle = col; g.lineWidth = 2;
    g.beginPath(); g.moveTo(ax, ay - 3); g.lineTo(hx, hy + r - 2); g.stroke();

    // Baş (damla biçimli konum işareti)
    const bob = ss.isNext && !sel ? Math.sin(t * 4) * 1.6 : 0;
    const y0 = hy + bob;
    g.save();
    g.globalCompositeOperation = 'lighter';
    glow(g, hx, y0, r * 2.4, col, sel ? .75 : ss.isNext ? .5 : .25);
    g.restore();
    g.fillStyle = 'rgba(0,0,0,.55)';
    g.beginPath(); g.arc(hx + 1.5, y0 + 2.5, r, 0, TAU); g.fill();
    g.fillStyle = ss.open || ss.ok ? '#0b1a12' : '#121614';
    g.beginPath();
    g.arc(hx, y0, r, Math.PI * .72, Math.PI * .28);
    g.lineTo(hx, y0 + r + 9);
    g.closePath();
    g.fill();
    g.strokeStyle = col; g.lineWidth = sel ? 3 : 2; g.stroke();
    if (sel) {
      g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 1;
      g.beginPath(); g.arc(hx, y0, r - 4, 0, TAU); g.stroke();
    }
    g.fillStyle = ss.open || ss.ok ? '#f3ecd8' : '#8d978f';
    g.font = `800 ${sel ? 12.5 : 11.5}px ${UIF}`;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(stageCode(stageIdx), hx, y0 + .5);

    // Bileşen etiketi (başın üstünde)
    const cap = up(T(sp.name));
    g.font = `800 ${sel ? 10.5 : 9.5}px ${UIF}`;
    const cw = g.measureText(cap).width + 12, cyy = y0 - r - 15;
    g.fillStyle = sel ? 'rgba(8,18,12,.92)' : 'rgba(6,14,10,.78)';
    g.beginPath(); g.roundRect(hx - cw / 2, cyy - 8, cw, 16, 4); g.fill();
    g.strokeStyle = col; g.globalAlpha = sel ? .9 : .4; g.lineWidth = 1; g.stroke(); g.globalAlpha = 1;
    g.fillStyle = sel ? col : (ss.open || ss.ok ? 'rgba(236,240,226,.85)' : 'rgba(170,184,176,.7)');
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(cap, hx, cyy + .5);

    // Durum rozeti (sağ üst)
    const bx = hx + r * .78, by = y0 - r * .78;
    g.fillStyle = '#06100b'; circ(g, bx, by, 7.5); g.fill();
    g.strokeStyle = col; g.lineWidth = 1.4; g.stroke();
    g.strokeStyle = col; g.fillStyle = col; g.lineWidth = 1.7; g.lineCap = 'round'; g.lineJoin = 'round';
    if (ss.perf) {
      g.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? 2.2 : 5;
        g.lineTo(bx + Math.cos(a) * rr, by + Math.sin(a) * rr);
      }
      g.closePath(); g.fill();
    } else if (ss.ok) {
      g.beginPath(); g.moveTo(bx - 3.4, by + .2); g.lineTo(bx - 1, by + 2.6); g.lineTo(bx + 3.6, by - 2.6); g.stroke();
    } else if (ss.isNext) {
      g.beginPath(); g.moveTo(bx - 2, by - 3.4); g.lineTo(bx + 3.2, by); g.lineTo(bx - 2, by + 3.4); g.closePath(); g.fill();
    } else {
      g.lineWidth = 1.2;
      g.strokeRect(bx - 2.8, by - .6, 5.6, 4.2);
      g.beginPath(); g.arc(bx, by - .8, 2, Math.PI, 0); g.stroke();
    }
    g.restore();
  }

  // Henüz bölümü olmayan gerçek bileşen: küçük mavi '+' işareti
  const FUT = '#7ec8e3';
  function drawFuturePin(g, sp, sel, hov, t, k = 1) {
    if (k <= 0) return;
    g.save();
    g.globalAlpha *= Math.min(1, k * 1.6) * (sel || hov ? 1 : .8);
    const [ax, ay] = sp.anchor;
    const r = sel ? 13.5 : hov ? 12.5 : 11.5;
    const drop = (1 - easeBack(k)) * 24;
    const hx = ax, hy = ay - (sp.pinH || 60) - drop;
    g.strokeStyle = FUT; g.globalAlpha *= sel ? .9 : .45; g.lineWidth = 1.2;
    g.beginPath(); g.ellipse(ax, ay, sel ? 22 : 17, sel ? 9 : 7, 0, 0, TAU); g.stroke();
    g.globalAlpha /= sel ? .9 : .45;
    g.fillStyle = FUT; circ(g, ax, ay, 2.4); g.fill();
    g.strokeStyle = 'rgba(0,0,0,.5)'; g.lineWidth = 3.4;
    g.beginPath(); g.moveTo(ax, ay - 3); g.lineTo(hx, hy + r - 1); g.stroke();
    g.strokeStyle = FUT; g.lineWidth = 1.5;
    g.beginPath(); g.moveTo(ax, ay - 3); g.lineTo(hx, hy + r - 1); g.stroke();
    if (sel) {
      g.save(); g.globalCompositeOperation = 'lighter';
      glow(g, hx, hy, r * 2.2, FUT, .5); g.restore();
    }
    g.fillStyle = 'rgba(0,0,0,.5)'; circ(g, hx + 1.2, hy + 2, r); g.fill();
    g.fillStyle = '#0a1620'; circ(g, hx, hy, r); g.fill();
    g.strokeStyle = FUT; g.lineWidth = sel ? 2.4 : 1.6; g.stroke();
    g.strokeStyle = FUT; g.lineWidth = 2; g.lineCap = 'round';
    g.beginPath(); g.moveTo(hx - 4.5, hy); g.lineTo(hx + 4.5, hy); g.moveTo(hx, hy - 4.5); g.lineTo(hx, hy + 4.5); g.stroke();
    // Etiket: yalnızca seçili/üstünde iken tam ad, değilse YAKINDA
    const cap = sel || hov ? up(T(sp.name)) : T('YAKINDA');
    g.font = `800 ${sel ? 9.5 : 8.5}px ${UIF}`;
    const cw = g.measureText(cap).width + 10, cyy = hy - r - 12;
    g.fillStyle = 'rgba(6,14,20,.82)';
    g.beginPath(); g.roundRect(hx - cw / 2, cyy - 7, cw, 14, 4); g.fill();
    g.strokeStyle = FUT; g.globalAlpha *= sel ? .9 : .35; g.lineWidth = 1; g.stroke();
    g.globalAlpha = Math.min(1, k * 1.6);
    g.fillStyle = sel ? FUT : 'rgba(170,210,225,.8)';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(cap, hx, cyy + .5);
    g.restore();
  }
  const isFuture = (p, m, i) => !!m.spots[i].future || p.ids[i] == null;

  function drawPartScene(g, t, pinK, res) {
    const p = pvPart();
    const m = p && partModel(p.id);
    if (!m) return;
    const lit = p.ids.map(i => !!state.save.cleared[STAGES[i].id]);
    drawPartModel(g, p.id, t, lit, res);

    // Kilitli bileşenleri karart, seçiliyi vurgula
    m.spots.forEach((sp, i) => {
      const [x, y, w, h] = sp.rect;
      if (isFuture(p, m, i)) {
        if (i === pvHover && i !== pvFuture) {
          g.fillStyle = 'rgba(126,200,227,.07)';
          g.beginPath(); g.roundRect(x, y, w, h, 6); g.fill();
        }
        return;
      }
      const idx = p.ids[i];
      const ss = spotState(idx);
      if (!ss.open && !ss.ok) {
        g.fillStyle = 'rgba(4,8,6,.55)';
        g.beginPath(); g.roundRect(x, y, w, h, 6); g.fill();
      }
      if (i === pvHover && (idx !== pvStage || pvFuture >= 0)) {
        // Fare üstündeyken bileşen hafifçe aydınlanır (çerçeve yok)
        g.fillStyle = 'rgba(255,255,255,.05)';
        g.beginPath(); g.roundRect(x, y, w, h, 6); g.fill();
      }
    });
    // Seçili olmayanlar önce, seçili en üstte
    // YAKINDA işaretleri en altta; asıl işaretler üstte, seçili en üstte
    m.spots.forEach((sp, i) => {
      if (isFuture(p, m, i)) drawFuturePin(g, sp, i === pvFuture, i === pvHover, t, pinK(i));
    });
    const selOf = i => pvFuture < 0 && p.ids[i] === pvStage;
    const order = m.spots.map((sp, i) => i).filter(i => !isFuture(p, m, i)).sort((a, b) => selOf(a) - selOf(b));
    for (const i of order) drawPin(g, m.spots[i], p.ids[i], selOf(i), i === pvHover, t, pinK(i));
  }

  // Yumuşak başlayıp yumuşak biten geçiş (smootherstep) ve hafif yaylanma
  const easeIO = x => x * x * x * (x * (x * 6 - 15) + 10);
  const easeBack = x => x >= 1 ? 1 : 1 + 2.2 * Math.pow(x - 1, 3) + 1.2 * Math.pow(x - 1, 2);
  const clamp01 = x => x < 0 ? 0 : x > 1 ? 1 : x;

  // ------------------ kanvas çizimi: anakart ⇄ parça yakınlaşma geçişi ------------------
  function drawMoboCanvas() {
    const scr = $('sMenu'), c = $('moboCv');
    if (!scr || !c || !scr.classList.contains('show')) return;
    const w = c.clientWidth, h = c.clientHeight;
    if (!w || !h) return;

    const k = Math.min(2, vw.view.dpr || 1);
    const rw = Math.round(w * k), rh = Math.round(h * k);
    if (c.width !== rw || c.height !== rh) { c.width = rw; c.height = rh; }

    const g = c.getContext('2d');
    g.setTransform(k, 0, 0, k, 0, 0);
    g.clearRect(0, 0, w, h);

    const s = Math.min(w / MW, h / MH);
    const ox = (w - MW * s) / 2, oy = (h - MH * s) / 2;
    fit = { s, ox, oy };

    g.save();
    g.translate(ox, oy);
    g.scale(s, s);
    g.beginPath(); g.roundRect(0, 0, MW, MH, 8 / s); g.clip();

    // e: 0 → anakart, 1 → parça görünümü
    const now = performance.now();
    let e = partView ? 1 : 0, node = null;
    if (zoomAnim) {
      const q = clamp01((now - zoomAnim.t0) / (zoomAnim.dir > 0 ? ZOOM_IN_MS : ZOOM_OUT_MS));
      e = zoomAnim.dir > 0 ? easeIO(q) : 1 - easeIO(q);
      node = zoomAnim.node;
      if (q >= 1) {
        if (zoomAnim.dir > 0) pinIntro = now;
        zoomAnim = null;
        if (!partView) e = 0;
      }
    }
    const t = state.clock;

    // Tek bir "kamera": anakart düğümü büyüyerek modelin kendisine dönüşür.
    // m0 → modelin düğüm boyunda başladığı ölçek; Z üstel büyür (sabit hızlı his).
    const m0 = NODE_W / MODEL_SPAN;
    const Z = Math.pow(1 / m0, e);
    const cam = (gg, cx, cy) => {
      if (!node) return;
      const px = node.x + (MW / 2 - node.x) * e, py = node.y + (MH / 2 - node.y) * e;
      gg.translate(px, py);
      gg.scale(Z, Z);
      gg.translate(-node.x, -node.y);
      if (cx != null) { gg.translate(node.x, node.y); gg.scale(m0, m0); gg.translate(-cx, -cy); }
    };

    if (e < 1) {
      g.save();
      if (e > 0) cam(g);
      g.globalAlpha = 1 - clamp01((e - .3) / .45);
      drawBoardScene(g);
      g.restore();
    }
    if (e > 0 && (partView || zoomAnim)) {
      g.save();
      if (e < 1) cam(g, MW / 2, MH / 2);
      g.globalAlpha = clamp01((e - .04) / .42);
      // İşaretler: girişte sırayla düşer, çıkışta erken söner
      const exiting = zoomAnim && zoomAnim.dir < 0;
      const pinK = i => exiting ? clamp01((e - .75) / .25)
        : zoomAnim ? 0
        : clamp01((now - pinIntro - i * PIN_STAGGER) / PIN_DROP_MS);
      const res = Math.min(4, Math.max(2, Math.ceil(s * k)));
      drawPartScene(g, t, pinK, res);
      g.restore();
    }

    g.restore();
  }

  // ------------------ parça görünümüne giriş / çıkış ------------------
  function partNodePos(id) {
    const p = allPartsForBoard(activeBoardId).find(x => x.id === id);
    return p ? { x:p.x, y:p.y } : { x:MW / 2, y:MH / 2 };
  }

  function enterPartView(id, animate = true) {
    const p = PARTS.find(x => x.id === id);
    if (!p || !partModel(id)) return false;
    const ids = partStages(id);
    partView = id;
    selectedPartId = id;
    hoveredPartId = null;
    pvHover = -1;
    pvFuture = -1;
    const nxt = ids.find(i => !state.save.cleared[STAGES[i].id] && sv.stageOpen(i));
    pvStage = nxt ?? ids[ids.length - 1];
    zoomAnim = animate ? { dir:1, t0:performance.now(), node:partNodePos(id) } : null;
    pinIntro = performance.now();
    syncChrome();
    renderPartPanel();
    swapPanel();
    return true;
  }

  function exitPartView() {
    if (!partView) return false;
    const node = partNodePos(partView);
    selectedPartId = partView;
    partView = null;
    pvHover = -1;
    zoomAnim = { dir:-1, t0:performance.now(), node };
    // Panel içeriği kayarak çıkarken değişmesin: yeniden çizilmez
    syncChrome();
    return true;
  }

  // Sağ panel kip değişiminde yumuşak kayarak belirir
  function swapPanel() {
    const box = $('moboInfo');
    if (!box) return;
    box.classList.remove('pvSwap');
    void box.offsetWidth;
    box.classList.add('pvSwap');
  }

  // Üst başlık, geri tuşu ve kanvas imleci görünüme göre
  function syncChrome() {
    const sm = $('sMenu');
    if (sm) sm.classList.toggle('partMode', !!partView);
    const p = pvPart();
    const title = $('mBoardTitle');
    if (p) {
      if (title) title.textContent = up(p.name);
      $('mBack').innerHTML = `${ui.ICON.back}<span>${T('Anakart')}</span>`;
    } else {
      const board = BOARDS.find(b => b.id === activeBoardId) || BOARDS[0];
      if (title) title.textContent = up(board.name);
      $('mBack').innerHTML = `${ui.ICON.back}<span>${T('Ana ekran')}</span>`;
    }
    const hint = document.querySelector('#sMenu .mHint');
    if (hint) hint.textContent = p ? T('Bir işarete dokun · ayrıntılar sağda') : T('Bir parçaya dokun · içine yakınlaş');
    const tabs = $('moboTabs');
    if (tabs) {
      renderBoardTabs();
      // Parça görünümünde sekmeler yer tutmaya devam eder (kart zıplamasın)
      tabs.style.visibility = p ? 'hidden' : '';
    }
  }

  // ------------------ sağ panel: parça görünümünde seçili alt bölüm ------------------
  function renderPartViewPanel(box) {
    const p = PARTS.find(x => x.id === partView);
    const m = partModel(p.id);
    if (pvFuture >= 0 && m.spots[pvFuture]) { renderFutureCard(box, p, m.spots[pvFuture]); return; }
    const ids = partStages(p.id);
    const globalIdx = PARTS.indexOf(p);
    const done = ids.filter(i => state.save.cleared[STAGES[i].id]).length;
    const spotI = Math.max(0, ids.indexOf(pvStage));
    const sp = m.spots[spotI];
    const s = STAGES[pvStage];
    const ss = spotState(pvStage);
    const prevIdx = pvStage - 1;

    box.innerHTML = `
      <div class="mHead">
        <canvas id="mPrevCv"></canvas>
        <div class="mMeta">
          <span class="silk">${T('PARÇA')} ${String(globalIdx + 1).padStart(2, '0')} · ${p.slot || p.label}</span>
          <h2>${p.name}</h2>
          <div class="mStat">
            <i class="led on${done < ids.length ? ' blink' : ''}" style="--c:${done === ids.length ? '#7dff7a' : '#ffb347'}"></i>
            <span>${T('{d}/{t} temiz', { d:done, t:ids.length })}</span>
          </div>
        </div>
      </div>
      <div class="pvSteps" id="pvSteps"></div>
      <div class="pvCard${ss.perf ? ' perf' : ss.ok ? ' ok' : ss.isNext ? ' cur' : ss.open ? '' : ' locked'}">
        <span class="silk pvComp">${stageCode(pvStage)} · ${up(T(sp.name))}</span>
        <h3>${s.sub}</h3>
        ${sp.desc ? `<p class="pvDesc">${T(sp.desc)}</p>` : ''}
        <div class="pvStats">
          <span>${T('Tehdit')}</span><b>${s.total.toLocaleString(loc())}</b>
          <span>${T('Süre')}</span><b>${fmtTime(s.duration)}</b>
          <span>${T('Patron')}</span><b>${s.events.length || T('yok')}</b>
          <span>${T('En iyi')}</span><b>${ss.ok ? `${ss.perf ? '★ ' : ''}${T('%{p}', { p:ss.best ?? 0 })}` : '—'}</b>
        </div>
      </div>
      <div class="mAct pvAct"></div>`;

    paintCanvas($('mPrevCv'), 74, 48, g => drawHW(g, p.id, 74, 48));

    const steps = $('pvSteps');
    ids.forEach((idx, i) => {
      const st = spotState(idx);
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'pvStep' + (idx === pvStage ? ' sel' : '') + (st.perf ? ' perf' : st.ok ? ' ok' : st.isNext ? ' cur' : st.open ? '' : ' locked');
      b.innerHTML = `<b>${stageCode(idx)}</b><small>${st.perf ? '★' : st.ok ? '✓' : st.isNext ? T('SIRADAKİ') : st.open ? T('AÇIK') : ui.ICON.lock}</small>`;
      b.onclick = () => { Snd.init(); selectSpot(i); };
      steps.append(b);
    });

    const act = box.querySelector('.pvAct');
    const back = document.createElement('button');
    back.className = 'key dark pvBack';
    back.innerHTML = `${ui.ICON.back}<span>${T('Geri')}</span>`;
    back.onclick = () => { Snd.init(); Snd.play('ui'); exitPartView(); };
    act.append(back);
    if (ss.open) {
      const go = document.createElement('button');
      go.className = 'key amber';
      go.innerHTML = `${ui.ICON.play}<span>${ss.ok ? T('Tekrar oyna') : T('Oyna')} · ${stageCode(pvStage)}</span>`;
      go.onclick = () => { Snd.init(); Snd.play('ui'); openPvBrief(); };
      act.append(go);
    } else {
      const lk = document.createElement('div');
      lk.className = 'state';
      lk.innerHTML = `${ui.ICON.lock} ${prevIdx >= 0 ? T('{n} temizlenince açılır.', { n:stageCode(prevIdx) }) : T('Kilitli')}`;
      act.append(lk);
    }
  }

  // YAKINDA bileşen kartı: bölüm yok, oynatma yok
  function renderFutureCard(box, p, sp) {
    const ids = partStages(p.id);
    box.innerHTML = `
      <div class="pvSteps" id="pvSteps"></div>
      <div class="pvCard future">
        <span class="silk pvComp">${T('YAKINDA')} · ${up(T(sp.name))}</span>
        <h3>${T(sp.name)}</h3>
        ${sp.desc ? `<p class="pvDesc">${T(sp.desc)}</p>` : ''}
        <p class="pvSoon">${T('Bu bileşen için henüz bölüm yok — ileride eklenecek.')}</p>
      </div>
      <div class="mAct pvAct"></div>`;
    const steps = $('pvSteps');
    ids.forEach((idx, i) => {
      const st = spotState(idx);
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'pvStep' + (st.perf ? ' perf' : st.ok ? ' ok' : st.isNext ? ' cur' : st.open ? '' : ' locked');
      b.innerHTML = `<b>${stageCode(idx)}</b><small>${st.perf ? '★' : st.ok ? '✓' : st.isNext ? T('SIRADAKİ') : st.open ? T('AÇIK') : ui.ICON.lock}</small>`;
      b.onclick = () => { Snd.init(); selectSpot(i); };
      steps.append(b);
    });
    const act = box.querySelector('.pvAct');
    const back = document.createElement('button');
    back.className = 'key dark pvBack';
    back.innerHTML = `${ui.ICON.back}<span>${T('Geri')}</span>`;
    back.onclick = () => { Snd.init(); Snd.play('ui'); exitPartView(); };
    act.append(back);
    const lk = document.createElement('div');
    lk.className = 'state soon';
    lk.textContent = T('Yakında');
    act.append(lk);
  }

  function selectSpot(i) {
    const p = pvPart();
    if (!p) return;
    const m = partModel(p.id);
    if (m && m.spots[i] && isFuture(p, m, i)) {
      Snd.play('ui');
      pvFuture = pvFuture === i ? -1 : i;
      renderPartPanel();
      return;
    }
    const idx = p.ids[i];
    if (idx == null) return;
    if (pvFuture >= 0) {
      pvFuture = -1;
      pvStage = idx;
      Snd.play(spotState(idx).open ? 'ui' : 'deny');
      renderPartPanel();
      return;
    }
    if (idx === pvStage) {
      if (spotState(idx).open) { Snd.play('ui'); openPvBrief(); }
      else Snd.play('deny');
      return;
    }
    pvStage = idx;
    Snd.play(spotState(idx).open ? 'ui' : 'deny');
    renderPartPanel();
  }

  function openPvBrief() {
    if (!partView || pvFuture >= 0 || !sv.stageOpen(pvStage)) { Snd.play('deny'); return; }
    resumePart = partView;
    ui.openBrief(pvStage, 'menu');
  }

  // ------------------ sağ panel: seçili parça ve alt bölümleri ------------------
  function renderPartPanel() {
    const box = $('moboInfo');
    if (!box) return;
    box.classList.toggle('pv', !!partView);
    if (partView) { renderPartViewPanel(box); return; }
    const parts = allPartsForBoard(activeBoardId);
    const p = parts.find(x => x.id === selectedPartId) || parts[0];
    if (!p) { box.innerHTML = ''; return; }
    selectedPartId = p.id;

    const curIdx = sv.curStage();
    const st = partStatus(p, curIdx);
    const prevPart = !p.planned && p.globalIdx > 0 ? PARTS[p.globalIdx - 1] : null;

    box.innerHTML = `
      <div class="mHead">
        <canvas id="mPrevCv"></canvas>
        <div class="mMeta">
          <span class="silk">${st.planned ? `TASLAK · ${p.slot || p.label}` : `${T('PARÇA')} ${String(p.globalIdx + 1).padStart(2, '0')} · ${p.slot || p.label}`}</span>
          <h2>${p.name}</h2>
          <div class="mStat">
            <i class="led${st.planned ? ' on' : st.allDone ? ' on' : st.isCur ? ' on blink' : ''}" style="--c:${st.planned ? '#7ec8e3' : st.allDone ? '#7dff7a' : '#ffb347'}"></i>
            <span>${st.planned ? 'Tasarım aşamasında' : st.open ? T('{d}/{t} temiz', { d:st.done, t:st.total }) : T('Kilitli')}</span>
          </div>
        </div>
      </div>
      ${st.planned && p.desc ? `<div class="draftNote">${p.desc}</div>` : ''}
      <div class="silk" style="margin-top:2px">${st.planned ? 'Planlanan Bölümler' : T('Alt Bölümler')}</div>
      <div class="subList" id="mSubList"></div>
      <div class="mAct"></div>`;

    const prevCv = $('mPrevCv');
    paintCanvas(prevCv, 74, 48, g => {
      if (!st.planned && !st.open) g.globalAlpha = .35;
      drawHW(g, p.id, 74, 48);
    });

    const list = $('mSubList');
    if (st.planned) {
      for (let i = 0; i < st.total; i++) {
        const row = document.createElement('div');
        row.className = 'subRow draft';
        row.innerHTML = `
          <span class="subCode">T-${i + 1}</span>
          <span class="subMid">
            <b>Bölüm ${i + 1} · Tasarlanmadı</b>
            <small>Harita ve dalgalar bekleniyor</small>
          </span>
          <span class="subTag">YAKINDA</span>`;
        list.append(row);
      }
      box.querySelector('.mAct').innerHTML =
        '<div class="state draftState">Henüz oynanabilir değil · <code>stages.js</code> üzerinden açılır</div>';
      return;
    }

    p.ids.forEach(stageIdx => {
      const s = STAGES[stageIdx];
      const ok = !!state.save.cleared[s.id];
      const op = sv.stageOpen(stageIdx);
      const isCur = stageIdx === curIdx;
      const best = state.save.best[s.id];
      const perf = ok && (best || 0) >= 100;

      const row = document.createElement('button');
      row.type = 'button';
      row.className = 'subRow' + (ok ? ' ok' : '') + (perf ? ' perf' : '') + (isCur ? ' cur' : '');
      row.disabled = !op;
      row.innerHTML = `
        <span class="subCode">${stageCode(stageIdx)}</span>
        <span class="subMid">
          <b>${s.sub}</b>
          <small>${T('{n} tehdit', { n:s.total.toLocaleString(loc()) })} · ${fmtTime(s.duration)}${s.events.length ? ` · ${T('{n} patron', { n:s.events.length })}` : ''}</small>
        </span>
        <span class="subTag">${
          perf ? `★ ${T('%{p}', { p:100 })}`
          : ok ? T('%{p}', { p:best ?? 0 })
          : isCur ? T('SIRADAKİ')
          : op ? T('AÇIK')
          : ui.ICON.lock
        }</span>`;
      row.onclick = () => {
        Snd.init(); Snd.play('ui');
        if (partModel(p.id)) { enterPartView(p.id); pvStage = stageIdx; pvFuture = -1; renderPartPanel(); }
        else ui.openBrief(stageIdx, 'menu');
      };
      list.append(row);
    });

    const act = box.querySelector('.mAct');
    if (st.open) {
      const btn = document.createElement('button');
      btn.className = 'key amber';
      const verb = st.done > 0 && !st.allDone ? T('Devam') : T('Oyna');
      btn.innerHTML = `${ui.ICON.play}<span>${verb} · ${stageCode(st.nextIdx)}</span>`;
      btn.onclick = () => {
        Snd.init(); Snd.play('ui');
        if (!enterPartView(p.id)) ui.openBrief(st.nextIdx, 'menu');
      };
      act.append(btn);
    } else {
      act.innerHTML = `<div class="state">${ui.ICON.lock} ${prevPart ? T('{n} temizlenince açılır.', { n:prevPart.name }) : T('Kilitli')}</div>`;
    }
  }

  // ------------------ kart sekmeleri (2+ kart olunca otomatik açılır) ------------------
  function renderBoardTabs() {
    const tabs = $('moboTabs'), title = $('mBoardTitle');
    const board = BOARDS.find(b => b.id === activeBoardId) || BOARDS[0];
    if (title && !partView) title.textContent = up(board.name);
    if (!tabs) return;

    const list = activeBoards();
    tabs.innerHTML = '';
    if (list.length <= 1) { tabs.style.display = 'none'; return; }
    tabs.style.display = 'flex';

    const curIdx = sv.curStage();
    for (const b of list) {
      const ps = allPartsForBoard(b.id);
      const playableIds = ps.filter(p => !p.planned).flatMap(p => p.ids);
      const done = playableIds.filter(i => state.save.cleared[STAGES[i].id]).length;
      const badge = playableIds.length ? `${done}/${playableIds.length}` : 'TASLAK';
      const btn = document.createElement('button');
      btn.className = 'key dark sm bTab' + (b.id === activeBoardId ? ' down' : '') + (playableIds.length ? '' : ' draft');
      btn.innerHTML = `<span>${b.code} · ${b.name}</span><small>${badge}</small>`;
      btn.onclick = () => {
        Snd.init(); Snd.play('ui');
        activeBoardId = b.id;
        const first = ps.find(p => !p.planned && p.ids.includes(curIdx)) || ps[0];
        selectedPartId = first ? first.id : null;
        renderBoardTabs();
        renderPartPanel();
        drawMoboCanvas();
      };
      tabs.append(btn);
    }
  }

  // ------------------ kanvas fare / dokunmatik etkileşimi ------------------
  function hitPart(clientX, clientY) {
    const c = $('moboCv');
    if (!c) return null;
    const r = c.getBoundingClientRect();
    const mx = (clientX - r.left - fit.ox) / fit.s;
    const my = (clientY - r.top - fit.oy) / fit.s;
    for (const p of allPartsForBoard(activeBoardId)) {
      if (Math.abs(mx - p.x) <= NODE_W / 2 + 4 && Math.abs(my - p.y) <= NODE_H / 2 + 4) return p;
    }
    return null;
  }

  function toScene(clientX, clientY) {
    const r = $('moboCv').getBoundingClientRect();
    return [(clientX - r.left - fit.ox) / fit.s, (clientY - r.top - fit.oy) / fit.s];
  }

  // Parça görünümünde: konum işareti başı veya bileşen alanı → 0..2
  function hitSpot(clientX, clientY) {
    const p = pvPart(), m = p && partModel(p.id);
    if (!m) return -1;
    const [mx, my] = toScene(clientX, clientY);
    for (let i = 0; i < m.spots.length; i++) {
      const [ax, ay] = m.spots[i].anchor;
      if (isFuture(p, m, i)) {
        const fh = m.spots[i].pinH || 60;
        if (Math.hypot(mx - ax, my - (ay - fh)) <= 18 || Math.abs(my - (ay - fh - 24)) <= 8 && Math.abs(mx - ax) <= 30) return i;
        continue;
      }
      const ph = m.spots[i].pinH || PIN_H;
      if (Math.hypot(mx - ax, my - (ay - ph)) <= 26 || Math.abs(my - (ay - ph - 34)) <= 9 && Math.abs(mx - ax) <= 50) return i;
    }
    for (let i = 0; i < m.spots.length; i++) {
      const [x, y, w, h] = m.spots[i].rect;
      if (mx >= x && mx <= x + w && my >= y && my <= y + h) return i;
    }
    return -1;
  }

  function bindMoboCanvas() {
    if (cvBound) return;
    const c = $('moboCv');
    if (!c) return;
    cvBound = true;

    c.addEventListener('pointermove', ev => {
      if (ev.pointerType !== 'mouse') return;
      if (partView) {
        pvHover = zoomAnim ? -1 : hitSpot(ev.clientX, ev.clientY);
        c.style.cursor = pvHover >= 0 ? 'pointer' : 'default';
        return;
      }
      const hit = hitPart(ev.clientX, ev.clientY);
      hoveredPartId = hit ? hit.id : null;
      c.style.cursor = hit ? 'pointer' : 'default';
    });

    c.addEventListener('pointerleave', () => {
      hoveredPartId = null;
      pvHover = -1;
      c.style.cursor = 'default';
    });

    c.addEventListener('pointerdown', ev => {
      Snd.init();
      if (zoomAnim) return;
      if (partView) {
        const i = hitSpot(ev.clientX, ev.clientY);
        if (i >= 0) selectSpot(i);
        return;
      }
      const hit = hitPart(ev.clientX, ev.clientY);
      if (!hit) return;
      selectedPartId = hit.id;
      tryEnter(hit);
    });
  }

  function stepSelection(dir) {
    if (partView) {
      const ids = partStages(partView);
      const i = Math.max(0, ids.indexOf(pvStage));
      pvStage = pvFuture >= 0 ? pvStage : ids[(i + dir + ids.length) % ids.length];
      pvFuture = -1;
      Snd.play('ui');
      renderPartPanel();
      return;
    }
    const parts = allPartsForBoard(activeBoardId);
    if (!parts.length) return;
    const idx = Math.max(0, parts.findIndex(p => p.id === selectedPartId));
    selectedPartId = parts[(idx + dir + parts.length) % parts.length].id;
    Snd.play('ui');
    renderPartPanel();
  }

  // Parçaya gir: açıksa içine yakınlaş, değilse nedenini kısa bildirimle söyle
  function tryEnter(p) {
    const st = partStatus(p, sv.curStage());
    if (st.planned) { Snd.play('deny'); ui.toast(T('{n} · tasarım aşamasında', { n:p.name })); return; }
    if (!st.open) {
      const prev = p.globalIdx > 0 ? PARTS[p.globalIdx - 1] : null;
      Snd.play('deny');
      ui.toast(prev ? T('{n} temizlenince açılır.', { n:prev.name }) : T('Kilitli'));
      return;
    }
    Snd.play('ui');
    if (!enterPartView(p.id)) ui.openBrief(st.nextIdx, 'menu');
  }

  function openSelectedBrief() {
    if (partView) { openPvBrief(); return; }
    const p = allPartsForBoard(activeBoardId).find(x => x.id === selectedPartId);
    if (p) tryEnter(p);
  }

  // ------------------ ana giriş noktası ------------------
  function mountMoboMenu() {
    paintDisp($('mPts'), state.save.pts, '#ffb347', 5, 'y');
    $('mBack').innerHTML = `${ui.ICON.back}<span>${T('Ana ekran')}</span>`;
    const hasAfford = TREE_KEYS.some(sv.canAffordNext);
    $('mUp').innerHTML = `${ui.ICON.tree}<span>${T('Yetenek ağacı')}</span>${hasAfford ? '<i class="led on" style="--c:#2b1504;margin-left:2px"></i>' : ''}`;
    const mb = $('mBench');
    if (mb) {
      const open = sv.benchOpen(), rec = state.save.benchBest;
      mb.className = 'key dark' + (open ? ' benchOn' : ' locked');
      mb.innerHTML = open
        ? `<span>∞ ${T('Stres Testi')}</span>${rec ? `<small style="opacity:.75;margin-left:4px">${fmtTime(rec.time)}</small>` : ''}`
        : `${ui.ICON.lock}<span>${T('Stres Testi')}</span><small style="opacity:.6;margin-left:3px">6-3</small>`;
    }

    const totalCleared = STAGES.filter(s => state.save.cleared[s.id]).length;
    const prog = $('mProg');
    if (prog) prog.textContent = `${totalCleared}/${STAGES.length} ${T('TEMİZ')}`;

    const curIdx = sv.curStage();
    const curPartId = partOf(STAGES[curIdx]);
    const curPart = PARTS.find(p => p.id === curPartId);
    activeBoardId = (curPart && curPart.board) || activeBoards()[0].id;
    selectedPartId = curPartId;
    hoveredPartId = null;

    // Brifingden/oyundan dönüş: parça hâlâ sıradaysa inceleme görünümünde kal
    partView = null;
    zoomAnim = null;
    const rp = resumePart;
    resumePart = null;

    bindMoboCanvas();
    renderBoardTabs();
    if (!(rp && curPartId === rp && enterPartView(rp, false))) {
      syncChrome();
      renderPartPanel();
    }
    state.moboDraw = drawMoboCanvas;
    requestAnimationFrame(drawMoboCanvas);
  }

  // Esc / geri tuşu: parça görünümündeyse anakarta dön (true → işlendi)
  function moboEscape() { return exitPartView(); }

  Object.assign(H404.ui, { mountMoboMenu, drawMoboCanvas, stepMoboSelection: stepSelection, openMoboBrief: openSelectedBrief, moboEscape });
})(window.H404);
