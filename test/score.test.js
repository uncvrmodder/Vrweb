import test from 'node:test';
import assert from 'node:assert/strict';
import { takeEnvelope, scoreTake, ENV_STEP } from '../client/src/score.js';

// A scene of 6s: voice 1 talks 0.5–2.5, voice 2 talks 3–5.
const part = { start: 0, end: 6, lines: [{ v: 1, start: 0.5, end: 2.5 }, { v: 2, start: 3, end: 5 }] };
const RATE = 8000;
/** Fake mic: loud wherever talk(t) is true. */
const mic = (talk) => Float32Array.from({ length: 6 * RATE }, (_, i) => (talk(i / RATE) ? 0.5 * Math.sin(i / 3) : 0.001));
const keep = [{ start: 0.25, end: 2.75 }];
const score = (talk) => scoreTake(takeEnvelope(mic(talk), RATE, 0, 0, 6, keep), part, 1, null);

test('only your own lines count toward your score', () => {
  const clean = score((t) => t >= 0.5 && t < 2.5);
  const noisy = score((t) => (t >= 0.5 && t < 2.5) || (t >= 3 && t < 5.5)); // also talks over voice 2
  assert.ok(clean > 60, `talking through your line scores well (${clean})`);
  assert.equal(noisy, clean, 'talking during the other person’s line changes nothing');
  assert.ok(score(() => false) < 5, 'saying nothing in your line scores ~0');
});

test('the envelope is silent outside your lines', () => {
  const env = takeEnvelope(mic(() => true), RATE, 0, 0, 6, keep);
  env.forEach((v, i) => { const t = i * ENV_STEP; if (t < 0.25 || t >= 2.75) assert.equal(v, 0); });
});

test('with the voice detector, loud noise that isn’t a voice doesn’t count as talking', () => {
  // the mic is loud the whole line, but the detector only hears a voice in 0.5–1.5
  const speech = { start: 0, step: 0.032, probs: Float32Array.from({ length: 188 }, (_, i) => (i * 0.032 >= 0.5 && i * 0.032 < 1.5 ? 0.95 : 0.02)) };
  const env = takeEnvelope(mic(() => true), RATE, 0, 0, 6, keep, speech);
  const at = (t) => env[Math.round(t / ENV_STEP)];
  assert.ok(at(1.0) > 0.8, 'the voice shows up');
  assert.ok(at(2.2) < 0.15, 'the noise is pushed down');
  const withVad = scoreTake(env, part, 1, null);
  const without = scoreTake(takeEnvelope(mic(() => true), RATE, 0, 0, 6, keep), part, 1, null);
  assert.ok(withVad < without, `noise no longer earns points (${withVad} < ${without})`);
});
