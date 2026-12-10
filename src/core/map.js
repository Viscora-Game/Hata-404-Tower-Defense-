/* =====================================================================
 *  ÇEKİRDEK — HARİTA GRAFI, YOL BULMA VE KANAL GEOMETRİSİ
 * ===================================================================== */
((H404) => {
  'use strict';

  // Kanal genişliği çarpanı: harita tanımlarındaki genişlikler (34 / 48 / 62) bununla büyütülür.
  // Çizim, kurulum kontrolü ve düşman şeritleri E.w'yi okuduğu için hepsi birlikte genişler.
  const PATH_K = 1.25;

  function buildMap(def) {
    const nodes = def.nodes.map(n => ({ ...n, adj:[], d:Infinity }));
    const byId = {};
    nodes.forEach(n => { byId[n.id] = n; });
    const edges = def.edges.map(([a, b, w]) => {
      const A = byId[a], B = byId[b], dx = B.x - A.x, dy = B.y - A.y, len = Math.hypot(dx, dy);
      const E = { a:A, b:B, w:(w || 48) * PATH_K, len, ux:dx / len, uy:dy / len, walls:[], traps:[] };
      A.adj.push({ n:B, e:E });
      B.adj.push({ n:A, e:E });
      return E;
    });

    const cores = nodes.filter(n => n.core), q = [...cores];
    cores.forEach(c => { c.d = 0; });
    while (q.length) {
      q.sort((a, b) => a.d - b.d);
      const n = q.shift();
      for (const { n:m, e } of n.adj) {
        const nd = n.d + e.len;
        if (nd < m.d) { m.d = nd; q.push(m); }
      }
    }
    return { nodes, edges, entries:nodes.filter(n => n.entry), cores };
  }

  function chooseNext(n) {
    const opts = n.adj.filter(o => o.n.d < n.d);
    if (!opts.length) return n.adj.reduce((a, b) => a.n.d < b.n.d ? a : b);
    let tot = 0;
    const ws = opts.map(o => {
      const w = 1 / Math.pow(o.n.d + o.e.len - n.d + 80, 2);
      tot += w;
      return w;
    });
    let r = Math.random() * tot;
    for (let i = 0; i < opts.length; i++) {
      r -= ws[i];
      if (r <= 0) return opts[i];
    }
    return opts[opts.length - 1];
  }

  function nearestEdge(map, x, y) {
    let best = null;
    for (const E of map.edges) {
      const sa = Math.max(0, Math.min(E.len, (x - E.a.x) * E.ux + (y - E.a.y) * E.uy));
      const qx = E.a.x + E.ux * sa, qy = E.a.y + E.uy * sa, dd = Math.hypot(x - qx, y - qy);
      if (!best || dd < best.dd) best = { E, sa, dd, qx, qy };
    }
    return best;
  }

  Object.assign(H404.map, { buildMap, chooseNext, nearestEdge });
})(window.H404);
