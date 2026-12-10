import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { GorillaMover, touching } from '../client/src/gorilla.js';

const RIG_DROP = new GorillaMover().drop; // 1.6 m player

// Simulates a player standing in the open middle of the studio.
function setup() {
  const rig = new THREE.Object3D();
  rig.position.set(0, -RIG_DROP, 2);
  return { rig, mover: new GorillaMover() };
}
// Hand height (inside the rig) that puts the hand right on the virtual floor.
const FLOOR_LOCAL = RIG_DROP + 0.03;

test('surfaces: floor, walls, stage', () => {
  assert.ok(touching(new THREE.Vector3(0, 0.02, 2)));
  assert.ok(!touching(new THREE.Vector3(0, 1, 2)));
  assert.ok(touching(new THREE.Vector3(11.99, 1, 0)), 'side wall');
  assert.ok(touching(new THREE.Vector3(0, 0.45, -6)), 'stage top');
  assert.ok(!touching(new THREE.Vector3(0, 0.7, -6)), 'above the stage');
});

test('the floor is at about hip height, sized to the player', () => {
  const m = new GorillaMover();
  assert.ok(m.drop > 0.7 && m.drop < 0.8, `1.6 m player: floor ${m.drop.toFixed(2)} m up`);
  const kid = new GorillaMover();
  kid.step(1 / 90, new THREE.Object3D(), [null, null], 1.25);
  assert.ok(kid.drop < m.drop, 'shorter player gets a lower floor');
  const tall = new GorillaMover();
  tall.step(1 / 90, new THREE.Object3D(), [null, null], 1.9);
  assert.ok(tall.drop > m.drop, 'taller player gets a higher floor');
  // crouching later doesn't move the floor
  const d = tall.drop;
  tall.step(1 / 90, new THREE.Object3D(), [null, null], 1.0);
  assert.equal(tall.drop, d);
  // a relaxed standing hand (about 0.8 m up) can touch it with the hand's size
  assert.ok(touching(new THREE.Vector3(0, 0.82 - m.drop, 0)), 'hand at 0.82 m real height touches the floor');
});

test('standing still: gravity keeps you on the ground, no drifting', () => {
  const { rig, mover } = setup();
  for (let i = 0; i < 90; i++) mover.step(1 / 90, rig, [new THREE.Vector3(-0.3, 1, -0.2), new THREE.Vector3(0.3, 1, -0.2)]);
  assert.ok(Math.abs(rig.position.y + RIG_DROP) < 1e-6);
  assert.ok(Math.abs(rig.position.z - 2) < 1e-6);
});

test('dragging a hand backward along the floor pulls you forward', () => {
  const { rig, mover } = setup();
  // hand touches the floor in front, then is pulled 0.5 m back toward the body
  for (let i = 0; i <= 30; i++) {
    const z = -0.6 + (0.5 * i) / 30;
    mover.step(1 / 90, rig, [new THREE.Vector3(0, FLOOR_LOCAL, z), null]);
  }
  assert.ok(mover.holding);
  assert.ok(Math.abs(rig.position.z - (2 - 0.5)) < 0.02, `moved forward 0.5 m (z=${rig.position.z})`);
});

test('pushing down off the floor and letting go flings you up, then you land', () => {
  const { rig, mover } = setup();
  // both hands on the floor, shoved down 0.3 m quickly (in rig space)
  for (let i = 0; i <= 10; i++) {
    const y = FLOOR_LOCAL - (0.3 * i) / 10;
    mover.step(1 / 90, rig, [new THREE.Vector3(-0.3, y, -0.3), new THREE.Vector3(0.3, y, -0.3)]);
  }
  const lifted = rig.position.y;
  assert.ok(lifted > -RIG_DROP + 0.25, 'body rose while pushing');
  // hands come up off the floor: airborne
  let peak = lifted;
  for (let i = 0; i < 30; i++) {
    mover.step(1 / 90, rig, [new THREE.Vector3(-0.3, 1.2, -0.3), new THREE.Vector3(0.3, 1.2, -0.3)]);
    peak = Math.max(peak, rig.position.y);
  }
  assert.ok(peak > lifted + 0.05, `kept flying up after letting go (${lifted.toFixed(2)} → ${peak.toFixed(2)})`);
  for (let i = 0; i < 300; i++) mover.step(1 / 90, rig, [new THREE.Vector3(-0.3, 1.2, -0.3), new THREE.Vector3(0.3, 1.2, -0.3)]);
  assert.ok(Math.abs(rig.position.y + RIG_DROP) < 1e-6, 'landed back on the floor');
});

test('a fling forward carries you, then friction stops you', () => {
  const { rig, mover } = setup();
  for (let i = 0; i <= 12; i++) mover.step(1 / 90, rig, [new THREE.Vector3(0, FLOOR_LOCAL, -0.5 + (0.6 * i) / 12), null]);
  const z0 = rig.position.z;
  for (let i = 0; i < 200; i++) mover.step(1 / 90, rig, [new THREE.Vector3(0, 1.2, 0), null]);
  assert.ok(rig.position.z < z0 - 0.1, 'slid on forward after letting go');
  const z1 = rig.position.z;
  for (let i = 0; i < 100; i++) mover.step(1 / 90, rig, [new THREE.Vector3(0, 1.2, 0), null]);
  assert.ok(Math.abs(rig.position.z - z1) < 0.01, 'came to a stop');
});
