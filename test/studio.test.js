import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { clampToStudio, solidAt, makeDimmer, ROOM, MAPS } from '../client/src/studio.js';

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
