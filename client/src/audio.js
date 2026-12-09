// Audio engine: one AudioContext for everything (voice chat, soundtrack,
// recording, premiere playback) so all timing shares a single clock.
import * as THREE from 'three';
import { renderSoundtrack } from './soundtrack.js';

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
    this.mic = null; // MediaStream
    this.soundtracks = new Map(); // clipId -> Promise<AudioBuffer>
    this.playing = new Set(); // scheduled source nodes
    this.out = this.ctx.createGain();
    this.out.connect(this.ctx.destination);
    this.workletReady = null;
  }

  async resume() {
    if (this.ctx.state !== 'running') await this.ctx.resume();
  }

  /** Output latency estimate in seconds (what you hear lags ctx.currentTime). */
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

  soundtrack(clip) {
    if (!this.soundtracks.has(clip.id)) this.soundtracks.set(clip.id, renderSoundtrack(clip.duration));
    return this.soundtracks.get(clip.id);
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
    this.playing.add(src);
    src.onended = () => this.playing.delete(src);
    return src;
  }

  stopAll() {
    for (const s of this.playing) { try { s.stop(); } catch { /* already stopped */ } }
    this.playing.clear();
  }

  async decode(arrayBuffer) {
    return this.ctx.decodeAudioData(arrayBuffer);
  }

  // ---- sample-accurate microphone capture ---------------------------------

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
    sink.gain.value = 0; // keep the node pulled by the graph without hearing yourself
    src.connect(node).connect(sink).connect(this.ctx.destination);
    const chunks = [];
    let firstFrame = null;
    node.port.onmessage = (e) => {
      if (firstFrame === null) firstFrame = e.data.frame;
      chunks.push(e.data.data);
    };
    const sr = this.ctx.sampleRate;
    return {
      /** ctx time (s) of the first captured sample */
      get startTime() { return firstFrame === null ? null : firstFrame / sr; },
      get seconds() { return chunks.length * 128 / sr; },
      level() {
        const c = chunks[chunks.length - 1];
        if (!c) return 0;
        let m = 0;
        for (let i = 0; i < c.length; i++) m = Math.max(m, Math.abs(c[i]));
        return m;
      },
      stop: () => {
        node.port.postMessage('stop');
        src.disconnect(); node.disconnect(); sink.disconnect();
        return { chunks, sampleRate: sr, startTime: firstFrame === null ? null : firstFrame / sr };
      },
    };
  }
}

/** Float32 chunks -> 16-bit mono WAV, resampled to `outRate` to keep uploads small. */
export function encodeWav(chunks, inRate, outRate = 24000) {
  const total = chunks.reduce((n, c) => n + c.length, 0);
  const ratio = inRate / outRate;
  const outLen = Math.floor(total / ratio);
  const flat = new Float32Array(total);
  let o = 0;
  for (const c of chunks) { flat.set(c, o); o += c.length; }
  const buf = new ArrayBuffer(44 + outLen * 2);
  const v = new DataView(buf);
  const str = (off, s) => { for (let i = 0; i < s.length; i++) v.setUint8(off + i, s.charCodeAt(i)); };
  str(0, 'RIFF'); v.setUint32(4, 36 + outLen * 2, true); str(8, 'WAVE');
  str(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, outRate, true); v.setUint32(28, outRate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
  str(36, 'data'); v.setUint32(40, outLen * 2, true);
  for (let i = 0; i < outLen; i++) {
    // linear interpolation resample
    const p = i * ratio, i0 = Math.floor(p), k = p - i0;
    const s = flat[i0] * (1 - k) + (flat[i0 + 1] ?? flat[i0]) * k;
    v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, s)) * 0x7fff, true);
  }
  return new Blob([buf], { type: 'audio/wav' });
}
