/* =========================================================
   Music player
   - Built-in tracks are original compositions synthesized live with
     the Web Audio API (no audio files, no copyright issues).
   - Any audio file dropped into public/music/ is listed by /api/music
     and played first.
   - Kicks are reported to the page (window.Music.onBeat / [data-beat]
     elements get a --beat 0..1 value) so visuals pump with the music.
   ========================================================= */
(function () {
  'use strict';

  const AC = window.AudioContext || window.webkitAudioContext;
  const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  };

  let ctx = null, master, comp, limiter, analyser, reverb, reverbSend, delay, delaySend, noiseBuf, softSat, hardSat;
  let audioEl = null;
  let playlist = [];
  let index = 0;
  let current = null;
  let playing = false;
  let loaded = false;
  let volume = parseFloat(store.get('volume'));
  if (!(volume >= 0 && volume <= 1)) volume = 0.6;
  const listeners = [];
  const beats = [];            // scheduled kick times (AudioContext clock)
  const ksCache = new Map();   // Karplus-Strong pluck buffers

  // ---------------------------------------------------------------- engine
  function makeCurve(k) {
    const c = new Float32Array(2048);
    for (let i = 0; i < 2048; i++) { const x = i / 1024 - 1; c[i] = Math.tanh(k * x) / Math.tanh(k); }
    return c;
  }

  function initAudio() {
    if (ctx) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = volume;
    comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16; comp.knee.value = 8; comp.ratio.value = 5; comp.attack.value = 0.004; comp.release.value = 0.18;
    limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -2; limiter.knee.value = 0; limiter.ratio.value = 20; limiter.attack.value = 0.001; limiter.release.value = 0.08;
    analyser = ctx.createAnalyser();
    analyser.fftSize = 256;
    analyser.smoothingTimeConstant = 0.75;
    master.connect(comp); comp.connect(limiter); limiter.connect(analyser); analyser.connect(ctx.destination);

    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const nd = noiseBuf.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;

    reverb = ctx.createConvolver();
    const len = Math.floor(ctx.sampleRate * 2.8);
    const ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.8);
    }
    reverb.buffer = ir;
    reverbSend = ctx.createGain(); reverbSend.gain.value = 0.3;
    reverbSend.connect(reverb); reverb.connect(master);

    delay = ctx.createDelay(2);
    const fb = ctx.createGain(); fb.gain.value = 0.36;
    const dFilter = ctx.createBiquadFilter(); dFilter.type = 'lowpass'; dFilter.frequency.value = 3000;
    delaySend = ctx.createGain(); delaySend.gain.value = 0.28;
    delaySend.connect(delay); delay.connect(dFilter); dFilter.connect(fb); fb.connect(delay); dFilter.connect(master);

    softSat = ctx.createWaveShaper(); softSat.curve = makeCurve(2.2); softSat.oversample = '2x'; softSat.connect(master);
    const hardOut = ctx.createGain(); hardOut.gain.value = 0.55; hardOut.connect(master);
    hardSat = ctx.createWaveShaper(); hardSat.curve = makeCurve(7); hardSat.oversample = '2x'; hardSat.connect(hardOut);
  }

  const setDelayTime = (bpm) => delay.delayTime.setValueAtTime((60 / bpm) * 0.75, ctx.currentTime);

  function env(g, t, a, peak, d) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
  }

  function noise(t, dur) {
    const s = ctx.createBufferSource();
    s.buffer = noiseBuf;
    s.start(t, Math.random());
    s.stop(t + dur + 0.05);
    return s;
  }

  function ksBuffer(midi) {
    if (ksCache.has(midi)) return ksCache.get(midi);
    const sr = ctx.sampleRate, f = mtof(midi), N = Math.max(2, Math.round(sr / f));
    const len = Math.floor(sr * 1.8), buf = ctx.createBuffer(1, len, sr), d = buf.getChannelData(0);
    const ring = new Float32Array(N);
    let prev = 0;
    for (let i = 0; i < N; i++) { const r = Math.random() * 2 - 1; ring[i] = (r + prev) * 0.5; prev = r; }
    const decay = midi > 76 ? 0.9935 : 0.9965;
    let idx = 0;
    for (let i = 0; i < len; i++) {
      const nxt = (idx + 1) % N;
      d[i] = ring[idx];
      ring[idx] = decay * 0.5 * (ring[idx] + ring[nxt]);
      idx = nxt;
    }
    ksCache.set(midi, buf);
    return buf;
  }

  // ---------------------------------------------------------- instruments
  const I = {
    kick(out, t, gain = 1, f0 = 160, f1 = 44, dur = 0.42, beat = true) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(f0, t);
      o.frequency.exponentialRampToValueAtTime(f1, t + 0.09);
      env(g, t, 0.002, gain, dur);
      o.connect(g); g.connect(out);
      o.start(t); o.stop(t + dur + 0.05);
      // click transient
      const c = noise(t, 0.02), cf = ctx.createBiquadFilter(), cg = ctx.createGain();
      cf.type = 'highpass'; cf.frequency.value = 2500;
      env(cg, t, 0.0005, gain * 0.25, 0.012);
      c.connect(cf); cf.connect(cg); cg.connect(out);
      if (beat) beats.push(t);
    },
    snare(out, t, gain = 0.5, tone = 200) {
      const n = noise(t, 0.25), f = ctx.createBiquadFilter(), g = ctx.createGain();
      f.type = 'highpass'; f.frequency.value = 1300;
      env(g, t, 0.001, gain, 0.2);
      n.connect(f); f.connect(g); g.connect(out); g.connect(reverbSend);
      const o = ctx.createOscillator(), og = ctx.createGain();
      o.type = 'triangle'; o.frequency.setValueAtTime(tone, t); o.frequency.exponentialRampToValueAtTime(tone * 0.7, t + 0.1);
      env(og, t, 0.001, gain * 0.7, 0.11);
      o.connect(og); og.connect(out);
      o.start(t); o.stop(t + 0.2);
    },
    clap(out, t, gain = 0.5) {
      const f = ctx.createBiquadFilter(), g = ctx.createGain();
      f.type = 'bandpass'; f.frequency.value = 1400; f.Q.value = 0.9;
      g.gain.setValueAtTime(0.0001, t);
      [0, 0.01, 0.02, 0.03].forEach((dt) => {
        g.gain.setValueAtTime(gain, t + dt);
        g.gain.exponentialRampToValueAtTime(gain * 0.2, t + dt + 0.009);
      });
      g.gain.setValueAtTime(gain * 0.8, t + 0.031);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
      const n = noise(t, 0.35);
      n.connect(f); f.connect(g); g.connect(out); g.connect(reverbSend);
    },
    hat(out, t, gain = 0.12, open = false) {
      const n = noise(t, open ? 0.35 : 0.06), f = ctx.createBiquadFilter(), g = ctx.createGain();
      f.type = 'highpass'; f.frequency.value = open ? 6500 : 8000;
      env(g, t, 0.001, gain, open ? 0.28 : 0.04);
      n.connect(f); f.connect(g); g.connect(out);
    },
    crash(out, t, gain = 0.22) {
      const n = noise(t, 2.2), f = ctx.createBiquadFilter(), g = ctx.createGain();
      f.type = 'highpass'; f.frequency.value = 4500;
      env(g, t, 0.002, gain, 2);
      n.connect(f); f.connect(g); g.connect(out); g.connect(reverbSend);
    },
    subDrop(out, t, gain = 0.7) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(90, t); o.frequency.exponentialRampToValueAtTime(28, t + 1.4);
      env(g, t, 0.01, gain, 1.4);
      o.connect(g); g.connect(out);
      o.start(t); o.stop(t + 1.5);
    },
    riser(out, t, dur, gain = 0.16) {
      const n = noise(t, dur), f = ctx.createBiquadFilter(), g = ctx.createGain();
      f.type = 'bandpass'; f.Q.value = 2.5;
      f.frequency.setValueAtTime(300, t); f.frequency.exponentialRampToValueAtTime(9000, t + dur);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + dur * 0.97); g.gain.linearRampToValueAtTime(0.0001, t + dur);
      n.connect(f); f.connect(g); g.connect(out); g.connect(reverbSend);
      const o = ctx.createOscillator(), og = ctx.createGain();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(1760, t + dur);
      og.gain.setValueAtTime(0.0001, t); og.gain.exponentialRampToValueAtTime(gain * 0.25, t + dur * 0.97); og.gain.linearRampToValueAtTime(0.0001, t + dur);
      o.connect(og); og.connect(out); og.connect(delaySend);
      o.start(t); o.stop(t + dur + 0.05);
    },
    cowbell(out, t, midi, gain = 0.2, dur = 0.3) {
      const f0 = mtof(midi), bp = ctx.createBiquadFilter(), g = ctx.createGain();
      bp.type = 'bandpass'; bp.frequency.value = f0 * 1.9; bp.Q.value = 1.3;
      [f0, f0 * 1.48].forEach((fr) => {
        const o = ctx.createOscillator();
        o.type = 'square'; o.frequency.value = fr;
        o.connect(bp); o.start(t); o.stop(t + dur + 0.05);
      });
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(gain, t + 0.002);
      g.gain.exponentialRampToValueAtTime(gain * 0.35, t + 0.05);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      bp.connect(g); g.connect(out); g.connect(reverbSend); g.connect(delaySend);
    },
    // distorted 808 with optional glide; "hard" routes through the heavy saturator
    b808(t, midi, dur, gain = 0.55, glideFrom = 0, hard = false) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sine';
      if (glideFrom) {
        o.frequency.setValueAtTime(mtof(glideFrom), t);
        o.frequency.exponentialRampToValueAtTime(mtof(midi), t + 0.09);
      } else {
        o.frequency.setValueAtTime(mtof(midi) * 1.7, t);
        o.frequency.exponentialRampToValueAtTime(mtof(midi), t + 0.035);
      }
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(gain, t + 0.004);
      g.gain.setValueAtTime(gain, t + dur * 0.7);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(hard ? hardSat : softSat);
      o.start(t); o.stop(t + dur + 0.05);
    },
    // plucky saw bass (Eurobeat octave bass)
    bass(out, t, midi, dur, gain = 0.2) {
      const o = ctx.createOscillator(), o2 = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain();
      o.type = 'sawtooth'; o.frequency.value = mtof(midi);
      o2.type = 'sawtooth'; o2.frequency.value = mtof(midi); o2.detune.value = 9;
      f.type = 'lowpass'; f.Q.value = 7;
      f.frequency.setValueAtTime(2600, t);
      f.frequency.exponentialRampToValueAtTime(320, t + dur);
      env(g, t, 0.003, gain, dur);
      o.connect(f); o2.connect(f); f.connect(g); g.connect(out);
      o.start(t); o2.start(t); o.stop(t + dur + 0.05); o2.stop(t + dur + 0.05);
    },
    supersaw(out, t, midis, dur, gain = 0.05, cutoff = 4200, voices = 5) {
      const f = ctx.createBiquadFilter(), g = ctx.createGain();
      f.type = 'lowpass'; f.Q.value = 1.2;
      f.frequency.setValueAtTime(cutoff, t);
      f.frequency.exponentialRampToValueAtTime(Math.max(400, cutoff * 0.35), t + dur);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(gain, t + 0.006);
      g.gain.setValueAtTime(gain * 0.8, t + dur * 0.6);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      const spread = [-22, -11, 0, 11, 22, -6, 6];
      midis.forEach((m) => {
        for (let v = 0; v < voices; v++) {
          const o = ctx.createOscillator();
          o.type = 'sawtooth'; o.frequency.value = mtof(m); o.detune.value = spread[v];
          o.connect(f); o.start(t); o.stop(t + dur + 0.05);
        }
      });
      f.connect(g); g.connect(out); g.connect(reverbSend);
    },
    pad(out, t, midis, dur, gain = 0.06, cutoff = 1100) {
      const f = ctx.createBiquadFilter(), g = ctx.createGain();
      f.type = 'lowpass'; f.frequency.value = cutoff; f.Q.value = 0.7;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(gain, t + Math.min(0.6, dur * 0.4));
      g.gain.setValueAtTime(gain, t + dur * 0.85);
      g.gain.linearRampToValueAtTime(0.0001, t + dur + 0.5);
      midis.forEach((m) => {
        [-9, 9].forEach((cents) => {
          const o = ctx.createOscillator();
          o.type = 'sawtooth'; o.frequency.value = mtof(m); o.detune.value = cents;
          o.connect(f); o.start(t); o.stop(t + dur + 0.6);
        });
      });
      f.connect(g); g.connect(out); g.connect(reverbSend);
    },
    // koto-like plucked string (Karplus-Strong, pre-rendered per note)
    koto(out, t, midi, gain = 0.32) {
      const s = ctx.createBufferSource(), hp = ctx.createBiquadFilter(), g = ctx.createGain();
      s.buffer = ksBuffer(midi);
      hp.type = 'highpass'; hp.frequency.value = 160;
      g.gain.value = gain;
      s.connect(hp); hp.connect(g); g.connect(out); g.connect(reverbSend); g.connect(delaySend);
      s.start(t); s.stop(t + 1.8);
    },
    pluck(out, t, midi, gain = 0.05, type = 'square') {
      const o = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain();
      o.type = type; o.frequency.value = mtof(midi);
      f.type = 'lowpass'; f.Q.value = 4;
      f.frequency.setValueAtTime(3400, t);
      f.frequency.exponentialRampToValueAtTime(400, t + 0.18);
      env(g, t, 0.003, gain, 0.22);
      o.connect(f); f.connect(g); g.connect(out); g.connect(delaySend);
      o.start(t); o.stop(t + 0.3);
    },
    lead(out, t, midi, dur, gain = 0.07) {
      const f = ctx.createBiquadFilter(), g = ctx.createGain(), lfo = ctx.createOscillator(), lg = ctx.createGain();
      f.type = 'lowpass'; f.frequency.value = 2800; f.Q.value = 2;
      lfo.frequency.value = 5.5; lg.gain.value = 9; lfo.connect(lg);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(gain, t + 0.02);
      g.gain.setValueAtTime(gain, t + Math.max(0.03, dur - 0.05));
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.22);
      [-7, 0, 7].forEach((c) => {
        const o = ctx.createOscillator();
        o.type = 'sawtooth'; o.frequency.value = mtof(midi); o.detune.value = c;
        lg.connect(o.detune);
        o.connect(f); o.start(t); o.stop(t + dur + 0.3);
      });
      lfo.start(t); lfo.stop(t + dur + 0.3);
      f.connect(g); g.connect(out); g.connect(delaySend); g.connect(reverbSend);
    }
  };

  // pump: duck a gain node on each kick (sidechain feel)
  const pump = (gainNode, t, depth, rel) => {
    gainNode.gain.setValueAtTime(depth, t);
    gainNode.gain.linearRampToValueAtTime(1, t + rel);
  };

  // song structure: plan = [[sectionName, bars], ...]; after the last section it loops from plan[loopFrom]
  function sectionOf(plan, loopFrom, bar) {
    const total = plan.reduce((a, p) => a + p[1], 0);
    const loopStart = plan.slice(0, loopFrom).reduce((a, p) => a + p[1], 0);
    let b = bar >= total ? loopStart + ((bar - total) % (total - loopStart)) : bar;
    for (const [type, len] of plan) {
      if (b < len) return { type, i: b, len };
      b -= len;
    }
    return { type: plan[plan.length - 1][0], i: 0, len: plan[plan.length - 1][1] };
  }

  // ----------------------------------------------------------------- songs
  /* "Shibuya Drift" — Tokyo drift EDM, 136 BPM, E minor / miyako-bushi hook.
     intro (koto) → build (snare roll + riser) → drop (supersaw, 808, sidechain)
     → break → build → drop 2 (+ phonk cowbell) → loops from the break. */
  const shibuyaDrift = {
    title: 'Shibuya Drift',
    artist: 'ReiKage · Tokyo drift EDM (live synth)',
    bpm: 136,
    plan: [['intro', 8], ['build', 4], ['drop', 16], ['break', 4], ['build', 4], ['drop2', 16]],
    loopFrom: 3,
    setup(bus) {
      const drums = ctx.createGain();
      const dfilt = ctx.createBiquadFilter(); dfilt.type = 'lowpass'; dfilt.frequency.value = 600; dfilt.Q.value = 0.8;
      drums.connect(dfilt); dfilt.connect(bus);
      const duck = ctx.createGain(); duck.connect(bus);
      return { drums, dfilt, duck };
    },
    section(bar) { return sectionOf(this.plan, this.loopFrom, bar); },
    step(s, t, st, bus, S) {
      const HOOK = [
        [[0, 76, 3], [3, 76, 3], [6, 77, 2], [8, 76, 2], [10, 71, 2], [12, 72, 2], [14, 71, 2]],
        [[0, 72, 3], [3, 72, 3], [6, 71, 2], [8, 69, 2], [10, 71, 2], [12, 76, 2], [14, 77, 2]],
        [[0, 81, 3], [3, 77, 3], [6, 76, 2], [8, 77, 2], [10, 76, 2], [12, 72, 2], [14, 71, 2]],
        [[0, 71, 2], [2, 69, 2], [4, 71, 2], [6, 76, 2], [8, 71, 8]]
      ];
      const PAD = [[52, 55, 59, 64], [48, 52, 55, 60], [45, 48, 52, 57], [47, 52, 54, 59]];
      const STAB = [[64, 67, 71, 76], [60, 64, 67, 72], [57, 60, 64, 69], [59, 64, 66, 71]];
      const ROOT = [40, 36, 33, 35];
      const bar = Math.floor(s / 16), pos = s % 16;
      const sec = this.section(bar);
      const ci = sec.i % 4;
      const barDur = st * 16;
      const hookNote = HOOK[ci].find((n) => n[0] === pos);

      if (sec.type === 'intro') {
        if (pos === 0) {
          S.dfilt.frequency.setTargetAtTime(500 + sec.i * 120, t, 0.05);
          I.pad(S.duck, t, PAD[ci], barDur, 0.045, 900 + sec.i * 120);
        }
        if (hookNote) I.koto(bus, t, hookNote[1] - 12 + (sec.i >= 4 ? 12 : 0), 0.34);
        if (sec.i >= 4) {
          if (pos % 4 === 0) I.kick(S.drums, t, 0.8);
          if (pos % 4 === 2) I.hat(S.drums, t, 0.08);
        }
        if (sec.i === 7 && pos >= 12 && pos % 1 === 0) I.snare(S.drums, t, 0.15 + (pos - 12) * 0.05);
        return;
      }

      if (sec.type === 'build') {
        const prog = (sec.i * 16 + pos) / (sec.len * 16);
        if (sec.i === 0 && pos === 0) {
          I.riser(bus, t, barDur * sec.len - st * 2);
          S.dfilt.frequency.setValueAtTime(700, t);
          S.dfilt.frequency.exponentialRampToValueAtTime(18000, t + barDur * sec.len);
        }
        if (pos === 0) I.supersaw(S.duck, t, PAD[ci], barDur, 0.02 + prog * 0.03, 800 + prog * 3000);
        const lastGap = sec.i === sec.len - 1 && pos >= 14;
        if (lastGap) return; // the half-beat of silence before the drop
        const every = sec.i === 0 ? 4 : sec.i === 1 ? 2 : 1;
        if (pos % every === 0) {
          I.snare(S.drums, t, 0.18 + prog * 0.35, 200 + prog * 160);
          if (sec.i === sec.len - 1) I.snare(S.drums, t + st / 2, 0.2 + prog * 0.3, 220 + prog * 180);
        }
        if (pos % 4 === 0) I.kick(S.drums, t, 0.85);
        if (hookNote && sec.i < 2) I.koto(bus, t, hookNote[1], 0.28);
        return;
      }

      if (sec.type === 'break') {
        if (pos === 0) {
          S.dfilt.frequency.setTargetAtTime(600, t, 0.05);
          I.pad(S.duck, t, PAD[ci], barDur, 0.055, 1200);
          if (sec.i === 0) I.subDrop(bus, t, 0.4);
        }
        if (hookNote) I.koto(bus, t, hookNote[1], 0.3);
        if (pos % 8 === 4) I.hat(S.drums, t, 0.05, true);
        return;
      }

      // ---- drop / drop2
      const d2 = sec.type === 'drop2';
      if (sec.i === 0 && pos === 0) {
        S.dfilt.frequency.cancelScheduledValues(t);
        S.dfilt.frequency.setValueAtTime(20000, t);
        I.crash(bus, t, 0.24);
        I.subDrop(bus, t, 0.6);
      }
      if (sec.i === 8 && pos === 0) I.crash(bus, t, 0.16);

      // drums
      if (pos % 4 === 0) {
        I.kick(S.drums, t, 1.0);
        pump(S.duck, t, 0.18, st * 3.2);
      }
      if (pos === 4 || pos === 12) { I.clap(S.drums, t, 0.5); I.snare(S.drums, t, 0.22); }
      if (pos % 4 === 2) I.hat(S.drums, t, 0.1, true);
      else I.hat(S.drums, t, pos % 2 ? 0.05 : 0.08);
      if (sec.i % 4 === 3 && pos >= 12) I.snare(S.drums, t + st / 2, 0.18 + (pos - 12) * 0.05);

      // 808 rolling bass
      const r = ROOT[ci];
      const BASS = { 0: [r, 3], 3: [r, 3], 6: [r, 2], 8: [r, 2], 10: [r + 12, 2, r], 12: [r, 2], 14: [r + 7, 2] };
      const bn = BASS[pos];
      if (bn) I.b808(t, bn[0], st * bn[1] * 0.95, 0.42, bn[2] || 0, d2);

      // supersaw offbeat stabs
      if (pos % 4 === 2) I.supersaw(S.duck, t, STAB[ci], st * 1.6, 0.032, 5200);
      // hook: supersaw lead + koto doubling
      if (hookNote) {
        I.lead(bus, t, hookNote[1], st * hookNote[2], 0.06);
        I.koto(bus, t, hookNote[1] + 12, 0.16);
      }
      // drop 2 adds the drift-phonk cowbell answer
      if (d2 && sec.i % 2 === 1 && hookNote) I.cowbell(bus, t + st * 0.5, hookNote[1] + 12, 0.12);
    }
  };

  /* "Kanjo Chaser" — Eurobeat, 156 BPM, B minor (Bm G A F#m), for the light (white Chaser) background.
     intro → verse (octave bass + arp) → pre-chorus (snare build + riser) → chorus (brass lead + stabs) → break → loops to verse */
  const kanjoChaser = {
    title: 'Kanjo Chaser',
    artist: 'ReiKage · Eurobeat (live synth)',
    bpm: 156,
    plan: [['intro', 4], ['verse', 8], ['pre', 4], ['chorus', 16], ['break', 4]],
    loopFrom: 1,
    setup(bus) {
      const duck = ctx.createGain(); duck.connect(bus);
      const drums = ctx.createGain();
      const dfilt = ctx.createBiquadFilter(); dfilt.type = 'lowpass'; dfilt.frequency.value = 900;
      drums.connect(dfilt); dfilt.connect(bus);
      return { duck, drums, dfilt };
    },
    section(bar) { return sectionOf(this.plan, this.loopFrom, bar); },
    step(s, t, st, bus, S) {
      const CH = [[59, 62, 66], [55, 59, 62], [57, 61, 64], [54, 57, 61]];
      const ROOT = [35, 31, 33, 30];
      const HOOK = [
        [[0, 78, 2], [2, 78, 2], [4, 76, 2], [6, 74, 2], [8, 76, 2], [10, 78, 2], [12, 81, 2], [14, 78, 2]],
        [[0, 79, 2], [2, 79, 2], [4, 78, 2], [6, 76, 2], [8, 74, 2], [10, 76, 2], [12, 79, 2], [14, 78, 2]],
        [[0, 76, 2], [2, 76, 2], [4, 78, 2], [6, 81, 2], [8, 83, 2], [10, 81, 2], [12, 78, 2], [14, 76, 2]],
        [[0, 78, 6], [6, 73, 2], [8, 76, 4], [12, 73, 4]]
      ];
      const bar = Math.floor(s / 16), pos = s % 16;
      const sec = this.section(bar);
      const ci = sec.i % 4;
      const barDur = st * 16;
      const chord = CH[ci];
      const arp = [chord[0] + 12, chord[1] + 12, chord[2] + 12, chord[1] + 24];
      const hookNote = HOOK[ci].find((n) => n[0] === pos);

      // octave bass: low on the beat, high on the offbeat (8ths)
      const octBass = (gain) => { if (pos % 2 === 0) I.bass(S.duck, t, ROOT[ci] + 12 + (pos % 4 === 2 ? 12 : 0), st * 1.7, gain); };
      const drums = (full) => {
        if (pos % 4 === 0) { I.kick(S.drums, t, 0.95, 150, 46, 0.32); pump(S.duck, t, 0.4, st * 2.5); }
        if (pos === 4 || pos === 12) { I.snare(S.drums, t, 0.38, 220); if (full) I.clap(S.drums, t, 0.3); }
        if (pos % 4 === 2) I.hat(S.drums, t, 0.11, true);
        else if (full) I.hat(S.drums, t, 0.045);
      };

      if (sec.type === 'intro') {
        if (pos === 0) S.dfilt.frequency.setTargetAtTime(900 + sec.i * 500, t, 0.05);
        I.pluck(bus, t, arp[pos % 4], 0.04, 'sawtooth');
        if (sec.i >= 2) drums(false);
        if (sec.i === 3 && pos >= 8 && pos % 2 === 0) I.snare(S.drums, t, 0.2 + (pos - 8) * 0.03);
        return;
      }

      if (sec.type === 'verse') {
        if (sec.i === 0 && pos === 0) { S.dfilt.frequency.setValueAtTime(20000, t); I.crash(bus, t, 0.18); }
        drums(true);
        octBass(0.2);
        I.pluck(bus, t, arp[pos % 4], 0.035, 'square');
        if (pos === 0) I.pad(S.duck, t, chord, barDur, 0.035, 1400);
        return;
      }

      if (sec.type === 'pre') {
        const prog = (sec.i * 16 + pos) / (sec.len * 16);
        if (sec.i === 0 && pos === 0) I.riser(bus, t, barDur * sec.len - st * 2, 0.13);
        if (pos % 4 === 0) { I.kick(S.drums, t, 0.9, 150, 46, 0.3); pump(S.duck, t, 0.45, st * 2.5); }
        const every = sec.i < 2 ? 4 : sec.i === 2 ? 2 : 1;
        if (pos % every === 0 && !(sec.i === 3 && pos >= 14)) I.snare(S.drums, t, 0.2 + prog * 0.3, 210 + prog * 140);
        octBass(0.18);
        if (pos === 0) I.supersaw(S.duck, t, chord.map((m) => m + 12), barDur, 0.018 + prog * 0.025, 1200 + prog * 3500);
        return;
      }

      if (sec.type === 'chorus') {
        if (sec.i === 0 && pos === 0) { I.crash(bus, t, 0.24); I.subDrop(bus, t, 0.35); }
        if (sec.i === 8 && pos === 0) I.crash(bus, t, 0.16);
        drums(true);
        octBass(0.22);
        // brass stab on the downbeat, offbeat chord pushes
        if (pos === 0) I.supersaw(S.duck, t, chord.map((m) => m + 12), st * 3, 0.045, 6500, 4);
        if (pos === 6 || pos === 10) I.supersaw(S.duck, t, chord.map((m) => m + 12), st * 1.2, 0.03, 5000, 3);
        if (hookNote) {
          I.lead(bus, t, hookNote[1], st * hookNote[2] * 0.9, 0.065);
          I.pluck(bus, t, hookNote[1] + 12, 0.03, 'square');
        }
        I.pluck(bus, t, arp[(pos + 2) % 4] - 12, 0.02, 'sawtooth');
        return;
      }

      // break: pad + arp, kick only on the last bar
      if (pos === 0) { S.dfilt.frequency.setTargetAtTime(1200, t, 0.05); I.pad(S.duck, t, chord, barDur, 0.05, 1600); }
      I.pluck(bus, t, arp[pos % 4], 0.035, 'sawtooth');
      if (sec.i === sec.len - 1) { if (pos % 4 === 0) I.kick(S.drums, t, 0.7); if (pos >= 8 && pos % 2 === 0) I.snare(S.drums, t, 0.25); }
    }
  };

  /* "Tunnel Run" — hard drift phonk, 144 BPM, D minor cowbell riff + distorted 808 */
  const tunnelRun = {
    title: 'Tunnel Run',
    artist: 'ReiKage · drift phonk (live synth)',
    bpm: 144,
    setup(bus) { const duck = ctx.createGain(); duck.connect(bus); return { duck }; },
    step(s, t, st, bus, S) {
      const RIFF = [
        { 0: 74, 3: 74, 6: 77, 8: 76, 10: 74, 12: 72, 14: 74 },
        { 0: 81, 3: 79, 6: 77, 8: 76, 10: 77, 12: 76, 14: 72 },
        { 0: 74, 3: 74, 6: 77, 8: 76, 10: 74, 12: 72, 14: 69 },
        { 0: 70, 3: 70, 6: 74, 8: 72, 10: 70, 12: 69, 14: 72 }
      ];
      const ROOT = [38, 38, 34, 33];
      const PAD = [[62, 65, 69], [62, 65, 69], [58, 62, 65], [57, 61, 64]];
      const bar = Math.floor(s / 16), pos = s % 16, ri = bar % 4;
      const intro = bar < 4, build = bar >= 2 && bar < 4;
      const drop = bar % 16 === 15 && pos >= 8;

      const m = RIFF[ri][pos];
      if (m) I.cowbell(bus, t, m, 0.2);
      if (pos === 0) I.pad(S.duck, t, PAD[ri], st * 16, 0.035, 900);
      if (build) {
        const every = bar === 2 ? 4 : 2;
        if (pos % every === 0 || (bar === 3 && pos >= 8)) I.snare(bus, t, 0.15 + (bar - 2) * 0.15 + pos * 0.01);
        if (bar === 2 && pos === 0) I.riser(bus, t, st * 32 - st, 0.12);
      }
      if (intro || drop) return;
      if (bar === 4 && pos === 0) { I.crash(bus, t, 0.2); I.subDrop(bus, t, 0.5); }

      if (pos === 0 || pos === 10 || (pos === 7 && bar % 2 === 1)) {
        I.kick(bus, t, 0.95, 130, 40, 0.3);
        pump(S.duck, t, 0.3, st * 3);
        I.b808(t, ROOT[ri], st * (pos === 0 ? 7 : 5), 0.5, pos === 10 && bar % 2 ? ROOT[ri] + 5 : 0, true);
      }
      if (pos === 8) { I.clap(bus, t, 0.55); I.snare(bus, t, 0.2); }
      if (bar % 4 === 3 && pos >= 12) {
        for (let k = 0; k < 3; k++) I.hat(bus, t + k * st / 3, 0.07 + k * 0.02);
      } else if (pos % 2 === 0) I.hat(bus, t, pos % 4 === 2 ? 0.12 : 0.06);
      if (bar % 8 >= 4 && m) I.pluck(bus, t, m - 12, 0.03, 'sawtooth');
    }
  };

  /* "Neon Drift" — chill synthwave, 96 BPM, Am F C G */
  const neonDrift = {
    title: 'Neon Drift',
    artist: 'ReiKage · synthwave (live synth)',
    bpm: 96,
    setup(bus) { const duck = ctx.createGain(); duck.connect(bus); return { duck }; },
    step(s, t, st, bus, S) {
      const CH = [[57, 60, 64], [57, 60, 65], [55, 60, 64], [55, 59, 62]];
      const ROOT = [33, 29, 36, 31];
      const LEAD = [
        [[0, 76, 4], [4, 74, 2], [6, 72, 2], [8, 74, 6], [14, 72, 2]],
        [[0, 72, 4], [4, 69, 4], [8, 72, 2], [10, 74, 2], [12, 76, 4]],
        [[0, 79, 6], [6, 76, 2], [8, 74, 4], [12, 72, 4]],
        [[0, 74, 8], [8, 71, 4], [12, 69, 2], [14, 71, 2]]
      ];
      const bar = Math.floor(s / 16), pos = s % 16, ci = bar % 4;
      const intro = bar < 4;
      const cyc = intro ? -1 : (bar - 4) % 16;
      if (pos === 0) I.pad(S.duck, t, CH[ci], st * 16, 0.06, intro ? 700 + bar * 150 : 1200);
      const tones = [CH[ci][0] + 12, CH[ci][1] + 12, CH[ci][2] + 12, CH[ci][0] + 24];
      if (!intro || bar >= 2) I.pluck(bus, t, tones[[0, 1, 2, 3, 2, 1][s % 6] % 4], intro ? 0.035 : 0.045);
      if (intro || cyc >= 14) return;
      if (pos % 4 === 0) { I.kick(bus, t, 0.9); pump(S.duck, t, 0.3, st * 3); }
      if (pos === 4 || pos === 12) I.snare(bus, t, 0.4);
      if (pos % 4 === 2) I.hat(bus, t, 0.1, pos === 14 && bar % 2 === 1);
      else if (pos % 2 === 1) I.hat(bus, t, 0.04);
      if (pos % 2 === 0) I.b808(t, ROOT[ci] + 12 + (pos % 4 === 2 ? 12 : 0), st * 1.8, 0.22);
      if (cyc >= 6) LEAD[ci].forEach(([p, mm, l]) => { if (p === pos) I.lead(bus, t, mm, st * l); });
    }
  };

  // --------------------------------------------------------------- sessions
  function startGenerated(song) {
    const bus = ctx.createGain();
    bus.gain.setValueAtTime(0.0001, ctx.currentTime);
    bus.gain.exponentialRampToValueAtTime(1, ctx.currentTime + 0.5);
    bus.connect(master);
    setDelayTime(song.bpm);
    const state = song.setup(bus);
    const st = 60 / song.bpm / 4;
    let next = ctx.currentTime + 0.08, step = 0;
    const tick = () => {
      const ahead = document.hidden ? 1.5 : 0.15; // background tabs throttle timers to ~1s
      while (next < ctx.currentTime + ahead) {
        try { song.step(step, next, st, bus, state); } catch (e) { console.error(e); }
        next += st; step++;
      }
    };
    tick();
    const timer = setInterval(tick, 25);
    return {
      stop() {
        clearInterval(timer);
        beats.length = 0;
        const now = ctx.currentTime;
        bus.gain.cancelScheduledValues(now);
        bus.gain.setValueAtTime(Math.max(bus.gain.value, 0.0001), now);
        bus.gain.exponentialRampToValueAtTime(0.0001, now + 0.3);
        setTimeout(() => bus.disconnect(), 3000);
      }
    };
  }

  function ensureAudioEl() {
    if (audioEl) return;
    audioEl = new Audio();
    audioEl.preload = 'auto';
    audioEl.addEventListener('ended', () => next());
    ctx.createMediaElementSource(audioEl).connect(master);
  }

  function loadTrack(i) {
    if (current) { current.stop(); current = null; }
    if (audioEl) audioEl.pause();
    const tr = playlist[i];
    if (!tr) return;
    if (tr.song) current = startGenerated(tr.song);
    else { ensureAudioEl(); audioEl.src = tr.src; audioEl.play().catch(() => {}); }
    setMediaSession(tr);
    emit();
  }

  // -------------------------------------------------------------- controls
  function play() {
    initAudio();
    if (ctx.state === 'suspended') ctx.resume();
    if (!loaded) { loaded = true; loadTrack(index); }
    else if (audioEl && playlist[index] && !playlist[index].song) audioEl.play().catch(() => {});
    playing = true;
    store.set('music', 'on');
    emit();
  }

  function pause() {
    if (!ctx) return;
    if (audioEl) audioEl.pause();
    ctx.suspend();
    playing = false;
    store.set('music', 'off');
    emit();
  }

  function next() {
    initAudio();
    index = (index + 1) % playlist.length;
    if (ctx.state === 'suspended') ctx.resume();
    playing = true; loaded = true;
    store.set('music', 'on');
    loadTrack(index);
  }

  function setVolume(v) {
    volume = v;
    store.set('volume', String(v));
    if (master) master.gain.setTargetAtTime(v, ctx.currentTime, 0.05);
  }

  function setMediaSession(tr) {
    if (!('mediaSession' in navigator)) return;
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: tr.title, artist: tr.artist || 'taunahn.id.vn',
        artwork: [{ src: 'img/avata.jpg', sizes: '256x256', type: 'image/jpeg' }]
      });
      navigator.mediaSession.setActionHandler('play', play);
      navigator.mediaSession.setActionHandler('pause', pause);
      navigator.mediaSession.setActionHandler('nexttrack', next);
    } catch (e) {}
  }

  function emit() { listeners.forEach((fn) => fn()); }

  // ------------------------------------------------------- beat → visuals
  let beatLevel = 0, lastFrame = 0, beatRaf = 0, freq = null;
  function beatLoop(now) {
    beatRaf = 0;
    const dt = lastFrame ? Math.min(0.1, (now - lastFrame) / 1000) : 0.016;
    lastFrame = now;
    let hit = 0;
    if (ctx) {
      const tNow = ctx.currentTime;
      while (beats.length && beats[0] <= tNow) { beats.shift(); hit = 1; }
      if (!playlist[index] || !playlist[index].song) {
        // file tracks: estimate the kick from low-frequency energy
        freq = freq || new Uint8Array(analyser.frequencyBinCount);
        analyser.getByteFrequencyData(freq);
        const low = (freq[1] + freq[2] + freq[3]) / 765;
        if (low > 0.82 && beatLevel < 0.35) hit = low;
      }
    }
    beatLevel = hit ? Math.max(beatLevel, hit) : beatLevel * Math.exp(-dt * 7);
    if (beatLevel < 0.004) beatLevel = 0;
    const v = beatLevel.toFixed(3);
    for (const el of beatTargets) el.style.setProperty('--beat', v);
    if ((playing && !document.hidden) || beatLevel > 0) beatRaf = requestAnimationFrame(beatLoop);
    else lastFrame = 0;
  }
  let beatTargets = [];
  const startBeatLoop = () => { if (!beatRaf) beatRaf = requestAnimationFrame(beatLoop); };

  // -------------------------------------------------------------------- UI
  function bindUI() {
    const player = document.getElementById('player');
    const playBtn = document.getElementById('playBtn');
    const nextBtn = document.getElementById('nextBtn');
    const vol = document.getElementById('volume');
    const title = document.getElementById('trackTitle');
    const viz = document.getElementById('viz');
    beatTargets = Array.from(document.querySelectorAll('[data-beat]'));
    if (!player) return;

    vol.value = volume;
    vol.addEventListener('input', () => setVolume(parseFloat(vol.value)));
    playBtn.addEventListener('click', () => (playing ? pause() : play()));
    nextBtn.addEventListener('click', next);

    const vctx = viz.getContext('2d');
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const sizeViz = () => { viz.width = viz.clientWidth * dpr; viz.height = viz.clientHeight * dpr; };
    sizeViz();
    let raf = 0, data = null;

    function draw() {
      raf = 0;
      const w = viz.width, h = viz.height;
      vctx.clearRect(0, 0, w, h);
      const bars = 28, gap = 2 * dpr, bw = (w - gap * (bars - 1)) / bars;
      if (analyser && playing) {
        data = data || new Uint8Array(analyser.frequencyBinCount);
        analyser.getByteFrequencyData(data);
      }
      const grad = vctx.createLinearGradient(0, h, 0, 0);
      grad.addColorStop(0, '#3b82f6'); grad.addColorStop(1, '#22d3ee');
      vctx.fillStyle = grad;
      for (let i = 0; i < bars; i++) {
        const v = data && playing ? data[Math.floor(i * 1.6) + 1] / 255 : 0;
        const bh = Math.max(2 * dpr, v * h);
        vctx.fillRect(i * (bw + gap), h - bh, bw, bh);
      }
      if (playing && !document.hidden) raf = requestAnimationFrame(draw);
    }

    function render() {
      const tr = playlist[index];
      title.textContent = tr ? '♪ ' + tr.title : '—';
      player.classList.toggle('playing', playing);
      playBtn.innerHTML = playing ? '<i class="fa-solid fa-pause"></i>' : '<i class="fa-solid fa-play"></i>';
      if (playing && !raf) raf = requestAnimationFrame(draw);
      if (playing) startBeatLoop();
      if (!playing) draw();
    }
    listeners.push(render);
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && playing) { if (!raf) raf = requestAnimationFrame(draw); startBeatLoop(); }
    });
    render();
  }

  async function loadPlaylist() {
    const builtIn = [shibuyaDrift, kanjoChaser, tunnelRun, neonDrift].map((song) => ({ title: song.title, artist: song.artist, song }));
    playlist = builtIn;
    try {
      const r = await fetch('/api/music');
      if (r.ok) {
        const files = await r.json();
        if (Array.isArray(files) && files.length) playlist = files.concat(builtIn);
      }
    } catch (e) { /* static hosting without the API: built-in tracks only */ }
    emit();
  }

  // each background has its own theme song
  const THEME_SONG = { dark: shibuyaDrift, light: kanjoChaser };
  const themeIndex = (theme) => playlist.findIndex((p) => p.song === THEME_SONG[theme]);
  const hasFiles = () => playlist.some((p) => !p.song);

  window.Music = {
    // called from the "enter" click (a user gesture, so audio is allowed)
    start(theme) {
      if (!AC) return;
      document.getElementById('player')?.classList.add('show');
      if (!loaded && !hasFiles() && themeIndex(theme) >= 0) index = themeIndex(theme);
      if (store.get('music') !== 'off') play(); else emit();
    },
    // theme toggled: switch to that background's song (crossfade) unless the visitor is on their own files
    setTheme(theme) {
      const i = themeIndex(theme);
      if (i < 0 || hasFiles() || i === index) return;
      const onThemeSong = playlist[index] && Object.values(THEME_SONG).includes(playlist[index].song);
      if (!onThemeSong) return; // they picked another track by hand: leave it
      index = i;
      if (loaded && playing) loadTrack(index); else { loaded = false; emit(); }
    },
    play, pause, next, setVolume,
    get playing() { return playing; },
    get title() { return playlist[index] ? playlist[index].title : ''; },
    get tracks() { return playlist.map((t) => t.title); },
    get beat() { return beatLevel; }
  };

  document.addEventListener('DOMContentLoaded', () => {
    if (!AC) { document.getElementById('player')?.remove(); return; }
    bindUI();
    loadPlaylist();
  });
})();
