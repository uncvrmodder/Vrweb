// The late-night TV studio, built from primitives (no asset downloads, so it
// loads instantly on Quest). Swap pieces for GLB models later via GLTFLoader.
import * as THREE from 'three';
import { CLIP_W, CLIP_H } from './clipRenderer.js';

export const BOUNDS = { minX: -11, maxX: 11, minZ: -8.2, maxZ: 8.5 };
export const SCREEN = { y: 4.1, z: -8.85, w: 8.6, h: 8.6 * (CLIP_H / CLIP_W) };

// Audience spots in front of the big screen (two rows of four).
export const SEATS = [-3.3, -1.1, 1.1, 3.3].flatMap((x) => [{ x, z: 1.2 }]).concat(
  [-3.3, -1.1, 1.1, 3.3].map((x) => ({ x, z: 3.2 })),
);

// Two "producer consoles" flanking the audience; both show the same UI.
export const CONSOLES = [
  { x: -4.4, z: -2.4, ry: Math.atan2(4.4, 4.4) * 0.75 },
  { x: 4.4, z: -2.4, ry: -Math.atan2(4.4, 4.4) * 0.75 },
];

function mat(color, opts = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.7, metalness: 0.05, ...opts });
}

function skylineTexture() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0, '#0b0b2a'); g.addColorStop(0.7, '#3a1d5c'); g.addColorStop(1, '#a3416b');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 60; i++) { ctx.fillStyle = `rgba(255,255,255,${Math.random() * 0.8})`; ctx.fillRect(Math.random() * 512, Math.random() * 250, 2, 2); }
  let x = 0;
  while (x < 512) {
    const w = 25 + Math.random() * 50, h = 120 + Math.random() * 260;
    ctx.fillStyle = '#120d24'; ctx.fillRect(x, 512 - h, w, h);
    for (let wy = 512 - h + 8; wy < 500; wy += 14) for (let wx = x + 5; wx < x + w - 6; wx += 10) {
      if (Math.random() < 0.35) { ctx.fillStyle = Math.random() < 0.8 ? '#ffd27a' : '#7ad7ff'; ctx.fillRect(wx, wy, 5, 7); }
    }
    x += w + 3;
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function signTexture(text, color) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 160;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#1a0508'; ctx.fillRect(0, 0, 512, 160);
  ctx.font = 'bold 110px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.shadowColor = color; ctx.shadowBlur = 30;
  ctx.fillStyle = color; ctx.fillText(text, 256, 86);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function buildStudio(scene, clipCanvas) {
  scene.background = new THREE.Color('#0b0816');
  scene.fog = new THREE.Fog('#0b0816', 18, 40);

  scene.add(new THREE.HemisphereLight('#a99cff', '#3a2a50', 1.4));
  const key = new THREE.DirectionalLight('#ffe6c7', 0.8);
  key.position.set(3, 10, 6);
  scene.add(key);

  const room = new THREE.Group();
  scene.add(room);

  // floor + aisle carpet
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(24, 20), mat('#1c1830', { roughness: 0.35, metalness: 0.2 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.z = 0;
  room.add(floor);
  const carpet = new THREE.Mesh(new THREE.PlaneGeometry(9.5, 7), mat('#5a1d3a', { roughness: 0.95 }));
  carpet.rotation.x = -Math.PI / 2;
  carpet.position.set(0, 0.005, 2.2);
  room.add(carpet);

  // walls
  const wallMat = mat('#231b3a');
  const back = new THREE.Mesh(new THREE.PlaneGeometry(24, 8), wallMat);
  back.position.set(0, 4, -9);
  room.add(back);
  for (const s of [-1, 1]) {
    const side = new THREE.Mesh(new THREE.PlaneGeometry(20, 8), wallMat);
    side.position.set(s * 12, 4, 0);
    side.rotation.y = -s * Math.PI / 2;
    room.add(side);
  }
  const front = new THREE.Mesh(new THREE.PlaneGeometry(24, 8), wallMat);
  front.position.set(0, 4, 10);
  front.rotation.y = Math.PI;
  room.add(front);
  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(24, 20), mat('#0d0a18'));
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.y = 8;
  room.add(ceiling);

  // stage
  const stage = new THREE.Mesh(new THREE.BoxGeometry(16, 0.5, 4.2), mat('#2e2550', { roughness: 0.4 }));
  stage.position.set(0, 0.25, -6.9);
  room.add(stage);
  const edge = new THREE.Mesh(new THREE.BoxGeometry(16, 0.06, 0.06), new THREE.MeshBasicMaterial({ color: '#ff5d73' }));
  edge.position.set(0, 0.5, -4.8);
  room.add(edge);
  // steps
  for (const s of [-1, 1]) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.25, 0.5), mat('#2e2550'));
    step.position.set(s * 6.5, 0.125, -4.55);
    room.add(step);
  }

  // big screen with frame
  const frame = new THREE.Mesh(new THREE.BoxGeometry(SCREEN.w + 0.4, SCREEN.h + 0.4, 0.2), mat('#0a0a0f', { metalness: 0.6, roughness: 0.3 }));
  frame.position.set(0, SCREEN.y, SCREEN.z - 0.1);
  room.add(frame);
  const screenTex = new THREE.CanvasTexture(clipCanvas);
  screenTex.colorSpace = THREE.SRGBColorSpace;
  screenTex.anisotropy = 8;
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(SCREEN.w, SCREEN.h), new THREE.MeshBasicMaterial({ map: screenTex, toneMapped: false }));
  screen.position.set(0, SCREEN.y, SCREEN.z + 0.01);
  room.add(screen);
  // screen glow onto the room
  const glow = new THREE.PointLight('#8fb0ff', 6, 14, 1.6);
  glow.position.set(0, SCREEN.y, SCREEN.z + 2);
  room.add(glow);

  // skyline backdrops either side of the screen
  const sky = skylineTexture();
  for (const s of [-1, 1]) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 5.5), new THREE.MeshBasicMaterial({ map: sky, toneMapped: false }));
    p.position.set(s * 8.4, 3.7, -8.95);
    room.add(p);
  }

  // ON AIR sign
  const onAir = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 0.69), new THREE.MeshBasicMaterial({ map: signTexture('ON AIR', '#ff2a45'), toneMapped: false }));
  onAir.position.set(0, 7.3, -8.9);
  room.add(onAir);

  // host desk (stage right) + guest couch (stage left)
  const desk = new THREE.Group();
  const top = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.12, 1.1), mat('#8a5a35', { roughness: 0.4 }));
  top.position.y = 1.0;
  const body = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.95, 0.9), mat('#3a2a5c'));
  body.position.y = 0.5;
  const logo = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.4), new THREE.MeshBasicMaterial({ map: signTexture('DNL', '#ffd23f'), toneMapped: false }));
  logo.position.set(0, 0.55, 0.46);
  const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.05, 0.14, 16), mat('#ffffff'));
  mug.position.set(0.6, 1.13, 0.1);
  desk.add(top, body, logo, mug);
  desk.position.set(5.6, 0.5, -6.6);
  desk.rotation.y = -0.35;
  room.add(desk);
  const chair = new THREE.Mesh(new THREE.BoxGeometry(0.6, 1.2, 0.6), mat('#111'));
  chair.position.set(6.1, 1.1, -7.6);
  room.add(chair);

  const couch = new THREE.Group();
  const seat = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.45, 0.9), mat('#2f6f8f'));
  seat.position.y = 0.35;
  const backrest = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.8, 0.25), mat('#2f6f8f'));
  backrest.position.set(0, 0.8, -0.35);
  const arms = [-1, 1].map((s) => { const a = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.65, 0.9), mat('#28607c')); a.position.set(s * 1.4, 0.5, 0); return a; });
  couch.add(seat, backrest, ...arms);
  couch.position.set(-5.6, 0.5, -6.8);
  couch.rotation.y = 0.35;
  room.add(couch);
  const plant = new THREE.Mesh(new THREE.ConeGeometry(0.4, 1.2, 8), mat('#2f8f4f'));
  plant.position.set(-7.6, 1.3, -7.6);
  room.add(plant);

  // audience seats
  SEATS.forEach((s) => {
    const g = new THREE.Group();
    const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.12, 0.6), mat('#a3233f'));
    cushion.position.y = 0.45;
    const bk = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.8, 0.1), mat('#a3233f'));
    bk.position.set(0, 0.85, 0.3);
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.4, 0.5), mat('#222'));
    base.position.y = 0.2;
    g.add(cushion, bk, base);
    g.position.set(s.x, 0, s.z + 0.45);
    room.add(g);
  });

  // lighting truss with spot "cones"
  const truss = new THREE.Mesh(new THREE.BoxGeometry(16, 0.2, 0.2), mat('#555', { metalness: 0.8, roughness: 0.3 }));
  truss.position.set(0, 7.2, -3.5);
  room.add(truss);
  const coneMat = new THREE.MeshBasicMaterial({ color: '#fff3c4', transparent: true, opacity: 0.035, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
  const spots = [];
  [-6, -2, 2, 6].forEach((x, i) => {
    const can = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.25, 0.4, 12), mat('#222', { metalness: 0.7 }));
    can.position.set(x, 6.9, -3.5);
    room.add(can);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(1.4, 6.6, 24, 1, true), coneMat);
    cone.position.set(x, 3.6, -3.5);
    room.add(cone);
    const sl = new THREE.SpotLight(i % 2 ? '#ff9ad5' : '#9ad5ff', 25, 14, 0.45, 0.6, 1.4);
    sl.position.set(x, 6.8, -3.5);
    sl.target.position.set(x * 0.6, 0.5, -6.5);
    room.add(sl, sl.target);
    spots.push({ cone, light: sl, x });
  });

  return {
    screen,
    screenTex,
    tick(t) {
      spots.forEach((s, i) => {
        const sway = Math.sin(t * 0.4 + i) * 0.25;
        s.cone.rotation.z = sway;
        s.cone.position.x = s.x + Math.sin(sway) * 3.3;
        s.light.target.position.x = s.x * 0.6 + sway * 4;
      });
      onAir.material.color.setScalar(0.75 + 0.25 * Math.sin(t * 3));
    },
  };
}
