// The places you can play in, built from primitives (no asset downloads, so
// they load instantly on Quest). Every map shares one layout: the big screen
// and stage at the far end, the audience seats and two consoles in the
// middle, and a door in the back wall to the dressing room, where you
// customize your character. Only the look changes from map to map.
import * as THREE from 'three';

export const MAPS = [
  { id: 'studio', name: 'TV Studio', emoji: '📺' },
  { id: 'rooftop', name: 'Rooftop', emoji: '🌃' },
  { id: 'beach', name: 'Sunset Beach', emoji: '🏖' },
];
export const DEFAULT_MAP = 'studio';

export const SCREEN = { y: 4.1, z: -8.85, w: 8.6, h: 8.6 * (9 / 16) };

// Audience spots in front of the big screen (two rows of four).
export const SEATS = [-3.3, -1.1, 1.1, 3.3].flatMap((x) => [{ x, z: 1.2 }]).concat(
  [-3.3, -1.1, 1.1, 3.3].map((x) => ({ x, z: 3.2 })),
);

// Two "producer consoles" flanking the audience; both show the same UI.
export const CONSOLES = [
  { x: -4.4, z: -2.4, ry: Math.atan2(4.4, 4.4) * 0.75 },
  { x: 4.4, z: -2.4, ry: -Math.atan2(4.4, 4.4) * 0.75 },
];

// The dressing room behind the audience, through a door in the back wall.
export const ROOM = { minX: -4, maxX: 4, minZ: 10, maxZ: 16, height: 4, doorHalf: 1.2, doorHeight: 3 };
// Where the customization screen and your preview turntable stand.
export const DRESSING = {
  panel: { x: -1.55, y: 1.6, z: ROOM.maxZ - 0.08, ry: Math.PI, w: 2.6, h: 1.4625 },
  mannequin: { x: 2.3, z: 14.4 },
};

const MAIN = { minX: -12, maxX: 12, minZ: -10, maxZ: 10, height: 8 };
const STAGE = { minX: -8, maxX: 8, minZ: -9.0, maxZ: -4.8, top: 0.5 };

// Where a head may go: the main floor, the doorway, and the dressing room.
const WALKABLE = [
  { minX: -11, maxX: 11, minZ: -8.2, maxZ: 9.6 },
  { minX: -0.8, maxX: 0.8, minZ: 9.0, maxZ: 10.8 },
  { minX: ROOM.minX + 0.4, maxX: ROOM.maxX - 0.4, minZ: 10.4, maxZ: ROOM.maxZ - 0.4 },
];

/** Keep a head position (x, z) inside the walkable area; returns [x, z]. */
export function clampToStudio(x, z) {
  let best = null, bestD = Infinity;
  for (const b of WALKABLE) {
    const cx = Math.min(b.maxX, Math.max(b.minX, x)), cz = Math.min(b.maxZ, Math.max(b.minZ, z));
    const d = (cx - x) ** 2 + (cz - z) ** 2;
    if (d === 0) return [x, z];
    if (d < bestD) { bestD = d; best = [cx, cz]; }
  }
  return best;
}

/** Is a point (a hand of radius r) touching something solid? Used by Gorilla Tag movement. */
export function solidAt(p, r = 0.1) {
  if (p.y < r) return true; // floor
  // stage
  if (p.x > STAGE.minX - r && p.x < STAGE.maxX + r && p.z > STAGE.minZ - r && p.z < STAGE.maxZ + r && p.y < STAGE.top + r) return true;
  if (p.z < MAIN.maxZ - r) {
    // main room
    return p.y > MAIN.height - r || p.x < MAIN.minX + r || p.x > MAIN.maxX - r || p.z < MAIN.minZ + r;
  }
  if (p.z <= MAIN.maxZ + r) {
    // the back wall, except the doorway
    return !(Math.abs(p.x) < ROOM.doorHalf - r && p.y < ROOM.doorHeight - r);
  }
  // dressing room
  return p.y > ROOM.height - r || p.x < ROOM.minX + r || p.x > ROOM.maxX - r || p.z > ROOM.maxZ - r;
}

/** Height of the ground under the body at (x, z); y is the body's current (feet) height. */
export function groundAt(x, z, y) {
  const onStage = x > STAGE.minX && x < STAGE.maxX && z > STAGE.minZ && z < STAGE.maxZ;
  return onStage && y > STAGE.top * 0.5 ? STAGE.top : 0;
}

// ---- building blocks ---------------------------------------------------------

// Lambert is much cheaper than PBR on standalone headsets.
const matCache = new Map();
function mat(color, emissive) {
  const key = color + (emissive || '');
  if (!matCache.has(key)) matCache.set(key, new THREE.MeshLambertMaterial({ color, ...(emissive ? { emissive } : {}) }));
  return matCache.get(key);
}
const basic = (color, extra = {}) => new THREE.MeshBasicMaterial({ color, ...extra });

function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function skylineTexture(top = '#0b0b2a', mid = '#3a1d5c', low = '#a3416b') {
  return canvasTexture(512, 512, (ctx) => {
    const g = ctx.createLinearGradient(0, 0, 0, 512);
    g.addColorStop(0, top); g.addColorStop(0.7, mid); g.addColorStop(1, low);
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
  });
}

function signTexture(text, color, bg = '#1a0508') {
  return canvasTexture(512, 160, (ctx) => {
    ctx.fillStyle = bg; ctx.fillRect(0, 0, 512, 160);
    ctx.font = `bold ${text.length > 8 ? 64 : 110}px system-ui, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.shadowColor = color; ctx.shadowBlur = 30;
    ctx.fillStyle = color; ctx.fillText(text, 256, 86);
  });
}

/** A sky dome with a vertical gradient (open-air maps). */
function skyDome(stops) {
  const tex = canvasTexture(4, 256, (ctx) => {
    const g = ctx.createLinearGradient(0, 0, 0, 256);
    stops.forEach(([at, c]) => g.addColorStop(at, c));
    ctx.fillStyle = g; ctx.fillRect(0, 0, 4, 256);
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(90, 24, 16), new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, fog: false, depthWrite: false }));
  return dome;
}

function box(parent, w, h, d, material, x, y, z, ry = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  m.position.set(x, y, z);
  m.rotation.y = ry;
  parent.add(m);
  return m;
}

function plane(parent, w, h, material, x, y, z, rx = 0, ry = 0) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, 0);
  parent.add(m);
  return m;
}

// ---- the parts every map has (styled per map) --------------------------------

function buildShared(root, theme) {
  // stage + steps
  box(root, 16, 0.5, 4.2, mat(theme.stage), 0, 0.25, -6.9);
  box(root, 16, 0.06, 0.06, basic(theme.accent), 0, 0.5, -4.8);
  for (const s of [-1, 1]) box(root, 1.4, 0.25, 0.5, mat(theme.stage), s * 6.5, 0.125, -4.55);

  // big screen frame
  box(root, SCREEN.w + 0.4, SCREEN.h + 0.4, 0.2, mat(theme.frame), 0, SCREEN.y, SCREEN.z - 0.1);
  const glow = plane(root, 8, 8, basic('#5a6cff', { transparent: true, opacity: 0.12, depthWrite: false }), 0, 0.51, -6.5, -Math.PI / 2);
  glow.geometry = new THREE.CircleGeometry(4, 32);

  // audience seats
  SEATS.forEach((s) => {
    const g = new THREE.Group();
    box(g, 0.7, 0.12, 0.6, mat(theme.seat), 0, 0.45, 0);
    box(g, 0.7, 0.8, 0.1, mat(theme.seat), 0, 0.85, 0.3);
    box(g, 0.5, 0.4, 0.5, mat('#222222'), 0, 0.2, 0);
    g.position.set(s.x, 0, s.z + 0.45);
    root.add(g);
  });
}

/** The dressing room shell: walls, floor, ceiling, door frame, sign, props. */
function buildDressingRoom(root, theme) {
  const { minX, maxX, minZ, maxZ, height, doorHalf, doorHeight } = ROOM;
  const w = maxX - minX, d = maxZ - minZ, cz = (minZ + maxZ) / 2;
  const wall = mat(theme.roomWall);
  // floor + ceiling
  plane(root, w, d, mat(theme.roomFloor), 0, 0.004, cz, -Math.PI / 2);
  plane(root, w, d, mat(theme.roomCeiling || '#0d0a18'), 0, height, cz, Math.PI / 2);
  // side + back walls (inside faces), outside shell as boxes
  box(root, 0.2, height, d, wall, minX - 0.1, height / 2, cz);
  box(root, 0.2, height, d, wall, maxX + 0.1, height / 2, cz);
  box(root, w + 0.4, height, 0.2, wall, 0, height / 2, maxZ + 0.1);
  box(root, w + 0.4, 0.2, d + 0.2, mat(theme.roomRoof || theme.roomWall), 0, height + 0.1, cz);
  // front wall with a doorway
  const sideW = (w - doorHalf * 2) / 2;
  for (const s of [-1, 1]) box(root, sideW + 0.2, height, 0.2, wall, s * (doorHalf + sideW / 2 + 0.1), height / 2, minZ + 0.1);
  box(root, doorHalf * 2, height - doorHeight, 0.2, wall, 0, doorHeight + (height - doorHeight) / 2, minZ + 0.1);
  // door frame + sign over the door (both sides)
  for (const s of [-1, 1]) box(root, 0.12, doorHeight, 0.32, mat(theme.accent), s * doorHalf, doorHeight / 2, minZ + 0.1);
  box(root, doorHalf * 2 + 0.24, 0.12, 0.32, mat(theme.accent), 0, doorHeight, minZ + 0.1);
  const signTex = signTexture('DRESSING ROOM', theme.signColor || '#ffd23f');
  plane(root, 2.2, 0.69, new THREE.MeshBasicMaterial({ map: signTex, toneMapped: false }), 0, doorHeight + 0.5, minZ - 0.02, 0, Math.PI);
  plane(root, 2.2, 0.69, new THREE.MeshBasicMaterial({ map: signTex, toneMapped: false }), 0, doorHeight + 0.5, minZ + 0.22);

  // turntable for your preview + a ring of vanity bulbs above the panel
  const m = DRESSING.mannequin;
  const turntable = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.8, 0.12, 28), mat(theme.accent));
  turntable.position.set(m.x, 0.06, m.z);
  root.add(turntable);
  const p = DRESSING.panel;
  const bulb = new THREE.SphereGeometry(0.05, 8, 6);
  const bulbMat = basic('#fff3c4');
  for (let i = 0; i <= 10; i++) {
    const b = new THREE.Mesh(bulb, bulbMat);
    b.position.set(p.x - p.w / 2 + (p.w * i) / 10, p.y + p.h / 2 + 0.12, p.z - 0.02);
    root.add(b);
  }
  // a rack of spare hats and a stool
  box(root, 0.06, 1.7, 0.06, mat('#999999'), -3.4, 0.85, 11.2);
  box(root, 0.06, 1.7, 0.06, mat('#999999'), -3.4, 0.85, 13.2);
  box(root, 0.06, 0.06, 2.06, mat('#999999'), -3.4, 1.7, 12.2);
  ['#ff5d73', '#4dd2ff', '#ffd23f', '#7ee081'].forEach((c, i) => {
    const hat = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.36, 12), mat(c));
    hat.position.set(-3.4, 1.42, 11.5 + i * 0.5);
    root.add(hat);
  });
  const stool = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.6, 16), mat(theme.seat));
  stool.position.set(0.2, 0.3, 12.2);
  root.add(stool);
  return { turntable };
}

// ---- the three maps ------------------------------------------------------------

function buildStudioMap(scene, root) {
  scene.background = new THREE.Color('#0b0816');
  scene.fog = new THREE.Fog('#0b0816', 18, 40);
  root.add(new THREE.HemisphereLight('#a99cff', '#3a2a50', 1.4));
  const key = new THREE.DirectionalLight('#ffe6c7', 0.8);
  key.position.set(3, 10, 6);
  root.add(key);

  plane(root, 24, 20, mat('#1c1830'), 0, 0, 0, -Math.PI / 2);
  plane(root, 9.5, 7, mat('#5a1d3a'), 0, 0.005, 2.2, -Math.PI / 2);
  // walls (the back wall has the dressing-room door in it)
  const wallMat = mat('#231b3a');
  plane(root, 24, 8, wallMat, 0, 4, -9);
  for (const s of [-1, 1]) plane(root, 20, 8, wallMat, s * 12, 4, 0, 0, -s * Math.PI / 2);
  // back wall around the dressing room (the room's own front wall, with the door, fills the middle)
  const half = ROOM.maxX + 0.2, sideW = 12 - half;
  for (const s of [-1, 1]) plane(root, sideW, 8, wallMat, s * (half + sideW / 2), 4, 10, 0, Math.PI);
  plane(root, half * 2, 8 - ROOM.height - 0.2, wallMat, 0, ROOM.height + 0.2 + (8 - ROOM.height - 0.2) / 2, 10, 0, Math.PI);
  plane(root, 24, 20, mat('#0d0a18'), 0, 8, 0, Math.PI / 2);

  const theme = { stage: '#2e2550', accent: '#ff5d73', frame: '#0a0a0f', seat: '#a3233f', roomWall: '#3b2350', roomFloor: '#2a1d3d', roomCeiling: '#140d22', signColor: '#ffd23f' };
  buildShared(root, theme);

  const sky = skylineTexture();
  for (const s of [-1, 1]) plane(root, 6.4, 5.5, new THREE.MeshBasicMaterial({ map: sky, toneMapped: false }), s * 8.4, 3.7, -8.95);
  const onAir = plane(root, 2.2, 0.69, new THREE.MeshBasicMaterial({ map: signTexture('ON AIR', '#ff2a45'), toneMapped: false }), 0, 7.3, -8.9);

  // host desk + guest couch + plant
  const desk = new THREE.Group();
  box(desk, 2.6, 0.12, 1.1, mat('#8a5a35'), 0, 1.0, 0);
  box(desk, 2.4, 0.95, 0.9, mat('#3a2a5c'), 0, 0.5, 0);
  plane(desk, 1.6, 0.4, new THREE.MeshBasicMaterial({ map: signTexture('DNL', '#ffd23f'), toneMapped: false }), 0, 0.55, 0.46);
  desk.position.set(5.6, 0.5, -6.6);
  desk.rotation.y = -0.35;
  root.add(desk);
  box(root, 0.6, 1.2, 0.6, mat('#111111'), 6.1, 1.1, -7.6);
  const couch = new THREE.Group();
  box(couch, 2.8, 0.45, 0.9, mat('#2f6f8f'), 0, 0.35, 0);
  box(couch, 2.8, 0.8, 0.25, mat('#2f6f8f'), 0, 0.8, -0.35);
  for (const s of [-1, 1]) box(couch, 0.25, 0.65, 0.9, mat('#28607c'), s * 1.4, 0.5, 0);
  couch.position.set(-5.6, 0.5, -6.8);
  couch.rotation.y = 0.35;
  root.add(couch);
  const plantM = new THREE.Mesh(new THREE.ConeGeometry(0.4, 1.2, 8), mat('#2f8f4f'));
  plantM.position.set(-7.6, 1.3, -7.6);
  root.add(plantM);

  // lighting truss with glowing cans (real spotlights cost too much on Quest)
  box(root, 16, 0.2, 0.2, mat('#555555'), 0, 7.2, -3.5);
  const lens = basic('#fff3c4');
  [-6, -2, 2, 6].forEach((x) => {
    const can = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.25, 0.4, 10), mat('#222222'));
    can.position.set(x, 6.9, -3.5);
    root.add(can);
    plane(root, 0.4, 0.4, lens, x, 6.69, -3.5, Math.PI / 2).geometry = new THREE.CircleGeometry(0.2, 12);
  });
  plane(root, 15, 3.6, basic('#ff9ad5', { transparent: true, opacity: 0.07, depthWrite: false }), 0, 0.505, -6.9, -Math.PI / 2);

  const room = buildDressingRoom(root, theme);
  // vanity mirror frame with stars on the walls
  return { room, tick: (t) => { onAir.material.color.setScalar(0.75 + 0.25 * Math.sin(t * 3)); } };
}

function buildRooftopMap(scene, root) {
  scene.background = new THREE.Color('#0a0c24');
  scene.fog = new THREE.Fog('#0a0c24', 30, 85);
  root.add(skyDome([[0, '#04051a'], [0.45, '#141a4a'], [0.5, '#3a1d5c'], [0.56, '#a3416b'], [1, '#1a0d24']]));
  root.add(new THREE.HemisphereLight('#8fa8ff', '#2a2440', 1.3));
  const moon = new THREE.DirectionalLight('#cfd8ff', 0.7);
  moon.position.set(-6, 12, 4);
  root.add(moon);

  // city all around
  const skyTex = skylineTexture('#04051a', '#1b1640', '#5a2a6a');
  skyTex.wrapS = THREE.RepeatWrapping;
  skyTex.repeat.set(5, 1);
  const city = new THREE.Mesh(new THREE.CylinderGeometry(60, 60, 34, 32, 1, true), new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false, toneMapped: false }));
  city.position.y = 5;
  root.add(city);
  // moon
  const moonDisc = new THREE.Mesh(new THREE.CircleGeometry(3, 24), basic('#fff6d8', { fog: false }));
  moonDisc.position.set(-25, 28, -50);
  moonDisc.lookAt(0, 2, 0);
  root.add(moonDisc);

  // roof: concrete with tar seams, a low wall around the edge
  const roofTex = canvasTexture(256, 256, (ctx) => {
    ctx.fillStyle = '#4a4752'; ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = '#3a3742'; ctx.lineWidth = 4;
    for (let i = 0; i <= 256; i += 64) { ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 256); ctx.stroke(); ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(256, i); ctx.stroke(); }
  });
  roofTex.wrapS = roofTex.wrapT = THREE.RepeatWrapping;
  roofTex.repeat.set(6, 5);
  plane(root, 24, 20, new THREE.MeshLambertMaterial({ map: roofTex }), 0, 0, 0, -Math.PI / 2);
  const ledge = mat('#6a6070');
  box(root, 24.4, 1.1, 0.4, ledge, 0, 0.55, -10.2);
  for (const s of [-1, 1]) box(root, 0.4, 1.1, 20.4, ledge, s * 12.2, 0.55, 0);
  const sideW = (24 - (ROOM.maxX - ROOM.minX)) / 2;
  for (const s of [-1, 1]) box(root, sideW, 1.1, 0.4, ledge, s * (ROOM.maxX + sideW / 2), 0.55, 10.2);

  const theme = { stage: '#6b4a32', accent: '#ffb347', frame: '#1a1a1a', seat: '#3b7ea1', roomWall: '#8a3b2e', roomFloor: '#3a3238', roomCeiling: '#2a1f22', roomRoof: '#5a2a22', signColor: '#7ad7ff' };
  buildShared(root, theme);
  // scaffolding behind the screen
  for (const s of [-1, 1]) for (const x of [2.5, 4.7]) box(root, 0.15, 7, 0.15, mat('#777777'), s * x, 3.5, -9.3);
  box(root, 10, 0.15, 0.15, mat('#777777'), 0, 6.6, -9.3);

  // string lights zig-zagging over the audience
  const bulb = new THREE.SphereGeometry(0.07, 8, 6);
  const colors = ['#ffd27a', '#ff7ad9', '#7ad7ff', '#7ee081'].map((c) => basic(c));
  const bulbs = [];
  for (let row = 0; row < 4; row++) {
    const z = -3 + row * 3;
    for (let i = 0; i <= 24; i++) {
      const x = -11 + (22 * i) / 24;
      const sag = Math.cos(((x / 11) * Math.PI) / 2) * 1.0;
      const b = new THREE.Mesh(bulb, colors[(i + row) % 4]);
      b.position.set(x, 5.2 - sag, z);
      root.add(b);
      bulbs.push(b);
    }
  }
  for (const s of [-1, 1]) for (let row = 0; row < 4; row++) box(root, 0.08, 5.3, 0.08, mat('#444444'), s * 11.2, 2.65, -3 + row * 3);

  // water tower + AC units
  const tower = new THREE.Group();
  const tank = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, 2.4, 16), mat('#7a5236'));
  tank.position.y = 4.4;
  const lid = new THREE.Mesh(new THREE.ConeGeometry(1.55, 0.9, 16), mat('#5a3a26'));
  lid.position.y = 6.05;
  tower.add(tank, lid);
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) box(tower, 0.12, 3.2, 0.12, mat('#444444'), x, 1.6, z);
  tower.position.set(-9, 0, 6.5);
  root.add(tower);
  for (const [x, z] of [[9, 6.5], [9, 3.5], [-9.5, -6]]) {
    box(root, 1.6, 1.1, 1.2, mat('#9a9aa6'), x, 0.55, z);
    const fan = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.05, 16), mat('#333333'));
    fan.position.set(x, 1.12, z);
    root.add(fan);
  }

  const room = buildDressingRoom(root, theme);
  return { room, tick: (t) => { bulbs.forEach((b, i) => { b.visible = Math.sin(t * 2 + i * 0.7) > -0.85; }); } };
}

function buildBeachMap(scene, root) {
  scene.background = new THREE.Color('#ff9a6b');
  scene.fog = new THREE.Fog('#ffb38a', 35, 95);
  root.add(skyDome([[0, '#3b2a7a'], [0.3, '#c2508a'], [0.46, '#ff9a6b'], [0.5, '#ffd27a'], [0.52, '#2a6f9a'], [1, '#123a5a']]));
  root.add(new THREE.HemisphereLight('#ffd2b0', '#6a4a3a', 1.5));
  const sunLight = new THREE.DirectionalLight('#ffb070', 0.9);
  sunLight.position.set(0, 6, -20);
  root.add(sunLight);

  // sun setting over the sea, behind the screen
  const sun = new THREE.Mesh(new THREE.CircleGeometry(7, 32), basic('#ffe08a', { fog: false }));
  sun.position.set(10, 4, -80);
  root.add(sun);
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(240, 120), new THREE.MeshLambertMaterial({ color: '#2a6f9a', emissive: '#0a2a44' }));
  sea.rotation.x = -Math.PI / 2;
  sea.position.set(0, -0.15, -70);
  root.add(sea);
  // sand: one big patch with a wet strip near the water
  const sandTex = canvasTexture(256, 256, (ctx) => {
    ctx.fillStyle = '#e8c48a'; ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 1600; i++) { ctx.fillStyle = Math.random() < 0.5 ? '#d9b074' : '#f2d6a4'; ctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2); }
  });
  sandTex.wrapS = sandTex.wrapT = THREE.RepeatWrapping;
  sandTex.repeat.set(10, 10);
  plane(root, 120, 70, new THREE.MeshLambertMaterial({ map: sandTex }), 0, 0, 15, -Math.PI / 2);
  plane(root, 240, 6, mat('#b89466'), 0, -0.05, -22, -Math.PI / 2);
  // rope fence on posts marks the edge of the play area
  const post = mat('#7a5236');
  for (let x = -12; x <= 12; x += 3) for (const z of [-10, 10]) if (!(z === 10 && Math.abs(x) < ROOM.maxX)) box(root, 0.14, 1.0, 0.14, post, x, 0.5, z);
  for (let z = -10; z <= 10; z += 2.5) for (const x of [-12, 12]) box(root, 0.14, 1.0, 0.14, post, x, 0.5, z);
  const rope = mat('#c9a77a');
  box(root, 24, 0.04, 0.04, rope, 0, 0.85, -10);
  for (const s of [-1, 1]) box(root, 0.04, 0.04, 20, rope, s * 12, 0.85, 0);
  for (const s of [-1, 1]) box(root, 12 - ROOM.maxX, 0.04, 0.04, rope, s * (ROOM.maxX + (12 - ROOM.maxX) / 2), 0.85, 10);

  const theme = { stage: '#a4744a', accent: '#ff6f61', frame: '#5a3a26', seat: '#2fb5a8', roomWall: '#f4f0e6', roomFloor: '#c9a06a', roomCeiling: '#e8dcc6', roomRoof: '#ff6f61', signColor: '#ff6f61' };
  buildShared(root, theme);
  // wooden posts holding up the screen
  for (const s of [-1, 1]) box(root, 0.35, 7.2, 0.35, mat('#6a4a32'), s * 4.6, 3.6, -9.1);

  // palm trees
  const trunkMat = mat('#8a6a46'), leafMat = mat('#2f9a4f');
  const palms = [];
  for (const [x, z, h] of [[-10, -7, 6.5], [10, -7.5, 7], [-10.5, 4, 5.5], [10.5, 5, 6], [-7, 9, 5], [7.5, 9, 5.5]]) {
    const palm = new THREE.Group();
    for (let i = 0; i < 6; i++) {
      const seg = new THREE.Mesh(new THREE.CylinderGeometry(0.18 - i * 0.015, 0.22 - i * 0.015, h / 6, 8), trunkMat);
      seg.position.set(Math.sin(i * 0.3) * 0.25 * i * 0.3, h / 12 + (i * h) / 6, 0);
      palm.add(seg);
    }
    const crown = new THREE.Group();
    for (let i = 0; i < 7; i++) {
      const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.35, 2.6, 4), leafMat);
      leaf.geometry.translate(0, 1.3, 0);
      leaf.rotation.set(1.2, (i / 7) * Math.PI * 2, 0, 'YXZ');
      crown.add(leaf);
    }
    crown.position.set(0.4, h, 0);
    palm.add(crown);
    palm.position.set(x, 0, z);
    root.add(palm);
    palms.push(crown);
  }
  // tiki torches with flickering flames
  const flames = [];
  for (const [x, z] of [[-6, -3.5], [6, -3.5], [-6, 5], [6, 5]]) {
    box(root, 0.1, 1.8, 0.1, mat('#5a3a26'), x, 0.9, z);
    box(root, 0.22, 0.3, 0.22, mat('#3a2616'), x, 1.85, z);
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.4, 8), basic('#ffb347'));
    flame.position.set(x, 2.2, z);
    root.add(flame);
    flames.push(flame);
  }
  // surfboards stuck in the sand
  ['#4dd2ff', '#ff7ad9', '#ffd23f'].forEach((c, i) => {
    const board = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 1.6, 4, 10), mat(c));
    board.scale.z = 0.25;
    board.position.set(-9 + i * 0.75, 1.1, -1.5);
    board.rotation.z = (i - 1) * 0.12;
    root.add(board);
  });

  // the dressing room is a striped cabana
  const room = buildDressingRoom(root, theme);
  const stripes = mat('#ff6f61');
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) box(root, 0.02, ROOM.height, 0.5, stripes, s * (ROOM.maxX + 0.21), ROOM.height / 2, 10.75 + i * 1.5);
  return {
    room,
    tick: (t) => {
      flames.forEach((f, i) => { f.scale.y = 0.85 + 0.25 * Math.abs(Math.sin(t * 9 + i * 1.7)); });
      palms.forEach((c, i) => { c.rotation.z = Math.sin(t * 0.8 + i) * 0.05; });
    },
  };
}

const BUILDERS = { studio: buildStudioMap, rooftop: buildRooftopMap, beach: buildBeachMap };

/**
 * Build a map into the scene. Returns { tick(t), dispose(), turntable } —
 * dispose removes it so another map can be built in its place.
 */
export function buildStudio(scene, mapId = DEFAULT_MAP) {
  const root = new THREE.Group();
  root.name = `map:${mapId}`;
  scene.add(root);
  const built = (BUILDERS[mapId] || BUILDERS[DEFAULT_MAP])(scene, root);
  return {
    mapId,
    turntable: built.room.turntable,
    tick: built.tick,
    dispose() {
      scene.remove(root);
      root.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        const m = o.material;
        if (m && !Array.from(matCache.values()).includes(m)) { m.map?.dispose(); m.dispose(); }
      });
    },
  };
}
