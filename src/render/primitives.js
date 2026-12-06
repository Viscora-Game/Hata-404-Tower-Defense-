/* =====================================================================
 *  ÇİZİM — TEMEL VEKTÖR YARDIMCILARI, PCB DOKUSU VE 7-SEGMENT GÖSTERGE
 * ===================================================================== */
((H404) => {
  'use strict';

  const { TAU } = H404.util;

  // ------------------ renk ve şekil yardımcıları ------------------
  const hexRgb = h => {
    const n = parseInt(h.slice(1), 16);
    return [n >> 16, n >> 8 & 255, n & 255];
  };
  const shade = (h, k) => {
    const f = k < 0 ? 0 : 255, a = Math.abs(k);
    return `rgb(${hexRgb(h).map(v => Math.round(v + (f - v) * a)).join(',')})`;
  };
  const rgba = (h, a) => `rgba(${hexRgb(h).join(',')},${a})`;

  function poly(g, n, r, rot = 0) {
    g.beginPath();
    for (let i = 0; i < n; i++) {
      const a = rot + i * TAU / n;
      g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    g.closePath();
  }

  function circ(g, x, y, r) {
    g.beginPath();
    g.arc(x, y, Math.max(.01, r), 0, TAU);
  }

  function metal(g, x0, y0, x1, y1, a = '#4a5852', b = '#161d1b') {
    const gr = g.createLinearGradient(x0, y0, x1, y1);
    gr.addColorStop(0, a);
    gr.addColorStop(1, b);
    return gr;
  }

  function glow(g, x, y, r, col, a = 1) {
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, rgba(col, Math.min(1, .55 * a)));
    gr.addColorStop(1, rgba(col, 0));
    g.fillStyle = gr;
    circ(g, x, y, r);
    g.fill();
  }

  function lens(g, x, y, r, col) {
    const gr = g.createRadialGradient(x - r * .35, y - r * .35, r * .08, x, y, r);
    gr.addColorStop(0, '#ffffff');
    gr.addColorStop(.28, shade(col, .35));
    gr.addColorStop(.72, col);
    gr.addColorStop(1, shade(col, -.55));
    g.fillStyle = gr;
    circ(g, x, y, r);
    g.fill();
    g.strokeStyle = 'rgba(0,0,0,.6)';
    g.lineWidth = .7;
    g.stroke();
  }

  // Metal taban plakası: gölge + eğimli kenar + iç pah çizgisi
  function plate(g, n, r, rot, col) {
    g.save();
    g.translate(1.4, 2.6);
    g.fillStyle = 'rgba(0,0,0,.5)';
    poly(g, n, r + .6, rot);
    g.fill();
    g.restore();
    g.fillStyle = metal(g, -r, -r, r, r, '#3e4c46', '#111715');
    poly(g, n, r, rot);
    g.fill();
    g.strokeStyle = '#060908';
    g.lineWidth = 1;
    g.stroke();
    g.strokeStyle = 'rgba(255,240,215,.14)';
    g.lineWidth = .8;
    poly(g, n, r - 1.7, rot);
    g.stroke();
    if (col) {
      g.strokeStyle = col;
      g.lineWidth = 1.6;
      g.beginPath(); g.arc(0, 0, r - 3.6, 1.95, 2.75); g.stroke();
      g.beginPath(); g.arc(0, 0, r - 3.6, -1.2, -.4); g.stroke();
    }
  }

  function screws(g, n, r, rot) {
    for (let i = 0; i < n; i++) {
      const a = rot + i * TAU / n, x = Math.cos(a) * r, y = Math.sin(a) * r;
      g.fillStyle = '#090d0c'; circ(g, x, y, 1.35); g.fill();
      g.fillStyle = '#6f7c76'; circ(g, x - .3, y - .3, .62); g.fill();
    }
  }

  // ------------------ küçük kanvas yardımcıları ------------------
  function mkCanvas(css, k = 3) {
    const c = document.createElement('canvas');
    c.width = c.height = Math.round(css * k);
    c.style.width = c.style.height = css + 'px';
    const g = c.getContext('2d');
    g.scale(k, k);
    return [c, g];
  }

  function paintCanvas(c, w, h, fn) {
    const k = 3;
    c.width = w * k;
    c.height = h * k;
    const g = c.getContext('2d');
    g.scale(k, k);
    fn(g);
  }

  // ------------------ malzeme: devre kartı dokusu ------------------
  const pcbTexCanvas = (() => {
    const S = 220, c = document.createElement('canvas');
    c.width = c.height = S;
    const g = c.getContext('2d');
    let sd = 7;
    const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    for (let i = 0; i < 16; i++) {
      let x = Math.round(rnd() * S / 10) * 10, y = Math.round(rnd() * S / 10) * 10;
      g.strokeStyle = `rgba(120,200,150,${.05 + rnd() * .05})`;
      g.lineWidth = rnd() < .3 ? 3 : 1.6;
      g.beginPath();
      g.moveTo(x, y);
      for (let j = 0; j < 3; j++) {
        const d = Math.floor(rnd() * 4), L = 20 + rnd() * 50;
        if (d === 0) x += L;
        else if (d === 1) y += L;
        else if (d === 2) { x += L * .7; y += L * .7; }
        else { x += L * .7; y -= L * .7; }
        g.lineTo(x, y);
      }
      g.stroke();
      g.fillStyle = 'rgba(201,163,90,.16)'; circ(g, x, y, 2.6); g.fill();
      g.fillStyle = 'rgba(0,0,0,.35)'; circ(g, x, y, 1.1); g.fill();
    }
    for (let i = 0; i < 30; i++) {
      g.fillStyle = 'rgba(0,0,0,.12)';
      circ(g, rnd() * S, rnd() * S, .9);
      g.fill();
    }
    document.documentElement.style.setProperty('--pcbTex', `url(${c.toDataURL()})`);
    return c;
  })();

  // ------------------ 7-segment gösterge ------------------
  const SEGS = {
    '0':'abcdef', '1':'bc', '2':'abged', '3':'abgcd', '4':'fgbc',
    '5':'afgcd',  '6':'afgedc', '7':'abc', '8':'abcdefg', '9':'abcdfg',
    '-':'g', ' ':'', 'P':'abefg', 'E':'adefg', 'r':'eg', 'L':'def',
    'o':'cdeg', 'H':'bcefg', 'A':'abcefg', 'S':'afgcd', 'F':'aefg',
  };

  function segWidth(str, h) {
    const w = h * .52, gap = h * .16;
    let tw = 0;
    for (const ch of str) tw += (ch === ':' || ch === '.') ? h * .22 : w + gap;
    return tw - gap;
  }

  function drawSeg(g, str, x, y, h, col, align = 'right', ghost = true) {
    const w = h * .52, t = h * .13, gp = t * .18, gap = h * .16;
    const tw = segWidth(str, h);
    let ox = align === 'right' ? x - tw : align === 'center' ? x - tw / 2 : x;
    const Hs = (x1, x2, yc) => {
      g.moveTo(x1, yc); g.lineTo(x1 + t / 2, yc - t / 2); g.lineTo(x2 - t / 2, yc - t / 2);
      g.lineTo(x2, yc); g.lineTo(x2 - t / 2, yc + t / 2); g.lineTo(x1 + t / 2, yc + t / 2);
      g.closePath();
    };
    const Vs = (xc, y1, y2) => {
      g.moveTo(xc, y1); g.lineTo(xc + t / 2, y1 + t / 2); g.lineTo(xc + t / 2, y2 - t / 2);
      g.lineTo(xc, y2); g.lineTo(xc - t / 2, y2 - t / 2); g.lineTo(xc - t / 2, y1 + t / 2);
      g.closePath();
    };
    const seg = (s, o) => {
      const l = o + t / 2, r = o + w - t / 2, top = y + t / 2, mid = y + h / 2, bot = y + h - t / 2;
      switch (s) {
        case 'a': Hs(l + gp, r - gp, top); break;
        case 'g': Hs(l + gp, r - gp, mid); break;
        case 'd': Hs(l + gp, r - gp, bot); break;
        case 'f': Vs(l, top + gp, mid - gp); break;
        case 'b': Vs(r, top + gp, mid - gp); break;
        case 'e': Vs(l, mid + gp, bot - gp); break;
        case 'c': Vs(r, mid + gp, bot - gp); break;
      }
    };
    g.save();
    g.translate(0, y + h);
    g.transform(1, 0, -.07, 1, 0, 0);
    g.translate(0, -(y + h));
    for (const ch of str) {
      if (ch === ':' || ch === '.') {
        g.fillStyle = col; g.shadowColor = col; g.shadowBlur = h * .3;
        const cx = ox + h * .11;
        if (ch === ':') {
          g.fillRect(cx - t / 2, y + h * .3 - t / 2, t, t);
          g.fillRect(cx - t / 2, y + h * .7 - t / 2, t, t);
        } else {
          g.fillRect(cx - t / 2, y + h - t, t, t);
        }
        g.shadowBlur = 0;
        ox += h * .22;
        continue;
      }
      const on = SEGS[ch] ?? '';
      if (ghost) {
        g.fillStyle = rgba(col, .07);
        g.beginPath();
        for (const s of 'abcdefg') if (!on.includes(s)) seg(s, ox);
        g.fill();
      }
      g.fillStyle = col; g.shadowColor = col; g.shadowBlur = h * .35;
      g.beginPath();
      for (const s of on) seg(s, ox);
      g.fill();
      g.shadowBlur = 0;
      ox += w + gap;
    }
    g.restore();
  }

  function paintDisp(c, text, col = '#ffb347', digits = 0) {
    const w = c.clientWidth || parseFloat(c.style.width) || 90, h = c.clientHeight || 30, k = 3;
    const key = `${text}|${w}|${h}|${col}`;
    if (c._k === key) return;
    c._k = key;
    c.width = w * k;
    c.height = h * k;
    const g = c.getContext('2d');
    g.scale(k, k);
    const str = String(text).padStart(digits, ' ');
    const sh = h * .6;
    drawSeg(g, str, w - 8, (h - sh) / 2, sh, col, 'right');
  }

  Object.assign(H404.gfx, {
    hexRgb, shade, rgba, poly, circ, metal, glow, lens, plate, screws,
    mkCanvas, paintCanvas, pcbTexCanvas, segWidth, drawSeg, paintDisp,
  });
})(window.H404);
