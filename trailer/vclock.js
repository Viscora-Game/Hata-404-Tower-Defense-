// Sayfaya enjekte edilen sanal saat: performance.now, Date, zamanlayıcılar, rAF ve
// CSS/Web animasyonları gerçek zamandan koparılır. Her kare window.__step(ms) ile ilerler,
// böylece bilgisayar ne kadar yavaş olursa olsun kayıt kusursuz 60 fps olur.
(() => {
  let now = 0;
  const t0 = Date.now();
  const RealDate = Date;
  performance.now = () => now;
  Date.now = () => t0 + now;

  const timers = new Map();
  let tid = 1;
  const addTimer = (fn, ms, args, every) => {
    const id = tid++;
    timers.set(id, { t:now + Math.max(0, +ms || 0), fn, args, every });
    return id;
  };
  window.setTimeout = (fn, ms, ...a) => addTimer(fn, ms, a, 0);
  window.setInterval = (fn, ms, ...a) => addTimer(fn, ms, a, Math.max(1, +ms || 1));
  window.clearTimeout = window.clearInterval = id => { timers.delete(id); };
  window.requestIdleCallback = fn => addTimer(() => fn({ didTimeout:false, timeRemaining:() => 10 }), 1, [], 0);
  window.cancelIdleCallback = id => timers.delete(id);

  let raf = [];
  let rid = 1;
  window.requestAnimationFrame = fn => { const id = rid++; raf.push({ id, fn }); return id; };
  window.cancelAnimationFrame = id => { raf = raf.filter(r => r.id !== id); };

  // Kare başına çalışan yönetmen kancaları (kamera hareketi vb.)
  window.__onFrame = [];

  function syncAnimations() {
    for (const a of document.getAnimations()) {
      if (a.__vs === undefined) {
        a.__vs = now - (a.currentTime || 0);
        a.pause();
      }
      const t = now - a.__vs;
      const end = a.effect && a.effect.getComputedTiming ? a.effect.getComputedTiming().endTime : Infinity;
      if (Number.isFinite(end) && t >= end) { try { a.finish(); } catch (e) { a.currentTime = end; } }
      else a.currentTime = t;
    }
  }

  window.__step = (ms) => {
    now += ms;
    for (let guard = 0; guard < 50; guard++) {
      const due = [...timers].filter(([, x]) => x.t <= now).sort((a, b) => a[1].t - b[1].t);
      if (!due.length) break;
      for (const [id, x] of due) {
        if (!timers.has(id)) continue;
        if (x.every) x.t += x.every; else timers.delete(id);
        try { x.fn(...x.args); } catch (e) { console.error(e); }
      }
    }
    for (const f of window.__onFrame.slice()) { try { f(now); } catch (e) { console.error(e); } }
    const q = raf;
    raf = [];
    for (const r of q) { try { r.fn(now); } catch (e) { console.error(e); } }
    syncAnimations();
    return now;
  };
  window.__now = () => now;
  window.__RealDate = RealDate;
})();
