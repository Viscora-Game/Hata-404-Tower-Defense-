/* =====================================================================
 *  ÇEKİRDEK — PROSEDÜREL WEBAUDIO SES MOTORU VE TİTREŞİM
 * ===================================================================== */
((H404) => {
  'use strict';

  const { state } = H404;

  const RATE_LIMIT = { shot:.06, pop:.045, zap:.09, boom:.1, beam:.1, core:.2 };
  const noiseBufs = new Map();

  function tone(ac, out, t, type, f0, f1, dur, vol) {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    o.connect(g);
    g.connect(out);
    o.start(t);
    o.stop(t + dur + .02);
  }

  function noise(ac, out, t, dur, vol, freq, q = 1) {
    let noiseBuf = noiseBufs.get(ac.sampleRate);
    if (!noiseBuf) {
      noiseBuf = ac.createBuffer(1, ac.sampleRate * .5, ac.sampleRate);
      noiseBufs.set(ac.sampleRate, noiseBuf);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = noiseBuf;
    s.loop = dur > .48;
    f.type = 'bandpass';
    f.frequency.value = freq;
    f.Q.value = q;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    s.connect(f);
    f.connect(g);
    g.connect(out);
    s.start(t);
    s.stop(t + dur + .02);
  }

  const SFX = {
    shot:  (a, t, o) => tone(a, o, t, 'square', 1500, 900, .035, .018),
    pop:   (a, t, o) => tone(a, o, t, 'triangle', 520 + Math.random() * 200, 1300, .07, .05),
    beam:  (a, t, o) => tone(a, o, t, 'sawtooth', 900, 400, .12, .03),
    zap:   (a, t, o) => { noise(a, o, t, .09, .08, 3200, 2); tone(a, o, t, 'square', 2400, 700, .08, .02); },
    boom:  (a, t, o) => { tone(a, o, t, 'sine', 140, 38, .32, .3); noise(a, o, t, .18, .12, 400, .7); },
    core:  (a, t, o) => { tone(a, o, t, 'sawtooth', 95, 55, .3, .14); },
    sweep: (a, t, o) => { tone(a, o, t, 'sine', 260, 1800, .6, .12); noise(a, o, t, .5, .05, 2000, .5); },
    oc:    (a, t, o) => { tone(a, o, t, 'square', 380, 980, .16, .05); tone(a, o, t + .05, 'sine', 980, 1400, .12, .04); },
    deny:  (a, t, o) => tone(a, o, t, 'square', 220, 180, .08, .03),
    place: (a, t, o) => { tone(a, o, t, 'sine', 660, 880, .07, .07); },
    ui:    (a, t, o) => tone(a, o, t, 'sine', 880, 880, .04, .04),
    boss:  (a, t, o) => { tone(a, o, t, 'sine', 120, 40, .6, .35); noise(a, o, t, .4, .15, 300, .6); },
    win:   (a, t, o) => [523, 659, 784, 1046].forEach((f, i) => tone(a, o, t + i * .09, 'triangle', f, f, .25, .08)),
    lose:  (a, t, o) => [392, 330, 262, 196].forEach((f, i) => tone(a, o, t + i * .12, 'triangle', f, f * .97, .3, .08)),
  };

  // ------------------ Müzik: dosya yok, bir kez arka planda üretilip döngüye alınır ------------------
  // 16 ölçü, la minör, 96 vuruş/dk; aynı uzunlukta 3 katman (zemin, ritim, gerilim) üst üste çalar
  const MIX = { prep:[.04, 0, 0], calm:[.02, 0, 0], battle:[.037, .043, 0], boss:[.037, .047, .034] };
  const SR = 24000, BEAT = 60 / 96, BAR = BEAT * 4, LEN = BAR * 16;
  // [kök bas, akor sesleri] — MIDI notaları
  const CH = { Am:[33, 57, 60, 64], F:[29, 57, 60, 65], G:[31, 55, 59, 62], C:[36, 55, 60, 64], Dm:[38, 57, 62, 65], E:[28, 56, 59, 64] };
  const SONG = ['Am', 'Am', 'F', 'G', 'Am', 'Am', 'Dm', 'E', 'F', 'G', 'C', 'Am', 'Dm', 'F', 'E', 'E'];
  const hz = n => 440 * 2 ** ((n - 69) / 12);
  let music = null, musicReady = null;

  function note(ac, out, t, type, f, dur, vol, atk = .005) {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.value = f;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + atk);
    g.gain.setTargetAtTime(0, t + Math.max(atk, dur * .55), dur * .22);
    o.connect(g); g.connect(out);
    o.start(t); o.stop(t + dur * 2);
  }
  function lowpass(ac, f, q = .7) {
    const n = ac.createBiquadFilter();
    n.type = 'lowpass'; n.frequency.value = f; n.Q.value = q;
    n.connect(ac.destination);
    return n;
  }
  const LAYERS = [
    // Zemin: yumuşak akorlar ve uzun bas
    (ac, part) => {
      const pad = lowpass(ac, 850), sub = lowpass(ac, 260);
      part.forEach(b => {
        const c = SONG[b], t = (b - part[0]) * BAR, [root, ...tri] = CH[c];
        for (const n of tri) for (const d of [.9965, 1.0035]) note(ac, pad, t, 'sawtooth', hz(n) * d, BAR * 1.15, .1, .5);
        note(ac, sub, t, 'triangle', hz(root), BAR * .95, .42, .03);
      });
    },
    // Ritim: davul, sekizlik bas ve kırık akor
    (ac, part, nz) => {
      const bass = lowpass(ac, 520, 2), arp = lowpass(ac, 2400), drum = ac.destination;
      const hat = (t, v) => nz(t, .035, v, 7500), PAT = [0, 1, 2, 1, 3, 2, 1, 2];
      part.forEach(b => {
        const c = SONG[b], t = (b - part[0]) * BAR, [root, ...tri] = CH[c], up = [...tri, tri[0] + 12];
        for (let i = 0; i < 8; i++) {
          const x = t + i * BEAT / 2;
          note(ac, bass, x, 'sawtooth', hz(root + 12 + (i === 6 ? 12 : 0)), BEAT * .42, i % 2 ? .15 : .22);
          hat(x, i % 2 ? .13 : .05);
        }
        for (const k of b % 4 === 3 ? [0, 2, 2.75] : [0, 2]) tone(ac, drum, t + k * BEAT, 'sine', 125, 42, .22, .62);
        for (const k of [1, 3]) nz(t + k * BEAT, .13, .26, 1700);
        for (let i = 0; i < 16; i++) if (b % 8 < 6 || i % 4 < 2) note(ac, arp, t + i * BEAT / 4, 'triangle', hz(up[PAT[(i + (b % 2) * 3) % 8]] + 12), BEAT * .3, i % 4 ? .1 : .16);
      });
    },
    // Gerilim: tok davullar ve alarm gibi iki nota
    (ac, part, nz) => {
      const saw = lowpass(ac, 1100, 3);
      part.forEach(b => {
        const c = SONG[b], t = (b - part[0]) * BAR;
        for (const k of [0, .75, 1.5, 2.5, 3, 3.5]) tone(ac, ac.destination, t + k * BEAT, 'sine', 88, 50, .26, .5);
        for (let i = 0; i < 8; i++) note(ac, saw, t + i * BEAT / 2, 'sawtooth', hz(i % 4 === 3 ? 53 : 52), BEAT * .4, .2);
        if (b % 4 === 3) nz(t + BEAT * 2, BEAT * 2, .12, 900);
      });
    },
  ];
  // İkişer ölçü ayrı üretilir (binlerce nota tek seferde ~10 sn sürüyordu), kuyruklar bir sonrakine taşar:
  // son parçanınki başa eklenir, döngü dikişsiz olur
  async function renderLayer(fn) {
    const n = Math.round(LEN * SR), buf = new AudioBuffer({ length:n, sampleRate:SR, numberOfChannels:1 }), d = buf.getChannelData(0);
    for (let b = 0; b < SONG.length; b += 2) {
      const ac = new OfflineAudioContext(1, Math.ceil((BAR * 2 + 2) * SR), SR);
      fn(ac, [b, b + 1], (t, dur, vol, f) => noise(ac, ac.destination, t, dur, vol, f, .8));
      const src = (await ac.startRendering()).getChannelData(0), at = Math.round(b * BAR * SR);
      for (let i = 0; i < src.length; i++) d[(at + i) % n] += src[i];
      await new Promise(k => setTimeout(k, 30));
    }
    let m = 0;
    for (let i = 0; i < n; i++) { const v = Math.abs(d[i]); if (v > m) m = v; }
    for (let i = 0; i < n; i++) d[i] /= m || 1;
    return buf;
  }
  // Hazırsa katmanları döndürür; değilse üretimi başlatır (katmanlar sırayla: tek seferde takılma olmasın)
  function loadMusic() {
    if (music || state.save.music === false || typeof OfflineAudioContext !== 'function') { musicReady ||= new Promise(() => {}); return music; }
    if (!musicReady || !musicReady.busy) {
      const out = [];
      musicReady = LAYERS.reduce((p, fn) => p.then(() => new Promise(k => setTimeout(k, 150))).then(() => renderLayer(fn)).then(b => out.push(b)), Promise.resolve())
        .then(() => { music = out; }, () => new Promise(() => {}));
      musicReady.busy = true;
    }
    return null;
  }

  const Snd = {
    ac: null,
    master: null,
    mus: null,
    musOff: 0,
    last: {},
    init() {
      if (!this.ac) {
        try {
          this.ac = new (window.AudioContext || window.webkitAudioContext)();
          this.master = this.ac.createGain();
          this.master.gain.value = .55;
          this.master.connect(this.ac.destination);
        } catch (e) {}
      }
      loadMusic();
      this.sync();
    },
    // Ses ve müziği duruma uydurur: ayar, arka plan, savaş/hazırlık/patron
    sync() {
      const ac = this.ac;
      if (!ac) return;
      // Arka planda ses donanımı kapanır (pil); dönünce açılır
      if (document.hidden) { ac.suspend().catch(() => {}); return; }
      const on = !state.save.muted && state.save.music !== false;
      const mix = MIX[on ? this.mood : ''] || null;
      if (!mix && !this.mus) return;
      if (ac.state === 'suspended') ac.resume().catch(() => {});
      clearTimeout(this.musOff);
      if (!mix) {
        this.mus.forEach(m => m.g.gain.setTargetAtTime(0, ac.currentTime, .25));
        this.musOff = setTimeout(() => { if (this.mus) this.mus.forEach(m => { m.s.stop(); m.g.disconnect(); }); this.mus = null; }, 1800);
        return;
      }
      if (!this.mus) {
        const buf = loadMusic();
        if (!buf) { musicReady.then(() => this.sync()); return; }
        const t = ac.currentTime + .05;
        this.mus = buf.map(b => {
          const src = ac.createBufferSource(), g = ac.createGain();
          src.buffer = b; src.loop = true; g.gain.value = 0;
          src.connect(g); g.connect(this.master); src.start(t);
          return { s:src, g };
        });
      }
      this.mus.forEach((m, i) => m.g.gain.setTargetAtTime(mix[i], ac.currentTime, .5));
    },
    // Ana döngü her karede sorar; yalnız değişince işlem yapılır
    mood: '',
    setMood(m) { if (m !== this.mood) { this.mood = m; this.sync(); } },
    play(name) {
      if (state.save.muted || !this.ac) return;
      if (this.ac.state === 'suspended') this.ac.resume();
      const now = this.ac.currentTime, lim = RATE_LIMIT[name] ?? 0;
      if (this.last[name] && now - this.last[name] < lim) return;
      this.last[name] = now;
      SFX[name] && SFX[name](this.ac, now, this.master);
    },
  };

  const buzz = ms => {
    if (state.save.vib === false) return;
    try { navigator.vibrate && navigator.vibrate(ms); } catch (e) {}
  };

  Object.assign(H404.audio, { Snd, SFX, buzz, loadMusic });
})(window.H404);
