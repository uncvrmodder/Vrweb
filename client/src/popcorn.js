// A cinema popcorn bucket: red and white stripes, a white rim and a heap of
// popcorn on top. Shared geometry and materials, so every player's bucket is
// cheap. makePopcorn() gives a new Group about 20 cm tall.
import * as THREE from 'three';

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
  ctx.fillStyle = '#7a1020'; ctx.font = 'bold 22px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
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
  g.userData.corn = corn;
  return g;
}
