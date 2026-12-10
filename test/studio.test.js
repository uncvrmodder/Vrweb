import test from 'node:test';
import assert from 'node:assert/strict';
import { clampToStudio, solidAt, ROOM, MAPS } from '../client/src/studio.js';

test('three maps to pick from', () => {
  assert.deepEqual(MAPS.map((m) => m.id), ['studio', 'rooftop', 'beach']);
});

test('the dressing room is reached through its door only', () => {
  // a step back through the doorway goes through; the same step beside it is stopped
  assert.deepEqual(clampToStudio(0, 9.8), [0, 9.8]);
  const [, z] = clampToStudio(3, 9.8);
  assert.ok(z < ROOM.minZ - 0.3, `stopped before the wall (z ${z})`);
  // once inside you can walk around the room
  assert.deepEqual(clampToStudio(2, 13), [2, 13]);
  // the doorway is open, the wall next to it is solid
  assert.equal(solidAt({ x: 0, y: 1.2, z: ROOM.minZ }, 0.1), false);
  assert.equal(solidAt({ x: 2.5, y: 1.2, z: ROOM.minZ }, 0.1), true);
});
