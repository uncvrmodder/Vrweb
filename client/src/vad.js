// Voice detection with Silero VAD (open source, MIT: github.com/snakers4/silero-vad),
// a small neural network that tells speech apart from noise, music, breathing
// and mic hiss far better than "is it loud?". It runs right in the browser on
// onnxruntime-web (WebAssembly), only after a take is recorded, and loads the
// first time it's needed. If it can't load, scoring falls back to loudness.
const BASE = '/vad/';
const RATE = 16000;
const FRAME = 512; // samples per step: 32 ms at 16 kHz
const CONTEXT = 64; // samples of the previous frame the model also looks at
export const VAD_STEP = FRAME / RATE;

let loading = null;
function load() {
  return (loading ||= (async () => {
    const ort = await import('onnxruntime-web/wasm');
    ort.env.wasm.wasmPaths = BASE;
    ort.env.wasm.numThreads = 1; // no cross-origin isolation needed
    ort.env.logLevel = 'error';
    const session = await ort.InferenceSession.create(`${BASE}silero_vad.onnx`, { executionProviders: ['wasm'] });
    return { ort, session };
  })().catch((e) => { console.warn('Voice detection unavailable, using loudness instead', e); loading = null; return null; }));
}

/** Start loading the model early (e.g. when recording starts). */
export function preloadVad() { load(); }

/** Resample mono samples (clip times [from, to), capture sample 0 at zeroAt) to 16 kHz. */
function to16k(samples, rate, zeroAt, from, to) {
  const n = Math.max(0, Math.floor((to - from) * RATE));
  const out = new Float32Array(n);
  const ratio = rate / RATE, box = Math.max(1, Math.floor(ratio));
  for (let i = 0; i < n; i++) {
    const p = Math.floor((from + i / RATE - zeroAt) * rate);
    let s = 0;
    for (let k = 0; k < box; k++) s += samples[p + k] || 0;
    out[i] = s / box;
  }
  return out;
}

/**
 * Speech probability (0..1) every 32 ms over clip times [from, to).
 * Returns { start, step, probs } or null if the model isn't available.
 */
export async function detectSpeech(samples, rate, zeroAt, from, to) {
  const vad = await load();
  if (!vad) return null;
  const { ort, session } = vad;
  try {
    const audio = to16k(samples, rate, zeroAt, from, to);
    const frames = Math.floor(audio.length / FRAME);
    const probs = new Float32Array(frames);
    let state = new ort.Tensor('float32', new Float32Array(2 * 128), [2, 1, 128]);
    const sr = new ort.Tensor('int64', BigInt64Array.from([BigInt(RATE)]));
    const input = new Float32Array(CONTEXT + FRAME);
    for (let f = 0; f < frames; f++) {
      input.copyWithin(0, FRAME, FRAME + CONTEXT); // last frame's tail becomes the context
      input.set(audio.subarray(f * FRAME, (f + 1) * FRAME), CONTEXT);
      const out = await session.run({ input: new ort.Tensor('float32', input.slice(), [1, input.length]), state, sr });
      state = out.stateN;
      probs[f] = out.output.data[0];
    }
    return { start: from, step: VAD_STEP, probs };
  } catch (e) {
    console.warn('Voice detection failed, using loudness instead', e);
    return null;
  }
}

/** Highest speech probability within ±half a step of clip time t. */
export function speechAt(speech, t, half = 0.05) {
  if (!speech) return 0;
  const a = Math.floor((t - half - speech.start) / speech.step), b = Math.floor((t + half - speech.start) / speech.step);
  let p = 0;
  for (let i = Math.max(0, a); i <= Math.min(speech.probs.length - 1, b); i++) p = Math.max(p, speech.probs[i]);
  return p;
}
