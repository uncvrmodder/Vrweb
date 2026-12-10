// Rates a take against the original line: did you talk when your character
// talks (timing), and does your loudness follow theirs (delivery)? Only your
// own lines are scored; the rest of the scene is ignored.
import { speechAt } from './vad.js';

export const ENV_STEP = 0.1; // seconds per envelope value in a take

/** Your lines in a part (the yellow bits), each widened by `pad` seconds. */
export function myLines(part, voice, pad = 0) {
  return part.lines.filter((l) => l.v === voice).map((l) => ({ start: l.start - pad, end: l.end + pad }));
}
const inside = (wins, t) => wins.some((w) => t >= w.start && t < w.end);

/**
 * Voice envelope (0..1 per ENV_STEP) of mono samples, starting at clip time `from`.
 * With `keep` (clip-time windows), everything outside them is zeroed: only your
 * own lines are measured, so noise in the other person's lines can't count.
 *
 * The mic's steady background hiss (its noise floor) is measured and taken off
 * first. With `speech` (from the Silero voice detector, see vad.js), sounds
 * that aren't a voice are pushed right down and anything it hears as speech
 * always shows up, even when you talk quietly.
 */
export function takeEnvelope(samples, rate, zeroAt, from, to, keep = null, speech = null) {
  const raw = [];
  const step = Math.round(rate * ENV_STEP);
  for (let t = from; t < to; t += ENV_STEP) {
    const i0 = Math.round((t - zeroAt) * rate);
    let sum = 0, n = 0;
    for (let i = Math.max(0, i0); i < Math.min(samples.length, i0 + step); i++) { sum += samples[i] * samples[i]; n++; }
    raw.push(n ? Math.sqrt(sum / n) : 0);
  }
  // noise floor: how loud the quietest stretches of the whole take are
  const quiet = [...raw].filter((v) => v > 0).sort((a, b) => a - b);
  // (capped at half the typical level, so someone who talks the whole time isn't wiped out)
  const floor = Math.min((quiet[Math.floor(quiet.length * 0.1)] || 0) * 1.3, (quiet[Math.floor(quiet.length * 0.5)] || 0) * 0.5);
  const clean = raw.map((v, i) => (keep && !inside(keep, from + i * ENV_STEP) ? 0 : Math.max(0, v - floor)));
  // normalise to the take's own loud parts so quiet mics aren't punished
  const kept = keep ? clean.filter((_, i) => inside(keep, from + i * ENV_STEP)) : clean;
  const sorted = [...kept].sort((a, b) => a - b);
  const loud = sorted[Math.floor(sorted.length * 0.95)] || 1e-6;
  return clean.map((v, i) => {
    const t = from + i * ENV_STEP;
    let x = Math.min(1, v / Math.max(loud, 0.005));
    // not a voice (music, bumps, beeps, hiss): pushed right down
    if (speech) x *= 0.1 + 0.9 * Math.min(1, Math.max(0, (speechAt(speech, t) - 0.2) / 0.4));
    // the detector heard a voice here: it counts as talking however quiet it was
    if (speech && v > 0 && speechAt(speech, t) > 0.6) x = Math.max(x, 0.3);
    return x;
  });
}

/** Original loudness (0..1) at clip time t, from the precomputed volume track. */
export function originalAt(volume, t) {
  if (!volume) return 0;
  return (volume.values[Math.round(t / volume.step)] || 0) / 100;
}

/**
 * Score 0–100 for one role. ONLY your own lines (the yellow parts) count:
 * anything you do while the other voice talks, or between lines, is ignored.
 *  env: take envelope over [part.start, part.end) at ENV_STEP
 *  timing: are you talking through your lines (and quiet where your character
 *          pauses inside them)?
 *  delivery: does your loudness rise and fall with the original's?
 */
export function scoreTake(env, part, voice, volume) {
  const wins = myLines(part, voice, 0.15);
  if (!wins.length) return 0;
  const threshold = 0.18;
  let hit = 0, miss = 0, extra = 0;
  const yours = [], orig = [];
  env.forEach((v, i) => {
    const t = part.start + i * ENV_STEP;
    if (!inside(wins, t)) return; // not your line: doesn't count at all
    const on = v > threshold;
    const o = originalAt(volume, t);
    // without a volume track, treat the whole line as talking
    const theyTalk = !volume || o > 0.3;
    if (theyTalk) { if (on) hit++; else miss++; } else if (on) extra++;
    yours.push(v);
    orig.push(o);
  });
  const precision = hit / Math.max(1, hit + extra * 0.5);
  const recall = hit / Math.max(1, hit + miss);
  const timing = precision + recall ? (2 * precision * recall) / (precision + recall) : 0;
  const delivery = Math.max(0, correlation(yours, orig));
  return Math.round(10000 * (0.7 * timing + 0.3 * delivery)) / 100; // e.g. 46.19
}

function correlation(a, b) {
  const n = a.length;
  if (n < 3) return 0;
  const ma = a.reduce((s, x) => s + x, 0) / n, mb = b.reduce((s, x) => s + x, 0) / n;
  let num = 0, da = 0, db = 0;
  for (let i = 0; i < n; i++) { num += (a[i] - ma) * (b[i] - mb); da += (a[i] - ma) ** 2; db += (b[i] - mb) ** 2; }
  return da && db ? num / Math.sqrt(da * db) : 0;
}

export function verdict(score) {
  if (score < 20) return 'Did you even say anything?';
  if (score < 40) return 'Yikes. Try again!';
  if (score < 55) return 'Don’t quit your day job!';
  if (score < 70) return 'Not bad at all!';
  if (score < 85) return 'Nailed it!';
  return 'Dub legend!';
}

export const encodeEnv = (env) => env.map((v) => Math.round(v * 100)).join(',');
export const decodeEnv = (s) => (s ? s.split(',').map((v) => Number(v) / 100) : []);
