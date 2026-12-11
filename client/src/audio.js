// Audio engine: one AudioContext for everything (voice chat, recording,
// premiere playback) so all timing shares a single clock.
import * as THREE from 'three';

const WORKLET = `
class Capture extends AudioWorkletProcessor {
  constructor() { super(); this.on = true; this.port.onmessage = (e) => { if (e.data === 'stop') this.on = false; }; }
  process(inputs) {
    const ch = inputs[0] && inputs[0][0];
    if (ch && this.on) this.port.postMessage({ frame: currentFrame, data: ch.slice(0) });
    return this.on;
  }
}
registerProcessor('dnl-capture', Capture);
`;

export class AudioEngine {
  constructor() {
    this.ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' });
    THREE.AudioContext.setContext(this.ctx);
    this.mic = null;
    this.playing = new Set();
    this.out = this.ctx.createGain();
    this.out.connect(this.ctx.destination);
    this.workletReady = null;
  }

  async resume() {
    if (this.ctx.state !== 'running') await this.ctx.resume();
  }

  /** What you hear lags ctx.currentTime by about this much (seconds). */
  get outputLatency() {
    return (this.ctx.outputLatency || 0) + (this.ctx.baseLatency || 0);
  }

  async requestMic() {
    if (this.mic) return this.mic;
    try {
      this.mic = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
    } catch (e) {
      console.warn('Microphone unavailable', e);
      this.mic = null;
    }
    return this.mic;
  }

  /** Start `buffer` so its sample 0 plays at ctx time `when` (may be in the past). */
  schedule(buffer, when, gain = 1) {
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const g = this.ctx.createGain();
    g.gain.value = gain;
    src.connect(g).connect(this.out);
    const now = this.ctx.currentTime + 0.02;
    if (when >= now) src.start(when);
    else if (now - when < buffer.duration) src.start(now, now - when);
    else return null;
    src.gainNode = g; // lets callers fade this sound in and out while it plays
    this.playing.add(src);
    src.onended = () => this.playing.delete(src);
    return src;
  }

  /** A one-off sound effect (not stopped by stopAll). */
  sfx(buffer, gain = 1) {
    if (!buffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const g = this.ctx.createGain();
    g.gain.value = gain;
    src.connect(g).connect(this.out);
    src.start();
  }

  /** Sound effects, made once from code (no downloads). */
  sound(name) {
    this.sounds ||= {};
    return (this.sounds[name] ||= SOUNDS[name]?.(this.ctx.sampleRate, this.ctx) || null);
  }

  stopAll() {
    for (const s of this.playing) { try { s.stop(); } catch { /* already stopped */ } }
    this.playing.clear();
  }

  decode(arrayBuffer) {
    return this.ctx.decodeAudioData(arrayBuffer);
  }

  /** Sample-accurate microphone capture on the AudioContext clock. */
  async startCapture() {
    if (!this.mic) throw new Error('No microphone');
    if (!this.workletReady) {
      const url = URL.createObjectURL(new Blob([WORKLET], { type: 'application/javascript' }));
      this.workletReady = this.ctx.audioWorklet.addModule(url);
    }
    await this.workletReady;
    const src = this.ctx.createMediaStreamSource(this.mic);
    const node = new AudioWorkletNode(this.ctx, 'dnl-capture', { numberOfInputs: 1, numberOfOutputs: 1, channelCount: 1, channelCountMode: 'explicit' });
    const sink = this.ctx.createGain();
    sink.gain.value = 0; // keeps the node running without hearing yourself
    src.connect(node).connect(sink).connect(this.ctx.destination);
    const chunks = [];
    let firstFrame = null;
    node.port.onmessage = (e) => {
      if (firstFrame === null) firstFrame = e.data.frame;
      chunks.push(e.data.data);
    };
    const sr = this.ctx.sampleRate;
    return {
      level() {
        const c = chunks[chunks.length - 1];
        if (!c) return 0;
        let m = 0;
        for (let i = 0; i < c.length; i++) m = Math.max(m, Math.abs(c[i]));
        return m;
      },
      stop() {
        node.port.postMessage('stop');
        src.disconnect(); node.disconnect(); sink.disconnect();
        return { chunks, sampleRate: sr, startTime: firstFrame === null ? null : firstFrame / sr };
      },
    };
  }
}

/**
 * Keep only the audio inside `windows` (clip-time ranges), trim to them and
 * encode a small 16 kHz mono WAV.
 *  zeroAt: clip time of capture sample 0 (seconds)
 * Returns { blob, offset } where offset is the clip time of the WAV's first sample.
 *
 * The voice is also cleaned up: low rumble (desk bumps, fans) is filtered out,
 * with `speech` (the voice detector's result) the gaps between your words are
 * turned down so mic hiss and room noise don't play over the clip, and the
 * level is evened out so quiet and loud mics sound about the same.
 */
export function gateAndEncode(chunks, inRate, zeroAt, windows, { pad = 0.25, outRate = 16000, speech = null, speechAt = null } = {}) {
  const total = chunks.reduce((n, c) => n + c.length, 0);
  const flat = new Float32Array(total);
  let o = 0;
  for (const c of chunks) { flat.set(c, o); o += c.length; }

  const lo = Math.max(zeroAt, Math.min(...windows.map((w) => w.start)) - pad);
  const hi = Math.min(zeroAt + total / inRate, Math.max(...windows.map((w) => w.end)) + pad);
  const outLen = Math.max(1, Math.floor((hi - lo) * outRate));
  const out = new Float32Array(outLen);
  const fade = 0.05;
  const ratio = inRate / outRate;
  for (let i = 0; i < outLen; i++) {
    const t = lo + i / outRate; // clip time of this output sample
    let gain = 0;
    for (const w of windows) {
      const a = w.start - pad, b = w.end + pad;
      if (t >= a && t <= b) gain = Math.max(gain, Math.min(1, (t - a) / fade, (b - t) / fade));
    }
    if (!gain) continue;
    // box-filter decimation (cheap anti-aliasing)
    const p = (t - zeroAt) * inRate;
    const i0 = Math.floor(p), n = Math.max(1, Math.floor(ratio));
    let s = 0;
    for (let k = 0; k < n; k++) s += flat[i0 + k] || 0;
    out[i] = (s / n) * gain;
  }

  cleanVoice(out, outRate, lo, speech, speechAt);

  const buf = new ArrayBuffer(44 + outLen * 2);
  const v = new DataView(buf);
  const str = (off, s) => { for (let i = 0; i < s.length; i++) v.setUint8(off + i, s.charCodeAt(i)); };
  str(0, 'RIFF'); v.setUint32(4, 36 + outLen * 2, true); str(8, 'WAVE');
  str(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, outRate, true); v.setUint32(28, outRate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
  str(36, 'data'); v.setUint32(40, outLen * 2, true);
  for (let i = 0; i < outLen; i++) v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, out[i])) * 0x7fff, true);
  return { blob: new Blob([buf], { type: 'audio/wav' }), offset: lo };
}

/** Rumble filter, noise gate between words, and level matching (in place). */
export function cleanVoice(out, rate, t0 = 0, speech = null, speechAt = null) {
  // 1. high-pass at ~90 Hz
  const rc = 1 / (2 * Math.PI * 90), a = rc / (rc + 1 / rate);
  let px = 0, py = 0;
  for (let i = 0; i < out.length; i++) { const x = out[i]; py = a * (py + x - px); px = x; out[i] = py; }
  // 2. turn non-speech down by ~14 dB, with smooth fades so words aren't clipped
  const gains = new Float32Array(out.length).fill(1);
  if (speech && speechAt) {
    let g = 1;
    const attack = 1 - Math.exp(-1 / (0.005 * rate)), release = 1 - Math.exp(-1 / (0.12 * rate));
    for (let i = 0; i < out.length; i++) {
      const target = speechAt(speech, t0 + i / rate, 0.08) > 0.35 ? 1 : 0.2;
      g += (target - g) * (target > g ? attack : release);
      gains[i] = g;
      out[i] *= g;
    }
  }
  // 3. level: bring the voice to about -20 dBFS RMS (between x0.5 and x6), soft-limit peaks
  let sum = 0, n = 0;
  for (let i = 0; i < out.length; i++) if (gains[i] > 0.6 && out[i] !== 0) { sum += out[i] * out[i]; n++; }
  const rms = n ? Math.sqrt(sum / n) : 0;
  const gain = rms > 1e-4 ? Math.min(6, Math.max(0.5, 0.1 / rms)) : 1;
  for (let i = 0; i < out.length; i++) {
    const x = out[i] * gain;
    out[i] = Math.abs(x) < 0.8 ? x : Math.sign(x) * (0.8 + 0.2 * Math.tanh((Math.abs(x) - 0.8) / 0.2));
  }
  return out;
}

// ---- sound effects ------------------------------------------------------------
function makeBuffer(ctx, rate, seconds, fn) {
  const n = Math.floor(rate * seconds);
  const buf = ctx.createBuffer(1, n, rate);
  const d = buf.getChannelData(0);
  fn(d, rate, n);
  let peak = 0;
  for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(d[i]));
  if (peak > 0) for (let i = 0; i < n; i++) d[i] *= 0.9 / peak;
  return buf;
}

/**
 * A big theatre breaker: a sharp click, a heavy "ka-CHUNK", a little
 * mechanical bounce, then the hum of the lights dying away (or, for `on`,
 * starting up).
 */
function breaker(on) {
  return (rate, ctx) => makeBuffer(ctx, rate, 1.5, (d, r, n) => {
    let lp = 0, hp = 0, prev = 0, phase = 0;
    for (let i = 0; i < n; i++) {
      const t = i / r;
      const noise = Math.random() * 2 - 1;
      // sharp contact click (high-passed noise)
      hp = 0.6 * (hp + noise - prev); prev = noise;
      let v = hp * Math.exp(-t / 0.0025) * 1.2;
      const t2 = t - 0.05; // the bounce
      if (t2 > 0) v += hp * Math.exp(-t2 / 0.002) * 0.5;
      // the heavy thunk: low sines with a pitch drop + muffled noise
      lp += (noise - lp) * 0.08;
      v += Math.sin(2 * Math.PI * (95 - 40 * Math.min(1, t / 0.1)) * t) * Math.exp(-t / 0.085) * 0.9;
      v += Math.sin(2 * Math.PI * 190 * t) * Math.exp(-t / 0.04) * 0.35;
      v += lp * Math.exp(-t / 0.035) * 2.2;
      if (t2 > 0) v += Math.sin(2 * Math.PI * 120 * t2) * Math.exp(-t2 / 0.04) * 0.3;
      // electrical hum gliding down as the lights die (or up as they come on)
      const k = Math.min(1, t / 1.3);
      const f = on ? 50 + 70 * Math.sqrt(k) : 120 - 75 * k;
      phase += 2 * Math.PI * f / r;
      const hum = on ? Math.min(1, t / 0.15) * Math.exp(-t / 0.7) : Math.exp(-t / 0.45);
      v += (Math.sin(phase) + 0.4 * Math.sin(phase * 2) + 0.15 * Math.sin(phase * 3)) * hum * 0.16;
      d[i] = v;
    }
  });
}

/** A mouthful of popcorn: a few quick crunchy grains of noise. */
function crunch(rate, ctx) {
  return makeBuffer(ctx, rate, 0.45, (d, r, n) => {
    const grains = [];
    for (let t = 0.01; t < 0.36; t += 0.03 + Math.random() * 0.05) grains.push([t, 0.004 + Math.random() * 0.012, 0.4 + Math.random() * 0.6]);
    let prev = 0, bp = 0;
    for (let i = 0; i < n; i++) {
      const t = i / r;
      const noise = Math.random() * 2 - 1;
      const hpv = noise - prev; prev = noise;
      bp += (hpv - bp) * 0.35;
      let env = 0;
      for (const [s, len, a] of grains) if (t >= s) env += a * Math.exp(-(t - s) / len);
      d[i] = bp * env * Math.exp(-t / 0.25);
    }
  });
}

/** A springy "boing" for a jump: a quick upward pitch sweep with a wobble. */
function boing(rate, ctx) {
  return makeBuffer(ctx, rate, 0.32, (d, r, n) => {
    let ph = 0;
    for (let i = 0; i < n; i++) {
      const t = i / r;
      const f = 180 + 520 * (1 - Math.exp(-t / 0.08)) + Math.sin(t * 2 * Math.PI * 26) * 30 * Math.exp(-t / 0.15);
      ph += (2 * Math.PI * f) / r;
      d[i] = (Math.sin(ph) + 0.25 * Math.sin(ph * 2)) * Math.min(1, t / 0.005) * Math.exp(-t / 0.09);
    }
  });
}
/** A soft, squishy landing: a low thud with a wet little wobble. */
function squish(rate, ctx) {
  return makeBuffer(ctx, rate, 0.3, (d, r, n) => {
    let ph = 0, lp = 0;
    for (let i = 0; i < n; i++) {
      const t = i / r;
      const f = 140 - 70 * Math.min(1, t / 0.12) + Math.sin(t * 2 * Math.PI * 18) * 25;
      ph += (2 * Math.PI * f) / r;
      lp += ((Math.random() * 2 - 1) - lp) * 0.05;
      d[i] = (Math.sin(ph) * 0.9 + lp * 2.5 * Math.exp(-t / 0.03)) * Math.exp(-t / 0.08);
    }
  });
}

/** A short winner's fanfare: three bright rising notes and a held chord. */
function fanfare(rate, ctx) {
  const notes = [[0, 0.12, [523]], [0.13, 0.12, [659]], [0.26, 0.12, [784]], [0.4, 0.7, [523, 659, 784, 1047]]];
  return makeBuffer(ctx, rate, 1.2, (d, r, n) => {
    for (let i = 0; i < n; i++) {
      const t = i / r;
      let v = 0;
      for (const [start, len, fs] of notes) {
        const u = t - start;
        if (u < 0 || u > len + 0.25) continue;
        const env = Math.min(1, u / 0.01) * (u < len ? 1 : Math.exp(-(u - len) / 0.08));
        for (const f of fs) v += (Math.sin(2 * Math.PI * f * u) + 0.4 * Math.sin(4 * Math.PI * f * u) + 0.2 * Math.sin(6 * Math.PI * f * u)) * env / fs.length;
      }
      d[i] = v;
    }
  });
}

const SOUNDS = { lightsOff: breaker(false), lightsOn: breaker(true), crunch, boing, squish, fanfare };
