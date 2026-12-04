/* ──────────────────────────────────────────────────────────────
   Sound for A Day in the Painting
   Everything is synthesised with the Web Audio API, so there are
   no files to load. Off until the visitor turns it on; the choice
   is remembered and resumes on their next click or key press.

   Effects   doorbell (once per visit) · rustle · slide · tap · shutter · whoosh · chime · sparkle · tick · page
   Ambience  one bed per hour: dawn birds, afternoon breeze, dusk wind, night crickets,
             each over a slow pad, crossfaded when the hour changes
   ────────────────────────────────────────────────────────────── */
window.PaintingSound = (() => {
  'use strict';

  const KEY = 'painting-sound';
  const AC = window.AudioContext || window.webkitAudioContext;
  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = (arr) => arr[(Math.random() * arr.length) | 0];

  // pentatonic scales for chimes, and a pad chord, per hour
  const SCALES = {
    dawn:  [440.0, 493.88, 554.37, 659.25, 739.99, 880.0],
    noon:  [587.33, 659.25, 739.99, 880.0, 987.77, 1174.66],
    dusk:  [493.88, 587.33, 659.25, 739.99, 880.0, 987.77],
    night: [659.25, 783.99, 880.0, 987.77, 1174.66, 1318.51],
  };
  const PADS = {
    dawn:  [110.0, 164.81, 277.18, 493.88],
    noon:  [146.83, 220.0, 369.99, 659.25],
    dusk:  [123.47, 185.0, 293.66, 440.0],
    night: [82.41, 123.47, 196.0, 293.66],
  };

  let ctx = null, out = null, dry = null, send = null, noiseBuf = null;
  let on = false, phase = 'dawn', bed = null, slide = null;
  const gates = {};
  const listeners = new Set();

  const remembered = () => { try { return localStorage.getItem(KEY) === 'on'; } catch { return false; } };
  const remember = (v) => { try { localStorage.setItem(KEY, v ? 'on' : 'off'); } catch { /* private mode */ } };
  const gate = (name, ms) => {
    const now = performance.now();
    if (now - (gates[name] || 0) < ms) return false;
    gates[name] = now;
    return true;
  };

  /* ── graph ─────────────────────────────────────────────── */
  function boot() {
    if (ctx) return true;
    if (!AC) return false;
    ctx = new AC();
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -20; comp.knee.value = 14; comp.ratio.value = 3; comp.attack.value = 0.01; comp.release.value = 0.3;
    out = ctx.createGain();
    out.gain.value = 0;
    out.connect(comp).connect(ctx.destination);

    const verb = ctx.createConvolver();
    verb.buffer = impulse(3.2, 2.6);
    const wet = ctx.createGain();
    wet.gain.value = 0.55;
    verb.connect(wet).connect(out);

    dry = ctx.createGain(); dry.connect(out);
    send = ctx.createGain(); send.connect(verb);

    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;

    document.addEventListener('visibilitychange', () => {
      if (!ctx) return;
      if (document.hidden) ctx.suspend();
      else if (on) ctx.resume();
    });
    return true;
  }

  function impulse(seconds, decay) {
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const ch = buf.getChannelData(c);
      for (let i = 0; i < len; i++) ch[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
    }
    return buf;
  }

  // dry + reverb send, optional pan
  function route(node, { wet = 0.2, pan = 0 } = {}) {
    let last = node;
    if (pan && ctx.createStereoPanner) {
      const p = ctx.createStereoPanner();
      p.pan.value = Math.max(-1, Math.min(1, pan));
      node.connect(p);
      last = p;
    }
    last.connect(dry);
    if (wet > 0) {
      const g = ctx.createGain();
      g.gain.value = wet;
      last.connect(g).connect(send);
    }
  }

  function envelope(param, t, attack, peak, decay) {
    param.setValueAtTime(0.0001, t);
    param.exponentialRampToValueAtTime(Math.max(peak, 0.0002), t + attack);
    param.exponentialRampToValueAtTime(0.0001, t + attack + decay);
  }

  function noise({ t = ctx.currentTime, dur = 0.1, attack = 0.004, type = 'bandpass', freq = 1000, q = 1, gain = 0.1, pan = 0, wet = 0.1 }) {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = ctx.createGain();
    envelope(g.gain, t, attack, gain, dur);
    src.connect(f).connect(g);
    route(g, { wet, pan });
    src.start(t, rand(0, 1.5), attack + dur + 0.05);
    return { src, f, g };
  }

  function tone({ t = ctx.currentTime, freq = 440, to = null, type = 'sine', dur = 0.2, attack = 0.004, gain = 0.1, pan = 0, wet = 0.2, glide = 0.08 }) {
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + glide);
    const g = ctx.createGain();
    envelope(g.gain, t, attack, gain, dur);
    o.connect(g);
    route(g, { wet, pan });
    o.start(t);
    o.stop(t + attack + dur + 0.05);
    return o;
  }

  /* ── effects ───────────────────────────────────────────── */
  const live = () => on && ctx && ctx.state === 'running';

  // paper lifted or brushed: a body of hiss and a handful of crackles
  function rustle(strength = 1) {
    if (!live() || !gate('rustle', 90)) return;
    const t = ctx.currentTime;
    noise({ t, dur: 0.16, attack: 0.03, type: 'highpass', freq: 1800, q: 0.4, gain: 0.035 * strength, wet: 0.08 });
    const n = 5 + ((Math.random() * 5) | 0);
    for (let i = 0; i < n; i++) {
      noise({ t: t + rand(0, 0.15), dur: rand(0.006, 0.028), type: 'bandpass', freq: rand(2200, 5600), q: rand(0.6, 1.6), gain: rand(0.04, 0.12) * strength, pan: rand(-0.3, 0.3), wet: 0.06 });
    }
  }

  // a print set down on the table
  function tap(strength = 1) {
    if (!live() || !gate('tap', 70)) return;
    const t = ctx.currentTime;
    tone({ t, freq: 170, to: 68, glide: 0.09, dur: 0.12, attack: 0.003, gain: 0.22 * strength, wet: 0.05 });
    noise({ t, dur: 0.035, type: 'lowpass', freq: 1500, q: 0.7, gain: 0.1 * strength, wet: 0.05 });
  }

  // the cut between plates: a soft camera shutter
  function shutter() {
    if (!live() || !gate('shutter', 55)) return;
    const t = ctx.currentTime;
    noise({ t, dur: 0.012, type: 'highpass', freq: 2600, q: 0.6, gain: 0.07, wet: 0.04 });
    noise({ t: t + 0.042, dur: 0.018, type: 'bandpass', freq: 1700, q: 1.2, gain: 0.05, wet: 0.04 });
    tone({ t: t + 0.04, freq: 1150, dur: 0.02, gain: 0.012, wet: 0 });
  }

  // a print opening into the scene
  function whoosh() {
    if (!live() || !gate('whoosh', 300)) return;
    const t = ctx.currentTime;
    const { f } = noise({ t, dur: 0.75, attack: 0.28, type: 'bandpass', freq: 260, q: 0.9, gain: 0.2, wet: 0.35 });
    f.frequency.setValueAtTime(260, t);
    f.frequency.exponentialRampToValueAtTime(2400, t + 0.45);
    f.frequency.exponentialRampToValueAtTime(520, t + 1.0);
  }

  // a small bell: inharmonic partials, long tail into the room
  function bell(freq, { t = ctx.currentTime, gain = 0.06, pan = 0, wet = 0.6 } = {}) {
    [[1, 1, 2.4], [2.76, 0.45, 1.3], [5.4, 0.22, 0.7], [8.93, 0.1, 0.4]]
      .filter(([ratio]) => freq * ratio < 16000) // above this nobody hears it, and past Nyquist it aliases
      .forEach(([ratio, g, d]) => tone({ t, freq: freq * ratio, dur: d, attack: 0.003, gain: gain * g, pan, wet, type: 'sine' }));
  }
  function chime(count = 1) {
    if (!live() || !gate('chime', 120)) return;
    const s = SCALES[phase];
    for (let i = 0; i < count; i++) bell(pick(s), { t: ctx.currentTime + i * 0.11, gain: 0.05, pan: rand(-0.4, 0.4) });
  }
  function sparkle() {
    if (!live() || !gate('sparkle', 160)) return;
    const s = SCALES[phase];
    const t = ctx.currentTime;
    for (let i = 0; i < 4; i++) bell(pick(s) * 2, { t: t + i * rand(0.04, 0.08), gain: 0.022, pan: rand(-0.6, 0.6), wet: 0.7 });
  }
  // the hour turns: a two-note clock bell
  function hour() {
    if (!live() || !gate('hour', 1500)) return;
    const s = SCALES[phase];
    bell(s[0] / 2, { gain: 0.07, wet: 0.7 });
    bell(s[2] / 2, { t: ctx.currentTime + 0.45, gain: 0.05, wet: 0.7 });
  }
  function tick() {
    if (!live() || !gate('tick', 40)) return;
    tone({ freq: 2100, dur: 0.025, gain: 0.025, type: 'triangle', wet: 0.02 });
  }
  // a page turned: a short sweep of air and paper
  function page() {
    if (!live() || !gate('page', 250)) return;
    const t = ctx.currentTime;
    const { f } = noise({ t, dur: 0.32, attack: 0.08, type: 'bandpass', freq: 900, q: 0.6, gain: 0.12, wet: 0.15 });
    f.frequency.exponentialRampToValueAtTime(3800, t + 0.3);
    setTimeout(() => rustle(0.6), 120);
  }

  // dragging a print across the table: continuous, follows the hand's speed
  function slideStart() {
    if (!live() || slide) return;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf; src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass'; f.frequency.value = 700; f.Q.value = 0.8;
    const g = ctx.createGain(); g.gain.value = 0;
    src.connect(f).connect(g);
    route(g, { wet: 0.05 });
    src.start();
    slide = { src, f, g };
  }
  function slideUpdate(speed) {
    if (!slide) return;
    const t = ctx.currentTime;
    slide.g.gain.setTargetAtTime(Math.min(0.14, speed * 0.004), t, 0.04);
    slide.f.frequency.setTargetAtTime(500 + Math.min(speed, 80) * 28, t, 0.05);
  }
  function slideStop() {
    if (!slide) return;
    const s = slide; slide = null;
    s.g.gain.setTargetAtTime(0, ctx.currentTime, 0.05);
    s.src.stop(ctx.currentTime + 0.4);
  }

  /* ── ambience ─────────────────────────────────────────── */
  function startBed(name) {
    const t = ctx.currentTime;
    const master = ctx.createGain();
    master.gain.setValueAtTime(0.0001, t);
    master.gain.exponentialRampToValueAtTime(1, t + 4);
    route(master, { wet: 0 });
    const toVerb = ctx.createGain(); toVerb.gain.value = 0.6;
    master.connect(toVerb).connect(send);

    const nodes = [];
    const timers = [];
    const keep = (n) => { nodes.push(n); return n; };

    // pad: two detuned voices per note through a slowly breathing low-pass
    const lp = keep(ctx.createBiquadFilter());
    lp.type = 'lowpass'; lp.frequency.value = 760; lp.Q.value = 0.4;
    const lfo = keep(ctx.createOscillator()); lfo.frequency.value = 0.045;
    const lfoAmt = keep(ctx.createGain()); lfoAmt.gain.value = 260;
    lfo.connect(lfoAmt).connect(lp.frequency); lfo.start();
    const padGain = keep(ctx.createGain()); padGain.gain.value = name === 'night' ? 0.55 : 0.7;
    lp.connect(padGain).connect(master);
    PADS[name].forEach((f, i) => {
      [['triangle', -5], ['sine', 6]].forEach(([type, cents]) => {
        const o = keep(ctx.createOscillator());
        o.type = type; o.frequency.value = f; o.detune.value = cents;
        const g = keep(ctx.createGain()); g.gain.value = 0.016 / (1 + i * 0.25);
        o.connect(g).connect(lp); o.start();
      });
    });

    // a breath of air for every hour but dawn
    if (name !== 'dawn') {
      const src = keep(ctx.createBufferSource()); src.buffer = noiseBuf; src.loop = true;
      const f = keep(ctx.createBiquadFilter());
      f.type = name === 'dusk' ? 'bandpass' : 'lowpass';
      f.frequency.value = name === 'dusk' ? 380 : name === 'noon' ? 650 : 420; f.Q.value = 0.8;
      const g = keep(ctx.createGain()); g.gain.value = name === 'dusk' ? 0.05 : name === 'noon' ? 0.028 : 0.014;
      const sweep = keep(ctx.createOscillator()); sweep.frequency.value = 0.06;
      const sweepAmt = keep(ctx.createGain()); sweepAmt.gain.value = name === 'dusk' ? 160 : 90;
      sweep.connect(sweepAmt).connect(f.frequency); sweep.start();
      src.connect(f).connect(g).connect(master); src.start();
    }

    // living things, scheduled at random
    const every = (min, max, fn) => {
      const loop = () => { if (bed && bed.name === name && on) fn(); timers.push(setTimeout(loop, rand(min, max))); };
      timers.push(setTimeout(loop, rand(min * 0.4, max * 0.6)));
    };
    const bird = (gainScale = 1) => {
      let t2 = ctx.currentTime + 0.05;
      const base = rand(2600, 3800), pan = rand(-0.8, 0.8);
      const notes = 2 + ((Math.random() * 4) | 0);
      for (let i = 0; i < notes; i++) {
        const o = ctx.createOscillator();
        o.frequency.setValueAtTime(base * 0.85, t2);
        o.frequency.exponentialRampToValueAtTime(base * rand(1.15, 1.35), t2 + 0.045);
        o.frequency.exponentialRampToValueAtTime(base * 1.02, t2 + 0.09);
        const g = ctx.createGain();
        envelope(g.gain, t2, 0.006, 0.03 * gainScale, 0.085);
        o.connect(g);
        const p = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
        if (p) { p.pan.value = pan; g.connect(p).connect(master); } else g.connect(master);
        o.start(t2); o.stop(t2 + 0.12);
        t2 += rand(0.09, 0.17);
      }
    };
    const cricket = (pan) => {
      let t2 = ctx.currentTime + 0.02;
      const f = rand(4300, 4700);
      for (let i = 0; i < 3 + ((Math.random() * 2) | 0); i++) {
        const o = ctx.createOscillator(); o.frequency.value = f;
        const g = ctx.createGain();
        envelope(g.gain, t2, 0.004, 0.011, 0.02);
        o.connect(g);
        const p = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
        if (p) { p.pan.value = pan; g.connect(p).connect(master); } else g.connect(master);
        o.start(t2); o.stop(t2 + 0.04);
        t2 += 0.045;
      }
    };
    if (name === 'dawn') every(2200, 6500, () => bird(1));
    if (name === 'noon') every(6000, 13000, () => bird(0.6));
    if (name === 'night') {
      every(700, 1300, () => cricket(-0.6));
      every(900, 1600, () => cricket(0.55));
      every(6000, 12000, () => bell(pick(SCALES.night) * 2, { gain: 0.012, wet: 0.8, pan: rand(-0.7, 0.7) }));
    }

    return {
      name, master, nodes, timers,
      stop() {
        timers.forEach(clearTimeout);
        const now = ctx.currentTime;
        master.gain.cancelScheduledValues(now);
        master.gain.setValueAtTime(Math.max(master.gain.value, 0.0001), now);
        master.gain.exponentialRampToValueAtTime(0.0001, now + 2.5);
        setTimeout(() => {
          nodes.forEach((n) => { try { if (n.stop) n.stop(); n.disconnect(); } catch { /* already stopped */ } });
          master.disconnect();
        }, 2800);
      },
    };
  }

  function setPhase(name) {
    if (!SCALES[name] || name === phase) return;
    phase = name;
    if (!live()) return;
    if (bed) bed.stop();
    bed = startBed(name);
    hour();
  }

  /* ── the door bell ─────────────────────────────────────────
     The shop bell over a door: a cluster of small brass bells shaken
     once as the door swings, ringing a few times as it settles. Plays
     once per visit, even with ambient sound off, unless the visitor
     has switched sound off before.                                    */
  function ring() {
    const t0 = ctx.currentTime + 0.05;
    // the master is silent until sound is enabled; open it just for the bell
    if (!on) {
      out.gain.cancelScheduledValues(t0);
      out.gain.setValueAtTime(0.85, t0);
      out.gain.setValueAtTime(0.85, t0 + 2.8);
      out.gain.exponentialRampToValueAtTime(0.0001, t0 + 3.4);
      setTimeout(() => { if (!on && ctx) ctx.suspend(); }, 3600);
    }
    const bells = [2093, 2489, 2794, 3322];          // four little bells, slightly out of tune with each other
    let t = t0, strength = 1;
    for (let i = 0; i < 11; i++) {                    // ching-ling-ling: quick at first, slowing as the door stops
      const f = pick(bells) * rand(0.995, 1.005);
      const g = 0.075 * strength;
      const pan = rand(-0.35, 0.35);
      [[1, 1, 1.1], [2.02, 0.5, 0.55], [3.01, 0.28, 0.3], [4.17, 0.16, 0.18]].forEach(([ratio, k, d]) => {
        if (f * ratio < 16000) tone({ t, freq: f * ratio, dur: d * rand(0.8, 1.2), attack: 0.002, gain: g * k, pan, wet: 0.3 });
      });
      noise({ t, dur: 0.015, type: 'highpass', freq: 5000, q: 0.7, gain: 0.03 * strength, pan, wet: 0.05 }); // the clapper
      t += 0.045 + i * 0.012 + rand(0, 0.03);
      strength *= 0.82;
    }
  }
  function doorbell() {
    if (!AC) return;
    try { if (sessionStorage.getItem('painting-doorbell') || localStorage.getItem(KEY) === 'off') return; } catch { /* private mode */ }
    let rung = false;
    const go = () => {
      if (rung) return;
      rung = true;
      try { sessionStorage.setItem('painting-doorbell', '1'); } catch { /* private mode */ }
      ring();
    };
    // Browsers block (and warn about) sound started before the visitor touches the page, so the audio
    // context is only created inside a gesture. Phones only count a touch once the finger lifts, so keep
    // listening until sound really starts. Where the browser says sound is allowed already, ring at once.
    afterGesture(go);
    try { if (navigator.getAutoplayPolicy && navigator.getAutoplayPolicy('audiocontext') === 'allowed' && boot()) ctx.resume().then(go, () => {}); } catch { /* not supported */ }
  }

  // run fn the first time a gesture actually lets audio start
  const GESTURES = ['pointerdown', 'pointerup', 'touchend', 'keydown', 'click'];
  function afterGesture(fn, skip) {
    const off = () => GESTURES.forEach((t) => removeEventListener(t, tryStart, true));
    function tryStart(e) {
      if (skip && skip(e)) return;
      if (!boot()) return off();
      ctx.resume().then(() => { if (ctx.state === 'running') { off(); fn(); } }, () => {});
    }
    GESTURES.forEach((t) => addEventListener(t, tryStart, true));
  }

  async function enable() {
    if (!boot()) return false;
    try { await ctx.resume(); } catch { return false; }
    if (ctx.state !== 'running') return false; // not a gesture the browser accepts (e.g. a finger still down)
    on = true;
    remember(true);
    const t = ctx.currentTime;
    out.gain.cancelScheduledValues(t);
    out.gain.setValueAtTime(Math.max(out.gain.value, 0.0001), t);
    out.gain.exponentialRampToValueAtTime(0.85, t + 1.2);
    if (bed) bed.stop();
    bed = startBed(phase);
    const s = SCALES[phase];
    [0, 2, 4].forEach((d, i) => bell(s[d], { t: t + 0.1 + i * 0.12, gain: 0.04, wet: 0.6 }));
    listeners.forEach((fn) => fn(true));
    return true;
  }
  function disable() {
    on = false;
    remember(false);
    slideStop();
    if (ctx) {
      const t = ctx.currentTime;
      out.gain.cancelScheduledValues(t);
      out.gain.setValueAtTime(Math.max(out.gain.value, 0.0001), t);
      out.gain.exponentialRampToValueAtTime(0.0001, t + 0.4);
      if (bed) { bed.stop(); bed = null; }
      setTimeout(() => { if (!on) ctx.suspend(); }, 600);
    }
    listeners.forEach((fn) => fn(false));
  }

  return {
    supported: !!AC,
    get on() { return on; },
    remembered,
    afterGesture,
    enable, disable,
    toggle() { return on ? disable() : enable(); },
    onChange(fn) { listeners.add(fn); },
    setPhase,
    doorbell,
    rustle, tap, shutter, whoosh, chime, sparkle, tick, page, slideStart, slideUpdate, slideStop,
  };
})();
