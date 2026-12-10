// A cinema popcorn bucket: red and white stripes, a white rim and a heap of
// popcorn on top. Shared geometry and materials, so every player's bucket is
// cheap. makePopcorn() gives a new Group about 20 cm tall.
import * as THREE from 'three';
import { floorUnder } from './studio.js';

let shared = null;
function parts() {
  if (shared) return shared;
  const c = document.createElement('canvas');
  c.width = 256; c.height = 128;
  const ctx = c.getContext('2d');
  for (let i = 0; i < 12; i++) { ctx.fillStyle = i % 2 ? '#fff6ea' : '#e8253a'; ctx.fillRect(i * (256 / 12), 0, 256 / 12 + 1, 128); }
  // a little gold badge
  ctx.fillStyle = '#ffd23f';
  ctx.beginPath(); ctx.arc(64, 64, 26, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#7a1020'; ctx.font = '800 22px Nunito, system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('DNL', 64, 65);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;

  // popcorn pieces: lumpy little blobs piled into a dome
  const kernel = new THREE.IcosahedronGeometry(0.017, 1);
  const pos = kernel.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    // lumpy, but keyed on the corner's position so the faces stay joined
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const k = 0.78 + 0.45 * Math.abs(Math.sin(Math.round(x * 1e4) * 12.9898 + Math.round(y * 1e4) * 78.233 + Math.round(z * 1e4) * 37.719) * 43758.5453 % 1);
    pos.setXYZ(i, pos.getX(i) * k, pos.getY(i) * k, pos.getZ(i) * k);
  }
  kernel.computeVertexNormals();
  const heap = [];
  const rnd = (a, b) => a + Math.random() * (b - a);
  for (let i = 0; i < 60; i++) {
    const r = Math.sqrt(Math.random()) * 0.072, a = Math.random() * Math.PI * 2;
    heap.push({ x: Math.cos(a) * r, z: Math.sin(a) * r, y: 0.19 + (0.072 - r) * 0.55 + rnd(-0.008, 0.012), s: rnd(0.8, 1.25), c: Math.random() < 0.25 ? '#ffe08a' : '#fffaf0' });
  }
  heap.sort((a, b) => a.y - b.y); // eaten from the top down
  shared = {
    body: new THREE.CylinderGeometry(0.085, 0.062, 0.2, 24, 1, true),
    bottom: new THREE.CircleGeometry(0.062, 20),
    rim: new THREE.TorusGeometry(0.085, 0.008, 6, 28),
    fill: new THREE.CircleGeometry(0.083, 24),
    kernel,
    heap,
    stripes: new THREE.MeshLambertMaterial({ map: tex, side: THREE.DoubleSide }),
    white: new THREE.MeshLambertMaterial({ color: '#fff6ea' }),
    corn: new THREE.MeshLambertMaterial({ color: '#ffffff', emissive: '#6a5530' }), // glows a little so it reads in the dark
    inside: new THREE.MeshLambertMaterial({ color: '#f3d9a0' }),
  };
  return shared;
}

export function makePopcorn() {
  const P = parts();
  const g = new THREE.Group();
  const body = new THREE.Mesh(P.body, P.stripes);
  body.position.y = 0.1;
  const bottom = new THREE.Mesh(P.bottom, P.white);
  bottom.rotation.x = Math.PI / 2;
  const rim = new THREE.Mesh(P.rim, P.white);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.2;
  const fill = new THREE.Mesh(P.fill, P.inside);
  fill.rotation.x = -Math.PI / 2;
  fill.position.y = 0.185;
  const corn = new THREE.InstancedMesh(P.kernel, P.corn, P.heap.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), col = new THREE.Color();
  P.heap.forEach((k, i) => {
    q.setFromEuler(e.set(k.x * 40, k.z * 40, k.x * k.z * 900));
    m.compose(new THREE.Vector3(k.x, k.y, k.z), q, new THREE.Vector3(k.s, k.s, k.s));
    corn.setMatrixAt(i, m);
    corn.setColorAt(i, col.set(k.c));
  });
  g.add(body, bottom, rim, fill, corn);
  body.castShadow = corn.castShadow = true;
  g.userData.corn = corn;
  return g;
}

export const SCOOPS = 8; // scoops in a full bucket

/** Show how full a bucket is: `eaten` scoops out of SCOOPS. */
export function setPopcornLeft(bucket, eaten) {
  const corn = bucket.userData.corn;
  const left = Math.max(0, 1 - eaten / SCOOPS);
  corn.count = Math.round(parts().heap.length * left);
  bucket.children[3].visible = left > 0; // the popcorn-coloured bottom of the heap
}

/** A little handful of popcorn (for a hand). */
export function makeHandful() {
  const P = parts();
  const g = new THREE.Group();
  const corn = new THREE.InstancedMesh(P.kernel, P.corn, 7);
  const m = new THREE.Matrix4(), col = new THREE.Color();
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    m.makeTranslation(i ? Math.cos(a) * 0.022 : 0, i ? (i % 2) * 0.012 : 0.02, i ? Math.sin(a) * 0.022 : 0);
    corn.setMatrixAt(i, m);
    corn.setColorAt(i, col.set(i % 3 ? '#fffaf0' : '#ffe08a'));
  }
  g.add(corn);
  return g;
}

/**
 * Things flying about: thrown buckets and dropped popcorn. Gravity, a bounce
 * on the floor, then they settle (buckets stay, crumbs vanish).
 */
export class Flyers {
  constructor(scene) {
    this.scene = scene;
    this.items = [];
  }

  /** obj: an Object3D already placed in the world; v: velocity (m/s). */
  add(obj, v, { spin = 6, life = Infinity, radius = 0.1 } = {}) {
    this.scene.add(obj);
    this.items.push({ obj, v: v.clone(), w: new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(spin), life, radius, rest: false });
  }

  tick(dt) {
    this.items = this.items.filter((it) => {
      it.life -= dt;
      if (it.life <= 0) { this.scene.remove(it.obj); return false; }
      if (it.rest) return true;
      it.v.y -= 9.8 * dt;
      it.obj.position.addScaledVector(it.v, dt);
      it.obj.rotation.x += it.w.x * dt; it.obj.rotation.y += it.w.y * dt; it.obj.rotation.z += it.w.z * dt;
      const ground = floorUnder(it.obj.position.x, it.obj.position.z, it.obj.position.y); // lands on seats, the stage, tables…
      if (it.obj.position.y < ground + it.radius && it.v.y < 0) {
        it.obj.position.y = ground + it.radius;
        it.v.y *= -0.35;
        it.v.x *= 0.6; it.v.z *= 0.6;
        it.w.multiplyScalar(0.5);
        if (Math.abs(it.v.y) < 0.4 && it.v.lengthSq() < 0.3) {
          // settle: a bucket ends up lying on its side
          it.rest = true;
          it.obj.rotation.set(Math.PI / 2, it.obj.rotation.y, 0);
          it.obj.position.y = ground + 0.085 * it.obj.scale.y;
        }
      }
      return true;
    });
  }

  clear() {
    for (const it of this.items) this.scene.remove(it.obj);
    this.items = [];
  }
}
