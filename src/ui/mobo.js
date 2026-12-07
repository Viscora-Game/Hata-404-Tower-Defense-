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

  const MW = 640, MH = 380;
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

  // ------------------ anakart çerçeve çizimi ------------------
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

    g.restore();
  }

  // ------------------ sağ panel: seçili parça ve alt bölümleri ------------------
  function renderPartPanel() {
    const box = $('moboInfo');
    if (!box) return;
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
      row.onclick = () => { Snd.init(); Snd.play('ui'); ui.openBrief(stageIdx, 'menu'); };
      list.append(row);
    });

    const act = box.querySelector('.mAct');
    if (st.open) {
      const btn = document.createElement('button');
      btn.className = 'key amber';
      const verb = st.done > 0 && !st.allDone ? T('Devam') : T('Oyna');
      btn.innerHTML = `${ui.ICON.play}<span>${verb} · ${stageCode(st.nextIdx)}</span>`;
      btn.onclick = () => { Snd.init(); Snd.play('ui'); ui.openBrief(st.nextIdx, 'menu'); };
      act.append(btn);
    } else {
      act.innerHTML = `<div class="state">${ui.ICON.lock} ${prevPart ? T('{n} temizlenince açılır.', { n:prevPart.name }) : T('Kilitli')}</div>`;
    }
  }

  // ------------------ kart sekmeleri (2+ kart olunca otomatik açılır) ------------------
  function renderBoardTabs() {
    const tabs = $('moboTabs'), title = $('mBoardTitle');
    const board = BOARDS.find(b => b.id === activeBoardId) || BOARDS[0];
    if (title) title.textContent = up(board.name);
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

  function bindMoboCanvas() {
    if (cvBound) return;
    const c = $('moboCv');
    if (!c) return;
    cvBound = true;

    c.addEventListener('pointermove', ev => {
      if (ev.pointerType !== 'mouse') return;
      const hit = hitPart(ev.clientX, ev.clientY);
      hoveredPartId = hit ? hit.id : null;
      c.style.cursor = hit ? 'pointer' : 'default';
    });

    c.addEventListener('pointerleave', () => {
      hoveredPartId = null;
      c.style.cursor = 'default';
    });

    c.addEventListener('pointerdown', ev => {
      Snd.init();
      const hit = hitPart(ev.clientX, ev.clientY);
      if (!hit) return;
      if (selectedPartId !== hit.id) {
        selectedPartId = hit.id;
        Snd.play('ui');
        renderPartPanel();
      } else {
        const st = partStatus(hit, sv.curStage());
        if (st.open) { Snd.play('ui'); ui.openBrief(st.nextIdx, 'menu'); }
        else if (!st.planned) { Snd.play('deny'); }
      }
    });
  }

  function stepSelection(dir) {
    const parts = allPartsForBoard(activeBoardId);
    if (!parts.length) return;
    const idx = Math.max(0, parts.findIndex(p => p.id === selectedPartId));
    selectedPartId = parts[(idx + dir + parts.length) % parts.length].id;
    Snd.play('ui');
    renderPartPanel();
  }

  function openSelectedBrief() {
    const p = allPartsForBoard(activeBoardId).find(x => x.id === selectedPartId);
    if (!p) return;
    const st = partStatus(p, sv.curStage());
    if (st.open) { Snd.play('ui'); ui.openBrief(st.nextIdx, 'menu'); }
    else if (!st.planned) { Snd.play('deny'); }
  }

  // ------------------ ana giriş noktası ------------------
  function mountMoboMenu() {
    paintDisp($('mPts'), state.save.pts, '#ffb347', 5);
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

    bindMoboCanvas();
    renderBoardTabs();
    renderPartPanel();
    state.moboDraw = drawMoboCanvas;
    requestAnimationFrame(drawMoboCanvas);
  }

  Object.assign(H404.ui, { mountMoboMenu, drawMoboCanvas, stepMoboSelection: stepSelection, openMoboBrief: openSelectedBrief });
})(window.H404);
