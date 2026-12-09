// Synthesizes the clip's music + sound effects track (no voices) once, with an
// OfflineAudioContext. The result is an AudioBuffer that can be started at any
// clip offset, which keeps recording and premiere playback sample-accurate.

const SR = 44100;

const NOTE = (n) => 440 * Math.pow(2, (n - 69) / 12); // MIDI -> Hz

function noiseBuffer(ctx, seconds) {
  const buf = ctx.createBuffer(1, Math.ceil(seconds * ctx.sampleRate), ctx.sampleRate);
  const d = buf.getChannelData(0);
  let seed = 1234567;
  for (let i = 0; i < d.length; i++) {
    seed = (seed * 16807) % 2147483647; // deterministic noise
    d[i] = (seed / 2147483647) * 2 - 1;
  }
  return buf;
}

function tone(ctx, out, { t, dur, freq, type = 'sine', gain = 0.2, attack = 0.01, release = 0.1, slideTo, filter }) {
  const osc = ctx.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(gain, t + attack);
  g.gain.setValueAtTime(gain, t + Math.max(attack, dur - release));
  g.gain.linearRampToValueAtTime(0, t + dur);
  let node = osc;
  if (filter) {
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = filter;
    osc.connect(f);
    node = f;
  }
  node.connect(g).connect(out);
  osc.start(t);
  osc.stop(t + dur + 0.05);
}

function noiseHit(ctx, out, noise, { t, dur, gain = 0.2, type = 'highpass', freq = 6000, sweepTo }) {
  const src = ctx.createBufferSource();
  src.buffer = noise;
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.frequency.setValueAtTime(freq, t);
  if (sweepTo) f.frequency.exponentialRampToValueAtTime(sweepTo, t + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g).connect(out);
  src.start(t, (t * 7.31) % 1);
  src.stop(t + dur + 0.05);
}

export async function renderSoundtrack(duration) {
  const ctx = new OfflineAudioContext(1, Math.ceil(duration * SR), SR);
  const master = ctx.createGain();
  master.gain.value = 0.55;
  const comp = ctx.createDynamicsCompressor();
  master.connect(comp).connect(ctx.destination);
  const music = ctx.createGain();
  music.gain.value = 0.5;
  music.connect(master);
  const noise = noiseBuffer(ctx, 2);

  // --- "sneaky late-night" walking bass, pad and hats --------------------
  const beat = 0.6; // 100 bpm
  const bassLine = [45, 48, 52, 55, 57, 55, 52, 50, 50, 53, 57, 60, 62, 60, 57, 53]; // Am .. Dm
  const chords = [[57, 60, 64, 67], [50, 57, 60, 65]]; // Am7, Dm7
  const musicEnd = duration - 3.4;
  for (let i = 0, t = 1.2; t < musicEnd; i++, t += beat) {
    tone(ctx, music, { t, dur: beat * 0.9, freq: NOTE(bassLine[i % 16] - 12), type: 'triangle', gain: 0.5, attack: 0.005, release: 0.3, filter: 900 });
    // swung off-beat hats
    noiseHit(ctx, music, noise, { t: t + beat * 0.62, dur: 0.05, gain: 0.08, freq: 7000 });
    if (i % 4 === 0) noiseHit(ctx, music, noise, { t, dur: 0.12, gain: 0.12, type: 'lowpass', freq: 180 }); // soft kick
    if (i % 8 === 0) {
      const chord = chords[(i / 8) % 2];
      for (const n of chord) tone(ctx, music, { t, dur: beat * 8, freq: NOTE(n), type: 'sine', gain: 0.045, attack: 0.6, release: 1.2 });
    }
    // little vibraphone motif every 4 bars
    if (i % 16 === 12) {
      [76, 79, 81, 79].forEach((n, k) => tone(ctx, music, { t: t + k * beat / 2, dur: 0.5, freq: NOTE(n), gain: 0.06, release: 0.4 }));
    }
  }

  // --- title sting ---------------------------------------------------------
  [57, 61, 64, 69].forEach((n, k) => tone(ctx, master, { t: 0.15 + k * 0.08, dur: 1.3, freq: NOTE(n), type: 'square', gain: 0.05, release: 0.8, filter: 2500 }));

  // --- SFX -----------------------------------------------------------------
  // 13.0 cabinet bursts open
  noiseHit(ctx, master, noise, { t: 13.0, dur: 0.6, gain: 0.5, type: 'lowpass', freq: 3000, sweepTo: 200 });
  [13.0, 13.12, 13.3].forEach((t) => tone(ctx, master, { t, dur: 0.18, freq: 120, slideTo: 50, gain: 0.5 }));
  // 24.9 bagel snatch "boing"
  tone(ctx, master, { t: 24.9, dur: 0.45, freq: 180, slideTo: 720, type: 'sine', gain: 0.25 });
  // 31.0 dramatic gasp sting
  [60, 63, 66].forEach((n) => tone(ctx, master, { t: 31.0, dur: 0.9, freq: NOTE(n), type: 'sawtooth', gain: 0.03, filter: 1800, release: 0.5 }));
  // 33.8 fridge door opens: whoosh + glow ding
  noiseHit(ctx, master, noise, { t: 33.8, dur: 0.8, gain: 0.2, type: 'bandpass', freq: 400, sweepTo: 2400 });
  tone(ctx, master, { t: 34.3, dur: 1.4, freq: NOTE(84), gain: 0.07, release: 1.2 });
  // 39.5 "ta-da" ending
  [69, 73, 76, 81].forEach((n) => tone(ctx, master, { t: 39.5, dur: 2.2, freq: NOTE(n), type: 'triangle', gain: 0.1, release: 1.5 }));
  [45, 57].forEach((n) => tone(ctx, master, { t: 39.5, dur: 2.2, freq: NOTE(n), type: 'triangle', gain: 0.25, release: 1.5 }));

  return ctx.startRendering();
}
