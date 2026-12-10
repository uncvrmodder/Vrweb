// Gorilla Tag-style movement for VR: no stick, no legs. You move by pushing
// your hands against the floor, walls, ceiling or stage. A hand that touches
// a surface sticks to that spot, so moving the hand moves your body the other
// way. Let go mid-swing and you fly with the speed you had, then gravity pulls
// you back down.
import * as THREE from 'three';

const GRAVITY = 9.8; // m/s²
const HAND_RADIUS = 0.1; // controller centre to the "skin" of the hand (generous, so the floor is easy to catch)
const MAX_SPEED = 7; // m/s
const FLING_BOOST = 1.15; // a little extra on release, so throws feel snappy
const GROUND_FRICTION = 8; // how fast sliding stops on the ground (1/s)
// Like a gorilla, your body sits low: the rig rests below the real floor so the
// game's floor is at about hip height and your hands reach it without bending.
// How low depends on how tall you stand: the floor goes at FLOOR_FRACTION of
// your standing head height (about 0.75 m up for a 1.6 m tall headset).
const FLOOR_FRACTION = 0.47;
const MIN_DROP = 0.5, MAX_DROP = 0.95;
const DEFAULT_HEAD = 1.6; // until we've seen the player stand

// Solid things in the studio (see studio.js): floor, ceiling, walls, stage.
const WALL_X = 12, WALL_BACK = -10, WALL_FRONT = 10, CEILING = 8;
const STAGE = { minX: -8, maxX: 8, minZ: -9.0, maxZ: -4.8, top: 0.5 };

/** Is point p (a hand) touching or inside something solid? */
export function touching(p, r = HAND_RADIUS) {
  if (p.y < r) return true; // floor
  if (p.y > CEILING - r) return true;
  if (p.x < -WALL_X + r || p.x > WALL_X - r || p.z < WALL_BACK + r || p.z > WALL_FRONT - r) return true;
  return p.x > STAGE.minX - r && p.x < STAGE.maxX + r && p.z > STAGE.minZ - r && p.z < STAGE.maxZ + r && p.y < STAGE.top + r;
}

/** Height of the ground under the body at (x, z); y is the body's current height. */
export function groundAt(x, z, y) {
  const onStage = x > STAGE.minX && x < STAGE.maxX && z > STAGE.minZ && z < STAGE.maxZ;
  return onStage && y > STAGE.top * 0.5 ? STAGE.top : 0;
}

export class GorillaMover {
  constructor() {
    this.velocity = new THREE.Vector3();
    this.hands = [{ anchor: null }, { anchor: null }];
    this.wasHolding = false;
    this.standHeight = 0; // tallest head height seen (crouching doesn't lower the floor)
  }

  reset() {
    this.velocity.set(0, 0, 0);
    for (const h of this.hands) h.anchor = null;
    this.wasHolding = false;
  }

  /** Start measuring the player's height again (new VR session, or turned on). */
  recalibrate() { this.standHeight = 0; }

  /** How far below the real floor the body rests. */
  get drop() {
    const head = this.standHeight > 0.9 ? this.standHeight : DEFAULT_HEAD;
    return Math.min(MAX_DROP, Math.max(MIN_DROP, head * FLOOR_FRACTION));
  }

  /** Is either hand stuck to a surface right now? */
  get holding() { return this.hands.some((h) => h.anchor); }

  /**
   * One step. rig: the Object3D that carries the camera and controllers.
   * handsLocal: each hand's position inside the rig (or null if not tracked).
   * headLocalY: the headset's height above the real floor (to size the body).
   */
  step(dt, rig, handsLocal, headLocalY = 0) {
    dt = Math.min(dt, 0.05);
    if (headLocalY > this.standHeight) this.standHeight = Math.min(2.1, headLocalY);
    const drop = this.drop;
    rig.updateMatrixWorld();
    const correction = new THREE.Vector3();
    let n = 0;
    handsLocal.forEach((local, i) => {
      const h = this.hands[i];
      if (!local) { h.anchor = null; return; }
      const world = rig.localToWorld(local.clone());
      if (!touching(world)) { h.anchor = null; return; }
      if (!h.anchor) h.anchor = world.clone(); // just touched: stick here
      correction.add(h.anchor).sub(world); // keep the hand on its spot by moving the body
      n++;
    });

    if (n > 0) {
      correction.divideScalar(n);
      rig.position.add(correction);
      // the body's speed while pushing, smoothed, becomes the fling speed
      this.velocity.lerp(correction.clone().divideScalar(dt), 0.35);
    } else {
      if (this.wasHolding) this.velocity.multiplyScalar(FLING_BOOST);
      this.velocity.y -= GRAVITY * dt;
      rig.position.addScaledVector(this.velocity, dt);
    }
    this.wasHolding = n > 0;
    if (this.velocity.length() > MAX_SPEED) this.velocity.setLength(MAX_SPEED);

    // the body can't sink into the ground
    const feet = rig.position.y + drop;
    const g = groundAt(rig.position.x, rig.position.z, feet);
    if (feet < g) {
      rig.position.y = g - drop;
      if (this.velocity.y < 0) this.velocity.y = 0;
      if (n === 0) {
        const k = Math.exp(-GROUND_FRICTION * dt);
        this.velocity.x *= k;
        this.velocity.z *= k;
      }
    }
    if (rig.position.y > CEILING - 2) { rig.position.y = CEILING - 2; this.velocity.y = Math.min(0, this.velocity.y); }
  }
}
