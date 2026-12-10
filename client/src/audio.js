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
 */
export function gateAndEncode(chunks, inRate, zeroAt, windows, { pad = 0.25, outRate = 16000 } = {}) {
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
