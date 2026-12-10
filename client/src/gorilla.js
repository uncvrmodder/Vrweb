// Gorilla Tag-style movement for VR: no stick, no legs. You move by pushing
// your hands against the floor, walls, ceiling or stage. A hand that touches
// a surface sticks to that spot, so moving the hand moves your body the other
// way. Let go mid-swing and you fly with the speed you had, then gravity pulls
// you back down.
import * as THREE from 'three';

const GRAVITY = 9.8; // m/s²
const HAND_RADIUS = 0.07; // controller centre to the "skin" of the hand
const MAX_SPEED = 7; // m/s
const FLING_BOOST = 1.15; // a little extra on release, so throws feel snappy
const GROUND_FRICTION = 8; // how fast sliding stops on the ground (1/s)
// Like a gorilla, your body sits low: the rig rests this far below the floor,
// so the floor is at about waist height and your hands reach it without bending.
export const RIG_DROP = 0.55;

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
  }

  reset() {
    this.velocity.set(0, 0, 0);
    for (const h of this.hands) h.anchor = null;
    this.wasHolding = false;
  }

  /** Is either hand stuck to a surface right now? */
  get holding() { return this.hands.some((h) => h.anchor); }

  /**
   * One step. rig: the Object3D that carries the camera and controllers.
   * handsLocal: each hand's position inside the rig (or null if not tracked).
   */
  step(dt, rig, handsLocal) {
    dt = Math.min(dt, 0.05);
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
    const feet = rig.position.y + RIG_DROP;
    const g = groundAt(rig.position.x, rig.position.z, feet);
    if (feet < g) {
      rig.position.y = g - RIG_DROP;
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
