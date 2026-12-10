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
