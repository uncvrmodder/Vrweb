// The places you can play in, built from primitives (no asset downloads, so
// they load instantly on Quest). Every map shares one layout: the big screen
// and stage at the far end, the audience seats and two consoles in the
// middle, and a door in the back wall to the dressing room, where you
// customize your character. Only the look changes from map to map.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { volumetricBeam, dustInBeam } from './volumetric.js';

export const MAPS = [
  { id: 'studio', name: 'TV Studio', emoji: '📺' },
  { id: 'rooftop', name: 'Rooftop', emoji: '🌃' },
  { id: 'beach', name: 'Sunset Beach', emoji: '🏖' },
  { id: 'snow', name: 'Snow Lodge', emoji: '🏔' },
  { id: 'space', name: 'Space Station', emoji: '🚀' },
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

// Where a head may go: the main floor, the doorway, and the dressing room.
const WALKABLE = [
  { minX: -11, maxX: 11, minZ: -8.2, maxZ: 9.6 },
  { minX: -0.8, maxX: 0.8, minZ: 9.0, maxZ: 10.8 },
  { minX: ROOM.minX + 0.4, maxX: ROOM.maxX - 0.4, minZ: 10.4, maxZ: ROOM.maxZ - 0.4 },
];

// ---- what you bump into ----------------------------------------------------------
// Every map registers its furniture and props as simple solid shapes: boxes
// (which can be turned) and upright cylinders. Bodies are pushed out of them,
// you can step up onto anything low (the stage steps, the stage, a turntable),
// Gorilla Tag hands can grab them, and avatars' legs stand on them.
export const STEP = 0.3; // you can step up onto anything this much higher than your feet
const BODY_R = 0.22; // a body's radius, for bumping into things
const BODY_H = 1.7; // and its height above the feet
let SOLIDS = [];
/** The current map's solid things (for tests and debugging). */
export function solids() { return SOLIDS; }
/** Start a new map: just the things every map has (each map then adds its own). */
function resetSolids() {
  SOLIDS = [];
  solid(0, -6.9, 16, 4.2, 0.5); // the stage
  for (const s of [-1, 1]) {
    solid(s * 6.5, -4.55, 1.4, 0.5, 0.25); // its steps
    solidIn(s * 5.05, -8.3, -s * 0.2, 0, 0, 0.95, 0.75, 3.85, 0.5); // speaker stacks
  }
  for (const st of SEATS) {
    solid(st.x, st.z + 0.47, 0.84, 0.6, 0.7); // seat and armrests
    solid(st.x, st.z + 0.78, 0.7, 0.16, 1.32); // back
  }
  // the producer consoles (built in game.js): the pole and the tilted screen
  for (const c of CONSOLES) {
    solidIn(c.x, c.z, c.ry, 0, 0, 0.3, 0.3, 1.1);
    solidIn(c.x, c.z, c.ry, 0, -0.05, 2.16, 0.42, 2.2, 0.9);
  }
}
/** A solid box w × d centred on (x, z), from `bottom` up to `top`, turned ry around y. */
function solid(x, z, w, d, top, ry = 0, bottom = 0) {
  SOLIDS.push({ x, z, hw: w / 2, hd: d / 2, c: Math.cos(ry), s: Math.sin(ry), y0: bottom, y1: top });
}
/** A solid upright cylinder of radius r at (x, z). */
function solidRound(x, z, r, top, bottom = 0) { SOLIDS.push({ x, z, r, y0: bottom, y1: top }); }
/** A solid box given in the coordinates of a group standing at (gx, gz) turned gry. */
function solidIn(gx, gz, gry, lx, lz, w, d, top, bottom = 0) {
  const c = Math.cos(gry), s = Math.sin(gry);
  solid(gx + lx * c + lz * s, gz - lx * s + lz * c, w, d, top, gry, bottom);
}
/**
 * How far (x, z) is from solid b's outline, and the way out: [distance, outX, outZ].
 * Inside, the distance is negative and the way out is towards the nearest side.
 */
function sideOf(b, x, z) {
  const dx = x - b.x, dz = z - b.z;
  if (b.r != null) {
    const d = Math.hypot(dx, dz) || 1e-6;
    return [d - b.r, dx / d, dz / d];
  }
  const lx = dx * b.c - dz * b.s, lz = dx * b.s + dz * b.c; // into the box's own axes
  const qx = Math.max(-b.hw, Math.min(b.hw, lx)), qz = Math.max(-b.hd, Math.min(b.hd, lz));
  let d, ox, oz;
  if (qx === lx && qz === lz) { // inside: out through the nearest side
    const px = b.hw - Math.abs(lx), pz = b.hd - Math.abs(lz);
    if (px < pz) { d = -px; ox = Math.sign(lx) || 1; oz = 0; } else { d = -pz; ox = 0; oz = Math.sign(lz) || 1; }
  } else {
    d = Math.hypot(lx - qx, lz - qz);
    ox = (lx - qx) / d; oz = (lz - qz) / d;
  }
  return [d, ox * b.c + oz * b.s, -ox * b.s + oz * b.c]; // back to world axes
}

resetSolids();

/** The highest solid top at (x, z) that's no higher than maxY (0 = the floor). */
export function floorUnder(x, z, maxY, margin = 0.08) {
  let g = 0;
  for (const b of SOLIDS) if (b.y1 > g && b.y1 <= maxY && sideOf(b, x, z)[0] <= margin) g = b.y1;
  return g;
}

/** Height of the ground under the body at (x, z); y is the body's current (feet) height. */
export function groundAt(x, z, y) { return floorUnder(x, z, y + STEP); }

/** Keep a point inside the walkable rectangles; returns [x, z]. */
function clampWalk(x, z) {
  let best = null, bestD = Infinity;
  for (const b of WALKABLE) {
    const cx = Math.min(b.maxX, Math.max(b.minX, x)), cz = Math.min(b.maxZ, Math.max(b.minZ, z));
    const d = (cx - x) ** 2 + (cz - z) ** 2;
    if (d === 0) return [x, z];
    if (d < bestD) { bestD = d; best = [cx, cz]; }
  }
  return best;
}

/**
 * Keep a head position (x, z) inside the walkable area; returns [x, z]. With
 * `feet` (the body's feet height) it also pushes the body out of furniture
 * and props it would bump into (not ones low enough to step onto).
 */
export function clampToStudio(x, z, feet) {
  let [cx, cz] = clampWalk(x, z);
  if (feet == null) return [cx, cz];
  for (let k = 0; k < 4; k++) {
    let moved = false;
    for (const b of SOLIDS) {
      if (b.y1 <= feet + STEP || b.y0 >= feet + BODY_H) continue;
      const [d, ox, oz] = sideOf(b, cx, cz);
      if (d >= BODY_R) continue;
      cx += ox * (BODY_R - d + 0.001); cz += oz * (BODY_R - d + 0.001);
      moved = true;
    }
    [cx, cz] = clampWalk(cx, cz);
    if (!moved) break;
  }
  return [cx, cz];
}

/** Is a point (a hand of radius r) touching something solid? Used by Gorilla Tag movement. */
export function solidAt(p, r = 0.1) {
  if (p.y < r) return true; // floor
  for (const b of SOLIDS) if (p.y > b.y0 - r && p.y < b.y1 + r && sideOf(b, p.x, p.z)[0] < r) return true;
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

// ---- building blocks ---------------------------------------------------------
// Everything is Lambert or unlit (cheap on standalone headsets). Depth comes
// from painted-in shading instead of real-time shadows: walls darken towards
// the floor, soft blob shadows sit under furniture, and additive "light pools"
// and beams fake the stage lighting.

const matCache = new Map();
function mat(color, emissive) {
  const key = color + (emissive || '');
  if (!matCache.has(key)) matCache.set(key, new THREE.MeshLambertMaterial({ color, ...(emissive ? { emissive } : {}) }));
  return matCache.get(key);
}
const basic = (color, extra = {}) => new THREE.MeshBasicMaterial({ color, ...extra });
const neon = (color) => new THREE.MeshBasicMaterial({ color, toneMapped: false });
const texMat = (map, extra = {}) => new THREE.MeshLambertMaterial({ map, ...extra });

function canvasTexture(w, h, draw, repeat = null) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
  return t;
}
const rnd = (a, b) => a + Math.random() * (b - a);
function speckle(ctx, w, h, n, colors, size = 2) {
  for (let i = 0; i < n; i++) { ctx.fillStyle = colors[i % colors.length]; ctx.fillRect(Math.random() * w, Math.random() * h, size, size); }
}
/** Darken a canvas towards the bottom (and a little at the top): baked-in ambient occlusion. */
function shade(ctx, w, h, bottom = 0.45, top = 0.2) {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, `rgba(0,0,0,${top})`); g.addColorStop(0.25, 'rgba(0,0,0,0)');
  g.addColorStop(0.8, 'rgba(0,0,0,0)'); g.addColorStop(1, `rgba(0,0,0,${bottom})`);
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
}

// shared soft textures
let radialTex = null, beamTex = null;
function radial() {
  return radialTex ||= canvasTexture(128, 128, (ctx) => {
    const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.4, 'rgba(255,255,255,0.55)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128);
  });
}
function beamGradient() {
  return beamTex ||= canvasTexture(4, 128, (ctx) => {
    const g = ctx.createLinearGradient(0, 0, 0, 128);
    g.addColorStop(0, '#fff'); g.addColorStop(0.15, '#888'); g.addColorStop(1, '#000');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 4, 128);
  });
}
const shadowMats = new Map();
/** A soft dark ellipse on the ground under something. */
function blob(parent, x, z, w, d, opacity = 0.45, y = 0.012) {
  const key = opacity.toFixed(2);
  if (!shadowMats.has(key)) shadowMats.set(key, new THREE.MeshBasicMaterial({ color: '#000', map: radial(), transparent: true, opacity, depthWrite: false }));
  return plane(parent, w, d, shadowMats.get(key), x, y, z, -Math.PI / 2);
}
/** A glowing pool of light on a surface (additive). */
function pool(parent, x, y, z, size, color, opacity = 0.35) {
  const m = new THREE.MeshBasicMaterial({ color, map: radial(), transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  return plane(parent, size, size, m, x, y, z, -Math.PI / 2);
}
/** A halo that always faces you (lamps, torches, the moon). */
function halo(parent, x, y, z, size, color, opacity = 0.6) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ color, map: radial(), transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  s.position.set(x, y, z); s.scale.set(size, size, 1);
  parent.add(s);
  return s;
}
const UP = new THREE.Vector3(0, 1, 0);
/** A cone of light from `from` to `to` (additive, fades towards the floor). */
function beam(parent, from, to, rTop, rBottom, color, opacity = 0.18, dust = 30) {
  // a volumetric cone (see volumetric.js) with dust drifting through it
  const mesh = volumetricBeam(from, to, rTop, rBottom, color, opacity * 1.6);
  parent.add(mesh);
  if (dust) parent.add(dustInBeam(from, to, rTop, rBottom, color, dust));
  return mesh;
}

function box(parent, w, h, d, material, x, y, z, ry = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  m.position.set(x, y, z);
  m.rotation.y = ry;
  parent.add(m);
  return m;
}
/** A box with soft rounded edges: furniture looks far less blocky. */
function rbox(parent, w, h, d, material, x, y, z, ry = 0, r = 0.06) {
  const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2, h / 2, d / 2)), material);
  m.position.set(x, y, z);
  m.rotation.y = ry;
  parent.add(m);
  return m;
}
function cyl(parent, rt, rb, h, material, x, y, z, seg = 16) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), material);
  m.position.set(x, y, z);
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
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(), _p = new THREE.Vector3();
/** Many copies of one mesh in a single draw call. items: {x,y,z, rx,ry,rz, sx,sy,sz, color} */
function instanced(parent, geometry, material, items) {
  const mesh = new THREE.InstancedMesh(geometry, material, items.length);
  items.forEach((it, i) => {
    _e.set(it.rx || 0, it.ry || 0, it.rz || 0);
    _m.compose(_p.set(it.x, it.y, it.z), _q.setFromEuler(_e), _s.set(it.sx ?? it.s ?? 1, it.sy ?? it.s ?? 1, it.sz ?? it.s ?? 1));
    mesh.setMatrixAt(i, _m);
    if (it.color) mesh.setColorAt(i, new THREE.Color(it.color));
  });
  parent.add(mesh);
  return mesh;
}

/** A cable you can see: thin cylinders between each pair of points [a, b, a, b, …]. */
function cable(parent, pairs, color, r = 0.014) {
  const items = [], dir = new THREE.Vector3(), q = new THREE.Quaternion(), e = new THREE.Euler();
  for (let i = 0; i < pairs.length; i += 2) {
    const a = pairs[i], b = pairs[i + 1];
    dir.subVectors(b, a);
    q.setFromUnitVectors(UP, dir.clone().normalize());
    e.setFromQuaternion(q);
    items.push({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: (a.z + b.z) / 2, rx: e.x, ry: e.y, rz: e.z, sx: 1, sy: dir.length(), sz: 1 });
  }
  return instanced(parent, new THREE.CylinderGeometry(r, r, 1, 5, 1, true), mat(color), items);
}

function signTexture(text, color, bg = '#1a0508') {
  return canvasTexture(512, 160, (ctx) => {
    ctx.fillStyle = bg; ctx.fillRect(0, 0, 512, 160);
    ctx.font = `800 ${text.length > 8 ? 64 : 110}px Nunito, system-ui, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.shadowColor = color; ctx.shadowBlur = 30;
    ctx.fillStyle = color; ctx.fillText(text, 256, 86);
    ctx.shadowBlur = 0; ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.fillText(text, 256, 86);
  });
}
/** Neon tube lettering on a transparent background. */
function neonText(text, color, w = 1024, h = 256, font = '800 150px Nunito, system-ui, sans-serif') {
  return canvasTexture(w, h, (ctx) => {
    ctx.font = font; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.shadowColor = color; ctx.shadowBlur = 40; ctx.strokeStyle = color; ctx.lineWidth = 14;
    ctx.strokeText(text, w / 2, h / 2); ctx.strokeText(text, w / 2, h / 2);
    ctx.shadowBlur = 8; ctx.lineWidth = 5; ctx.strokeStyle = '#fff'; ctx.strokeText(text, w / 2, h / 2);
  });
}

function skylineTexture(top = '#0b0b2a', mid = '#3a1d5c', low = '#a3416b') {
  return canvasTexture(1024, 512, (ctx) => {
    const g = ctx.createLinearGradient(0, 0, 0, 512);
    g.addColorStop(0, top); g.addColorStop(0.7, mid); g.addColorStop(1, low);
    ctx.fillStyle = g; ctx.fillRect(0, 0, 1024, 512);
    for (let i = 0; i < 140; i++) { ctx.fillStyle = `rgba(255,255,255,${Math.random() * 0.8})`; ctx.fillRect(Math.random() * 1024, Math.random() * 230, 2, 2); }
    for (const [shadeC, minH, maxH, win] of [['#1d1538', 160, 330, 0.18], ['#0f0a20', 100, 260, 0.35]]) {
      let x = -20;
      while (x < 1024) {
        const w = rnd(30, 80), h = rnd(minH, maxH);
        ctx.fillStyle = shadeC; ctx.fillRect(x, 512 - h, w, h);
        if (Math.random() < 0.25) ctx.fillRect(x + w / 2 - 2, 512 - h - 30, 4, 30); // antenna
        for (let wy = 512 - h + 8; wy < 500; wy += 12) for (let wx = x + 5; wx < x + w - 6; wx += 9) {
          if (Math.random() < win) { ctx.fillStyle = Math.random() < 0.8 ? '#ffd27a' : '#7ad7ff'; ctx.fillRect(wx, wy, 4, 6); }
        }
        x += w + rnd(0, 6);
      }
    }
  });
}

/** A sky dome with a vertical gradient (open-air maps). */
function skyDome(stops) {
  const tex = canvasTexture(4, 256, (ctx) => {
    const g = ctx.createLinearGradient(0, 0, 0, 256);
    stops.forEach(([at, c]) => g.addColorStop(at, c));
    ctx.fillStyle = g; ctx.fillRect(0, 0, 4, 256);
  });
  return new THREE.Mesh(new THREE.SphereGeometry(90, 24, 16), new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, fog: false, depthWrite: false }));
}
function stars(parent, n, minY = 10) {
  const pos = [];
  for (let i = 0; i < n; i++) {
    const th = Math.random() * Math.PI * 2, ph = Math.acos(rnd(0.12, 1));
    pos.push(85 * Math.sin(ph) * Math.cos(th), Math.max(minY, 85 * Math.cos(ph)), 85 * Math.sin(ph) * Math.sin(th));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const pts = new THREE.Points(g, new THREE.PointsMaterial({ color: '#ffffff', size: 1.6, sizeAttenuation: false, fog: false, transparent: true, opacity: 0.85 }));
  parent.add(pts);
  return pts;
}

// ---- textures ------------------------------------------------------------------

function tileFloor(base, line, repeat) {
  return canvasTexture(256, 256, (ctx) => {
    ctx.fillStyle = base; ctx.fillRect(0, 0, 256, 256);
    speckle(ctx, 256, 256, 900, ['rgba(255,255,255,0.025)', 'rgba(0,0,0,0.06)'], 3);
    const g = ctx.createLinearGradient(0, 0, 256, 256);
    g.addColorStop(0, 'rgba(255,255,255,0.05)'); g.addColorStop(0.5, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(255,255,255,0.04)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = line; ctx.lineWidth = 3;
    ctx.strokeRect(0, 0, 128, 128); ctx.strokeRect(128, 0, 128, 128); ctx.strokeRect(0, 128, 128, 128); ctx.strokeRect(128, 128, 128, 128);
  }, repeat);
}
function planks(base, dark, repeat) {
  return canvasTexture(256, 256, (ctx) => {
    ctx.fillStyle = base; ctx.fillRect(0, 0, 256, 256);
    for (let r = 0; r < 8; r++) {
      const off = (r % 2) * 90 + rnd(0, 30);
      for (let x = -off; x < 256; x += 180) {
        ctx.fillStyle = `rgba(${Math.random() < 0.5 ? '255,255,255' : '0,0,0'},${rnd(0.02, 0.1)})`;
        ctx.fillRect(x, r * 32, 178, 30);
        ctx.fillStyle = dark; ctx.fillRect(x + 178, r * 32, 2, 32);
      }
      ctx.fillStyle = dark; ctx.fillRect(0, r * 32 + 30, 256, 2);
      ctx.strokeStyle = 'rgba(0,0,0,0.08)'; ctx.lineWidth = 1;
      for (let k = 0; k < 3; k++) { const y = r * 32 + rnd(4, 26); ctx.beginPath(); ctx.moveTo(0, y); ctx.bezierCurveTo(80, y + rnd(-3, 3), 170, y + rnd(-3, 3), 256, y); ctx.stroke(); }
    }
  }, repeat);
}
function concrete(repeat) {
  return canvasTexture(512, 512, (ctx) => {
    ctx.fillStyle = '#56535e'; ctx.fillRect(0, 0, 512, 512);
    speckle(ctx, 512, 512, 6000, ['#4c4954', '#615e69', '#5a5762', '#47444f'], 2);
    for (let i = 0; i < 10; i++) {
      ctx.fillStyle = 'rgba(30,28,36,0.12)';
      ctx.beginPath(); ctx.ellipse(rnd(0, 512), rnd(0, 512), rnd(20, 70), rnd(10, 40), rnd(0, 3), 0, Math.PI * 2); ctx.fill();
    }
    ctx.strokeStyle = '#2e2c34'; ctx.lineWidth = 5;
    for (const i of [0, 256, 512]) { ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 512); ctx.stroke(); ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(512, i); ctx.stroke(); }
    ctx.strokeStyle = 'rgba(20,20,26,0.5)'; ctx.lineWidth = 1.5;
    for (let i = 0; i < 6; i++) { let x = rnd(0, 512), y = rnd(0, 512); ctx.beginPath(); ctx.moveTo(x, y); for (let k = 0; k < 5; k++) { x += rnd(-30, 30); y += rnd(-30, 30); ctx.lineTo(x, y); } ctx.stroke(); }
  }, repeat);
}
function brick(base, mortar, repeat) {
  return canvasTexture(256, 256, (ctx) => {
    ctx.fillStyle = mortar; ctx.fillRect(0, 0, 256, 256);
    for (let r = 0; r < 8; r++) for (let c = -1; c < 5; c++) {
      const x = c * 64 + (r % 2) * 32;
      const k = rnd(-18, 18);
      ctx.fillStyle = base; ctx.fillRect(x + 2, r * 32 + 2, 60, 28);
      ctx.fillStyle = k > 0 ? `rgba(255,255,255,${k / 300})` : `rgba(0,0,0,${-k / 160})`; ctx.fillRect(x + 2, r * 32 + 2, 60, 28);
    }
    speckle(ctx, 256, 256, 600, ['rgba(0,0,0,0.15)', 'rgba(255,255,255,0.06)'], 2);
  }, repeat);
}
function acousticWall(base, panel, repeatX) {
  return canvasTexture(256, 512, (ctx, W, H) => {
    ctx.fillStyle = base; ctx.fillRect(0, 0, W, H);
    for (let r = 0; r < 4; r++) for (let c = 0; c < 2; c++) {
      const x = c * 128 + 8, y = 40 + r * 108;
      const g = ctx.createLinearGradient(x, y, x + 112, y + 96);
      g.addColorStop(0, panel); g.addColorStop(1, base);
      ctx.fillStyle = g; ctx.fillRect(x, y, 112, 96);
      ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 3; ctx.strokeRect(x, y, 112, 96);
    }
    shade(ctx, W, H, 0.55, 0.35);
  }, [repeatX, 1]);
}
function curtain(color, repeatX) {
  return canvasTexture(256, 256, (ctx) => {
    for (let x = 0; x < 256; x++) {
      const k = 0.55 + 0.45 * Math.sin((x / 256) * Math.PI * 8) ** 2;
      ctx.fillStyle = color; ctx.globalAlpha = 1; ctx.fillRect(x, 0, 1, 256);
      ctx.fillStyle = `rgba(0,0,0,${1 - k})`; ctx.fillRect(x, 0, 1, 256);
    }
    shade(ctx, 256, 256, 0.5, 0.4);
  }, [repeatX, 1]);
}
function wallpaper(base, ink, repeat) {
  return canvasTexture(256, 256, (ctx) => {
    ctx.fillStyle = base; ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = ink;
    for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) {
      const x = c * 64 + (r % 2) * 32 + 32, y = r * 64 + 32;
      ctx.save(); ctx.translate(x, y); ctx.rotate(Math.PI / 4); ctx.fillRect(-7, -7, 14, 14); ctx.restore();
    }
    for (let x = 0; x < 256; x += 64) { ctx.globalAlpha = 0.35; ctx.fillRect(x, 0, 2, 256); ctx.globalAlpha = 1; }
    shade(ctx, 256, 256, 0.3, 0.15);
  }, repeat);
}
function windowGrid(lit = 0.3, base = '#141024') {
  return canvasTexture(128, 256, (ctx) => {
    ctx.fillStyle = base; ctx.fillRect(0, 0, 128, 256);
    for (let y = 6; y < 250; y += 14) for (let x = 6; x < 124; x += 12) {
      const r = Math.random();
      ctx.fillStyle = r < lit ? (Math.random() < 0.8 ? '#ffcf7a' : '#86d8ff') : 'rgba(255,255,255,0.04)';
      ctx.fillRect(x, y, 7, 9);
    }
  });
}

// ---- the parts every map has (styled per map) --------------------------------

function buildShared(root, theme) {
  // stage: a rounded deck with a glowing lip, steps at each side
  rbox(root, 16, 0.5, 4.2, theme.stageMat || mat(theme.stage), 0, 0.25, -6.9, 0, 0.08);
  box(root, 16.02, 0.05, 0.05, neon(theme.accent), 0, 0.47, -4.79);
  box(root, 16.02, 0.03, 0.03, neon(theme.accent2 || theme.accent), 0, 0.06, -4.78);
  for (const s of [-1, 1]) {
    rbox(root, 1.4, 0.25, 0.5, mat(theme.stage), s * 6.5, 0.125, -4.55, 0, 0.04);
    box(root, 1.2, 0.02, 0.02, neon(theme.accent), s * 6.5, 0.255, -4.31);
  }
  blob(root, 0, -4.4, 17, 1.4, 0.4);
  // two follow-spots high in the front corners, crossing on the stage, each on
  // a tall stand with a tripod foot
  const stand = mat('#2a2a32');
  for (const s of [-1, 1]) {
    const lamp = [s * 9.5, 7.2, -1.5], target = [-s * 2.2, 0.5, -6.6];
    cyl(root, 0.05, 0.06, lamp[1] - 0.05, stand, lamp[0], (lamp[1] - 0.05) / 2, lamp[2], 10);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + 0.5;
      const leg = box(root, 0.05, 0.75, 0.05, stand, lamp[0] + Math.cos(a) * 0.26, 0.33, lamp[2] + Math.sin(a) * 0.26);
      leg.rotation.set(-Math.sin(a) * 0.75, 0, Math.cos(a) * 0.75);
    }
    box(root, 0.06, 0.06, 0.5, stand, lamp[0], lamp[1] - 0.05, lamp[2]); // yoke the can hangs in
    blob(root, lamp[0], lamp[2], 1.0, 1.0, 0.4);
    solidRound(lamp[0], lamp[2], 0.3, lamp[1]);
    const can = cyl(root, 0.2, 0.28, 0.5, mat('#1d1d22'), lamp[0], lamp[1] + 0.12, lamp[2], 12);
    can.rotation.z = s * 0.9;
    halo(root, lamp[0], lamp[1], lamp[2], 1.1, theme.spot || '#fff2d6', 0.75);
    beam(root, lamp, target, 0.18, 1.3, theme.spot || '#fff2d6', 0.065, 60);
    pool(root, target[0], 0.515, target[2], 3.0, theme.spot || '#fff2d6', 0.28);
  }

  // big screen: a thick bezel, a soft glow around it, speaker stacks either side
  rbox(root, SCREEN.w + 0.5, SCREEN.h + 0.5, 0.3, mat(theme.frame), 0, SCREEN.y, SCREEN.z - 0.16, 0, 0.1);
  halo(root, 0, SCREEN.y, SCREEN.z - 0.5, 13, theme.screenGlow || '#5a6cff', 0.18).userData.keepLit = true;
  const spk = canvasTexture(128, 256, (ctx) => {
    ctx.fillStyle = '#16151c'; ctx.fillRect(0, 0, 128, 256);
    for (const [y, r] of [[60, 42], [150, 42], [222, 20]]) {
      const g = ctx.createRadialGradient(64, y, 2, 64, y, r);
      g.addColorStop(0, '#5a5866'); g.addColorStop(0.3, '#222'); g.addColorStop(0.85, '#0b0b0e'); g.addColorStop(1, '#333');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(64, y, r, 0, Math.PI * 2); ctx.fill();
    }
  });
  for (const s of [-1, 1]) {
    const g = new THREE.Group();
    rbox(g, 0.95, 2.3, 0.75, mat('#1b1a22'), 0, 1.15, 0, 0, 0.05);
    plane(g, 0.85, 2.15, texMat(spk), 0, 1.15, 0.38);
    rbox(g, 0.75, 1.0, 0.6, mat('#1b1a22'), 0, 2.85, 0, 0, 0.05);
    plane(g, 0.65, 0.9, texMat(spk), 0, 2.85, 0.31);
    g.position.set(s * 5.05, 0.5, -8.3);
    g.rotation.y = -s * 0.2;
    root.add(g);
  }

  // audience seats: cushioned theatre chairs with armrests on a metal base
  const seatMat = mat(theme.seat), seatDark = mat(theme.seatDark || '#222222');
  const cushion = new RoundedBoxGeometry(0.66, 0.14, 0.58, 2, 0.06);
  const back = new RoundedBoxGeometry(0.66, 0.78, 0.12, 2, 0.06);
  const arm = new RoundedBoxGeometry(0.08, 0.08, 0.5, 2, 0.03);
  const base = new THREE.BoxGeometry(0.46, 0.38, 0.4);
  const items = (fn) => SEATS.map((s) => fn(s.x, s.z + 0.45));
  instanced(root, cushion, seatMat, items((x, z) => ({ x, y: 0.46, z })));
  instanced(root, back, seatMat, items((x, z) => ({ x, y: 0.9, z: z + 0.3, rx: -0.12 })));
  instanced(root, arm, seatDark, items((x, z) => [{ x: x - 0.38, y: 0.66, z }, { x: x + 0.38, y: 0.66, z }]).flat());
  instanced(root, new THREE.BoxGeometry(0.05, 0.62, 0.05), seatDark, items((x, z) => [{ x: x - 0.38, y: 0.31, z }, { x: x + 0.38, y: 0.31, z }]).flat());
  instanced(root, base, seatDark, items((x, z) => ({ x, y: 0.2, z })));
  SEATS.forEach((s) => {
    blob(root, s.x, s.z + 0.45, 1.2, 1.1, 0.5);
  });
}

/** The dressing room: walls, floor, door, sign, vanity mirror, turntable and props. */
function buildDressingRoom(root, theme) {
  const { minX, maxX, minZ, maxZ, height, doorHalf, doorHeight } = ROOM;
  const w = maxX - minX, d = maxZ - minZ, cz = (minZ + maxZ) / 2;
  const outside = mat(theme.roomOutside || theme.roomWall);
  const paper = texMat(wallpaper(theme.roomWall, theme.roomInk || 'rgba(255,255,255,0.12)', [3, 1.5]));
  const paperSide = texMat(wallpaper(theme.roomWall, theme.roomInk || 'rgba(255,255,255,0.12)', [2.25, 1.5]));
  // floor (wood) + rug, ceiling
  plane(root, w, d, texMat(planks(theme.roomFloor, 'rgba(0,0,0,0.35)', [2, 1.5])), 0, 0.004, cz, -Math.PI / 2);
  plane(root, w, d, mat(theme.roomCeiling || '#0d0a18'), 0, height, cz, Math.PI / 2);
  // outer shell (thin boxes) + inner wallpapered faces
  box(root, 0.2, height, d, outside, minX - 0.1, height / 2, cz);
  box(root, 0.2, height, d, outside, maxX + 0.1, height / 2, cz);
  box(root, w + 0.4, height, 0.2, outside, 0, height / 2, maxZ + 0.1);
  box(root, w + 0.4, 0.2, d + 0.2, mat(theme.roomRoof || theme.roomWall), 0, height + 0.1, cz);
  plane(root, d, height, paperSide, minX + 0.005, height / 2, cz, 0, Math.PI / 2);
  plane(root, d, height, paperSide, maxX - 0.005, height / 2, cz, 0, -Math.PI / 2);
  plane(root, w, height, paper, 0, height / 2, maxZ - 0.005, 0, Math.PI);
  // skirting + crown trim inside
  const trim = mat(theme.roomTrim || '#f2e6d0');
  for (const s of [-1, 1]) {
    box(root, 0.03, 0.14, d, trim, s * (maxX - 0.02), 0.07, cz);
    box(root, 0.06, 0.1, d, trim, s * (maxX - 0.03), height - 0.05, cz);
  }
  box(root, w, 0.14, 0.03, trim, 0, 0.07, maxZ - 0.02);
  box(root, w, 0.1, 0.06, trim, 0, height - 0.05, maxZ - 0.03);
  // front wall with a doorway
  const sideW = (w - doorHalf * 2) / 2;
  for (const s of [-1, 1]) box(root, sideW + 0.2, height, 0.2, outside, s * (doorHalf + sideW / 2 + 0.1), height / 2, minZ + 0.1);
  box(root, doorHalf * 2, height - doorHeight, 0.2, outside, 0, doorHeight + (height - doorHeight) / 2, minZ + 0.1);
  for (const s of [-1, 1]) plane(root, sideW, height, paperSide, s * (doorHalf + sideW / 2), height / 2, minZ + 0.205);
  // door frame + glowing sign over the door (both sides) + a strip of light on the floor
  for (const s of [-1, 1]) rbox(root, 0.14, doorHeight, 0.34, mat(theme.accent), s * doorHalf, doorHeight / 2, minZ + 0.1, 0, 0.03);
  rbox(root, doorHalf * 2 + 0.28, 0.14, 0.34, mat(theme.accent), 0, doorHeight, minZ + 0.1, 0, 0.03);
  const signTex = signTexture('DRESSING ROOM', theme.signColor || '#ffd23f');
  const signMat = new THREE.MeshBasicMaterial({ map: signTex, toneMapped: false });
  rbox(root, 2.36, 0.82, 0.08, mat('#141018'), 0, doorHeight + 0.5, minZ - 0.06, 0, 0.04);
  plane(root, 2.2, 0.69, signMat, 0, doorHeight + 0.5, minZ - 0.105, 0, Math.PI);
  plane(root, 2.2, 0.69, signMat, 0, doorHeight + 0.5, minZ + 0.22);
  halo(root, 0, doorHeight + 0.5, minZ - 0.4, 3, theme.signColor || '#ffd23f', 0.25);
  pool(root, 0, 0.01, minZ - 0.6, 3, theme.signColor || '#ffd23f', 0.18);

  // vanity: a mirror-framed panel with bulbs round three sides, a table beneath
  const p = DRESSING.panel;
  rbox(root, p.w + 0.36, p.h + 0.36, 0.06, mat(theme.vanityFrame || '#e9d9b5'), p.x, p.y, p.z + 0.05, 0, 0.05);
  const bulbs = [];
  for (let i = 0; i <= 9; i++) bulbs.push({ x: p.x - p.w / 2 - 0.05 + ((p.w + 0.1) * i) / 9, y: p.y + p.h / 2 + 0.1, z: p.z - 0.02 });
  for (let i = 0; i <= 4; i++) for (const s of [-1, 1]) bulbs.push({ x: p.x + s * (p.w / 2 + 0.1), y: p.y - p.h / 2 + (p.h * i) / 4, z: p.z - 0.02 });
  instanced(root, new THREE.SphereGeometry(0.055, 10, 8), neon('#fff3c4'), bulbs);
  halo(root, p.x, p.y + p.h / 2 + 0.1, p.z - 0.15, 3.2, '#fff0c0', 0.12);
  rbox(root, p.w + 0.2, 0.08, 0.55, mat(theme.vanityTable || '#7a4a2e'), p.x, 0.8, p.z - 0.3, 0, 0.03);
  for (const s of [-1, 1]) box(root, 0.06, 0.76, 0.06, mat('#3a2a20'), p.x + s * (p.w / 2 - 0.05), 0.38, p.z - 0.5);
  solid(p.x, p.z - 0.3, p.w + 0.2, 0.6, 0.84);
  [['#ff7ad9', -0.9], ['#7ad7ff', -0.7], ['#ffd23f', 0.85]].forEach(([c, dx]) => cyl(root, 0.05, 0.06, 0.18, mat(c), p.x + dx, 0.93, p.z - 0.25, 10));
  pool(root, p.x, 0.01, p.z - 0.9, 3.4, '#fff0c0', 0.16);
  // stool in front of it
  cyl(root, 0.26, 0.26, 0.1, mat(theme.seat), p.x, 0.55, p.z - 1.05, 20);
  cyl(root, 0.04, 0.04, 0.5, mat('#888888'), p.x, 0.25, p.z - 1.05, 8);
  blob(root, p.x, p.z - 1.05, 0.8, 0.8, 0.4);
  solidRound(p.x, p.z - 1.05, 0.26, 0.6);

  // turntable for your preview: a rug, a lit platform and a ring light above
  const m = DRESSING.mannequin;
  plane(root, 2.4, 2.4, basic(theme.rug || '#5b2a6e'), m.x, 0.008, m.z, -Math.PI / 2).geometry = new THREE.CircleGeometry(1.2, 40);
  const turntable = new THREE.Group();
  cyl(turntable, 0.78, 0.82, 0.12, mat(theme.accent), 0, 0.06, 0, 36);
  const stripes = new THREE.Mesh(new THREE.TorusGeometry(0.8, 0.018, 6, 48), neon(theme.signColor || '#ffd23f'));
  stripes.rotation.x = Math.PI / 2; stripes.position.y = 0.1;
  turntable.add(stripes);
  for (let i = 0; i < 8; i++) box(turntable, 0.12, 0.012, 0.03, mat('#ffffff'), Math.cos((i / 8) * Math.PI * 2) * 0.62, 0.125, Math.sin((i / 8) * Math.PI * 2) * 0.62, -(i / 8) * Math.PI * 2);
  turntable.position.set(m.x, 0, m.z);
  root.add(turntable);
  solidRound(m.x, m.z, 0.82, 0.12); // low enough to step up onto
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.035, 8, 40), neon('#ffffff'));
  ring.rotation.x = Math.PI / 2; ring.position.set(m.x, height - 0.35, m.z);
  root.add(ring);
  box(root, 0.02, 0.33, 0.02, mat('#333333'), m.x, height - 0.17, m.z);
  beam(root, [m.x, height - 0.35, m.z], [m.x, 0.1, m.z], 0.5, 0.9, '#fff6e0', 0.08);
  pool(root, m.x, 0.13, m.z, 2.2, '#fff6e0', 0.22);

  // clothes rail with hanging shirts and a hat shelf on the left wall
  const rail = mat('#b8b8c0');
  for (const z of [11.0, 13.4]) box(root, 0.05, 1.75, 0.05, rail, -3.45, 0.875, z);
  box(root, 0.05, 0.05, 2.45, rail, -3.45, 1.75, 12.2);
  const shirt = new RoundedBoxGeometry(0.5, 0.7, 0.08, 2, 0.04);
  instanced(root, shirt, mat('#ffffff'), ['#ff5d73', '#4dd2ff', '#ffd23f', '#7ee081', '#c18cff', '#ff9f43', '#5ef0d0'].map((c, i) => ({ x: -3.42, y: 1.33, z: 11.25 + i * 0.32, ry: Math.PI / 2 + rnd(-0.15, 0.15), color: c })));
  blob(root, -3.4, 12.2, 1.0, 2.8, 0.35);
  solid(-3.45, 12.2, 0.55, 2.6, 1.8);
  // hat shelf on two brackets
  rbox(root, 0.36, 0.05, 1.8, mat(theme.vanityTable || '#7a4a2e'), -3.8, 2.35, 14.6, 0, 0.02);
  for (const z of [13.9, 15.3]) {
    box(root, 0.3, 0.04, 0.04, mat('#3a2a20'), -3.83, 2.3, z);
    const brace = box(root, 0.04, 0.36, 0.04, mat('#3a2a20'), -3.84, 2.17, z);
    brace.rotation.z = -0.7;
  }
  ['#ff5d73', '#4dd2ff', '#ffd23f'].forEach((c, i) => {
    const hat = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.34, 14), mat(c));
    hat.position.set(-3.8, 2.55, 14.0 + i * 0.6);
    root.add(hat);
  });
  // posters on the right wall
  const poster = (title, sub, bg, fg) => canvasTexture(256, 360, (ctx) => {
    ctx.fillStyle = bg; ctx.fillRect(0, 0, 256, 360);
    ctx.fillStyle = 'rgba(255,255,255,0.15)';
    for (let i = 0; i < 12; i++) { ctx.beginPath(); ctx.moveTo(128, 170); ctx.arc(128, 170, 260, (i / 12) * Math.PI * 2, ((i + 0.5) / 12) * Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = fg; ctx.beginPath(); ctx.ellipse(128, 180, 55, 80, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(108, 150, 16, 0, 7); ctx.arc(148, 150, 16, 0, 7); ctx.fill();
    ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(110, 153, 7, 0, 7); ctx.arc(146, 153, 7, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.font = '800 34px Nunito, system-ui, sans-serif'; ctx.fillText(title, 128, 52);
    ctx.font = '700 20px Nunito, system-ui, sans-serif'; ctx.fillText(sub, 128, 320);
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 8; ctx.strokeRect(4, 4, 248, 352);
  });
  [['STAR', 'BEAN OF THE MONTH', '#c2185b', '#ffd23f', 11.4], ['DUB IT!', 'TONIGHT · LIVE', '#1e4fa8', '#7ee081', 12.9]].forEach(([t, s2, bg, fg, z]) => {
    plane(root, 0.9, 1.26, new THREE.MeshLambertMaterial({ map: poster(t, s2, bg, fg) }), maxX - 0.02, 2.0, z, 0, -Math.PI / 2);
  });
  // a plant in the corner and a ceiling lamp
  cyl(root, 0.22, 0.17, 0.4, mat('#c8643c'), 3.4, 0.2, 15.4, 14);
  for (let i = 0; i < 6; i++) {
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), mat(i % 2 ? '#2f8f4f' : '#3aa85c'));
    leaf.scale.set(0.6, 1.4, 0.3);
    leaf.position.set(3.4 + Math.cos(i) * 0.15, 0.7 + (i % 3) * 0.12, 15.4 + Math.sin(i) * 0.15);
    leaf.rotation.set(Math.cos(i) * 0.4, i, Math.sin(i) * 0.4);
    root.add(leaf);
  }
  blob(root, 3.4, 15.4, 0.8, 0.8, 0.4);
  solidRound(3.4, 15.4, 0.26, 1.1);
  cyl(root, 0.35, 0.35, 0.04, neon('#fff6e0'), 0, height - 0.03, 12.2, 24);
  pool(root, 0, 0.01, 12.2, 4.5, '#fff6e0', 0.14);
  return { turntable };
}

// ---- the three maps ------------------------------------------------------------

function buildStudioMap(scene, root) {
  scene.background = new THREE.Color('#0b0816');
  scene.fog = new THREE.Fog('#0b0816', 20, 44);
  root.add(new THREE.HemisphereLight('#b3a6ff', '#3a2a50', 1.35));
  const key = new THREE.DirectionalLight('#ffe6c7', 0.85);
  key.position.set(3, 10, 6);
  root.add(key);

  // floor: polished tiles, a carpet for the audience with LED edges
  plane(root, 24, 20, texMat(tileFloor('#1d1933', 'rgba(0,0,0,0.45)', [6, 5])), 0, 0, 0, -Math.PI / 2);
  const carpet = canvasTexture(512, 384, (ctx, W, H) => {
    ctx.fillStyle = '#5a1d3a'; ctx.fillRect(0, 0, W, H);
    speckle(ctx, W, H, 3000, ['rgba(0,0,0,0.12)', 'rgba(255,255,255,0.04)'], 2);
    ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 6; ctx.strokeRect(16, 16, W - 32, H - 32);
    ctx.strokeStyle = 'rgba(255,210,63,0.4)'; ctx.lineWidth = 2; ctx.strokeRect(30, 30, W - 60, H - 60);
    ctx.fillStyle = 'rgba(255,210,63,0.12)'; ctx.font = '600 120px Fredoka, Nunito, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('DNL', W / 2, H / 2);
  });
  plane(root, 9.5, 7, texMat(carpet), 0, 0.006, 2.2, -Math.PI / 2);
  for (const s of [-1, 1]) box(root, 0.04, 0.02, 7, neon('#ff5d73'), s * 4.77, 0.012, 2.2);

  // walls: acoustic panels, a curtain behind the screen, neon strips
  const sideWall = texMat(acousticWall('#211a38', '#33285a', 5));
  for (const s of [-1, 1]) plane(root, 20, 8, sideWall, s * 12, 4, 0, 0, -s * Math.PI / 2);
  plane(root, 24, 8, texMat(curtain('#4a1240', 10)), 0, 4, -9);
  const half = ROOM.maxX + 0.2, sideW = 12 - half;
  const backWall = texMat(acousticWall('#211a38', '#33285a', 2));
  for (const s of [-1, 1]) plane(root, sideW, 8, backWall, s * (half + sideW / 2), 4, 10, 0, Math.PI);
  plane(root, half * 2, 8 - ROOM.height - 0.2, mat('#1b1530'), 0, ROOM.height + 0.2 + (8 - ROOM.height - 0.2) / 2, 10, 0, Math.PI);
  for (const s of [-1, 1]) {
    box(root, 0.03, 0.05, 20, neon('#ff5d73'), s * 11.97, 0.12, 0);
    box(root, 0.03, 0.05, 20, neon('#4dd2ff'), s * 11.97, 7.6, 0);
  }
  box(root, 24, 0.05, 0.03, neon('#4dd2ff'), 0, 7.6, -8.97);
  // ceiling with soft light panels
  plane(root, 24, 20, mat('#0d0a18'), 0, 8, 0, Math.PI / 2);
  const panels = [];
  for (let x = -9; x <= 9; x += 4.5) for (const z of [0.5, 5.5]) panels.push({ x, y: 7.98, z, rx: Math.PI / 2 });
  instanced(root, new THREE.PlaneGeometry(1.6, 1.6), basic('#3a3160'), panels);

  const theme = { stage: '#2e2550', stageMat: texMat(planks('#2c2348', 'rgba(0,0,0,0.4)', [8, 2])), accent: '#ff5d73', accent2: '#4dd2ff', frame: '#0a0a0f', seat: '#a3233f', seatDark: '#2a1a2a', roomWall: '#3b2350', roomInk: 'rgba(255,190,240,0.14)', roomFloor: '#5a3a2a', roomCeiling: '#140d22', roomOutside: '#2a1d3d', signColor: '#ffd23f', rug: '#6a2a5e' };
  buildShared(root, theme);

  // city view windows either side of the screen, with frames and mullions
  const sky = skylineTexture();
  for (const s of [-1, 1]) {
    plane(root, 6.4, 5.5, new THREE.MeshBasicMaterial({ map: sky, toneMapped: false }), s * 8.4, 3.7, -8.95);
    const frameM = mat('#121018');
    box(root, 6.7, 0.18, 0.2, frameM, s * 8.4, 0.95, -8.9); box(root, 6.7, 0.18, 0.2, frameM, s * 8.4, 6.45, -8.9);
    for (const dx of [-3.25, -1.08, 1.08, 3.25]) box(root, 0.12, 5.5, 0.15, frameM, s * 8.4 + dx, 3.7, -8.9);
    box(root, 6.5, 0.08, 0.12, frameM, s * 8.4, 3.0, -8.9);
  }
  const onAir = plane(root, 2.2, 0.69, new THREE.MeshBasicMaterial({ map: signTexture('ON AIR', '#ff2a45'), toneMapped: false }), 0, 7.3, -8.85);
  onAir.userData.keepLit = true; // stays lit when the lights go out: we're on air!
  rbox(root, 2.4, 0.86, 0.1, mat('#18121a'), 0, 7.3, -8.92, 0, 0.04);
  const onAirGlow = halo(root, 0, 7.3, -8.6, 3.5, '#ff2a45', 0.3);

  // host desk + guest couch + plants + a mic stand on stage
  const desk = new THREE.Group();
  rbox(desk, 2.7, 0.1, 1.15, mat('#c9a06a'), 0, 1.0, 0, 0, 0.04);
  rbox(desk, 2.4, 0.95, 0.9, mat('#3a2a5c'), 0, 0.5, 0, 0, 0.06);
  box(desk, 2.42, 0.03, 0.02, neon('#ffd23f'), 0, 0.08, 0.46);
  plane(desk, 1.6, 0.4, new THREE.MeshBasicMaterial({ map: signTexture('DNL', '#ffd23f'), toneMapped: false }), 0, 0.55, 0.455);
  cyl(desk, 0.06, 0.07, 0.14, mat('#ff5d73'), 0.8, 1.12, 0.1, 10);
  desk.position.set(5.6, 0.5, -6.6);
  desk.rotation.y = -0.35;
  root.add(desk);
  solidIn(5.6, -6.6, -0.35, 0, 0, 2.7, 1.15, 1.55, 0.5);
  rbox(root, 0.62, 0.55, 0.62, mat('#3a2a5c'), 6.1, 0.78, -7.7, 0, 0.12);
  solid(6.1, -7.75, 0.62, 0.72, 1.55, 0, 0.5);
  rbox(root, 0.62, 0.7, 0.12, mat('#3a2a5c'), 6.1, 1.2, -8.0, 0, 0.05);
  blob(root, 5.6, -6.6, 3.2, 1.6, 0.45, 0.505);
  const couch = new THREE.Group();
  const couchM = mat('#2f6f8f'), couchD = mat('#28607c');
  rbox(couch, 2.8, 0.42, 0.95, couchD, 0, 0.3, 0, 0, 0.1);
  for (const x of [-0.68, 0.68]) rbox(couch, 1.3, 0.16, 0.85, couchM, x, 0.58, 0.04, 0, 0.07);
  rbox(couch, 2.8, 0.8, 0.28, couchD, 0, 0.8, -0.36, 0, 0.12);
  for (const s of [-1, 1]) rbox(couch, 0.28, 0.62, 0.95, couchD, s * 1.4, 0.55, 0, 0, 0.12);
  rbox(couch, 0.45, 0.42, 0.14, mat('#ffd23f'), -0.9, 0.85, -0.18, 0, 0.07).rotation.z = 0.2;
  couch.position.set(-5.6, 0.5, -6.8);
  couch.rotation.y = 0.35;
  root.add(couch);
  solidIn(-5.6, -6.8, 0.35, 0, 0.05, 2.8, 0.85, 1.16, 0.5); // seat
  solidIn(-5.6, -6.8, 0.35, 0, -0.36, 2.8, 0.3, 1.7, 0.5); // back
  blob(root, -5.6, -6.8, 3.4, 1.6, 0.45, 0.505);
  for (const [x, z] of [[-7.6, -7.6], [7.6, -5.6], [-11, 9], [11, 9]]) {
    const y0 = z < -4.8 && Math.abs(x) < 8 ? 0.5 : 0;
    cyl(root, 0.32, 0.25, 0.55, mat('#e8e0d0'), x, y0 + 0.275, z, 16);
    for (let i = 0; i < 7; i++) {
      const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.3, 8, 6), mat(i % 2 ? '#2f8f4f' : '#3aa85c'));
      leaf.scale.set(0.5, 1.5, 0.25);
      leaf.position.set(x + Math.cos(i * 0.9) * 0.18, y0 + 0.95 + (i % 3) * 0.15, z + Math.sin(i * 0.9) * 0.18);
      leaf.rotation.set(Math.cos(i * 0.9) * 0.5, i * 0.9, Math.sin(i * 0.9) * 0.5);
      root.add(leaf);
    }
    blob(root, x, z, 1, 1, 0.45, y0 + 0.012);
    solidRound(x, z, 0.32, y0 + 1.4, y0);
  }
  const mic = new THREE.Group();
  cyl(mic, 0.22, 0.25, 0.04, mat('#222222'), 0, 0.02, 0, 16);
  cyl(mic, 0.015, 0.015, 1.4, mat('#999999'), 0, 0.72, 0, 8);
  cyl(mic, 0.05, 0.035, 0.18, mat('#333333'), 0, 1.48, 0.04, 10).rotation.x = 0.4;
  mic.position.set(-2.2, 0.5, -5.6);
  root.add(mic);
  solidRound(-2.2, -5.6, 0.2, 2.1, 0.5);

  // TV cameras on tripods aimed at the stage
  for (const s of [-1, 1]) {
    const cam = new THREE.Group();
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const leg = box(cam, 0.04, 1.35, 0.04, mat('#2a2a30'), Math.cos(a) * 0.28, 0.62, Math.sin(a) * 0.28);
      leg.rotation.set(Math.sin(a) * 0.4, 0, -Math.cos(a) * 0.4);
    }
    rbox(cam, 0.38, 0.4, 0.75, mat('#2b2b33'), 0, 1.45, 0, 0, 0.05);
    cyl(cam, 0.13, 0.15, 0.32, mat('#111111'), 0, 1.45, -0.5, 16).rotation.x = Math.PI / 2;
    plane(cam, 0.2, 0.2, basic('#3a5aff'), 0, 1.45, -0.665).geometry = new THREE.CircleGeometry(0.1, 16);
    cyl(cam, 0.03, 0.03, 0.02, neon('#ff2a45'), 0.12, 1.7, -0.3, 8);
    box(cam, 0.03, 0.03, 0.6, mat('#555555'), 0, 1.4, 0.6).rotation.x = 0.3;
    cam.position.set(s * 7.6, 0, -0.6);
    cam.rotation.y = s * 0.45;
    root.add(cam);
    blob(root, s * 7.6, -0.6, 1.2, 1.2, 0.45);
    solidRound(s * 7.6, -0.6, 0.38, 1.8);
  }

  // lighting truss: triangular, with cans throwing coloured beams on the stage
  const trussM = mat('#6a6a74');
  const truss = (z, y, len) => {
    for (const [dy, dz] of [[0, -0.2], [0, 0.2], [0.3, 0]]) box(root, len, 0.05, 0.05, trussM, 0, y + dy, z + dz);
    const rungs = [];
    for (let x = -len / 2; x <= len / 2; x += 0.5) rungs.push({ x, y: y + 0.15, z: z - 0.1, rx: 0.6 }, { x, y: y + 0.15, z: z + 0.1, rx: -0.6 });
    instanced(root, new THREE.BoxGeometry(0.025, 0.36, 0.025), trussM, rungs);
    // chain hoists hold it up from the ceiling
    for (const x of [-len / 2 + 0.3, 0, len / 2 - 0.3]) {
      box(root, 0.025, 8 - (y + 0.3), 0.025, trussM, x, (8 + y + 0.3) / 2, z);
      box(root, 0.12, 0.16, 0.1, mat('#2a2a30'), x, 7.9, z);
    }
  };
  truss(-3.5, 7.0, 17);
  truss(4.5, 7.0, 13);
  const beamColors = ['#ff5d9f', '#7aa8ff', '#ffd27a', '#ffd27a', '#7aa8ff', '#ff5d9f'];
  [-6.5, -4, -1.4, 1.4, 4, 6.5].forEach((x, i) => {
    const can = cyl(root, 0.17, 0.24, 0.42, mat('#1d1d22'), x, 6.72, -3.5, 12);
    can.rotation.x = -0.5;
    box(root, 0.04, 0.2, 0.04, trussM, x, 6.9, -3.5); // clamp to the truss
    const target = [x * 0.6, 0.5, -6.9];
    halo(root, x, 6.6, -3.6, 0.8, beamColors[i], 0.7);
    beam(root, [x, 6.6, -3.6], target, 0.16, 1.1, beamColors[i], 0.11);
    pool(root, target[0], 0.515, target[2], 2.6, beamColors[i], 0.3);
  });
  [-4.5, -1.5, 1.5, 4.5].forEach((x) => {
    cyl(root, 0.15, 0.2, 0.35, mat('#1d1d22'), x, 6.75, 4.5, 12);
    box(root, 0.04, 0.12, 0.04, trussM, x, 6.96, 4.5);
    halo(root, x, 6.6, 4.5, 0.6, '#ffe6b0', 0.6);
    pool(root, x, 0.015, 2.2, 3.2, '#ffe6b0', 0.1);
  });

  const room = buildDressingRoom(root, theme);
  return {
    room,
    tick: (t) => {
      const k = 0.75 + 0.25 * Math.sin(t * 3);
      onAir.material.color.setScalar(k);
      onAirGlow.material.opacity = 0.18 + 0.15 * k;
    },
  };
}

function buildRooftopMap(scene, root) {
  scene.background = new THREE.Color('#0a0c24');
  scene.fog = new THREE.Fog('#120f2e', 30, 85);
  root.add(skyDome([[0, '#04051a'], [0.4, '#121a4a'], [0.5, '#3a1d5c'], [0.56, '#a3416b'], [1, '#1a0d24']]));
  stars(root, 500, 12);
  root.add(new THREE.HemisphereLight('#8fa8ff', '#3a2a50', 1.25));
  const moon = new THREE.DirectionalLight('#cfd8ff', 0.75);
  moon.position.set(-6, 12, 4);
  root.add(moon);

  // the city: a painted far ring, then real buildings below and around the roof
  const skyTex = skylineTexture('#04051a', '#1b1640', '#5a2a6a');
  skyTex.wrapS = THREE.RepeatWrapping;
  skyTex.repeat.set(4, 1);
  const city = new THREE.Mesh(new THREE.CylinderGeometry(70, 70, 34, 40, 1, true), new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false, toneMapped: false }));
  city.position.y = 3;
  root.add(city);
  const unit = new THREE.BoxGeometry(1, 1, 1);
  const windowMats = [0.18, 0.3, 0.45].map((lit) => new THREE.MeshLambertMaterial({ map: windowGrid(lit), emissive: '#ffffff', emissiveMap: windowGrid(lit) }));
  const buckets = [[], [], []];
  const beacons = [];
  for (let i = 0; i < 70; i++) {
    const a = (i / 70) * Math.PI * 2 + rnd(-0.03, 0.03);
    const r = rnd(24, 52);
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (Math.abs(x) < 16 && Math.abs(z) < 14) continue;
    const w = rnd(5, 10), d = rnd(5, 10);
    const top = r < 34 ? rnd(-14, -2) : rnd(-4, 22);
    const h = top + 40;
    buckets[i % 3].push({ x, y: top - h / 2, z, ry: -a, sx: w, sy: h, sz: d });
    if (top > 8 && beacons.length < 10) beacons.push([x, top + 0.45, z]); // (the lamp sits right on the roof)
  }
  buckets.forEach((b, i) => instanced(root, unit, windowMats[i], b));
  const beaconMat = neon('#ff3030');
  const blinkers = beacons.map(([x, y, z]) => { const s = halo(root, x, y, z, 2.2, '#ff3030', 0.9); cyl(root, 0.15, 0.15, 0.3, beaconMat, x, y - 0.3, z, 6); return s; });
  // moon with a halo
  const moonDisc = new THREE.Mesh(new THREE.CircleGeometry(3, 32), basic('#fff6d8', { fog: false }));
  moonDisc.position.set(-25, 28, -50);
  moonDisc.lookAt(0, 2, 0);
  root.add(moonDisc);
  const moonHalo = halo(root, -29, 32.5, -58, 26, '#9fb4ff', 0.3); // further out than the disc so it never cuts across it
  moonHalo.material.fog = false;

  // roof deck: concrete with seams and a few puddles reflecting the sky
  plane(root, 24, 20, texMat(concrete([3, 2.5])), 0, 0, 0, -Math.PI / 2);
  for (const [x, z, w, d] of [[-6, 6, 2.6, 1.4], [7, -1, 1.8, 1.1], [-8, -3, 1.4, 0.9]]) pool(root, x, 0.008, z, 1, '#6a7cff', 0.16).scale.set(w, d, 1);
  // a deck where the audience sits
  plane(root, 10, 7.6, texMat(planks('#6b4a32', 'rgba(0,0,0,0.45)', [4, 3])), 0, 0.01, 2.3, -Math.PI / 2);
  for (const s of [-1, 1]) box(root, 0.12, 0.08, 7.6, mat('#4a3222'), s * 5, 0.04, 2.3);
  // parapet with a coping stone and a railing on top
  const ledge = texMat(brick('#7a5a5a', '#4a3a40', [12, 0.6]));
  const ledgeSide = texMat(brick('#7a5a5a', '#4a3a40', [10, 0.6]));
  const cap = mat('#9a9098');
  box(root, 24.4, 1.1, 0.4, ledge, 0, 0.55, -10.2); box(root, 24.6, 0.1, 0.55, cap, 0, 1.15, -10.2);
  for (const s of [-1, 1]) { box(root, 0.4, 1.1, 20.4, ledgeSide, s * 12.2, 0.55, 0); box(root, 0.55, 0.1, 20.6, cap, s * 12.2, 1.15, 0); }
  const sideW = (24 - (ROOM.maxX - ROOM.minX)) / 2;
  for (const s of [-1, 1]) { box(root, sideW, 1.1, 0.4, ledge, s * (ROOM.maxX + sideW / 2), 0.55, 10.2); box(root, sideW, 0.1, 0.55, cap, s * (ROOM.maxX + sideW / 2), 1.15, 10.2); }
  const railM = mat('#2a2a32');
  const posts = [];
  for (let x = -12; x <= 12; x += 2) posts.push({ x, y: 1.6, z: -10.2 });
  for (let z = -10; z <= 10; z += 2) for (const s of [-1, 1]) posts.push({ x: s * 12.2, y: 1.6, z });
  instanced(root, new THREE.BoxGeometry(0.05, 0.9, 0.05), railM, posts);
  box(root, 24.4, 0.05, 0.05, railM, 0, 2.05, -10.2);
  for (const s of [-1, 1]) box(root, 0.05, 0.05, 20.4, railM, s * 12.2, 2.05, 0);

  const theme = { stage: '#6b4a32', stageMat: texMat(planks('#6b4a32', 'rgba(0,0,0,0.45)', [8, 2])), accent: '#ffb347', accent2: '#7ad7ff', frame: '#1a1a1a', seat: '#3b7ea1', seatDark: '#1e2a36', roomWall: '#6b2e2a', roomInk: 'rgba(255,220,180,0.12)', roomFloor: '#5a4030', roomCeiling: '#2a1f22', roomRoof: '#3a2622', roomOutside: '#8a4a3a', signColor: '#7ad7ff', rug: '#2a4a6e', screenGlow: '#7a6cff' };
  buildShared(root, theme);
  // the dressing room is a brick roof shack
  const shack = texMat(brick('#9a4a3a', '#5a3a34', [2, 1.2]));
  const shackSide = texMat(brick('#9a4a3a', '#5a3a34', [1.5, 1.2]));
  for (const s of [-1, 1]) plane(root, 6.4, ROOM.height, shackSide, s * (ROOM.maxX + 0.205), ROOM.height / 2, (ROOM.minZ + ROOM.maxZ) / 2, 0, s * Math.PI / 2);
  for (const s of [-1, 1]) plane(root, 2.8, ROOM.height, shack, s * 2.6, ROOM.height / 2, ROOM.minZ - 0.005, 0, Math.PI);

  // scaffolding behind the screen holding a neon "DUB NIGHT" sign
  const scaf = mat('#77777f');
  for (const s of [-1, 1]) for (const x of [2.5, 4.7]) box(root, 0.12, 8.6, 0.12, scaf, s * x, 4.3, -9.4);
  for (const y of [6.8, 8.5]) box(root, 10, 0.12, 0.12, scaf, 0, y, -9.4);
  const sign = plane(root, 7, 1.75, new THREE.MeshBasicMaterial({ map: neonText('DUB NIGHT', '#ff4fd8'), transparent: true, toneMapped: false, depthWrite: false }), 0, 7.65, -9.3);
  halo(root, 0, 7.65, -9.0, 9, '#ff4fd8', 0.2);

  // string lights draped over the audience, on wires between poles
  const bulbGeo = new THREE.SphereGeometry(0.075, 8, 6);
  const palette = ['#ffd27a', '#ff7ad9', '#7ad7ff', '#7ee081'];
  const bulbItems = [], wirePts = [];
  for (let row = 0; row < 4; row++) {
    const z = -3 + row * 3;
    let prev = null;
    for (let i = 0; i <= 24; i++) {
      const x = -11 + (22 * i) / 24;
      const y = 5.2 - Math.cos((x / 11) * (Math.PI / 2)) * 1.0;
      bulbItems.push({ x, y: y - 0.08, z, color: palette[(i + row) % 4] });
      if (prev) wirePts.push(prev, new THREE.Vector3(x, y, z));
      prev = new THREE.Vector3(x, y, z);
    }
  }
  const bulbs = instanced(root, bulbGeo, neon('#ffffff'), bulbItems);
  cable(root, wirePts, '#55525e');
  for (const s of [-1, 1]) for (let row = 0; row < 4; row++) {
    box(root, 0.1, 5.3, 0.1, mat('#3a3a40'), s * 11, 2.65, -3 + row * 3);
    rbox(root, 0.4, 0.12, 0.4, mat('#3a3a40'), s * 11, 0.06, -3 + row * 3, 0, 0.03); // weighted foot
    solidRound(s * 11, -3 + row * 3, 0.12, 5.3);
  }
  [-6, 0, 6].forEach((x) => pool(root, x, 0.02, 1.5, 6, '#ffcf8a', 0.07));

  // water tower with bands and a ladder
  const tower = new THREE.Group();
  const wood = mat('#7a5236');
  cyl(tower, 1.4, 1.4, 2.4, wood, 0, 4.4, 0, 20);
  for (const y of [3.5, 4.4, 5.3]) { const band = new THREE.Mesh(new THREE.TorusGeometry(1.42, 0.03, 6, 32), mat('#2a2a2a')); band.rotation.x = Math.PI / 2; band.position.y = y; tower.add(band); }
  const lid = new THREE.Mesh(new THREE.ConeGeometry(1.55, 0.9, 20), mat('#5a3a26'));
  lid.position.y = 6.05;
  tower.add(lid);
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) box(tower, 0.12, 3.2, 0.12, mat('#3a3a3a'), x, 1.6, z);
  for (const y of [1.0, 2.2]) { box(tower, 2.1, 0.06, 0.06, mat('#3a3a3a'), 0, y, -1); box(tower, 2.1, 0.06, 0.06, mat('#3a3a3a'), 0, y, 1); }
  for (const s of [-0.18, 0.18]) box(tower, 0.04, 5.2, 0.04, mat('#555555'), 1.45, 2.6, s);
  for (let y = 0.3; y < 5.2; y += 0.35) box(tower, 0.04, 0.03, 0.36, mat('#555555'), 1.45, y, 0);
  tower.position.set(-9, 0, 6.5);
  root.add(tower);
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) solidRound(-9 + x, 6.5 + z, 0.12, 3.2);
  for (const z of [-1, 1]) solid(-9, 6.5 + z, 2.1, 0.1, 2.25, 0, 0.95); // cross-braces
  solid(-7.55, 6.5, 0.1, 0.45, 5.2); // ladder
  solidRound(-9, 6.5, 1.42, 6.5, 3.2); // tank (you can climb onto it)
  blob(root, -9, 6.5, 3.5, 3.5, 0.5);
  // AC units with grilles and spinning fans, vent pipes
  const grille = canvasTexture(128, 128, (ctx) => { ctx.fillStyle = '#a4a4b0'; ctx.fillRect(0, 0, 128, 128); ctx.fillStyle = '#6a6a76'; for (let y = 8; y < 120; y += 8) ctx.fillRect(8, y, 112, 3); shade(ctx, 128, 128, 0.3, 0); });
  const fans = [];
  for (const [x, z] of [[9, 6.5], [9, 3.5], [-9.5, -6]]) {
    rbox(root, 1.6, 1.1, 1.2, mat('#a4a4b0'), x, 0.55, z, 0, 0.05);
    solid(x, z, 1.6, 1.2, 1.15);
    plane(root, 1.4, 0.9, texMat(grille), x - Math.sign(x) * 0.805, 0.55, z, 0, -Math.sign(x) * Math.PI / 2);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.04, 6, 24), mat('#555560'));
    ring.rotation.x = Math.PI / 2; ring.position.set(x, 1.12, z);
    root.add(ring);
    const fan = new THREE.Group();
    for (let k = 0; k < 4; k++) box(fan, 0.7, 0.02, 0.14, mat('#333333'), 0, 0, 0, (k / 4) * Math.PI);
    fan.position.set(x, 1.12, z);
    root.add(fan);
    fans.push(fan);
    blob(root, x, z, 2.2, 1.8, 0.5);
  }
  for (const [x, z, h] of [[10.5, -6, 1.6], [10.9, -6.6, 1.2], [-10.8, 1.5, 1.4]]) {
    cyl(root, 0.15, 0.15, h, mat('#8a8a94'), x, h / 2, z, 12);
    solidRound(x, z, 0.2, h + 0.2);
    cyl(root, 0.25, 0.2, 0.2, mat('#6a6a74'), x, h + 0.1, z, 12);
  }
  // picnic table + planters near the consoles
  const table = new THREE.Group();
  rbox(table, 2, 0.08, 0.8, wood, 0, 0.75, 0, 0, 0.02);
  for (const s of [-1, 1]) rbox(table, 2, 0.06, 0.28, wood, 0, 0.45, s * 0.65, 0, 0.02);
  for (const s of [-1, 1]) box(table, 0.08, 0.75, 1.5, mat('#4a3222'), s * 0.8, 0.375, 0);
  table.position.set(8.4, 0, -0.4);
  table.rotation.y = 0.3;
  root.add(table);
  solidIn(8.4, -0.4, 0.3, 0, 0, 2, 1.6, 0.79);
  blob(root, 8.4, -0.4, 2.6, 2, 0.45);
  for (const [x, z] of [[-11, -8.6], [11, -8.6], [-6, 9.2], [6, 9.2]]) {
    rbox(root, 1.2, 0.6, 0.6, mat('#3a3a42'), x, 0.3, z, 0, 0.05);
    solid(x, z, 1.2, 0.6, 1.0);
    for (let i = 0; i < 5; i++) { const bush = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 6), mat(i % 2 ? '#2f7a45' : '#3a9a55')); bush.position.set(x - 0.4 + i * 0.2, 0.75 + (i % 2) * 0.08, z); root.add(bush); }
    blob(root, x, z, 1.6, 1, 0.45);
  }

  // two premiere searchlights on the back corners, sweeping their beams across the sky
  const searchlights = [];
  for (const s of [-1, 1]) {
    const x = s * 10.2, z = -8.6;
    cyl(root, 0.45, 0.55, 0.5, mat('#2a2a32'), x, 0.25, z, 16);
    solidRound(x, z, 0.6, 1.4);
    blob(root, x, z, 1.6, 1.6, 0.45);
    const pivot = new THREE.Group();
    pivot.position.set(x, 1.0, z);
    for (const sx of [-0.5, 0.5]) box(pivot, 0.08, 0.6, 0.12, mat('#3a3a42'), sx, -0.2, 0); // the yoke
    const drum = cyl(pivot, 0.42, 0.42, 0.7, mat('#3a3a42'), 0, 0, 0, 20);
    const lens = cyl(pivot, 0.38, 0.38, 0.02, neon('#fff6e0'), 0, 0.36, 0, 20);
    void drum; void lens;
    pivot.add(volumetricBeam([0, 0.4, 0], [0, 46, 0], 0.4, 3.2, '#e8f0ff', 0.2));
    root.add(pivot);
    searchlights.push(pivot);
  }

  const room = buildDressingRoom(root, theme);
  const tmp = new THREE.Color();
  return {
    room,
    tick: (t) => {
      searchlights.forEach((p, i) => { p.rotation.set(-0.35 + Math.sin(t * 0.23 + i * 2) * 0.25, 0, (i ? -1 : 1) * (0.25 + Math.sin(t * 0.31 + i) * 0.45)); });
      // bulbs twinkle gently instead of switching off
      bulbItems.forEach((b, i) => {
        tmp.set(b.color).multiplyScalar(0.65 + 0.35 * Math.max(0, Math.sin(t * 1.7 + i * 0.9)));
        bulbs.setColorAt(i, tmp);
      });
      bulbs.instanceColor.needsUpdate = true;
      blinkers.forEach((s, i) => { s.visible = Math.sin(t * 2.2 + i) > 0.2; });
      fans.forEach((f, i) => { f.rotation.y = t * (6 + i); });
      sign.material.opacity = Math.sin(t * 13) > -0.97 ? 1 : 0.4; // the odd neon flicker
    },
  };
}

function buildBeachMap(scene, root) {
  scene.background = new THREE.Color('#ff9a6b');
  scene.fog = new THREE.Fog('#ffb38a', 38, 100);
  root.add(skyDome([[0, '#2b2468'], [0.28, '#b04a8a'], [0.44, '#ff8a6b'], [0.5, '#ffd27a'], [0.515, '#2a6f9a'], [1, '#123a5a']]));
  root.add(new THREE.HemisphereLight('#ffd2b0', '#7a5a4a', 1.45));
  const sunLight = new THREE.DirectionalLight('#ffb070', 0.95);
  sunLight.position.set(0, 6, -20);
  root.add(sunLight);

  // the sun setting over the sea, with a glow and a few clouds
  const sun = new THREE.Mesh(new THREE.CircleGeometry(7, 40), basic('#ffe08a', { fog: false }));
  sun.position.set(10, 4, -80);
  root.add(sun);
  halo(root, 10, 4, -79, 45, '#ffb36a', 0.45).material.fog = false;
  const cloudTex = canvasTexture(256, 64, (ctx) => {
    for (let i = 0; i < 14; i++) {
      ctx.fillStyle = `rgba(255,${190 + Math.random() * 40},${170 + Math.random() * 40},0.5)`;
      ctx.beginPath(); ctx.ellipse(rnd(40, 216), rnd(26, 40), rnd(20, 50), rnd(8, 16), 0, 0, Math.PI * 2); ctx.fill();
    }
  });
  const clouds = [];
  for (const [x, y, z, w] of [[-30, 16, -75, 40], [25, 22, -78, 50], [-5, 28, -80, 36], [45, 12, -60, 30], [-50, 10, -55, 34]]) {
    const c = plane(root, w, w / 4, new THREE.MeshBasicMaterial({ map: cloudTex, transparent: true, fog: false, depthWrite: false }), x, y, z);
    c.lookAt(0, y, 0);
    clouds.push(c);
  }
  // distant islands, all the way round the horizon
  for (const [x, z, r, h] of [[-45, -70, 14, 6], [-25, -82, 8, 3.5], [50, -75, 12, 5], [-78, 10, 12, 4.5], [74, 30, 10, 3.5], [30, 80, 16, 5.5], [-40, 76, 9, 3]]) {
    const isle = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), basic('#6a3a6a', { fog: false }));
    isle.scale.y = h / r;
    isle.position.set(x, -0.2, z);
    root.add(isle);
  }
  // We're on an island: an organic outline round the play area, with sand,
  // a darker wet edge, turquoise shallows and a ring of foam, and the sea
  // stretching out to the horizon on every side.
  const ISLE = { x: 0, z: 3, rx: 23, rz: 20 };
  const edge = (th, grow = 0) => {
    const wob = 1.1 * Math.sin(3 * th + 1) + 0.6 * Math.sin(5 * th + 2) + 0.35 * Math.sin(9 * th);
    return [ISLE.x + Math.cos(th) * (ISLE.rx + wob + grow), ISLE.z + Math.sin(th) * (ISLE.rz + wob + grow)];
  };
  const N = 120;
  const outline = (grow) => { const sh = new THREE.Shape(); for (let i = 0; i < N; i++) { const [x, z] = edge((i / N) * Math.PI * 2, grow); i ? sh.lineTo(x, -z) : sh.moveTo(x, -z); } sh.closePath(); return sh; };
  const flat = (geo, material, y) => { const m = new THREE.Mesh(geo, material); m.rotation.x = -Math.PI / 2; m.position.y = y; root.add(m); return m; };
  // a band between two outlines, coloured from inner to outer (alpha fades out)
  const band = (g0, g1, c0, c1, y, uvs = false) => {
    const pos = [], col = [], uv = [], idx = [];
    let len = 0, prev = null;
    for (let i = 0; i <= N; i++) {
      const th = (i / N) * Math.PI * 2;
      const [x0, z0] = edge(th, g0), [x1, z1] = edge(th, g1);
      if (prev) len += Math.hypot(x0 - prev[0], z0 - prev[1]);
      prev = [x0, z0];
      pos.push(x0, y, z0, x1, y, z1);
      col.push(...c0, ...c1);
      uv.push(len / 6, 0, len / 6, 1);
      if (i < N) { const k = i * 2; idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
    if (uvs) g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  };
  // the sea: rolling stripes and sun sparkles that drift
  const seaTex = canvasTexture(256, 256, (ctx) => {
    ctx.fillStyle = '#2a6f9a'; ctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 8) { ctx.fillStyle = `rgba(255,255,255,${rnd(0.02, 0.08)})`; ctx.fillRect(0, y, 256, rnd(1, 3)); }
    speckle(ctx, 256, 256, 300, ['rgba(255,230,170,0.5)', 'rgba(255,255,255,0.35)'], 2);
  }, [36, 36]);
  const sea = flat(new THREE.CircleGeometry(220, 64), new THREE.MeshLambertMaterial({ map: seaTex, emissive: '#0a2a44' }), -0.15);
  const glint = plane(root, 14, 60, new THREE.MeshBasicMaterial({ color: '#ffcf8a', map: radial(), transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false }), 10, -0.1, -50, -Math.PI / 2);
  // turquoise shallows fading into the deep blue
  flat(band(0.5, 11, [0.25, 0.85, 0.8, 0.85], [0.16, 0.5, 0.65, 0], 0), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide }), -0.12).rotation.x = 0;
  // the wet sand at the water's edge, then the foam line that washes in and out
  flat(band(-2.2, 0.8, [0.69, 0.54, 0.37, 0], [0.62, 0.47, 0.31, 1], 0), new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide }), 0.004).rotation.x = 0;
  const foamTex = canvasTexture(512, 64, (ctx) => {
    ctx.clearRect(0, 0, 512, 64);
    for (let k = 0; k < 2; k++) {
      ctx.fillStyle = k ? 'rgba(255,255,255,0.55)' : 'rgba(255,255,255,0.9)';
      ctx.beginPath(); ctx.moveTo(0, 0);
      for (let x = 0; x <= 512; x += 8) ctx.lineTo(x, (k ? 40 : 22) + Math.sin(x / (k ? 31 : 20)) * 6 + rnd(-2, 2));
      ctx.lineTo(512, 0); ctx.fill();
    }
    speckle(ctx, 512, 30, 200, ['rgba(255,255,255,0.7)'], 2);
  });
  foamTex.wrapS = THREE.RepeatWrapping;
  const foam = flat(band(0.2, 2.6, [1, 1, 1, 1], [1, 1, 1, 1], 0, true), new THREE.MeshBasicMaterial({ map: foamTex, vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide }), -0.06);
  foam.rotation.x = 0;
  const foamOuter = flat(band(3.4, 4.6, [1, 1, 1, 0.5], [1, 1, 1, 0], 0, true), new THREE.MeshBasicMaterial({ map: foamTex, vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide }), -0.08);
  foamOuter.rotation.x = 0;

  // sand with ripples over the whole island, and a boardwalk deck for the audience
  const sandTex = canvasTexture(512, 512, (ctx) => {
    ctx.fillStyle = '#e8c48a'; ctx.fillRect(0, 0, 512, 512);
    speckle(ctx, 512, 512, 7000, ['#d9b074', '#f2d6a4', '#e0bb80', '#c9a066'], 2);
    ctx.strokeStyle = 'rgba(160,120,70,0.18)'; ctx.lineWidth = 3;
    for (let y = 10; y < 512; y += 22) { ctx.beginPath(); ctx.moveTo(0, y); for (let x = 0; x <= 512; x += 32) ctx.quadraticCurveTo(x + 16, y + rnd(-7, 7), x + 32, y); ctx.stroke(); }
  }, [0.1, 0.1]);
  flat(new THREE.ShapeGeometry(outline(0), 4), texMat(sandTex), 0);
  // a few shells, starfish and pebbles scattered near the water
  const shellItems = [], starItems = [];
  for (let i = 0; i < 46; i++) {
    const [x, z] = edge(rnd(0, Math.PI * 2), rnd(-3.2, -0.6));
    if (Math.abs(x) < 12.6 && z > -10.6 && z < 16.6) continue; // keep them outside the play area
    (i % 4 ? shellItems : starItems).push({ x, y: 0.03, z, ry: rnd(0, 6), color: i % 4 ? ['#fff2e0', '#ffd0c0', '#e8d0b0'][i % 3] : '#ff8a5a' });
  }
  instanced(root, new THREE.SphereGeometry(0.09, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.6, 1.3), mat('#ffffff'), shellItems);
  instanced(root, new THREE.CylinderGeometry(0.16, 0.16, 0.03, 5), mat('#ffffff'), starItems);
  // a wooden jetty runs out into the sea on the right, with a rowboat tied up
  const jettyWood = texMat(planks('#9a7048', 'rgba(50,25,10,0.5)', [1, 6]));
  const [ex] = edge(0.2, -1.5);
  const jettyLen = 16;
  box(root, jettyLen, 0.12, 2.2, jettyWood, ex + jettyLen / 2, 0.45, 6.5);
  const jettyPosts = [];
  for (let x = ex + 0.5; x <= ex + jettyLen; x += 2.5) for (const dz of [-1.05, 1.05]) jettyPosts.push({ x, y: 0.2, z: 6.5 + dz });
  instanced(root, new THREE.CylinderGeometry(0.11, 0.12, 1.2, 8), mat('#6a4a30'), jettyPosts);
  const boat = new THREE.Group();
  const hull = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), mat('#ff6f61'));
  hull.scale.set(0.8, 0.45, 2.0);
  boat.add(hull);
  rbox(boat, 1.4, 0.06, 0.3, mat('#d8b07a'), 0, -0.05, 0.3, 0, 0.02);
  rbox(boat, 1.4, 0.06, 0.3, mat('#d8b07a'), 0, -0.05, -0.8, 0, 0.02);
  boat.position.set(ex + 10, 0.05, 8.6);
  boat.rotation.y = 0.15;
  root.add(boat);
  cable(root, [new THREE.Vector3(ex + 10, 0.1, 7.6), new THREE.Vector3(ex + 10.3, 0.5, 7.6)], '#d8c8a0', 0.02);
  // a little lighthouse on the island across the water, its lamp sweeping round
  const lh = new THREE.Group();
  const lhTex = canvasTexture(64, 128, (ctx) => { for (let i = 0; i < 6; i++) { ctx.fillStyle = i % 2 ? '#ffffff' : '#e8443a'; ctx.fillRect(0, i * 21.4, 64, 21.4); } });
  cyl(lh, 0.9, 1.4, 9, new THREE.MeshBasicMaterial({ map: lhTex }), 0, 4.5, 0, 16);
  cyl(lh, 1.1, 1.1, 0.25, basic('#333333'), 0, 9.1, 0, 16);
  cyl(lh, 0.7, 0.7, 1.0, neon('#fff2b0'), 0, 9.7, 0, 12);
  const lhCap = new THREE.Mesh(new THREE.ConeGeometry(0.95, 0.8, 12), basic('#333333'));
  lhCap.position.y = 10.6;
  lh.add(lhCap);
  lh.position.set(-78, 4, 10);
  root.add(lh);
  const lhGlow = halo(root, -78, 13.7, 10, 6, '#fff2b0', 0.7);
  lhGlow.material.fog = false;
  const lhBeam = volumetricBeam([0, 0, 0], [0, -2, 30], 0.4, 3.5, '#fff2c0', 0.22);
  const lhPivot = new THREE.Group();
  lhPivot.position.set(-78, 13.7, 10);
  lhPivot.add(lhBeam);
  root.add(lhPivot);

  plane(root, 10.4, 7.8, texMat(planks('#b88a5a', 'rgba(60,30,10,0.5)', [4, 3])), 0, 0.03, 2.3, -Math.PI / 2);
  for (const s of [-1, 1]) box(root, 0.14, 0.1, 7.8, mat('#8a6440'), s * 5.2, 0.05, 2.3);
  blob(root, 0, 2.3, 12, 9.5, 0.2, 0.006);

  // rope fence on posts marks the edge of the play area
  const post = mat('#7a5236');
  const postItems = [];
  for (let x = -12; x <= 12; x += 3) for (const z of [-10, 10]) if (!(z === 10 && Math.abs(x) < ROOM.maxX)) postItems.push({ x, y: 0.5, z });
  for (let z = -7.5; z <= 7.5; z += 2.5) for (const x of [-12, 12]) postItems.push({ x, y: 0.5, z });
  instanced(root, new THREE.CylinderGeometry(0.08, 0.09, 1.0, 8), post, postItems);
  const rope = mat('#c9a77a');
  box(root, 24, 0.04, 0.04, rope, 0, 0.85, -10);
  for (const s of [-1, 1]) box(root, 0.04, 0.04, 20, rope, s * 12, 0.85, 0);
  for (const s of [-1, 1]) box(root, 12 - ROOM.maxX, 0.04, 0.04, rope, s * (ROOM.maxX + (12 - ROOM.maxX) / 2), 0.85, 10);

  const theme = { stage: '#a4744a', stageMat: texMat(planks('#a4744a', 'rgba(60,30,10,0.45)', [8, 2])), accent: '#ff6f61', accent2: '#ffd27a', frame: '#5a3a26', seat: '#2fb5a8', seatDark: '#7a5236', roomWall: '#f4f0e6', roomInk: 'rgba(255,111,97,0.25)', roomFloor: '#c9a06a', roomCeiling: '#e8dcc6', roomRoof: '#ff6f61', roomOutside: '#f4f0e6', roomTrim: '#ff6f61', signColor: '#ff6f61', rug: '#2fb5a8', vanityFrame: '#ffffff', screenGlow: '#ffb36a' };
  buildShared(root, theme);
  // bamboo posts and a thatched awning over the screen
  const bamboo = mat('#b89a5a');
  for (const s of [-1, 1]) for (const dx of [0, 0.35]) {
    cyl(root, 0.12, 0.14, 8.0, bamboo, s * (4.7 + dx), 4.0, -9.2, 10);
    for (let y = 1; y < 8; y += 1.2) cyl(root, 0.15, 0.15, 0.05, mat('#8a6a3a'), s * (4.7 + dx), y, -9.2, 10);
  }
  const thatch = canvasTexture(256, 64, (ctx) => {
    ctx.fillStyle = '#b8935a'; ctx.fillRect(0, 0, 256, 64);
    for (let i = 0; i < 400; i++) { ctx.strokeStyle = Math.random() < 0.5 ? '#8a6a3a' : '#d8b07a'; ctx.beginPath(); const x = rnd(0, 256); ctx.moveTo(x, 0); ctx.lineTo(x + rnd(-4, 4), 64); ctx.stroke(); }
    shade(ctx, 256, 64, 0.4, 0);
  }, [4, 1]);
  plane(root, 11, 1.6, texMat(thatch, { side: THREE.DoubleSide }), 0, SCREEN.y + SCREEN.h / 2 + 0.75, -8.6, -0.5);

  // palm trees: curved, ringed trunks, drooping fronds and coconuts
  const trunkTex = canvasTexture(64, 128, (ctx) => { ctx.fillStyle = '#8a6a46'; ctx.fillRect(0, 0, 64, 128); for (let y = 0; y < 128; y += 10) { ctx.fillStyle = '#6a4e32'; ctx.fillRect(0, y, 64, 3); ctx.fillStyle = '#a4825a'; ctx.fillRect(0, y + 3, 64, 2); } }, [1, 3]);
  const trunkMat = texMat(trunkTex), leafMats = [mat('#2f9a4f'), mat('#3cb35e'), mat('#27884a')];
  const frond = new THREE.PlaneGeometry(0.7, 3.0, 1, 6);
  { // bend the frond downwards along its length, taper it to a point
    const pos = frond.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i) + 1.5, k = y / 3;
      pos.setX(i, pos.getX(i) * Math.sin(Math.PI * Math.min(1, k * 1.1 + 0.08)));
      pos.setY(i, y);
      pos.setZ(i, -k * k * 1.6);
    }
    frond.computeVertexNormals();
  }
  const palms = [];
  for (const [x, z, h] of [[-10, -7, 6.5], [10, -7.5, 7], [-10.5, 4, 5.5], [10.5, 5, 6], [-7, 9, 5], [7.5, 9, 5.5]]) {
    const palm = new THREE.Group();
    const lean = x < 0 ? 1 : -1;
    for (let i = 0; i < 7; i++) {
      const seg = new THREE.Mesh(new THREE.CylinderGeometry(0.17 - i * 0.012, 0.21 - i * 0.012, h / 7 + 0.05, 10), trunkMat);
      seg.position.set(lean * 0.06 * i * i * 0.25, h / 14 + (i * h) / 7, 0);
      seg.rotation.z = -lean * i * 0.035;
      palm.add(seg);
    }
    const top = new THREE.Vector3(lean * 0.06 * 36 * 0.25, h, 0);
    const crown = new THREE.Group();
    for (let i = 0; i < 9; i++) {
      const leaf = new THREE.Mesh(frond, leafMats[i % 3]);
      leaf.material.side = THREE.DoubleSide;
      leaf.rotation.set(-0.35, (i / 9) * Math.PI * 2, 0, 'YXZ');
      leaf.rotateX(-Math.PI / 2 + 0.6);
      crown.add(leaf);
    }
    for (let i = 0; i < 3; i++) { const nut = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), mat('#5a3a1e')); nut.position.set(Math.cos(i * 2.1) * 0.18, -0.15, Math.sin(i * 2.1) * 0.18); crown.add(nut); }
    crown.position.copy(top);
    palm.add(crown);
    palm.position.set(x, 0, z);
    root.add(palm);
    solidRound(x, z, 0.24, h);
    solidRound(x + top.x * 0.5, z, 0.2, h, h * 0.4); // it leans
    palms.push(crown);
    blob(root, x + top.x, z, 3.6, 3.6, 0.3);
  }
  // tiki torches with flickering flames and warm glows
  const flames = [];
  for (const [x, z] of [[-6, -3.5], [6, -3.5], [-6, 5], [6, 5]]) {
    cyl(root, 0.05, 0.06, 1.8, mat('#5a3a26'), x, 0.9, z, 8);
    solidRound(x, z, 0.14, 2.3);
    cyl(root, 0.14, 0.09, 0.3, mat('#3a2616'), x, 1.85, z, 10);
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.45, 10), neon('#ffb347'));
    flame.position.set(x, 2.22, z);
    const core = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.25, 8), neon('#fff2b0'));
    core.position.set(x, 2.14, z);
    root.add(flame, core);
    flames.push({ flame, glow: halo(root, x, 2.25, z, 1.6, '#ff9a3a', 0.55), pool: pool(root, x, 0.02, z, 3.5, '#ff9a3a', 0.2) });
  }
  // bonfire ring with logs
  const fire = new THREE.Group();
  for (let i = 0; i < 9; i++) { const st = new THREE.Mesh(new THREE.DodecahedronGeometry(0.16), mat('#6a6460')); st.position.set(Math.cos((i / 9) * Math.PI * 2) * 0.6, 0.08, Math.sin((i / 9) * Math.PI * 2) * 0.6); fire.add(st); }
  for (let i = 0; i < 4; i++) { const log = cyl(fire, 0.07, 0.07, 0.8, mat('#4a2e1a'), 0, 0.12, 0, 8); log.rotation.set(Math.PI / 2 - 0.35, (i / 4) * Math.PI, 0); }
  const fireFlames = [0, 1, 2].map((i) => { const f = new THREE.Mesh(new THREE.ConeGeometry(0.22 - i * 0.05, 0.8 - i * 0.15, 10), neon(['#ff7a2a', '#ffb347', '#fff2b0'][i])); f.position.y = 0.45 - i * 0.05; fire.add(f); return f; });
  fire.position.set(8.6, 0, 2.2);
  root.add(fire);
  const fireGlow = halo(root, 8.6, 0.7, 2.2, 3.4, '#ff8a3a', 0.6);
  const firePool = pool(root, 8.6, 0.02, 2.2, 6, '#ff8a3a', 0.3);
  solidRound(8.6, 2.2, 0.75, 0.9); // the fire pit
  for (let i = 0; i < 3; i++) {
    const lx = 8.6 + Math.cos(i * 2.1 + 0.4) * 1.6, lz = 2.2 + Math.sin(i * 2.1 + 0.4) * 1.6, ry = -(i * 2.1 + 0.4) + Math.PI / 2;
    rbox(root, 1.6, 0.3, 0.35, mat('#6a4a30'), lx, 0.18, lz, ry, 0.12);
    solid(lx, lz, 1.6, 0.35, 0.33, ry); // log benches
  }
  // a beach umbrella with two loungers, surfboards stuck in the sand
  const umbTex = canvasTexture(256, 32, (ctx) => { for (let i = 0; i < 8; i++) { ctx.fillStyle = i % 2 ? '#ffffff' : '#ff6f61'; ctx.fillRect(i * 32, 0, 32, 32); } });
  const umb = new THREE.Mesh(new THREE.ConeGeometry(1.5, 0.6, 16, 1, true), new THREE.MeshLambertMaterial({ map: umbTex, side: THREE.DoubleSide }));
  umb.position.set(-8.8, 2.5, 3.2);
  root.add(umb);
  cyl(root, 0.035, 0.035, 2.5, mat('#eeeeee'), -8.8, 1.25, 3.2, 8);
  solidRound(-8.8, 3.2, 0.1, 2.8);
  blob(root, -8.8, 3.4, 3.2, 3.2, 0.35);
  for (const dx of [-0.65, 0.65]) {
    const l = new THREE.Group();
    rbox(l, 0.6, 0.08, 1.4, mat('#2fb5a8'), 0, 0.32, 0, 0, 0.03);
    rbox(l, 0.6, 0.08, 0.7, mat('#2fb5a8'), 0, 0.55, -0.85, 0, 0.03).rotation.x = 0.6;
    for (const sx of [-0.27, 0.27]) for (const sz of [-0.6, 0.6]) box(l, 0.04, 0.3, 0.04, mat('#ffffff'), sx, 0.15, sz);
    l.position.set(-8.8 + dx, 0, 3.6);
    root.add(l);
    solid(-8.8 + dx, 3.45, 0.6, 1.9, 0.6);
  }
  const boardTex = (c) => canvasTexture(64, 256, (ctx) => { ctx.fillStyle = c; ctx.fillRect(0, 0, 64, 256); ctx.fillStyle = '#ffffff'; ctx.fillRect(28, 0, 8, 256); ctx.fillStyle = 'rgba(0,0,0,0.15)'; ctx.fillRect(0, 200, 64, 10); });
  ['#4dd2ff', '#ff7ad9', '#ffd23f'].forEach((c, i) => {
    const board = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 1.6, 4, 12), new THREE.MeshLambertMaterial({ map: boardTex(c) }));
    board.scale.z = 0.22;
    board.position.set(-9 + i * 0.75, 1.0, -1.5);
    board.rotation.z = (i - 1) * 0.12;
    root.add(board);
  });
  blob(root, -8.25, -1.5, 3, 1, 0.35);
  solid(-8.25, -1.5, 2.3, 0.3, 2.1);
  // paper lanterns strung between the palms and the stage
  const lanternItems = [], wire = [];
  // tied round a palm trunk (which leans, so find where it is at that height) or a bamboo post
  const trunk = (x, z, h, y) => { const i = (y - h / 14) / (h / 7); return [x + (x < 0 ? 1 : -1) * 0.015 * i * i, y, z]; };
  for (const [a, b] of [[trunk(-10, -7, 6.5, 5.2), [-4.7, 6.5, -9.08]], [trunk(10, -7.5, 7, 5.8), [4.7, 6.5, -9.08]], [trunk(-10.5, 4, 5.5, 4.6), trunk(10.5, 5, 6, 5)]]) {
    let prev = null;
    for (let i = 0; i <= 10; i++) {
      const k = i / 10;
      const p = new THREE.Vector3(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k - Math.sin(k * Math.PI) * 0.9, a[2] + (b[2] - a[2]) * k);
      if (prev) wire.push(prev, p);
      prev = p;
      if (i > 0 && i < 10 && i % 2 === 0) lanternItems.push({ x: p.x, y: p.y - 0.18, z: p.z, color: ['#ff6f61', '#ffd27a', '#7ee0c8'][i % 3] });
    }
  }
  instanced(root, new THREE.SphereGeometry(0.16, 10, 8), neon('#ffffff'), lanternItems);
  lanternItems.forEach((l) => halo(root, l.x, l.y, l.z, 0.8, l.color, 0.35));
  cable(root, wire, '#3a2a1a');

  // the dressing room is a striped cabana
  const room = buildDressingRoom(root, theme);
  const awningStripes = canvasTexture(256, 64, (ctx) => { for (let i = 0; i < 8; i++) { ctx.fillStyle = i % 2 ? '#f4f0e6' : '#ff6f61'; ctx.fillRect(i * 32, 0, 32, 64); } shade(ctx, 256, 64, 0.25, 0); }, [1, 1]);
  for (const s of [-1, 1]) plane(root, 2.8, ROOM.height, texMat(awningStripes), s * 2.6, ROOM.height / 2, ROOM.minZ - 0.005, 0, Math.PI);
  const stripes = mat('#ff6f61');
  const stripeItems = [];
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) stripeItems.push({ x: s * (ROOM.maxX + 0.21), y: ROOM.height / 2, z: 10.75 + i * 1.5 });
  instanced(root, new THREE.BoxGeometry(0.02, ROOM.height, 0.5), stripes, stripeItems);
  const fringe = canvasTexture(256, 32, (ctx) => { for (let i = 0; i < 16; i++) { ctx.fillStyle = i % 2 ? '#ffffff' : '#ff6f61'; ctx.beginPath(); ctx.moveTo(i * 16, 0); ctx.lineTo(i * 16 + 16, 0); ctx.lineTo(i * 16 + 8, 32); ctx.fill(); } });
  plane(root, 8.4, 0.35, new THREE.MeshBasicMaterial({ map: fringe, transparent: true, side: THREE.DoubleSide }), 0, ROOM.height - 0.1, ROOM.minZ - 0.03);

  return {
    room,
    tick: (t) => {
      flames.forEach(({ flame, glow, pool: pl }, i) => {
        const k = 0.85 + 0.25 * Math.abs(Math.sin(t * 9 + i * 1.7)) * Math.abs(Math.sin(t * 5.3 + i));
        flame.scale.y = k;
        glow.material.opacity = 0.4 + 0.25 * k;
        pl.material.opacity = 0.14 + 0.08 * k;
      });
      fireFlames.forEach((f, i) => { f.scale.set(1, 0.8 + 0.35 * Math.abs(Math.sin(t * (7 + i * 2) + i)), 1); f.rotation.y = t * (1 + i); });
      const fk = 0.5 + 0.2 * Math.sin(t * 11) * Math.sin(t * 4.3);
      fireGlow.material.opacity = fk; firePool.material.opacity = fk * 0.5;
      palms.forEach((c, i) => { c.rotation.z = Math.sin(t * 0.8 + i) * 0.05; c.rotation.x = Math.sin(t * 0.6 + i * 2) * 0.03; });
      seaTex.offset.set(t * 0.004, t * 0.012);
      // the foam washes in and out, and slides along the shore a little
      const wash = Math.sin(t * 0.7);
      foam.scale.setScalar(1 + wash * 0.012); foam.position.set(-ISLE.x * wash * 0.012, -0.06, -ISLE.z * wash * 0.012);
      foam.material.opacity = 0.7 + 0.3 * wash;
      foamTex.offset.x = t * 0.02;
      foamOuter.material.opacity = 0.6 - 0.4 * wash;
      boat.position.y = 0.05 + Math.sin(t * 1.3) * 0.05; boat.rotation.z = Math.sin(t * 1.1) * 0.05;
      lhPivot.rotation.y = t * 0.6;
      glint.material.opacity = 0.3 + 0.06 * Math.sin(t * 2.3);
      clouds.forEach((c, i) => { c.position.x += Math.sin(i) * 0.0008; });
    },
  };
}

function buildSnowMap(scene, root) {
  scene.background = new THREE.Color('#0a1430');
  scene.fog = new THREE.Fog('#1a2a4a', 26, 80);
  root.add(skyDome([[0, '#03081c'], [0.32, '#0b1a44'], [0.47, '#1d3566'], [0.5, '#3a5a8a'], [0.52, '#c8d8f0'], [1, '#9fb4d8']]));
  stars(root, 650, 10);
  root.add(new THREE.HemisphereLight('#9fc0ff', '#4a5a7a', 1.35));
  const moon = new THREE.DirectionalLight('#cfe0ff', 0.7);
  moon.position.set(8, 14, -6);
  root.add(moon);
  const moonDisc = new THREE.Mesh(new THREE.CircleGeometry(3.2, 32), basic('#f4f8ff', { fog: false }));
  moonDisc.position.set(30, 30, -55);
  moonDisc.lookAt(0, 2, 0);
  root.add(moonDisc);
  halo(root, 33, 33, -62, 24, '#9fc0ff', 0.32).material.fog = false;

  // the northern lights: wavy ribbons of green and violet drifting across the sky
  const auroraTex = canvasTexture(512, 128, (ctx) => {
    const g = ctx.createLinearGradient(0, 0, 0, 128);
    g.addColorStop(0, 'rgba(160,80,255,0)'); g.addColorStop(0.35, 'rgba(140,90,255,0.55)'); g.addColorStop(0.7, 'rgba(80,255,170,0.9)'); g.addColorStop(1, 'rgba(80,255,170,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 512, 128);
    ctx.globalCompositeOperation = 'destination-out';
    for (let x = 0; x < 512; x += 3) { ctx.fillStyle = `rgba(0,0,0,${Math.random() * 0.5})`; ctx.fillRect(x, 0, 2 + Math.random() * 3, 128); }
  });
  auroraTex.wrapS = THREE.RepeatWrapping;
  const auroras = [];
  for (const [y, z, w, ry, k] of [[26, -60, 120, 0.15, 1], [34, -40, 90, -0.4, 0.7], [22, 50, 110, 2.9, 0.8]]) {
    const geo = new THREE.PlaneGeometry(w, 14, 60, 1);
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: auroraTex, transparent: true, opacity: 0.55 * k, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false, toneMapped: false }));
    m.position.set(0, y, z);
    m.rotation.set(-0.35, ry, 0);
    m.userData.base = Float32Array.from(geo.attributes.position.array);
    root.add(m);
    auroras.push(m);
  }

  // mountains all round the horizon, with snowy tops
  const rock = basic('#2a3656', { fog: false }), snowCap = basic('#dfe8f8', { fog: false });
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + rnd(-0.1, 0.1);
    const r = rnd(62, 78), h = rnd(14, 30), w = rnd(14, 24);
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    const peak = new THREE.Mesh(new THREE.ConeGeometry(w, h, 7), rock);
    peak.position.set(x, h / 2 - 2, z);
    peak.rotation.y = rnd(0, 3);
    root.add(peak);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(w * 0.36, h * 0.36, 7), snowCap);
    cap.position.set(x, h - 2 - h * 0.18 + 0.05, z);
    cap.rotation.y = peak.rotation.y;
    root.add(cap);
  }
  // ground: deep snow with sparkles everywhere, out to the mountains
  const snowTex = canvasTexture(512, 512, (ctx) => {
    ctx.fillStyle = '#e4ecf8'; ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 40; i++) {
      const g = ctx.createRadialGradient(rnd(0, 512), rnd(0, 512), 0, rnd(0, 512), rnd(0, 512), rnd(40, 120));
      g.addColorStop(0, 'rgba(150,170,210,0.18)'); g.addColorStop(1, 'rgba(150,170,210,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, 512, 512);
    }
    speckle(ctx, 512, 512, 2500, ['#ffffff', '#cfdaee', '#f8fbff'], 2);
    speckle(ctx, 512, 512, 140, ['#a8e4ff'], 2);
  }, [14, 14]);
  const ground = plane(root, 160, 160, texMat(snowTex), 0, 0, 0, -Math.PI / 2);
  ground.material.emissive = new THREE.Color('#1a2440');
  // drifts: soft humps of snow round the edges
  const driftGeo = new THREE.SphereGeometry(1, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2);
  const drifts = [];
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2;
    const r = rnd(15, 26);
    drifts.push({ x: Math.cos(a) * r * 1.1, y: -0.05, z: Math.sin(a) * r + 2, sx: rnd(2, 5), sy: rnd(0.5, 1.4), sz: rnd(2, 4), ry: rnd(0, 3) });
  }
  instanced(root, driftGeo, mat('#e8f0fb', '#18223a'), drifts);
  // a pine forest ring, snow on the branches
  const pineGeo = new THREE.ConeGeometry(1, 1, 9), trunkGeo = new THREE.CylinderGeometry(0.12, 0.16, 1, 7);
  const pine = (P, x, z, h) => {
    P.trunks.push({ x, y: h * 0.12, z, sx: h * 0.14, sy: h * 0.24, sz: h * 0.14 });
    for (let k = 0; k < 3; k++) {
      const y = h * (0.3 + k * 0.22), r = h * (0.32 - k * 0.07), th = h * (0.42 - k * 0.06);
      P.tiers.push({ x, y, z, sx: r, sy: th, sz: r, ry: rnd(0, 3) });
      P.snow.push({ x, y: y + th * 0.18, z, sx: r * 0.72, sy: th * 0.62, sz: r * 0.72, ry: rnd(0, 3) });
    }
  };
  const plantPines = (P) => {
    instanced(root, trunkGeo, mat('#4a3020'), P.trunks);
    instanced(root, pineGeo, mat('#1f5a45'), P.tiers);
    instanced(root, pineGeo, mat('#eef4fc', '#1a2238'), P.snow);
  };
  const forest = { trunks: [], tiers: [], snow: [] };
  for (let i = 0; i < 90; i++) {
    const a = rnd(0, Math.PI * 2), r = rnd(20, 50);
    const x = Math.cos(a) * r, z = Math.sin(a) * r + 2;
    if (Math.abs(x) < 15 && z > -14 && z < 20) continue;
    pine(forest, x, z, rnd(5, 10));
  }
  plantPines(forest);
  // and a few just inside the fence (you bump into these, and they cast shadows)
  for (const [x, z, h] of [[-10.6, -7.6, 6], [10.4, -8, 6.8], [-10.8, 7.8, 5.2], [10.6, 8.4, 5.6], [-7.6, 9.1, 4.2], [7.8, 9.2, 4.6]]) {
    const P = { trunks: [], tiers: [], snow: [] };
    pine(P, x, z, h);
    plantPines(P);
    solidRound(x, z, h * 0.32 * 0.75, h * 0.9);
    blob(root, x, z, h * 0.7, h * 0.7, 0.3);
  }

  // a log deck where the audience sits, a split-rail fence round the edge
  plane(root, 10.4, 7.8, texMat(planks('#7a5034', 'rgba(30,15,5,0.55)', [4, 3])), 0, 0.02, 2.3, -Math.PI / 2);
  for (const s of [-1, 1]) cyl(root, 0.09, 0.09, 7.8, mat('#5a3a24'), s * 5.2, 0.08, 2.3, 8).rotation.x = Math.PI / 2;
  blob(root, 0, 2.3, 12, 9.5, 0.2, 0.006);
  const rail = mat('#6a4a30');
  const posts = [];
  for (let x = -12; x <= 12; x += 3) for (const z of [-10, 10]) if (!(z === 10 && Math.abs(x) < ROOM.maxX)) posts.push({ x, y: 0.55, z });
  for (let z = -7.5; z <= 7.5; z += 2.5) for (const x of [-12, 12]) posts.push({ x, y: 0.55, z });
  instanced(root, new THREE.CylinderGeometry(0.1, 0.12, 1.1, 8), rail, posts);
  instanced(root, new THREE.CylinderGeometry(0.13, 0.13, 0.12, 8), mat('#f2f6fc'), posts.map((p) => ({ x: p.x, y: 1.15, z: p.z }))); // snow on top
  for (const y of [0.45, 0.85]) {
    cyl(root, 0.06, 0.06, 24, rail, 0, y, -10, 8).rotation.z = Math.PI / 2;
    for (const s of [-1, 1]) {
      cyl(root, 0.06, 0.06, 20, rail, s * 12, y, 0, 8).rotation.x = Math.PI / 2;
      cyl(root, 0.06, 0.06, 12 - ROOM.maxX, rail, s * (ROOM.maxX + (12 - ROOM.maxX) / 2), y, 10, 8).rotation.z = Math.PI / 2;
    }
  }

  const theme = { stage: '#6a4630', stageMat: texMat(planks('#6a4630', 'rgba(30,15,5,0.5)', [8, 2])), accent: '#ff6a3d', accent2: '#7ad7ff', frame: '#3a2618', seat: '#b8323a', seatDark: '#3a2618', roomWall: '#d8b48a', roomInk: 'rgba(120,40,30,0.18)', roomFloor: '#7a5034', roomCeiling: '#4a3020', roomRoof: '#f2f6fc', roomOutside: '#6a4630', roomTrim: '#b8323a', signColor: '#ffb347', rug: '#b8323a', vanityFrame: '#e8d0a8', screenGlow: '#7aa8ff', spot: '#fff0d8' };
  buildShared(root, theme);
  // snow lying on the stage edge and the speaker stacks
  box(root, 16, 0.06, 0.4, mat('#f2f6fc', '#1a2238'), 0, 0.53, -8.85);
  // log posts and an A-frame roof with snow on it over the screen
  const logM = texMat(canvasTexture(64, 256, (ctx) => { ctx.fillStyle = '#6a4630'; ctx.fillRect(0, 0, 64, 256); for (let i = 0; i < 30; i++) { ctx.fillStyle = `rgba(${Math.random() < 0.5 ? '0,0,0' : '255,220,180'},0.12)`; ctx.fillRect(rnd(0, 64), 0, rnd(1, 3), 256); } }));
  for (const s of [-1, 1]) cyl(root, 0.22, 0.25, 8.4, logM, s * 4.85, 4.2, -9.2, 10);
  for (const s of [-1, 1]) {
    const roofSide = box(root, 6.2, 0.18, 1.8, mat('#4a3020'), s * 2.7, 8.75, -9.0);
    roofSide.rotation.z = -s * 0.42;
    const snowSide = box(root, 6.2, 0.16, 1.9, mat('#f2f6fc', '#1a2238'), s * 2.66, 8.88, -9.0);
    snowSide.rotation.z = -s * 0.42;
  }
  // icicles along the roof's edges
  const icicles = [];
  for (const s of [-1, 1]) for (let i = 0; i < 12; i++) {
    const t = i / 11, x = s * (0.2 + t * 5.4);
    icicles.push({ x, y: 9.95 - t * 2.3 - 0.25, z: -8.12, sx: 1, sy: rnd(0.6, 1.4), sz: 1 });
  }
  instanced(root, new THREE.ConeGeometry(0.04, 0.4, 6).rotateX(Math.PI), new THREE.MeshLambertMaterial({ color: '#cfeaff', emissive: '#22405a', transparent: true, opacity: 0.85 }), icicles);
  const sign = plane(root, 6, 1.5, new THREE.MeshBasicMaterial({ map: neonText('SNOW LODGE', '#7ad7ff'), transparent: true, toneMapped: false, depthWrite: false }), 0, 7.8, -8.9);
  halo(root, 0, 7.8, -8.6, 7, '#7ad7ff', 0.16);

  // lamp posts with warm lanterns throwing cones of light through the snow
  const lampPosts = [[-8.5, -3], [8.5, -3], [-8.5, 5.5], [8.5, 5.5]];
  const lanterns = [];
  for (const [x, z] of lampPosts) {
    cyl(root, 0.06, 0.08, 3.2, mat('#2a2a32'), x, 1.6, z, 8);
    rbox(root, 0.36, 0.1, 0.36, mat('#2a2a32'), x, 0.05, z, 0, 0.03);
    solidRound(x, z, 0.16, 3.4);
    rbox(root, 0.3, 0.42, 0.3, mat('#2a2a32'), x, 3.3, z, 0, 0.04);
    box(root, 0.24, 0.32, 0.24, neon('#ffcf7a'), x, 3.28, z);
    cyl(root, 0.24, 0.02, 0.18, mat('#2a2a32'), x, 3.6, z, 4).rotation.y = Math.PI / 4;
    cyl(root, 0.2, 0.2, 0.06, mat('#f2f6fc'), x, 3.7, z, 8); // snow cap
    const glow = halo(root, x, 3.28, z, 1.6, '#ffb347', 0.7);
    beam(root, [x, 3.1, z], [x, 0.02, z], 0.12, 1.5, '#ffcf8a', 0.09, 40);
    pool(root, x, 0.03, z, 3.6, '#ffb347', 0.28);
    lanterns.push(glow);
  }

  // a campfire with log benches round it
  const fire = new THREE.Group();
  for (let i = 0; i < 9; i++) { const st = new THREE.Mesh(new THREE.DodecahedronGeometry(0.17), mat('#5a5a66')); st.position.set(Math.cos((i / 9) * Math.PI * 2) * 0.62, 0.09, Math.sin((i / 9) * Math.PI * 2) * 0.62); fire.add(st); }
  for (let i = 0; i < 4; i++) { const log = cyl(fire, 0.07, 0.07, 0.8, mat('#4a2e1a'), 0, 0.12, 0, 8); log.rotation.set(Math.PI / 2 - 0.35, (i / 4) * Math.PI, 0); }
  const fireFlames = [0, 1, 2].map((i) => { const f = new THREE.Mesh(new THREE.ConeGeometry(0.24 - i * 0.05, 0.85 - i * 0.15, 10), neon(['#ff6a2a', '#ffb347', '#fff2b0'][i])); f.position.y = 0.45 - i * 0.05; fire.add(f); return f; });
  fire.position.set(-8.4, 0, 1.2);
  root.add(fire);
  const fireGlow = halo(root, -8.4, 0.8, 1.2, 3.6, '#ff8a3a', 0.65);
  const firePool = pool(root, -8.4, 0.03, 1.2, 7, '#ff8a3a', 0.35);
  solidRound(-8.4, 1.2, 0.78, 0.9);
  for (let i = 0; i < 3; i++) {
    const a = i * 2.1 + 0.9;
    const lx = -8.4 + Math.cos(a) * 1.7, lz = 1.2 + Math.sin(a) * 1.7, ry = -a + Math.PI / 2;
    const bench = cyl(root, 0.18, 0.18, 1.5, logM, lx, 0.2, lz, 10);
    bench.rotation.set(0, ry, Math.PI / 2);
    solid(lx, lz, 1.5, 0.36, 0.38, ry);
  }
  // sparks floating up from the fire
  const sparkCount = 40, sparkPos = new Float32Array(sparkCount * 3), sparkSeed = [];
  for (let i = 0; i < sparkCount; i++) sparkSeed.push([rnd(0, 1), rnd(-0.3, 0.3), rnd(-0.3, 0.3), rnd(0.6, 1.4)]);
  const sparkGeo = new THREE.BufferGeometry();
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
  const sparks = new THREE.Points(sparkGeo, new THREE.PointsMaterial({ color: '#ffb347', size: 0.06, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  root.add(sparks);

  // a snowman with a carrot nose, a scarf and stick arms
  const snowman = new THREE.Group();
  const snowM = mat('#f4f8ff', '#1e2a44');
  for (const [y, r] of [[0.45, 0.5], [1.15, 0.36], [1.68, 0.26]]) { const b = new THREE.Mesh(new THREE.SphereGeometry(r, 18, 14), snowM); b.position.y = y; snowman.add(b); }
  for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), mat('#141018')); e.position.set(s * 0.09, 1.74, -0.23); snowman.add(e); }
  for (let i = 0; i < 3; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), mat('#141018')); b.position.set(0, 1.0 + i * 0.13, -0.34 + i * 0.02); snowman.add(b); }
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.28, 10), mat('#ff7a1a'));
  nose.rotation.x = -Math.PI / 2; nose.position.set(0, 1.66, -0.38);
  snowman.add(nose);
  const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.06, 8, 20), mat('#b8323a'));
  scarf.rotation.x = Math.PI / 2; scarf.position.y = 1.42;
  snowman.add(scarf);
  box(snowman, 0.1, 0.32, 0.04, mat('#b8323a'), 0.14, 1.26, -0.3).rotation.z = 0.2;
  for (const s of [-1, 1]) { const arm = cyl(snowman, 0.02, 0.025, 0.7, mat('#4a2e1a'), s * 0.5, 1.3, 0, 5); arm.rotation.z = s * 1.0; }
  const hatTop = cyl(snowman, 0.16, 0.16, 0.26, mat('#1a1a22'), 0, 2.02, 0, 16);
  cyl(snowman, 0.26, 0.26, 0.03, mat('#1a1a22'), 0, 1.89, 0, 16);
  void hatTop;
  snowman.position.set(8.6, 0, 1.6);
  snowman.rotation.y = 0.6;
  root.add(snowman);
  solidRound(8.6, 1.6, 0.48, 2.1);
  blob(root, 8.6, 1.6, 1.6, 1.6, 0.35);
  // skis and poles stuck in the snow, a sled, a stack of firewood
  const skiTex = (c) => canvasTexture(32, 256, (ctx) => { ctx.fillStyle = c; ctx.fillRect(0, 0, 32, 256); ctx.fillStyle = '#ffffff'; ctx.fillRect(12, 0, 8, 256); });
  ['#ff4f6a', '#4dd2ff'].forEach((c, i) => {
    for (const dx of [-0.08, 0.08]) {
      const ski = rbox(root, 0.1, 1.7, 0.03, texMat(skiTex(c)), -9.6 + i * 0.7 + dx, 0.82, -1.0, 0, 0.012);
      ski.rotation.z = (i - 0.5) * 0.15 + dx;
    }
    for (const dx of [-0.2, 0.2]) { const pole = cyl(root, 0.015, 0.015, 1.3, mat('#d8d8e0'), -9.6 + i * 0.7 + dx, 0.62, -0.7, 6); pole.rotation.z = dx * 0.4; }
  });
  solid(-9.25, -0.85, 1.4, 0.6, 1.7);
  blob(root, -9.25, -0.9, 2.2, 1.2, 0.3);
  const sled = new THREE.Group();
  rbox(sled, 0.5, 0.06, 1.1, mat('#b8323a'), 0, 0.3, 0, 0, 0.02);
  for (const s of [-1, 1]) { box(sled, 0.03, 0.03, 1.2, mat('#c8c8d0'), s * 0.22, 0.08, 0); for (const z of [-0.35, 0.35]) box(sled, 0.03, 0.24, 0.03, mat('#c8c8d0'), s * 0.22, 0.19, z); }
  sled.position.set(9.4, 0, -4.8); sled.rotation.y = 0.5;
  root.add(sled);
  solidIn(9.4, -4.8, 0.5, 0, 0, 0.55, 1.2, 0.34);
  const woodItems = [];
  for (let r = 0; r < 4; r++) for (let c = 0; c < 6 - r; c++) woodItems.push({ x: 9.8 - 1.0 + c * 0.32 + r * 0.16, y: 0.15 + r * 0.27, z: 6.6, rx: Math.PI / 2 });
  instanced(root, new THREE.CylinderGeometry(0.14, 0.14, 0.8, 8), mat('#7a5034'), woodItems);
  box(root, 2.0, 0.08, 0.95, mat('#f2f6fc'), 9.6, 1.12, 6.6);
  solid(9.6, 6.6, 2.0, 0.85, 1.15);
  blob(root, 9.6, 6.6, 2.6, 1.4, 0.35);

  // string lights over the audience, between the lamp posts
  const bulbItems = [], wirePts = [];
  const palette = ['#ff5d73', '#ffd27a', '#7ee081', '#7ad7ff'];
  for (const z of [-3, 5.5]) {
    let prev = null;
    for (let i = 0; i <= 24; i++) {
      const x = -8.5 + (17 * i) / 24;
      const y = 3.45 - Math.sin((i / 24) * Math.PI) * 0.8;
      bulbItems.push({ x, y: y - 0.07, z, color: palette[i % 4] });
      if (prev) wirePts.push(prev, new THREE.Vector3(x, y, z));
      prev = new THREE.Vector3(x, y, z);
    }
  }
  const bulbs = instanced(root, new THREE.SphereGeometry(0.07, 8, 6), neon('#ffffff'), bulbItems);
  cable(root, wirePts, '#2a2a32');

  // a chairlift up the mountain behind, chairs creeping along the cable
  const liftA = new THREE.Vector3(-30, 2, 42), liftB = new THREE.Vector3(40, 26, 62);
  for (const k of [0.15, 0.5, 0.85]) {
    const p = liftA.clone().lerp(liftB, k);
    cyl(root, 0.35, 0.45, p.y + 1, basic('#3a4256', { fog: true }), p.x, (p.y - 1) / 2, p.z, 6);
    box(root, 3, 0.3, 0.3, basic('#3a4256'), p.x, p.y + 0.6, p.z);
  }
  cable(root, [liftA.clone().setY(liftA.y + 0.7), liftB.clone().setY(liftB.y + 0.7)], '#20242e', 0.05);
  const chairs = [];
  for (let i = 0; i < 7; i++) {
    const ch = new THREE.Group();
    box(ch, 0.05, 1.2, 0.05, basic('#20242e'), 0, -0.6, 0);
    box(ch, 1.2, 0.12, 0.6, basic('#b8323a'), 0, -1.2, 0);
    box(ch, 1.2, 0.6, 0.1, basic('#b8323a'), 0, -0.95, 0.3);
    root.add(ch);
    chairs.push(ch);
  }

  // falling snow: flakes drift down and sideways, and wrap round when they land
  const FLAKES = 1400, flakePos = new Float32Array(FLAKES * 3), flakeSeed = new Float32Array(FLAKES);
  for (let i = 0; i < FLAKES; i++) { flakePos[i * 3] = rnd(-16, 16); flakePos[i * 3 + 1] = rnd(0, 14); flakePos[i * 3 + 2] = rnd(-14, 18); flakeSeed[i] = rnd(0, 100); }
  const flakeGeo = new THREE.BufferGeometry();
  flakeGeo.setAttribute('position', new THREE.BufferAttribute(flakePos, 3));
  const flakeTex = canvasTexture(32, 32, (ctx) => { const g = ctx.createRadialGradient(16, 16, 0, 16, 16, 16); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.5, 'rgba(255,255,255,0.6)'); g.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, 32, 32); });
  const flakes = new THREE.Points(flakeGeo, new THREE.PointsMaterial({ map: flakeTex, size: 0.09, transparent: true, depthWrite: false, opacity: 0.9 }));
  flakes.frustumCulled = false;
  root.add(flakes);

  // the dressing room is a log cabin with a snowy roof, a chimney and glowing windows
  const room = buildDressingRoom(root, theme);
  const cabinLogs = canvasTexture(256, 256, (ctx) => {
    for (let r = 0; r < 8; r++) {
      const g = ctx.createLinearGradient(0, r * 32, 0, r * 32 + 32);
      g.addColorStop(0, '#4a2e1a'); g.addColorStop(0.25, '#8a5a36'); g.addColorStop(0.6, '#7a4e2e'); g.addColorStop(1, '#3a2414');
      ctx.fillStyle = g; ctx.fillRect(0, r * 32, 256, 32);
      for (let k = 0; k < 6; k++) { ctx.fillStyle = 'rgba(0,0,0,0.12)'; ctx.fillRect(rnd(0, 256), r * 32 + rnd(6, 26), rnd(20, 60), 1); }
    }
  }, [1, 1]);
  for (const s of [-1, 1]) plane(root, 2.8, ROOM.height, texMat(cabinLogs), s * 2.6, ROOM.height / 2, ROOM.minZ - 0.005, 0, Math.PI);
  for (const s of [-1, 1]) plane(root, ROOM.maxZ - ROOM.minZ, ROOM.height, texMat(cabinLogs), s * (ROOM.maxX + 0.205), ROOM.height / 2, (ROOM.minZ + ROOM.maxZ) / 2, 0, s * Math.PI / 2);
  // a pitched roof thick with snow, overhanging the front
  for (const s of [-1, 1]) {
    const r = box(root, 4.8, 0.2, 6.9, mat('#4a3020'), s * 2.2, ROOM.height + 0.9, (ROOM.minZ + ROOM.maxZ) / 2 - 0.2);
    r.rotation.z = -s * 0.4;
    const sn = box(root, 4.8, 0.22, 7.0, mat('#f2f6fc', '#1a2238'), s * 2.17, ROOM.height + 1.05, (ROOM.minZ + ROOM.maxZ) / 2 - 0.2);
    sn.rotation.z = -s * 0.4;
  }
  plane(root, 8.4, 1.9, texMat(cabinLogs, { side: THREE.DoubleSide }), 0, ROOM.height + 0.95, ROOM.minZ - 0.02, 0, Math.PI).geometry = (() => { const sh = new THREE.Shape(); sh.moveTo(-4.4, -0.95); sh.lineTo(4.4, -0.95); sh.lineTo(0, 0.95); sh.closePath(); return new THREE.ShapeGeometry(sh); })();
  const cabinIcicles = [];
  for (let i = 0; i < 22; i++) cabinIcicles.push({ x: -4.4 + i * 0.42, y: ROOM.height - 0.05, z: ROOM.minZ - 0.45, sx: 1, sy: rnd(0.5, 1.3), sz: 1 });
  instanced(root, new THREE.ConeGeometry(0.04, 0.4, 6).rotateX(Math.PI), new THREE.MeshLambertMaterial({ color: '#cfeaff', emissive: '#22405a', transparent: true, opacity: 0.85 }), cabinIcicles);
  // windows glowing warm either side of the door
  for (const s of [-1, 1]) {
    plane(root, 1.1, 0.9, neon('#ffcf7a'), s * 2.6, 2.0, ROOM.minZ - 0.02, 0, Math.PI);
    box(root, 1.25, 0.08, 0.08, mat('#3a2414'), s * 2.6, 2.47, ROOM.minZ - 0.05);
    box(root, 1.25, 0.08, 0.08, mat('#3a2414'), s * 2.6, 1.53, ROOM.minZ - 0.05);
    box(root, 0.06, 0.9, 0.06, mat('#3a2414'), s * 2.6, 2.0, ROOM.minZ - 0.05);
    box(root, 1.1, 0.06, 0.06, mat('#3a2414'), s * 2.6, 2.0, ROOM.minZ - 0.05);
    box(root, 1.3, 0.1, 0.22, mat('#f2f6fc'), s * 2.6, 1.46, ROOM.minZ - 0.12); // snow on the sill
    halo(root, s * 2.6, 2.0, ROOM.minZ - 0.4, 2.4, '#ffb347', 0.25);
    pool(root, s * 2.6, 0.03, ROOM.minZ - 1.2, 2.6, '#ffb347', 0.18);
  }
  // the chimney, with smoke puffing out
  box(root, 0.7, 2.4, 0.7, texMat(brick('#8a4a3a', '#4a2e28', [1, 2])), 2.6, ROOM.height + 1.2, 13.6);
  box(root, 0.8, 0.12, 0.8, mat('#f2f6fc'), 2.6, ROOM.height + 2.45, 13.6);
  const smokeTex = radial();
  const smoke = [];
  for (let i = 0; i < 8; i++) {
    const p = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeTex, color: '#b8c4d8', transparent: true, opacity: 0.3, depthWrite: false }));
    root.add(p);
    smoke.push(p);
  }

  return {
    room,
    tick: (t) => {
      // snow drifting down
      const pos = flakeGeo.attributes.position;
      for (let i = 0; i < FLAKES; i++) {
        let y = flakePos[i * 3 + 1] - 0.012;
        // (no snow falling inside the cabin: those flakes go straight back up)
        const fx = flakePos[i * 3], fz = flakePos[i * 3 + 2];
        if (y < 0 || (y < ROOM.height + 1.2 && Math.abs(fx) < ROOM.maxX + 0.5 && fz > ROOM.minZ - 0.6 && fz < ROOM.maxZ + 0.5)) y += 14;
        flakePos[i * 3 + 1] = y;
        flakePos[i * 3] += Math.sin(t * 0.8 + flakeSeed[i]) * 0.004 + 0.002;
        if (flakePos[i * 3] > 16) flakePos[i * 3] -= 32;
      }
      pos.needsUpdate = true;
      // the aurora ripples
      auroras.forEach((m, k) => {
        const p = m.geometry.attributes.position, b = m.userData.base;
        for (let i = 0; i < p.count; i++) {
          const x = b[i * 3];
          p.array[i * 3 + 2] = Math.sin(x * 0.08 + t * 0.4 + k) * 4 + Math.sin(x * 0.21 - t * 0.3) * 1.5;
          p.array[i * 3 + 1] = b[i * 3 + 1] + Math.sin(x * 0.05 + t * 0.25 + k * 2) * 1.2;
        }
        p.needsUpdate = true;
        m.material.map.offset.x = t * 0.01 * (k + 1);
      });
      // fire, sparks, lanterns, bulbs
      fireFlames.forEach((f, i) => { f.scale.set(1, 0.8 + 0.35 * Math.abs(Math.sin(t * (7 + i * 2) + i)), 1); f.rotation.y = t * (1 + i); });
      const fk = 0.55 + 0.2 * Math.sin(t * 11) * Math.sin(t * 4.3);
      fireGlow.material.opacity = fk; firePool.material.opacity = fk * 0.55;
      for (let i = 0; i < sparkCount; i++) {
        const [o, dx, dz, sp] = sparkSeed[i];
        const k = (t * 0.45 * sp + o) % 1;
        sparkPos[i * 3] = -8.4 + dx * (1 + k * 2) + Math.sin(t * 3 + i) * 0.1 * k;
        sparkPos[i * 3 + 1] = 0.5 + k * 3.2;
        sparkPos[i * 3 + 2] = 1.2 + dz * (1 + k * 2);
      }
      sparkGeo.attributes.position.needsUpdate = true;
      lanterns.forEach((g, i) => { g.material.opacity = 0.6 + 0.08 * Math.sin(t * 7 + i * 2); });
      sign.material.opacity = 0.85 + 0.15 * Math.sin(t * 1.3);
      // chairlift
      chairs.forEach((ch, i) => { const k = ((t * 0.01 + i / 7) % 1); ch.position.copy(liftA).lerp(liftB, k).y += 0.7; });
      // chimney smoke
      smoke.forEach((p, i) => {
        const k = ((t * 0.15 + i / 8) % 1);
        p.position.set(2.6 + k * 1.4 + Math.sin(t + i) * 0.2, ROOM.height + 2.6 + k * 3, 13.6 - k * 0.6);
        p.scale.setScalar(0.5 + k * 1.8);
        p.material.opacity = 0.32 * (1 - k);
      });
      void bulbs;
    },
  };
}

function buildSpaceMap(scene, root) {
  scene.background = new THREE.Color('#02030a');
  scene.fog = new THREE.Fog('#05070f', 40, 140);
  root.add(new THREE.HemisphereLight('#a8c4ff', '#2a2a40', 1.3));
  const key = new THREE.DirectionalLight('#ffffff', 0.8); // sunlight through the windows
  key.position.set(10, 8, -4);
  root.add(key);

  // ---- outside: stars, a nebula, the Earth turning below, the moon, a satellite drifting by ----
  stars(root, 1400, -90);
  const nebula = canvasTexture(512, 256, (ctx) => {
    for (let i = 0; i < 60; i++) {
      const x = rnd(0, 512), y = rnd(40, 216), r = rnd(30, 110);
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      const c = ['120,60,200', '40,120,255', '255,80,180', '60,200,220'][i % 4];
      g.addColorStop(0, `rgba(${c},0.18)`); g.addColorStop(1, `rgba(${c},0)`);
      ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
  });
  for (const [x, y, z, w, ry] of [[-60, 20, -40, 90, 1.1], [55, 30, 30, 80, -2.2]]) {
    const n = plane(root, w, w / 2, new THREE.MeshBasicMaterial({ map: nebula, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false }), x, y, z);
    n.rotation.y = ry;
  }
  // the Earth: oceans, continents and a cloud layer, with a thin blue atmosphere
  const earthTex = canvasTexture(1024, 512, (ctx) => {
    ctx.fillStyle = '#1a4a9a'; ctx.fillRect(0, 0, 1024, 512);
    for (let i = 0; i < 1400; i++) { ctx.fillStyle = `rgba(20,${80 + Math.random() * 60},${160 + Math.random() * 60},0.2)`; ctx.fillRect(rnd(0, 1024), rnd(0, 512), rnd(10, 40), rnd(4, 12)); }
    for (let i = 0; i < 14; i++) {
      let x = rnd(0, 1024), y = rnd(90, 420);
      const col = ['#3a8a4a', '#5a9a3a', '#a8905a', '#2f7a45'][i % 4];
      for (let k = 0; k < 90; k++) { x += rnd(-14, 14); y += rnd(-9, 9); ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(x, y, rnd(8, 30), rnd(6, 20), rnd(0, 3), 0, Math.PI * 2); ctx.fill(); }
    }
    ctx.fillStyle = '#f2f6fc'; ctx.fillRect(0, 0, 1024, 26); ctx.fillRect(0, 490, 1024, 22); // ice caps
  });
  const cloudTex = canvasTexture(1024, 512, (ctx) => {
    for (let i = 0; i < 260; i++) { ctx.fillStyle = `rgba(255,255,255,${rnd(0.15, 0.5)})`; ctx.beginPath(); ctx.ellipse(rnd(0, 1024), rnd(30, 480), rnd(14, 60), rnd(4, 14), rnd(-0.3, 0.3), 0, Math.PI * 2); ctx.fill(); }
  });
  const earth = new THREE.Group();
  const globe = new THREE.Mesh(new THREE.SphereGeometry(40, 48, 32), new THREE.MeshLambertMaterial({ map: earthTex, emissive: '#0a1a3a', fog: false }));
  const clouds = new THREE.Mesh(new THREE.SphereGeometry(40.5, 48, 32), new THREE.MeshLambertMaterial({ map: cloudTex, transparent: true, depthWrite: false, fog: false }));
  const atmo = new THREE.Mesh(new THREE.SphereGeometry(43, 48, 32), new THREE.MeshBasicMaterial({ color: '#5aa8ff', transparent: true, opacity: 0.16, side: THREE.BackSide, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  earth.add(globe, clouds, atmo);
  earth.position.set(-62, -22, 2);
  earth.rotation.z = 0.4;
  root.add(earth);
  const moonBall = new THREE.Mesh(new THREE.SphereGeometry(7, 32, 20), new THREE.MeshLambertMaterial({ map: concrete([2, 1]), color: '#c8c8d0', fog: false }));
  moonBall.position.set(80, 22, -30);
  root.add(moonBall);
  const sunDisc = halo(root, 90, 10, 40, 40, '#fff4d8', 0.9);
  sunDisc.material.fog = false;
  // a satellite with solar wings, slowly tumbling past the right-hand windows
  const sat = new THREE.Group();
  rbox(sat, 1.2, 1.2, 1.6, mat('#d8d8e0'), 0, 0, 0, 0, 0.1);
  for (const s of [-1, 1]) { box(sat, 3.2, 0.05, 1.2, mat('#1a3a8a', '#0a1a4a'), s * 2.4, 0, 0); box(sat, 0.8, 0.08, 0.08, mat('#888890'), s * 0.9, 0, 0); }
  cyl(sat, 0.5, 0.1, 0.5, mat('#e8e8f0'), 0, 0.85, 0, 16);
  sat.position.set(40, 6, -20);
  root.add(sat);

  // ---- inside: the hangar ----
  const panelTex = (base, line, rx, ry) => canvasTexture(256, 256, (ctx) => {
    ctx.fillStyle = base; ctx.fillRect(0, 0, 256, 256);
    speckle(ctx, 256, 256, 900, ['rgba(255,255,255,0.03)', 'rgba(0,0,0,0.08)'], 2);
    ctx.strokeStyle = line; ctx.lineWidth = 3;
    ctx.strokeRect(4, 4, 248, 120); ctx.strokeRect(4, 132, 120, 120); ctx.strokeRect(132, 132, 120, 120);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    for (const [x, y] of [[12, 12], [240, 12], [12, 112], [240, 112], [12, 140], [112, 140], [140, 140], [240, 140], [12, 240], [112, 240], [140, 240], [240, 240]]) { ctx.beginPath(); ctx.arc(x, y, 3, 0, Math.PI * 2); ctx.fill(); }
  }, [rx, ry]);
  // floor: dark metal plates, a glowing walkway grid round the audience
  plane(root, 24, 20, texMat(panelTex('#2a2e3a', 'rgba(0,0,0,0.55)', 6, 5)), 0, 0, 0, -Math.PI / 2);
  const deck = canvasTexture(512, 384, (ctx, W, H) => {
    ctx.fillStyle = '#1a2030'; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(80,200,255,0.18)'; ctx.lineWidth = 2;
    for (let x = 0; x <= W; x += 32) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
    for (let y = 0; y <= H; y += 32) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
    ctx.strokeStyle = '#5ef0ff'; ctx.lineWidth = 6; ctx.strokeRect(10, 10, W - 20, H - 20);
  });
  plane(root, 9.6, 7.2, texMat(deck, { emissive: '#ffffff', emissiveMap: deck, emissiveIntensity: 0.6 }), 0, 0.006, 2.2, -Math.PI / 2);
  // hazard stripes in front of the stage
  const hazard = canvasTexture(256, 32, (ctx) => { for (let i = -2; i < 18; i++) { ctx.fillStyle = i % 2 ? '#141418' : '#ffc21a'; ctx.beginPath(); ctx.moveTo(i * 16, 32); ctx.lineTo(i * 16 + 16, 32); ctx.lineTo(i * 16 + 32, 0); ctx.lineTo(i * 16 + 16, 0); ctx.fill(); } }, [6, 1]);
  plane(root, 16, 0.3, texMat(hazard), 0, 0.008, -4.45, -Math.PI / 2);

  // side walls: big windows onto space, between thick ribs
  const wallM = texMat(panelTex('#3a4050', 'rgba(0,0,0,0.5)', 1, 2));
  const ribM = mat('#4a5264');
  for (const s of [-1, 1]) {
    plane(root, 20, 1.4, wallM, s * 12, 0.7, 0, 0, -s * Math.PI / 2); // under the windows
    plane(root, 20, 1.6, wallM, s * 12, 7.2, 0, 0, -s * Math.PI / 2); // over them
    for (let z = -9; z <= 9; z += 3) {
      rbox(root, 0.5, 8, 0.4, ribM, s * 11.9, 4, z, 0, 0.08);
      solid(s * 11.9, z, 0.5, 0.4, 8);
    }
    box(root, 0.3, 0.2, 20, ribM, s * 11.9, 1.45, 0);
    box(root, 0.3, 0.2, 20, ribM, s * 11.9, 6.35, 0);
    box(root, 0.04, 0.05, 20, neon('#5ef0ff'), s * 11.72, 1.5, 0);
    // glass: a faint blue tint, so you know it's there
    plane(root, 20, 4.8, new THREE.MeshBasicMaterial({ color: '#7ab8ff', transparent: true, opacity: 0.06, depthWrite: false, side: THREE.DoubleSide }), s * 12.05, 3.9, 0, 0, -s * Math.PI / 2);
  }
  // the wall behind the screen, and the back wall round the airlock door
  plane(root, 24, 8, texMat(panelTex('#30364a', 'rgba(0,0,0,0.5)', 4, 1.4)), 0, 4, -9);
  const half = ROOM.maxX + 0.2, sideW = 12 - half;
  for (const s of [-1, 1]) plane(root, sideW, 8, texMat(panelTex('#30364a', 'rgba(0,0,0,0.5)', 1.3, 1.4)), s * (half + sideW / 2), 4, 10, 0, Math.PI);
  plane(root, half * 2, 8 - ROOM.height - 0.2, mat('#262b3a'), 0, ROOM.height + 0.2 + (8 - ROOM.height - 0.2) / 2, 10, 0, Math.PI);
  // ceiling: panels with glowing light strips, and conduits running along it
  plane(root, 24, 20, texMat(panelTex('#1e2230', 'rgba(0,0,0,0.6)', 6, 5)), 0, 8, 0, Math.PI / 2);
  for (const x of [-6, 0, 6]) box(root, 0.3, 0.04, 18, neon('#dff6ff'), x, 7.97, 0);
  for (const s of [-1, 1]) for (const dz of [0, 0.25]) cyl(root, 0.08, 0.08, 20, mat(dz ? '#ff8a3a' : '#5a6a8a'), s * 10.6, 7.7 - dz * 0.4, 0, 8).rotation.x = Math.PI / 2;
  // ceiling lamps throwing cool shafts of light down through the hangar
  for (const [x, z] of [[-6, -1.5], [6, -1.5], [-6, 6], [6, 6]]) {
    cyl(root, 0.4, 0.5, 0.25, mat('#2a2e3a'), x, 7.85, z, 16);
    cyl(root, 0.36, 0.36, 0.02, neon('#dff6ff'), x, 7.72, z, 16);
    beam(root, [x, 7.7, z], [x, 0.02, z], 0.35, 1.8, '#bfe8ff', 0.08, 50);
    pool(root, x, 0.03, z, 4, '#9fdcff', 0.22);
  }
  for (const s of [-1, 1]) for (const z of [-9, 9.95]) box(root, 24, 0.05, 0.03, neon(s > 0 ? '#5ef0ff' : '#ff4fd8'), 0, s > 0 ? 7.6 : 0.12, z === -9 ? -8.97 : 9.95);

  const theme = { stage: '#3a4256', stageMat: texMat(panelTex('#3a4256', 'rgba(0,0,0,0.5)', 8, 2)), accent: '#5ef0ff', accent2: '#ff4fd8', frame: '#14161e', seat: '#3a5adf', seatDark: '#1a1e2a', roomWall: '#3a4256', roomInk: 'rgba(94,240,255,0.12)', roomFloor: '#2a2e3a', roomCeiling: '#14161e', roomOutside: '#3a4050', roomRoof: '#2a2e3a', roomTrim: '#5ef0ff', signColor: '#5ef0ff', rug: '#3a5adf', vanityFrame: '#c8d0e0', vanityTable: '#4a5264', screenGlow: '#5ef0ff', spot: '#e8f6ff' };
  buildShared(root, theme);
  const sign = plane(root, 6.5, 1.6, new THREE.MeshBasicMaterial({ map: neonText('ORBIT 9', '#5ef0ff'), transparent: true, toneMapped: false, depthWrite: false }), 0, 7.4, -8.9);
  halo(root, 0, 7.4, -8.6, 8, '#5ef0ff', 0.18);

  // a hologram table: a glowing ring with a little spinning Earth above it
  const holo = new THREE.Group();
  cyl(holo, 0.75, 0.9, 0.9, mat('#2a2e3a'), 0, 0.45, 0, 24);
  cyl(holo, 0.72, 0.72, 0.03, neon('#5ef0ff'), 0, 0.91, 0, 24);
  const holoGlobe = new THREE.Mesh(new THREE.SphereGeometry(0.45, 20, 14), new THREE.MeshBasicMaterial({ map: earthTex, color: '#7af0ff', transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  holoGlobe.position.y = 1.65;
  holo.add(holoGlobe);
  const holoRing = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.012, 6, 40), neon('#5ef0ff'));
  holoRing.position.y = 1.65; holoRing.rotation.x = 1.2;
  holo.add(holoRing);
  holo.position.set(8.4, 0, 1.4);
  root.add(holo);
  const holoCone = volumetricBeam([8.4, 0.92, 1.4], [8.4, 2.3, 1.4], 0.6, 0.6, '#5ef0ff', 0.12);
  root.add(holoCone);
  solidRound(8.4, 1.4, 0.9, 0.92);
  blob(root, 8.4, 1.4, 2.2, 2.2, 0.4);
  // cargo crates, stacked, with stencils
  const crateTex = (c) => canvasTexture(128, 128, (ctx) => { ctx.fillStyle = c; ctx.fillRect(0, 0, 128, 128); ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 8; ctx.strokeRect(4, 4, 120, 120); ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.font = '800 26px Nunito, sans-serif'; ctx.textAlign = 'center'; ctx.fillText('ORB-9', 64, 72); ctx.fillStyle = '#ffc21a'; ctx.fillRect(10, 100, 108, 10); });
  const crateMats = [texMat(crateTex('#c8cdd8')), texMat(crateTex('#e86a3a')), texMat(crateTex('#5a7ad8'))];
  for (const [x, y, z, sz, m, ry] of [[-9.6, 0.55, -1.6, 1.1, 0, 0.1], [-8.4, 0.5, -1.4, 1.0, 1, -0.2], [-9.1, 1.6, -1.5, 1.0, 2, 0.3], [9.8, 0.55, 6.4, 1.1, 1, 0.2], [8.7, 0.45, 7.0, 0.9, 0, -0.1]]) {
    rbox(root, sz, sz, sz, crateMats[m], x, y, z, ry, 0.05);
    solid(x, z, sz, sz, y + sz / 2, ry, y - sz / 2);
    if (y < 1) blob(root, x, z, sz * 1.5, sz * 1.5, 0.4);
  }
  // a parked shuttle pod on the left, on landing legs
  const pod = new THREE.Group();
  const hull = new THREE.Mesh(new THREE.CapsuleGeometry(0.9, 1.8, 8, 20), mat('#e8ecf4'));
  hull.rotation.x = Math.PI / 2;
  hull.position.y = 1.4;
  pod.add(hull);
  const windshield = new THREE.Mesh(new THREE.SphereGeometry(0.75, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2.6), new THREE.MeshLambertMaterial({ color: '#2a4a8a', emissive: '#0a2a5a' }));
  windshield.rotation.x = -Math.PI / 2 + 0.3; windshield.position.set(0, 1.62, -1.25);
  pod.add(windshield);
  box(pod, 1.86, 0.08, 1.6, mat('#ff4fd8'), 0, 1.4, 0.2);
  for (const s of [-1, 1]) { const fin = box(pod, 0.06, 0.8, 0.9, mat('#c8cdd8'), s * 0.85, 1.9, 1.3); fin.rotation.z = s * 0.4; }
  cyl(pod, 0.5, 0.6, 0.4, mat('#4a5264'), 0, 1.4, 1.95, 16).rotation.x = Math.PI / 2;
  const thruster = cyl(pod, 0.4, 0.4, 0.02, neon('#5ef0ff'), 0, 1.4, 2.16, 16);
  thruster.rotation.x = Math.PI / 2;
  for (const [lx, lz] of [[-0.8, -0.8], [0.8, -0.8], [-0.8, 1.0], [0.8, 1.0]]) { const leg = box(pod, 0.08, 1.0, 0.08, mat('#4a5264'), lx, 0.5, lz); leg.rotation.z = -Math.sign(lx) * 0.25; cyl(pod, 0.18, 0.2, 0.06, mat('#4a5264'), lx * 1.15, 0.03, lz, 10); }
  pod.position.set(-8.8, 0, 5.2);
  pod.rotation.y = 0.5;
  root.add(pod);
  solidIn(-8.8, 5.2, 0.5, 0, 0.1, 1.8, 3.6, 2.3, 0.5);
  blob(root, -8.8, 5.2, 3, 4.4, 0.45);
  const podGlow = halo(root, -8.8 + Math.sin(0.5) * 2.16, 1.4, 5.2 + Math.cos(0.5) * 2.16, 1.4, '#5ef0ff', 0.5);
  // server racks with blinking lights along the right wall
  const blinkItems = [];
  for (let i = 0; i < 3; i++) {
    const z = -6.5 + i * 1.0;
    rbox(root, 0.8, 2.2, 0.9, mat('#1e2230'), 10.9, 1.1, z, 0, 0.03);
    for (let r = 0; r < 8; r++) for (let c = 0; c < 3; c++) blinkItems.push({ x: 10.48, y: 0.4 + r * 0.22, z: z - 0.25 + c * 0.25, color: ['#5ef0ff', '#7ee081', '#ff4fd8', '#ffc21a'][(r + c + i) % 4] });
  }
  solid(10.9, -5.5, 0.8, 3.0, 2.2);
  const blinks = instanced(root, new THREE.BoxGeometry(0.02, 0.05, 0.1), neon('#ffffff'), blinkItems);
  // hydroponic plant pods by the airlock
  for (const [x, z] of [[-6, 9.2], [6, 9.2], [-11, -8.4]]) {
    cyl(root, 0.4, 0.45, 0.6, mat('#c8cdd8'), x, 0.3, z, 16);
    cyl(root, 0.38, 0.38, 0.02, neon('#c18cff'), x, 0.61, z, 16);
    for (let i = 0; i < 6; i++) { const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), mat(i % 2 ? '#2f9a5f' : '#4ac06a')); leaf.scale.set(0.5, 1.4, 0.25); leaf.position.set(x + Math.cos(i) * 0.15, 0.95 + (i % 3) * 0.12, z + Math.sin(i) * 0.15); leaf.rotation.set(Math.cos(i) * 0.5, i, Math.sin(i) * 0.5); root.add(leaf); }
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.42, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#c8e8ff', transparent: true, opacity: 0.15, depthWrite: false }));
    dome.position.set(x, 0.62, z); dome.scale.y = 2.0;
    root.add(dome);
    pool(root, x, 0.62, z, 1.2, '#c18cff', 0.3);
    solidRound(x, z, 0.45, 1.5);
  }

  // the dressing room is the airlock: a round hatch frame and warning lights
  const room = buildDressingRoom(root, theme);
  for (const s of [-1, 1]) plane(root, 2.8, ROOM.height, texMat(panelTex('#3a4050', 'rgba(0,0,0,0.5)', 1, 1.4)), s * 2.6, ROOM.height / 2, ROOM.minZ - 0.005, 0, Math.PI);
  const hatch = new THREE.Mesh(new THREE.TorusGeometry(1.75, 0.14, 10, 40, Math.PI), mat('#4a5264'));
  hatch.position.set(0, 1.25, ROOM.minZ - 0.08);
  root.add(hatch);
  const hz = plane(root, 3.2, 0.25, texMat(hazard), 0, 0.01, ROOM.minZ - 0.4, -Math.PI / 2);
  void hz;
  const warn = [];
  for (const s of [-1, 1]) {
    cyl(root, 0.1, 0.12, 0.16, mat('#2a2e3a'), s * 1.75, 3.3, ROOM.minZ - 0.1, 10);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), neon('#ffaa1a'));
    lamp.position.set(s * 1.75, 3.42, ROOM.minZ - 0.1);
    root.add(lamp);
    warn.push(halo(root, s * 1.75, 3.42, ROOM.minZ - 0.25, 1.2, '#ffaa1a', 0.6));
  }

  const tmp = new THREE.Color();
  return {
    room,
    tick: (t) => {
      earth.rotation.y = t * 0.01;
      clouds.rotation.y = t * 0.004;
      sat.position.set(40 - ((t * 0.4) % 120), 6 + Math.sin(t * 0.05) * 3, -20 + ((t * 0.4) % 120) * 0.6);
      sat.rotation.set(t * 0.05, t * 0.08, 0);
      holoGlobe.rotation.y = t * 0.6;
      holoRing.rotation.z = t * 0.3;
      holoGlobe.material.opacity = 0.45 + 0.12 * Math.sin(t * 7) * (Math.sin(t * 1.3) > 0.9 ? 1 : 0.2);
      podGlow.material.opacity = 0.4 + 0.15 * Math.sin(t * 2);
      blinkItems.forEach((b, i) => { tmp.set(b.color).multiplyScalar(Math.sin(t * (2 + (i % 5)) + i * 1.7) > 0 ? 1 : 0.15); blinks.setColorAt(i, tmp); });
      blinks.instanceColor.needsUpdate = true;
      warn.forEach((w, i) => { w.material.opacity = Math.sin(t * 3 + i * Math.PI) > 0 ? 0.7 : 0.1; });
      sign.material.opacity = 0.85 + 0.15 * Math.sin(t * 2.1);
    },
  };
}

/**
 * Real-time shadows from the key light: solid props, furniture and the stage
 * cast them; floors, walls and the far-away scenery (city, sea, islands) only
 * catch them, so big walls never plunge the room into shadow.
 */
function castShadows(root) {
  const c = new THREE.Vector3();
  root.updateMatrixWorld(true);
  root.traverse((o) => {
    if (!o.isMesh || !o.material || Array.isArray(o.material)) return;
    const m = o.material;
    if (!(m.isMeshLambertMaterial || m.isMeshToonMaterial)) return;
    o.receiveShadow = true;
    const type = o.geometry.type;
    if (type === 'PlaneGeometry' || type === 'CircleGeometry') return; // flat: floors, walls, signs
    let r;
    if (o.isInstancedMesh) {
      o.computeBoundingSphere();
      c.copy(o.boundingSphere.center).applyMatrix4(o.matrixWorld);
      r = o.boundingSphere.radius;
      if (c.length() < 22 && r < 14) o.castShadow = true;
      return;
    }
    if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
    const s = o.getWorldScale(new THREE.Vector3());
    r = o.geometry.boundingSphere.radius * Math.max(s.x, s.y, s.z);
    o.getWorldPosition(c);
    if (c.length() < 22 && r < 4) o.castShadow = true;
  });
}

/**
 * Turning the lights down: lit (Lambert / toon) things dim with the scene's
 * lights; unlit things (signs, sky, lamps) dim through their colour. Neon
 * keeps a faint glow, like a cinema's exit signs. Objects marked
 * userData.keepLit are left alone. Returns set(level), level 1 = normal.
 */
export function makeDimmer(root) {
  const lights = [], mats = new Map();
  root.traverse((o) => {
    if (o.isLight) lights.push([o, o.intensity]);
    if (o.userData.keepLit || !o.material) return;
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
      if (mats.has(m)) continue;
      const lit = m.isMeshLambertMaterial || m.isMeshToonMaterial || m.isMeshStandardMaterial || m.isMeshPhongMaterial;
      if (lit) { if (m.emissive && m.emissive.getHex() !== 0) mats.set(m, { prop: 'emissive', base: m.emissive.clone(), neon: false }); continue; }
      if (!m.color || m.color.getHex() === 0) continue; // shadows are already black
      mats.set(m, { prop: 'color', base: m.color.clone(), neon: m.toneMapped === false && m.blending !== THREE.AdditiveBlending });
    }
  });
  let last = 1;
  return function set(level) {
    if (Math.abs(level - last) < 0.002) return;
    last = level;
    for (const [l, base] of lights) l.intensity = base * level;
    for (const [m, d] of mats) m[d.prop].copy(d.base).multiplyScalar(d.neon ? 0.25 + 0.75 * level : level);
  };
}

const BUILDERS = { studio: buildStudioMap, rooftop: buildRooftopMap, beach: buildBeachMap, snow: buildSnowMap, space: buildSpaceMap };

/**
 * Build a map into the scene. Returns { tick(t), dispose(), turntable } —
 * dispose removes it so another map can be built in its place.
 */
export function buildStudio(scene, mapId = DEFAULT_MAP) {
  resetSolids(); // the new map adds its own
  const root = new THREE.Group();
  root.name = `map:${mapId}`;
  scene.add(root);
  const built = (BUILDERS[mapId] || BUILDERS[DEFAULT_MAP])(scene, root);
  castShadows(root);
  // the soft all-round fill light gives way a little to the key light, so its
  // shadows read clearly
  root.traverse((o) => { if (o.isHemisphereLight) o.intensity *= 0.62; });
  const dim = makeDimmer(root);
  return {
    mapId,
    setDim: dim,
    turntable: built.room.turntable,
    tick: built.tick,
    dispose() {
      dim(1); // cached materials are shared with the next map
      scene.remove(root);
      root.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        const m = o.material;
        if (m && !Array.from(matCache.values()).includes(m) && !Array.from(shadowMats.values()).includes(m)) {
          if (m.map && m.map !== radialTex && m.map !== beamTex) m.map.dispose();
          m.dispose();
        }
      });
    },
  };
}
