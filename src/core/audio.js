/* =====================================================================
 *  ÇEKİRDEK — PROSEDÜREL WEBAUDIO SES MOTORU VE TİTREŞİM
 * ===================================================================== */
((H404) => {
  'use strict';

  const { state } = H404;

  const RATE_LIMIT = { shot:.06, pop:.045, zap:.09, boom:.1, beam:.1, core:.2 };
  let noiseBuf = null;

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
    if (!noiseBuf) {
      noiseBuf = ac.createBuffer(1, ac.sampleRate * .5, ac.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = noiseBuf;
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

  const Snd = {
    ac: null,
    master: null,
    amb: null,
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
      this.syncAmb();
    },
    // İsteğe bağlı kısık prosedürel arka plan donanım ambiyansı (sıfır harici dosya)
    syncAmb() {
      if (!this.ac) return;
      // Arka planda ses donanımı kapanır (pil); dönünce açılır
      if (document.hidden) { this.ac.suspend().catch(() => {}); return; }
      if (this.amb && this.ac.state === 'suspended') this.ac.resume().catch(() => {});
      const want = !state.save.muted && state.save.amb === true && !document.hidden;
      if (!want) {
        if (this.amb) {
          const now = this.ac.currentTime;
          this.amb.gain.gain.setTargetAtTime(0, now, .12);
        }
        return;
      }
      if (this.ac.state === 'suspended') this.ac.resume().catch(() => {});
      if (!this.amb) {
        try {
          const ac = this.ac, now = ac.currentTime;
          const o1 = ac.createOscillator(), o2 = ac.createOscillator(), lfo = ac.createOscillator();
          const f = ac.createBiquadFilter(), lfoG = ac.createGain(), g = ac.createGain();
          o1.type = 'sine'; o1.frequency.value = 55;
          o2.type = 'triangle'; o2.frequency.value = 82.41;
          f.type = 'lowpass'; f.frequency.value = 180; f.Q.value = 1.4;
          lfo.type = 'sine'; lfo.frequency.value = .18;
          lfoG.gain.value = 42;
          lfo.connect(lfoG); lfoG.connect(f.frequency);
          g.gain.setValueAtTime(0, now);
          o1.connect(f); o2.connect(f); f.connect(g); g.connect(this.master);
          o1.start(now); o2.start(now); lfo.start(now);
          this.amb = { o1, o2, lfo, f, gain:g };
        } catch (e) { return; }
      }
      const now = this.ac.currentTime;
      const battle = !!(state.G && state.G.mode === 'battle' && !state.G.paused);
      this.amb.gain.gain.setTargetAtTime(battle ? .05 : .032, now, .25);
      this.amb.f.frequency.setTargetAtTime(battle ? 280 : 175, now, .35);
      this.amb.lfo.frequency.setTargetAtTime(battle ? .48 : .18, now, .35);
    },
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

  Object.assign(H404.audio, { Snd, SFX, buzz });
})(window.H404);
