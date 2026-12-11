import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { clampToStudio, solidAt, groundAt, makeDimmer, ROOM, MAPS, SEATS } from '../client/src/studio.js';

test('five maps to pick from', () => {
  assert.deepEqual(MAPS.map((m) => m.id), ['studio', 'rooftop', 'beach', 'snow', 'space']);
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

test('you bump into furniture and step up onto low things', () => {
  // walking into a seat pushes you back out of it
  const seat = SEATS[0];
  const [, z] = clampToStudio(seat.x, seat.z + 0.3, 0);
  assert.ok(z < seat.z + 0.2, `pushed out of the seat (z ${z.toFixed(2)})`);
  // ...but sitting (no feet height given) isn't blocked
  assert.deepEqual(clampToStudio(seat.x, seat.z + 0.5), [seat.x, seat.z + 0.5]);
  // the front of the stage is too high to step onto: it stops you
  const [, fz] = clampToStudio(0, -4.75, 0);
  assert.ok(fz > -4.6, `stopped at the stage front (z ${fz.toFixed(2)})`);
  // the side steps take you up: floor -> step -> stage
  assert.equal(groundAt(6.5, -4.55, 0), 0.25);
  assert.equal(groundAt(6.5, -5.2, 0.25), 0.5);
  assert.equal(groundAt(0, -6, 0), 0, 'no stepping straight up onto the stage');
  // ...but with a jump (feet 0.3 m up) you land on it
  assert.equal(groundAt(0, -6, 0.3), 0.5);
  // up on the stage you walk around freely
  assert.deepEqual(clampToStudio(0, -6, 0.5), [0, -6]);
  // Gorilla Tag hands can grab a seat back
  assert.ok(solidAt({ x: seat.x, y: 1.2, z: seat.z + 0.78 }, 0.1));
});

test('lights out dims lamps and signs, keeps the ON AIR sign, and comes back exactly', () => {
  const root = new THREE.Group();
  const light = new THREE.HemisphereLight('#fff', '#000', 2);
  const lamp = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: '#ffffff' }));
  const neonSign = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false }));
  const onAir = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: '#ffffff' }));
  onAir.userData.keepLit = true;
  root.add(light, lamp, neonSign, onAir);
  const dim = makeDimmer(root);
  dim(0.1);
  assert.ok(Math.abs(light.intensity - 0.2) < 1e-6);
  assert.ok(Math.abs(lamp.material.color.r - 0.1) < 1e-6);
  assert.ok(neonSign.material.color.r > 0.3 && neonSign.material.color.r < 0.4, 'neon keeps a faint glow');
  assert.equal(onAir.material.color.r, 1);
  dim(1);
  assert.equal(light.intensity, 2);
  assert.equal(lamp.material.color.r, 1);
});

test('every hat and extra is a valid look, and the menu shows "No hat" last', async () => {
  const { cleanLook, HATS, EXTRAS, HAT_ORDER, NO_HAT } = await import('../shared/looks.js');
  const last = cleanLook({ look: HATS.length - 1, extra: EXTRAS.length - 1 });
  assert.equal(last.look, HATS.length - 1);
  assert.equal(last.extra, EXTRAS.length - 1);
  assert.equal(cleanLook({ look: HATS.length, extra: EXTRAS.length }).look, 0, 'out of range falls back');
  assert.equal(HAT_ORDER.length, HATS.length);
  assert.equal(HAT_ORDER.at(-1), NO_HAT);
  assert.ok(HATS.includes('Wizard hat') && EXTRAS.includes('Eye patch') && EXTRAS.includes('Chicken'));
});

test('skin patterns and back items are valid looks', async () => {
  const { cleanLook, randomLook, SKINS, BACKS } = await import('../shared/looks.js');
  const l = cleanLook({ skin: SKINS.length - 1, back: BACKS.length - 1 });
  assert.equal(l.skin, SKINS.length - 1);
  assert.equal(l.back, BACKS.length - 1);
  assert.deepEqual([cleanLook({ skin: SKINS.length, back: -1 }).skin, cleanLook({ back: 99 }).back], [0, 0], 'out of range falls back');
  assert.deepEqual([cleanLook({}).skin, cleanLook({}).back], [0, 0], 'old saved looks get plain skin, nothing on the back');
  const r = randomLook();
  assert.ok(r.skin < SKINS.length && r.back < BACKS.length);
  assert.ok(SKINS.includes('Galaxy') && BACKS.includes('Jetpack') && BACKS.includes('Turtle shell'));
});
