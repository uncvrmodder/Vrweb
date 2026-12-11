// Cartoon "bean" avatars: big googly eyes, one of eight hats, and a head
// that's hinged at the back like a lid: when the player talks, the whole
// head tips up and down, opening and closing a big mouth between head and
// body. Duct tape seals the mouth shut whenever it's not their turn to talk.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { textSprite } from './panel.js';
import { NO_HAT } from '../../shared/looks.js';
import { makePopcorn } from './popcorn.js';
import { floorUnder } from './studio.js';

const tmp = new THREE.Vector3();
const tmp2 = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);
const SEAT_Y = 0.55; // top of a theatre seat cushion

// Cartoon shading: three flat tones instead of a smooth gradient, plus a dark
// "inverted hull" outline around the body parts.
const TOON_STEPS = (() => {
  const t = new THREE.DataTexture(new Uint8Array([120, 120, 120, 255, 200, 200, 200, 255, 255, 255, 255, 255]), 3, 1);
  t.minFilter = t.magFilter = THREE.NearestFilter;
  t.needsUpdate = true;
  return t;
})();
const toon = (color, extra = {}) => new THREE.MeshToonMaterial({ color, gradientMap: TOON_STEPS, ...extra });
const OUTLINE = new THREE.MeshBasicMaterial({ color: '#120c1c', side: THREE.BackSide });
let curOutline = null; // the character being built uses its own (wobbly) outline
/** Add a slightly larger black back-face copy of `mesh` as its outline. */
function outline(mesh, sx = 1.07, sy = sx, sz = sx) {
  const o = new THREE.Mesh(mesh.geometry, curOutline || OUTLINE);
  o.scale.set(sx, sy, sz);
  mesh.add(o);
  return o;
}
let shadowTex = null;
function softShadow() {
  if (!shadowTex) {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(0,0,0,0.55)'); g.addColorStop(0.6, 'rgba(0,0,0,0.25)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 64, 64);
    shadowTex = new THREE.CanvasTexture(c);
  }
  return shadowTex;
}
// ---- the blobby, jelly body ----------------------------------------------------
// The skin has a soft, mottled texture with little bumps (it's a blob, not
// plastic), and the whole lower body is jelly: it trails behind when you move,
// wobbles back when you stop, ripples gently, and squashes when you land.
// The wobble is worked out in world space, so the body, belly, shirt and
// outlines all bend together without cracks.
let skinTex = null;
function blobSkin() {
  if (skinTex) return skinTex;
  const W = 256, H = 256;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#e9e9e9'; ctx.fillRect(0, 0, W, H);
  const dot = (x, y, r, color) => { for (const dx of [-W, 0, W]) { ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x + dx, y, r, 0, Math.PI * 2); ctx.fill(); } };
  const soft = (x, y, r, a, light) => {
    for (const dx of [-W, 0, W]) {
      const g = ctx.createRadialGradient(x + dx, y, 0, x + dx, y, r);
      g.addColorStop(0, light ? `rgba(255,255,255,${a})` : `rgba(0,0,0,${a})`); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.fillRect(x + dx - r, y - r, r * 2, r * 2);
    }
  };
  for (let i = 0; i < 46; i++) soft(Math.random() * W, Math.random() * H, 14 + Math.random() * 34, 0.08 + Math.random() * 0.1, i % 2 === 0);
  for (let i = 0; i < 260; i++) dot(Math.random() * W, Math.random() * H, 1.2 + Math.random() * 2.8, `rgba(0,0,0,${0.05 + Math.random() * 0.09})`);
  for (let i = 0; i < 120; i++) dot(Math.random() * W, Math.random() * H, 0.8 + Math.random() * 1.6, 'rgba(255,255,255,0.35)');
  skinTex = new THREE.CanvasTexture(c);
  skinTex.colorSpace = THREE.SRGBColorSpace;
  skinTex.wrapS = skinTex.wrapT = THREE.RepeatWrapping;
  skinTex.repeat.set(2, 1);
  skinTex.anisotropy = 4;
  return skinTex;
}
const BLOB_GLSL = /* glsl */`
{
  vec4 blobW = modelMatrix * vec4(transformed, 1.0);
  float depth = uBlobCenter.y - blobW.y; // how far below the eyes
  // the head stays put, the belly swings most, the feet stay planted
  float w = smoothstep(0.05, 0.8, depth) * (1.0 - smoothstep(1.0, 1.6, depth));
  vec2 rd = blobW.xz - uBlobCenter.xz;
  float rl = max(length(rd), 1e-4);
  vec3 d = vec3(uBlobJig.x, 0.0, uBlobJig.z) * w;
  d.xz += (rd / rl) * sin(uBlobTime * 5.5 + depth * 9.0 + atan(rd.y, rd.x) * 3.0) * uBlobWob * w;
  transformed += inverse(mat3(modelMatrix)) * d;
}`;
/** Make a material wobble like jelly, driven by one character's uniforms. */
function blobify(material, U) {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, U);
    shader.vertexShader = 'uniform vec3 uBlobCenter;\nuniform vec3 uBlobJig;\nuniform float uBlobWob;\nuniform float uBlobTime;\n'
      + shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n${BLOB_GLSL}`);
  };
  material.customProgramCacheKey = () => 'blob';
  return material;
}
/** A blobby skin material in the player's colour. */
const blobToon = (color, U, extra = {}) => blobify(toon(color, { map: blobSkin(), bumpMap: blobSkin(), bumpScale: 1.4, ...extra }), U);

let bellyTex = null;
function bellyMask() {
  if (!bellyTex) {
    const c = document.createElement('canvas'); c.width = 64; c.height = 64;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(32, 34, 26, 28, 0, 0, Math.PI * 2); ctx.fill();
    bellyTex = new THREE.CanvasTexture(c);
  }
  return bellyTex;
}

// The "Biggest Loser" T-shirt the round's lowest scorer has to wear: white,
// with the words in big red letters across the front (the front of a cylinder
// is the middle of its texture).
let loserMat = null;
function loserShirt() {
  if (loserMat) return loserMat;
  const c = document.createElement('canvas'); c.width = 1024; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#f7f7f4'; ctx.fillRect(0, 0, 1024, 256);
  // a little cotton texture and a seam at the hem
  for (let i = 0; i < 2500; i++) { ctx.fillStyle = `rgba(0,0,0,${Math.random() * 0.04})`; ctx.fillRect(Math.random() * 1024, Math.random() * 256, 2, 2); }
  ctx.fillStyle = 'rgba(0,0,0,0.08)'; ctx.fillRect(0, 236, 1024, 3);
  ctx.fillStyle = '#e0141e';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = '900 76px Impact, "Arial Black", system-ui, sans-serif';
  ctx.fillText('BIGGEST', 512, 78, 360);
  ctx.fillText('LOSER', 512, 160, 360);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  loserMat = { shirt: toon('#ffffff', { map: tex }), plain: toon('#f7f7f4') };
  return loserMat;
}

// Shared geometry/materials keep memory + draw setup low with 8 players.
const G = {
  // lower body: open cylinder + rounded bottom, with the mouth's floor on top
  bodyCyl: new THREE.CylinderGeometry(0.3, 0.335, 0.47, 32, 6, true), // a soft pear shape
  bodyBottom: new THREE.SphereGeometry(0.335, 32, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2).scale(1, 0.82, 1),
  // head: short open cylinder + dome, with the mouth's roof underneath
  headCyl: new THREE.CylinderGeometry(0.3, 0.3, 0.15, 32, 1, true),
  headTop: new THREE.SphereGeometry(0.3, 32, 14, 0, Math.PI * 2, 0, Math.PI / 2),
  mouthDisc: new THREE.CircleGeometry(0.295, 32),
  belly: new THREE.CylinderGeometry(0.317, 0.34, 0.32, 16, 4, true, Math.PI - 0.62, 1.24),
  shine: new THREE.SphereGeometry(0.014, 8, 6),
  brow: new THREE.CapsuleGeometry(0.018, 0.075, 2, 8),
  shoe: new THREE.SphereGeometry(0.1, 14, 10),
  shadow: new THREE.CircleGeometry(0.45, 24),
  tongue: new THREE.SphereGeometry(0.12, 14, 8),
  tooth: new THREE.BoxGeometry(0.05, 0.05, 0.02),
  hinge: new THREE.CylinderGeometry(0.025, 0.025, 0.08, 8),
  leg: new THREE.CapsuleGeometry(0.075, 0.3, 4, 12),
  upperArm: new THREE.CapsuleGeometry(0.058, 0.2, 6, 14), // 0.316 long
  foreArm: new THREE.CapsuleGeometry(0.05, 0.2, 6, 14), // 0.3 long
  eye: new THREE.SphereGeometry(0.1, 20, 14),
  pupil: new THREE.SphereGeometry(0.045, 10, 8),
  tape: new THREE.BoxGeometry(0.3, 0.07, 0.012),
  ring: new THREE.TorusGeometry(0.38, 0.02, 6, 28),
  eyelid: new THREE.SphereGeometry(0.106, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2),
  lens: new THREE.BoxGeometry(0.15, 0.09, 0.02),
  bridge: new THREE.BoxGeometry(0.08, 0.02, 0.02),
  tuft: new THREE.SphereGeometry(0.04, 10, 8),
  bow: new THREE.ConeGeometry(0.045, 0.08, 4),
  knot: new THREE.SphereGeometry(0.022, 8, 6),
  blush: new THREE.CircleGeometry(0.045, 14),
  halo: new THREE.TorusGeometry(0.16, 0.022, 8, 24),
  beak: new THREE.ConeGeometry(0.09, 0.2, 18),
  wattle: new THREE.SphereGeometry(0.05, 16, 12),
  shirt: new THREE.CylinderGeometry(0.318, 0.35, 0.43, 32, 4, true),
  collar: new THREE.TorusGeometry(0.31, 0.018, 6, 32),
  sleeve: new THREE.CylinderGeometry(0.082, 0.09, 0.15, 14, 1, true),
};
const M = {
  white: new THREE.MeshBasicMaterial({ color: '#ffffff' }), // unlit = crisp cartoon eyes
  black: new THREE.MeshBasicMaterial({ color: '#141018' }),
  mouth: new THREE.MeshBasicMaterial({ color: '#3a0d18', side: THREE.DoubleSide }),
  tongue: toon('#ff6f8a', { emissive: '#3a0a14' }),
  tape: toon('#c9c6bd', { emissive: '#2a2a28' }),
  dark: toon('#2a2438'),
  gold: toon('#ffcc33', { emissive: '#332200' }),
  brown: toon('#4a2c1a'),
  red: toon('#e0203c', { emissive: '#2a0008' }),
  shoe: toon('#f4f1ea'),
  sole: toon('#2a2438'),
  shadow: new THREE.MeshBasicMaterial({ color: '#000', transparent: true, depthWrite: false }),
  blush: new THREE.MeshBasicMaterial({ color: '#ff8fb1', transparent: true, opacity: 0.75 }),
  beak: toon('#ffd60a', { emissive: '#3d3000' }),
  silver: toon('#b9bdc9', { emissive: '#1a1c22' }),
  ivory: toon('#f3e6c4'),
  leather: toon('#8a5a32'),
  pink: toon('#ff8fc0'),
  wizard: toon('#4b2a8a'),
  green: toon('#3aa85c'),
  star: toon('#ff4fd8', { emissive: '#3a0030' }),
  wattle: toon('#e8142c', { emissive: '#300008' }),
};
/**
 * A chunky cartoon hand (left s = -1, right s = 1), made as one mesh: a soft
 * palm, three fat fingers curling a little and a thumb. It points along +y
 * from the wrist, with the palm facing -z.
 */
function handGeometry(s) {
  const parts = [];
  const palm = new THREE.SphereGeometry(0.058, 16, 12);
  palm.scale(1.0, 1.08, 0.66);
  palm.translate(0, 0.05, 0);
  parts.push(palm);
  [-1, 0, 1].forEach((i) => {
    const f = new THREE.CapsuleGeometry(0.021, 0.052, 5, 10);
    f.translate(0, 0.04, 0);
    f.rotateX(-0.45 - Math.abs(i) * 0.1); // curl towards the palm
    f.rotateZ(-i * 0.16); // spread a little
    f.translate(i * 0.033, 0.088 - Math.abs(i) * 0.008, 0.004);
    parts.push(f);
  });
  const thumb = new THREE.CapsuleGeometry(0.022, 0.04, 5, 10);
  thumb.translate(0, 0.035, 0);
  thumb.rotateX(-0.35);
  thumb.rotateZ(s * 0.95); // out to the side (the inside of the hand)
  thumb.translate(-s * 0.04, 0.035, -0.01);
  parts.push(thumb);
  // a little wrist stub, so the hand meets the arm smoothly
  const wrist = new THREE.SphereGeometry(0.045, 12, 8);
  wrist.scale(1, 0.8, 0.85);
  parts.push(wrist);
  const g = mergeGeometries(parts.map((p) => p.toNonIndexed()));
  g.computeVertexNormals();
  return g;
}
const HAND_GEO = [handGeometry(-1), handGeometry(1)];
const ARM_UPPER = 0.25, ARM_FORE = 0.25; // shoulder to elbow, elbow to wrist
const MOUTH_Y = -0.14; // where the head meets the body
const BODY_BOTTOM = -0.61; // centre of the rounded bottom
const BODY_FOOT = BODY_BOTTOM - 0.335 * 0.82; // the very bottom of the bean
const MOUTH_OPEN = 0.6; // radians the head tips back at full volume
// width/height scale of the whole bean per body shape (Classic, Tall, Round)
const BODY_SCALE = [[1, 1], [0.84, 1.14], [1.22, 0.88]];
const tint = (hex, k) => new THREE.Color(hex).multiplyScalar(k);

// ---- hats (all original, built from primitives) ---------------------------
function makeHat(look, color) {
  const g = new THREE.Group();
  const accent = toon(tint(color, 0.55));
  const mesh = (geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); g.add(m); return m; };
  if (look === NO_HAT) return g; // no hat
  switch (look) {
    case 0: { // ball cap, brim forward
      mesh(new THREE.SphereGeometry(0.27, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), accent, 0, -0.04, 0);
      const brim = mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.02, 16, 1, false, Math.PI / 2, Math.PI), accent, 0, -0.03, -0.18);
      brim.scale.z = 1.3;
      break;
    }
    case 1: // beanie with pompom
      mesh(new THREE.SphereGeometry(0.28, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), M.dark, 0, -0.06, 0);
      mesh(new THREE.TorusGeometry(0.27, 0.04, 6, 20), M.dark, 0, -0.05, 0).rotation.x = Math.PI / 2;
      mesh(new THREE.SphereGeometry(0.07, 10, 8), M.white, 0, 0.24, 0);
      break;
    case 2: // top hat
      mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.02, 20), M.dark, 0, 0, 0);
      mesh(new THREE.CylinderGeometry(0.2, 0.21, 0.36, 20), M.dark, 0, 0.18, 0);
      mesh(new THREE.CylinderGeometry(0.212, 0.212, 0.06, 20), accent, 0, 0.04, 0);
      break;
    case 3: // party cone
      mesh(new THREE.ConeGeometry(0.16, 0.42, 16), accent, 0, 0.17, 0);
      mesh(new THREE.SphereGeometry(0.05, 8, 6), M.gold, 0, 0.39, 0);
      break;
    case 4: // crown
      mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.12, 16, 1, true), M.gold, 0, 0.04, 0);
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        mesh(new THREE.ConeGeometry(0.04, 0.12, 6), M.gold, Math.sin(a) * 0.19, 0.15, Math.cos(a) * 0.19);
      }
      break;
    case 5: { // propeller cap
      mesh(new THREE.SphereGeometry(0.25, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), accent, 0, -0.05, 0);
      mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.1, 6), M.dark, 0, 0.23, 0);
      const prop = mesh(new THREE.BoxGeometry(0.4, 0.01, 0.06), M.gold, 0, 0.28, 0);
      g.userData.spin = prop;
      break;
    }
    case 6: // chef hat
      mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.16, 16), M.white, 0, 0.06, 0);
      mesh(new THREE.SphereGeometry(0.24, 14, 10), M.white, 0, 0.22, 0).scale.y = 0.7;
      break;
    case 9: { // cowboy hat: a wide brim curled up at the sides, a dented crown, a band
      const brim = mesh(new THREE.CylinderGeometry(0.44, 0.44, 0.025, 28), M.leather, 0, -0.02, 0);
      brim.scale.z = 0.85;
      for (const s of [-1, 1]) { const curl = mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.5, 12, 1, true, 0, Math.PI), M.leather, s * 0.41, 0.02, 0); curl.rotation.x = Math.PI / 2; curl.rotation.y = s > 0 ? 0 : Math.PI; curl.scale.set(1, 0.8, 1); }
      const crown = mesh(new THREE.CylinderGeometry(0.19, 0.22, 0.22, 20), M.leather, 0, 0.1, 0);
      crown.scale.z = 0.9;
      mesh(new THREE.SphereGeometry(0.19, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), M.leather, 0, 0.2, 0).scale.set(1, 0.35, 0.85);
      mesh(new THREE.CylinderGeometry(0.222, 0.222, 0.045, 20, 1, true), M.dark, 0, 0.02, 0).scale.z = 0.9;
      break;
    }
    case 10: { // viking helmet with horns
      mesh(new THREE.SphereGeometry(0.29, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), M.silver, 0, -0.07, 0);
      mesh(new THREE.TorusGeometry(0.29, 0.03, 6, 24), M.gold, 0, -0.06, 0).rotation.x = Math.PI / 2;
      for (const s of [-1, 1]) {
        const horn = mesh(new THREE.ConeGeometry(0.07, 0.34, 12), M.ivory, s * 0.33, 0.12, 0);
        horn.rotation.z = -s * 0.95;
        const tip = mesh(new THREE.ConeGeometry(0.035, 0.14, 10), M.ivory, s * 0.43, 0.3, 0);
        tip.rotation.z = -s * 0.2;
      }
      break;
    }
    case 11: { // wizard hat: a tall cone with a bent tip, a brim and gold stars
      mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.02, 24), M.wizard, 0, -0.01, 0);
      mesh(new THREE.ConeGeometry(0.22, 0.42, 20), M.wizard, 0, 0.2, 0);
      const tip = mesh(new THREE.ConeGeometry(0.085, 0.24, 14), M.wizard, 0.05, 0.45, 0.02);
      tip.rotation.z = -0.6;
      const star = new THREE.OctahedronGeometry(0.04);
      [[0.12, 0.12, -0.13], [-0.1, 0.22, -0.1], [0.02, 0.3, -0.08], [-0.15, 0.06, -0.16]].forEach(([x, y, z]) => mesh(star, M.gold, x, y, z).scale.set(1, 1, 0.4));
      break;
    }
    case 12: { // bunny ears on a headband
      mesh(new THREE.TorusGeometry(0.29, 0.02, 6, 20, Math.PI), M.white, 0, -0.12, 0).rotation.y = Math.PI / 2;
      for (const s of [-1, 1]) {
        const ear = new THREE.Group();
        ear.add(new THREE.Mesh(new THREE.CapsuleGeometry(0.065, 0.34, 4, 12), M.white));
        const inner = new THREE.Mesh(new THREE.CapsuleGeometry(0.035, 0.26, 4, 10), M.pink);
        inner.position.z = -0.045; inner.scale.z = 0.4;
        ear.add(inner);
        ear.scale.z = 0.55;
        ear.position.set(s * 0.12, 0.2, 0);
        ear.rotation.z = -s * 0.22;
        if (s > 0) ear.rotation.x = -0.35; // one ear flops forward
        g.add(ear);
      }
      break;
    }
    case 13: { // pirate tricorn with a skull badge
      const hat = mesh(new THREE.CylinderGeometry(0.38, 0.4, 0.13, 3), M.dark, 0, 0.02, 0);
      hat.rotation.y = Math.PI; // one corner points forward
      mesh(new THREE.SphereGeometry(0.24, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), M.dark, 0, 0.06, 0).scale.y = 0.75;
      const trim = mesh(new THREE.CylinderGeometry(0.405, 0.405, 0.025, 3, 1, true), M.gold, 0, 0.09, 0);
      trim.rotation.y = Math.PI;
      mesh(new THREE.SphereGeometry(0.045, 10, 8), M.white, 0, 0.08, -0.33);
      for (const s of [-1, 1]) mesh(new THREE.BoxGeometry(0.11, 0.018, 0.018), M.white, 0, 0.03, -0.335).rotation.z = s * 0.6;
      break;
    }
    case 14: { // a crown of flowers on a green vine
      mesh(new THREE.TorusGeometry(0.255, 0.022, 6, 28), M.green, 0, -0.03, 0).rotation.x = Math.PI / 2;
      const petals = new THREE.SphereGeometry(0.05, 8, 6), middle = new THREE.SphereGeometry(0.025, 8, 6);
      const colors = [M.pink, M.white, M.star, M.gold, M.pink, M.white, M.star, M.gold];
      colors.forEach((m, i) => {
        const a = (i / colors.length) * Math.PI * 2;
        const x = Math.sin(a) * 0.255, z = Math.cos(a) * 0.255;
        mesh(petals, m, x, -0.01, z).scale.set(1, 0.6, 1);
        mesh(middle, m === M.gold ? M.white : M.gold, x * 1.04, 0.02, z * 1.04);
      });
      break;
    }
    default: // studio headphones
      mesh(new THREE.TorusGeometry(0.31, 0.025, 6, 20, Math.PI), M.dark, 0, -0.18, 0);
      for (const s of [-1, 1]) mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.07, 14), accent, s * 0.31, -0.2, 0).rotation.z = Math.PI / 2;
  }
  return g;
}

/** A five-pointed star, for the star specs. */
function starShape(r) {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + Math.PI / 2, rr = i % 2 ? r * 0.45 : r;
    if (i) s.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); else s.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  return s;
}

// ---- skin patterns ---------------------------------------------------------------
// Painted in the player's own colour (so the material itself stays white),
// with the blob's mottling and speckles laid over the top.
const patternCache = new Map();
function patternTexture(kind, color) {
  const key = `${kind}|${color}`;
  if (patternCache.has(key)) return patternCache.get(key);
  const W = 256, H = 256;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  const base = new THREE.Color(color);
  const css = (col) => `#${col.getHexString()}`;
  const light = css(base.clone().lerp(new THREE.Color('#ffffff'), 0.55));
  const dark = css(base.clone().multiplyScalar(0.45));
  const wrapDraw = (fn) => { for (const dx of [-W, 0, W]) { ctx.save(); ctx.translate(dx, 0); fn(); ctx.restore(); } };
  const blobShape = (x, y, r) => { ctx.beginPath(); for (let i = 0; i <= 12; i++) { const a = (i / 12) * Math.PI * 2, rr = r * (0.75 + 0.35 * Math.sin(i * 2.7 + x)); ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr * 0.8); } ctx.fill(); };
  ctx.fillStyle = css(base); ctx.fillRect(0, 0, W, H);
  switch (kind) {
    case 1: // spots
      for (let i = 0; i < 22; i++) { const x = Math.random() * W, y = Math.random() * H, r = 7 + Math.random() * 14; wrapDraw(() => { ctx.fillStyle = light; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); }); }
      break;
    case 2: // wavy stripes round the body
      ctx.fillStyle = dark;
      for (let y = 10; y < H; y += 42) { ctx.beginPath(); ctx.moveTo(0, y); for (let x = 0; x <= W; x += 8) ctx.lineTo(x, y + Math.sin((x / W) * Math.PI * 4) * 5); for (let x = W; x >= 0; x -= 8) ctx.lineTo(x, y + 16 + Math.sin((x / W) * Math.PI * 4) * 5); ctx.fill(); }
      break;
    case 3: // cow: white with patches of a dark version of your colour
      ctx.fillStyle = '#f6f4ef'; ctx.fillRect(0, 0, W, H);
      for (let i = 0; i < 9; i++) { const x = Math.random() * W, y = Math.random() * H, r = 18 + Math.random() * 22; wrapDraw(() => { ctx.fillStyle = css(base.clone().multiplyScalar(0.35)); blobShape(x, y, r); }); }
      break;
    case 4: { // galaxy: deep space tinted your colour, nebula clouds, stars
      const g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#0a0620'); g.addColorStop(0.5, css(base.clone().multiplyScalar(0.35))); g.addColorStop(1, '#0a0620');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      for (let i = 0; i < 18; i++) {
        const x = Math.random() * W, y = Math.random() * H, r = 20 + Math.random() * 40;
        const col = i % 3 ? css(base) : '#ff7ad9';
        wrapDraw(() => { const rg = ctx.createRadialGradient(x, y, 0, x, y, r); rg.addColorStop(0, col + '88'); rg.addColorStop(1, col + '00'); ctx.fillStyle = rg; ctx.fillRect(x - r, y - r, r * 2, r * 2); });
      }
      for (let i = 0; i < 160; i++) { ctx.fillStyle = `rgba(255,255,255,${0.4 + Math.random() * 0.6})`; ctx.fillRect(Math.random() * W, Math.random() * H, Math.random() < 0.1 ? 3 : 1.5, Math.random() < 0.1 ? 3 : 1.5); }
      break;
    }
    case 5: // little hearts
      for (let i = 0; i < 20; i++) {
        const x = (i % 4) * 64 + (Math.floor(i / 4) % 2) * 32 + 16, y = Math.floor(i / 4) * 52 + 24, r = 13;
        ctx.fillStyle = i % 2 ? light : '#ff5d8f';
        ctx.beginPath(); ctx.moveTo(x, y + r * 1.2); ctx.bezierCurveTo(x - r * 1.6, y, x - r * 0.9, y - r * 1.2, x, y - r * 0.3); ctx.bezierCurveTo(x + r * 0.9, y - r * 1.2, x + r * 1.6, y, x, y + r * 1.2); ctx.fill();
      }
      break;
    case 6: // slime: glossy, with bubbles and drips
      for (let i = 0; i < 30; i++) { const x = Math.random() * W, y = Math.random() * H, r = 3 + Math.random() * 9; wrapDraw(() => { ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke(); ctx.fillStyle = 'rgba(255,255,255,0.4)'; ctx.beginPath(); ctx.arc(x - r * 0.35, y - r * 0.35, r * 0.25, 0, Math.PI * 2); ctx.fill(); }); }
      ctx.fillStyle = css(base.clone().lerp(new THREE.Color('#ffffff'), 0.3));
      for (let x = 6; x < W; x += 22) { const len = 20 + Math.random() * 60; ctx.fillRect(x, 0, 9, len); ctx.beginPath(); ctx.arc(x + 4.5, len, 6, 0, Math.PI * 2); ctx.fill(); }
      break;
    case 7: // tiger stripes
      ctx.fillStyle = '#1a120c';
      for (let i = 0; i < 14; i++) {
        const x = (i / 14) * W + Math.random() * 6, y = Math.random() * H, len = 50 + Math.random() * 60, w = 6 + Math.random() * 6;
        wrapDraw(() => { ctx.beginPath(); ctx.moveTo(x, y - len / 2); ctx.quadraticCurveTo(x + w * 2, y, x, y + len / 2); ctx.quadraticCurveTo(x + w * 0.6, y, x, y - len / 2); ctx.fill(); });
      }
      break;
    default:
  }
  // the blob's mottling on top
  ctx.globalCompositeOperation = 'multiply';
  ctx.globalAlpha = 0.8;
  ctx.drawImage(blobSkin().image, 0, 0, W, H);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 1);
  tex.anisotropy = 4;
  patternCache.set(key, tex);
  return tex;
}

/** How far the back of the body is from its middle at height y (bean coordinates). */
const backZ = (y) => 0.3 + 0.035 * THREE.MathUtils.clamp((-0.14 - y) / 0.47, 0, 1);

/**
 * Things worn on the back. They wobble with the jelly body (their materials
 * use the same uniforms) and some animate: wings flap, the cape flutters,
 * the jetpack's flames roar when you're in the air, the tail wags.
 * Returns { group, head (bits that ride on the head), tick(t, speed, air) }.
 */
function makeBack(kind, color, mats) {
  const g = new THREE.Group();
  const headBits = new THREE.Group();
  const add = (parent, geo, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); parent.add(o); return o; };
  let tick = () => {};
  const accent = new THREE.Color(color).offsetHSL(0.5, 0, 0); // the opposite colour
  switch (kind) {
    case 1: case 2: case 3: { // wings: angel (feathers), bat (scalloped), fairy (see-through)
      const wings = [-1, 1].map((s) => {
        const w = new THREE.Group();
        w.position.set(s * 0.12, -0.3, backZ(-0.3) + 0.02);
        if (kind === 1) {
          const feather = mats.toon('#ffffff');
          for (let i = 0; i < 5; i++) {
            const f = add(w, new THREE.SphereGeometry(0.1, 12, 8), feather, s * (0.1 + i * 0.07), 0.1 - i * 0.045, 0.02 + i * 0.01);
            f.scale.set(1.0, 2.2 - i * 0.25, 0.25);
            f.rotation.z = -s * (0.5 + i * 0.18);
            outline(f, 1.08);
          }
        } else if (kind === 2) {
          const sh = new THREE.Shape();
          sh.moveTo(0, 0); sh.lineTo(0.42, 0.22); sh.quadraticCurveTo(0.36, 0.06, 0.4, -0.06); sh.quadraticCurveTo(0.3, -0.04, 0.26, -0.14); sh.quadraticCurveTo(0.18, -0.08, 0.12, -0.16); sh.quadraticCurveTo(0.08, -0.06, 0, -0.08); sh.closePath();
          const m = add(w, new THREE.ShapeGeometry(sh), mats.toon('#3a1f4a', { side: THREE.DoubleSide }));
          m.scale.x = s;
          for (const [x, y] of [[0.42, 0.22], [0.4, -0.06], [0.26, -0.14], [0.12, -0.16]]) {
            const bone = add(w, new THREE.CylinderGeometry(0.008, 0.008, Math.hypot(x, y), 5), mats.toon('#1a0f22'), s * x / 2, y / 2, 0.003);
            bone.rotation.z = Math.atan2(-s * x, y);
          }
        } else {
          const film = mats.basic('#bff6ff', { transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
          for (const [y, sx, sy, rz] of [[0.1, 0.2, 0.32, 0.7], [-0.12, 0.13, 0.2, 2.3]]) {
            const e = add(w, new THREE.CircleGeometry(1, 24), film, s * 0.16, y, 0);
            e.scale.set(sx, sy, 1);
            e.rotation.z = -s * rz;
          }
        }
        g.add(w);
        return w;
      });
      const speed = kind === 3 ? 18 : kind === 2 ? 6 : 3;
      tick = (t, sp, air) => wings.forEach((w, i) => { w.rotation.y = (i ? -1 : 1) * (0.35 + Math.sin(t * (air ? speed * 2.5 : speed)) * (air ? 0.6 : 0.18)); });
      break;
    }
    case 4: { // a cape hanging from the shoulders
      const geo = new THREE.PlaneGeometry(0.62, 0.78, 6, 8);
      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) { const x = pos.getX(i), y = pos.getY(i); pos.setZ(i, Math.sqrt(Math.max(0, 0.13 - x * x)) + (0.39 - y) * 0.1); pos.setY(i, y - 0.39); } // wraps round the back, flaring out at the hem
      geo.computeVertexNormals();
      const cape = new THREE.Group();
      cape.position.set(0, -0.17, 0);
      const capeMat = mats.toon('#d4203a', { side: THREE.DoubleSide });
      add(cape, geo, capeMat);
      add(g, new THREE.TorusGeometry(0.31, 0.02, 6, 28, Math.PI), mats.toon('#ffcc33'), 0, -0.17, 0).rotation.set(Math.PI / 2, 0, 0); // the collar clasp line
      g.add(cape);
      tick = (t, sp, air) => { cape.rotation.x = -(Math.min(1.0, sp * 0.22 + (air ? 0.5 : 0)) + Math.abs(Math.sin(t * 3)) * 0.04); };
      break;
    }
    case 5: { // jetpack: two tanks, nozzles, flames that roar in the air
      const pack = new THREE.Group();
      pack.position.set(0, -0.38, backZ(-0.38) + 0.1);
      rboxIn(pack, 0.3, 0.32, 0.12, mats.toon('#5a6070'), 0, 0, -0.02);
      const flames = [];
      for (const s of [-1, 1]) {
        const tank = add(pack, new THREE.CylinderGeometry(0.075, 0.075, 0.36, 16), mats.toon('#c8ccd8'), s * 0.1, 0, 0.06);
        outline(tank, 1.08);
        add(pack, new THREE.SphereGeometry(0.075, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), mats.toon('#e8303a'), s * 0.1, 0.18, 0.06);
        add(pack, new THREE.CylinderGeometry(0.045, 0.06, 0.07, 12), mats.toon('#3a3a44'), s * 0.1, -0.215, 0.06);
        const f = add(pack, new THREE.ConeGeometry(0.05, 0.22, 10).rotateX(Math.PI), mats.basic('#ffb347', { transparent: true, opacity: 0.9, toneMapped: false, blending: THREE.AdditiveBlending, depthWrite: false }), s * 0.1, -0.36, 0.06);
        flames.push(f);
      }
      g.add(pack);
      tick = (t, sp, air) => flames.forEach((f, i) => { const k = air ? 1.6 + Math.sin(t * 40 + i) * 0.4 : 0.35 + Math.sin(t * 25 + i) * 0.1; f.scale.set(1, k, 1); f.position.y = -0.25 - 0.11 * k; });
      break;
    }
    case 6: { // dino spikes down the back of the head and body
      const spike = mats.toon(accent);
      const geo = new THREE.ConeGeometry(0.05, 0.12, 4);
      for (let i = 0; i < 4; i++) { // on the head (they ride on the lid)
        const a = 0.5 + i * 0.32;
        const o = add(headBits, geo, spike, 0, MOUTH_Y + 0.15 + Math.cos(a) * 0.3, Math.sin(a) * 0.3);
        o.rotation.x = a;
        outline(o, 1.1);
      }
      for (let i = 0; i < 5; i++) {
        const y = -0.2 - i * 0.12;
        const o = add(g, geo, spike, 0, y, backZ(y) + 0.03);
        o.rotation.x = Math.PI / 2;
        o.scale.setScalar(1.15 - i * 0.12);
        outline(o, 1.1);
      }
      break;
    }
    case 7: { // a backpack with a front pocket and straps over the shoulders
      const bag = mats.toon(accent), dark = mats.toon(accent.clone().multiplyScalar(0.6));
      rboxIn(g, 0.34, 0.38, 0.16, bag, 0, -0.4, backZ(-0.4) + 0.07);
      rboxIn(g, 0.24, 0.14, 0.06, dark, 0, -0.48, backZ(-0.4) + 0.16);
      for (const s of [-1, 1]) {
        const strap = add(g, new THREE.TorusGeometry(0.3, 0.018, 6, 24, Math.PI * 0.75), dark, s * 0.12, -0.3, 0);
        strap.rotation.set(0, Math.PI / 2, Math.PI * 0.62);
      }
      break;
    }
    case 8: { // a tail of shrinking balls, wagging
      const tail = new THREE.Group();
      tail.position.set(0, -0.72, backZ(-0.61) - 0.02);
      let parent = tail;
      const segs = [];
      const tm = mats.skin;
      for (let i = 0; i < 6; i++) {
        const seg = new THREE.Group();
        seg.position.set(0, i ? 0.02 : 0, i ? 0.075 : 0);
        add(seg, new THREE.SphereGeometry(0.07 - i * 0.008, 12, 8), tm);
        parent.add(seg);
        parent = seg;
        segs.push(seg);
      }
      add(parent, new THREE.ConeGeometry(0.03, 0.08, 8), mats.toon(accent), 0, 0.04, 0.04).rotation.x = 0.8;
      g.add(tail);
      tick = (t, sp) => segs.forEach((sg, i) => { sg.rotation.y = Math.sin(t * (5 + sp * 3) - i * 0.6) * 0.22; sg.rotation.x = -0.12; });
      break;
    }
    case 9: { // a turtle shell with a hex pattern and a rim
      const hex = (() => {
        const c = document.createElement('canvas'); c.width = c.height = 128;
        const x2 = c.getContext('2d');
        x2.fillStyle = '#3f8a3a'; x2.fillRect(0, 0, 128, 128);
        x2.strokeStyle = '#2a5a26'; x2.lineWidth = 5;
        for (let r = 0; r < 4; r++) for (let q = 0; q < 4; q++) { const cx = q * 36 + (r % 2) * 18, cy = r * 32; x2.beginPath(); for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2; x2.lineTo(cx + Math.cos(a) * 18, cy + Math.sin(a) * 18); } x2.closePath(); x2.stroke(); }
        const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; return tx;
      })();
      const shell = add(g, new THREE.SphereGeometry(0.3, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), Object.assign(mats.toon('#ffffff', { map: hex }), { userData: { ownMap: true } }), 0, -0.42, backZ(-0.42) - 0.06);
      shell.rotation.x = Math.PI / 2;
      shell.scale.set(1, 0.55, 1.2);
      outline(shell, 1.05);
      const rim = add(g, new THREE.TorusGeometry(0.3, 0.03, 8, 32), mats.toon('#c8a050'), 0, -0.42, backZ(-0.42) - 0.06);
      rim.scale.set(1, 1.2, 1);
      break;
    }
    default:
  }
  return { group: g, head: headBits, tick };
}
function rboxIn(parent, w, h, d, m, x, y, z) {
  const o = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, Math.min(w, h, d) * 0.3), m);
  o.position.set(x, y, z);
  parent.add(o);
  outline(o, 1.06);
  return o;
}

// ---- the winner's gold medal --------------------------------------------------------
function makeMedal(mats) {
  const g = new THREE.Group();
  const ribbonRed = mats.toon('#d4203a'), ribbonBlue = mats.toon('#2a5adf');
  const gold = mats.toon('#ffcc33', { emissive: '#4a3300' });
  const front = (y) => -backZ(y) - 0.016 - Math.max(0, -0.26 - y) * 0.12; // just in front of the belly
  // a V of ribbon from round the neck down to the medal
  for (const s of [-1, 1]) {
    const top = new THREE.Vector3(s * 0.15, MOUTH_Y - 0.05, front(MOUTH_Y - 0.05) + 0.04);
    const bottom = new THREE.Vector3(s * 0.025, MOUTH_Y - 0.27, front(MOUTH_Y - 0.27));
    const len = top.distanceTo(bottom);
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.055, len, 0.008), s < 0 ? ribbonRed : ribbonBlue);
    strip.position.copy(top).add(bottom).multiplyScalar(0.5);
    strip.quaternion.setFromUnitVectors(UP, top.clone().sub(bottom).normalize());
    g.add(strip);
  }
  // the medal swings from where the ribbons meet
  const swing = new THREE.Group();
  swing.position.set(0, MOUTH_Y - 0.28, front(MOUTH_Y - 0.28) - 0.012);
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.022, 28), gold);
  disc.rotation.x = Math.PI / 2;
  disc.position.set(0, -0.08, -0.03);
  outline(disc, 1.08);
  swing.add(disc);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.01, 6, 28), mats.toon('#e0a020', { emissive: '#3a2600' }));
  rim.position.set(0, -0.08, -0.03);
  swing.add(rim);
  const star = new THREE.Mesh(new THREE.ExtrudeGeometry(starShape(0.045), { depth: 0.008, bevelEnabled: false }), mats.toon('#fff2a0', { emissive: '#6a5000' }));
  star.rotation.y = Math.PI;
  star.position.set(0, -0.08, -0.042);
  swing.add(star);
  // a glint that slides across now and then
  const glint = new THREE.Sprite(new THREE.SpriteMaterial({ map: softShadow(), color: '#fff6c0', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  glint.scale.setScalar(0.12);
  glint.position.set(0, -0.08, -0.06);
  swing.add(glint);
  g.add(swing);
  return {
    group: g,
    tick(t, jig) {
      swing.rotation.z = -jig.x * 2.5 + Math.sin(t * 2.2) * 0.04;
      swing.rotation.x = -jig.z * 2.5;
      const k = (t % 3.2) / 3.2;
      glint.material.opacity = k < 0.15 ? Math.sin((k / 0.15) * Math.PI) * 0.9 : 0;
      glint.position.x = -0.05 + (k / 0.15) * 0.1;
    },
  };
}

/** Stretch a capsule from point b (its +y end) to point a. */
const _ld = new THREE.Vector3();
function limb(mesh, a, b, nominal) {
  _ld.subVectors(b, a);
  const len = _ld.length() || 1e-4;
  mesh.position.addVectors(a, b).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(UP, _ld.divideScalar(len));
  mesh.scale.set(1, (len + 0.09) / nominal, 1);
}

export class Avatar {
  constructor(id, player, listener) {
    this.id = id;
    this.listener = listener;
    this.group = new THREE.Group();
    // `bean` is positioned at the player's head each frame; its children are
    // laid out so the eyes sit at head height. The look (body, face, hat,
    // extras) lives in `vis` and can be rebuilt when the player changes it.
    this.bean = new THREE.Group();
    this.group.add(this.bean);

    this.ring = new THREE.Mesh(G.ring, new THREE.MeshBasicMaterial({ color: player.color, transparent: true, opacity: 0 }));
    this.ring.rotation.x = Math.PI / 2;
    this.group.add(this.ring);
    this.shadow = new THREE.Mesh(G.shadow, M.shadow);
    if (!M.shadow.map) { M.shadow.map = softShadow(); M.shadow.needsUpdate = true; }
    this.shadow.rotation.x = -Math.PI / 2;
    this.group.add(this.shadow);
    this.blinkAt = 1 + Math.random() * 3;

    this.label = null;
    this.labelKey = '';
    this.lookKey = '';
    this.target = { x: player.x, y: player.y, z: player.z, yaw: player.yaw, pitch: player.pitch };
    this.cur = { ...this.target };
    this.voice = null;
    this.analyser = null;
    this.level = 0;
    this.taped = false;
    this.fakeTalk = false; // animate the mouth without live audio (premiere)
    this.seated = false; // sitting in a theatre seat (the premiere)
    this.hasPopcorn = false;
    this.loser = false; // wearing the Biggest Loser T-shirt
    this.winner = false; // wearing the gold medal
    this.popcornGone = false;
    this.popcorn = makePopcorn();
    this.popcorn.scale.setScalar(1.35);
    this.popcorn.visible = false;
    this.group.add(this.popcorn);
    this.t = Math.random() * 10;
    // jelly body: its shader uniforms, and the springs that drive them
    this.blobU = { uBlobCenter: { value: new THREE.Vector3() }, uBlobJig: { value: new THREE.Vector3() }, uBlobWob: { value: 0.004 }, uBlobTime: { value: 0 } };
    this.jig = new THREE.Vector3(); // how far the belly trails behind
    this.jigV = new THREE.Vector3();
    this.squash = 0; // + stretch, - squash (landing)
    this.squashV = 0;
    this.wob = 0.004;
    this.prev = null; // last frame's head position, for speed
    this.vy = 0;
    this.fallSpeed = 0;
    this.restLeg = 0.7;
    this.walkPhase = 0;
    this.applyLook(player);
  }

  /** (Re)build the character from the player's look: colour, hat, eyes, body, extra. */
  applyLook(player) {
    const key = `${player.color}|${player.look}|${player.eyes || 0}|${player.body || 0}|${player.extra || 0}|${player.skin || 0}|${player.back || 0}`;
    if (key === this.lookKey) return;
    this.lookKey = key;
    this.wattle = null;
    // throw away the old look
    if (this.vis) {
      this.bean.remove(this.vis);
      for (const m of [...this.legs, ...this.shoes, ...this.limbs.flatMap((l) => [l.upper, l.fore, l.hand])]) this.group.remove(m);
      this.ownMats.forEach((m) => { if (m.userData.ownMap) m.map.dispose(); m.dispose(); });
    }
    const U = this.blobU;
    const pattern = player.skin || 0;
    const skin = pattern ? blobToon('#ffffff', U, { map: patternTexture(pattern, player.color) }) : blobToon(player.color, U);
    const skinDark = pattern ? blobToon(tint('#ffffff', 0.82), U, { map: patternTexture(pattern, player.color) }) : blobToon(tint(player.color, 0.82), U);
    const bellyMat = blobify(toon(new THREE.Color(player.color).lerp(new THREE.Color('#ffffff'), 0.3), { alphaMap: bellyMask(), alphaTest: 0.5 }), U);
    const browMat = toon(tint(player.color, 0.35));
    curOutline = blobify(OUTLINE.clone(), U);
    const lm = loserShirt();
    const shirtMat = blobify(lm.shirt.clone(), U), shirtPlain = blobify(lm.plain.clone(), U);
    this.ownMats = [skin, skinDark, bellyMat, browMat, curOutline, shirtMat, shirtPlain];
    this.ring.material.color.set(player.color);
    const add = (parent, geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m; };

    const vis = new THREE.Group();
    this.vis = vis;
    this.bean.add(vis);
    const shape = BODY_SCALE[player.body || 0] || BODY_SCALE[0];
    vis.scale.set(shape[0], shape[1], shape[0]);
    this.shape = shape;

    // lower body; the mouth line (where the head meets the body) is at MOUTH_Y
    this.body = new THREE.Group(); // breathes (a gentle squash and stretch)
    vis.add(this.body);
    outline(add(this.body, G.bodyCyl, skin, 0, (MOUTH_Y + BODY_BOTTOM) / 2, 0), 1.06, 1, 1.06);
    outline(add(this.body, G.bodyBottom, skin, 0, BODY_BOTTOM, 0), 1.06);
    add(this.body, G.belly, bellyMat, 0, BODY_BOTTOM + 0.19, 0);
    // the Biggest Loser T-shirt (only shown on the round's loser)
    this.shirtParts = [];
    const shirt = add(this.body, G.shirt, shirtMat, 0, MOUTH_Y - 0.035 - 0.215, 0);
    outline(shirt, 1.035, 1, 1.035);
    const collar = add(this.body, G.collar, shirtPlain, 0, MOUTH_Y - 0.035, 0);
    collar.rotation.x = Math.PI / 2;
    this.shirtParts.push(shirt, collar);
    add(vis, G.mouthDisc, M.mouth, 0, MOUTH_Y - 0.005, 0).rotation.x = -Math.PI / 2;
    add(vis, G.tongue, M.tongue, 0, MOUTH_Y - 0.01, -0.07).scale.set(1, 0.3, 1.15);
    for (const sx of [-1, 1]) add(vis, G.hinge, M.dark, sx * 0.1, MOUTH_Y, 0.3).rotation.z = Math.PI / 2;

    // head: hinged at the back edge of the mouth line, tips up to talk
    this.head = new THREE.Group();
    this.head.position.set(0, MOUTH_Y, 0.3);
    vis.add(this.head);
    const lid = new THREE.Group(); // back in bean coordinates inside the hinge
    lid.position.set(0, -MOUTH_Y, -0.3);
    this.head.add(lid);
    outline(add(lid, G.headCyl, skin, 0, MOUTH_Y + 0.075, 0), 1.06, 1, 1.06);
    outline(add(lid, G.headTop, skin, 0, MOUTH_Y + 0.15, 0), 1.06);
    add(lid, G.mouthDisc, M.mouth, 0, MOUTH_Y + 0.005, 0).rotation.x = Math.PI / 2;
    for (const sx of [-1.5, -0.5, 0.5, 1.5]) add(lid, G.tooth, M.white, sx * 0.058, MOUTH_Y - 0.015, -0.27 + Math.abs(sx) * 0.012).rotation.y = sx * 0.12;

    // eyes
    this.face = new THREE.Group();
    lid.add(this.face);
    this.pupils = [];
    this.eyeMeshes = [];
    this.brows = [];
    const eyes = player.eyes || 0;
    [-1, 1].forEach((s, i) => {
      const size = eyes === 1 ? 1.3 : eyes === 3 ? (i ? 0.8 : 1.3) : 1;
      const eye = new THREE.Mesh(G.eye, M.white);
      eye.scale.setScalar(size);
      eye.position.set(s * (0.11 + (size - 1) * 0.05), 0.06 + (size - 1) * 0.04, -0.24);
      const pupil = new THREE.Mesh(G.pupil, M.black);
      pupil.position.set(0, 0, -0.075);
      pupil.userData.baseY = eyes === 2 ? -0.03 : 0;
      eye.add(pupil);
      add(pupil, G.shine, M.white, 0.016, 0.018, -0.035); // a glint makes the eyes look alive
      eye.userData.size = size;
      this.eyeMeshes.push(eye);
      // eyebrows lift when talking
      const brow = add(this.face, G.brow, browMat, eye.position.x, eye.position.y + 0.12 * size + (eyes === 2 ? -0.02 : 0), -0.25);
      brow.rotation.z = Math.PI / 2 + s * (eyes === 2 ? -0.18 : 0.12);
      brow.userData.baseY = brow.position.y;
      this.brows.push(brow);
      if (eyes === 2) {
        // sleepy: a skin-coloured lid over the top half
        const eyelid = new THREE.Mesh(G.eyelid, skin);
        eyelid.rotation.x = -0.35;
        eye.add(eyelid);
      }
      this.face.add(eye);
      this.pupils.push(pupil);
    });

    // two strips of tape in an X across the closed mouth
    this.tape = new THREE.Group();
    for (const s of [-1, 1]) {
      const strip = new THREE.Mesh(G.tape, M.tape);
      strip.rotation.z = s * 0.32;
      this.tape.add(strip);
    }
    this.tape.position.set(0, MOUTH_Y, -0.305);
    this.tape.visible = this.taped;
    vis.add(this.tape);

    curOutline = null; // the head's bits don't wobble
    this.hat = makeHat(player.look, player.color);
    this.hat.position.y = 0.27;
    lid.add(this.hat);

    // accessory
    switch (player.extra || 0) {
      case 1: { // shades
        for (const s of [-1, 1]) add(lid, G.lens, M.black, s * 0.11, 0.07, -0.345);
        add(lid, G.bridge, M.black, 0, 0.08, -0.35);
        break;
      }
      case 2: { // mustache
        for (const s of [-1, 1]) {
          const m = add(lid, G.tuft, M.brown, s * 0.055, MOUTH_Y + 0.04, -0.285);
          m.scale.set(1.6, 0.5, 0.6);
          m.rotation.z = s * 0.35;
        }
        break;
      }
      case 3: { // bow tie, on the body just under the mouth
        for (const s of [-1, 1]) {
          const wing = add(vis, G.bow, M.red, s * 0.06, MOUTH_Y - 0.1, -0.3);
          wing.rotation.z = s * Math.PI / 2;
        }
        add(vis, G.knot, M.red, 0, MOUTH_Y - 0.1, -0.31);
        break;
      }
      case 4: { // blush
        for (const s of [-1, 1]) {
          const c = add(lid, G.blush, M.blush, s * 0.19, -0.03, -0.235);
          c.rotation.y = s * -0.65;
        }
        break;
      }
      case 5: { // halo
        // float it just above the hat, whatever hat it is
        let top = 0.35;
        if (player.look !== NO_HAT) {
          const copy = this.hat.clone(); // (a loose copy, so its box is in the head's own coordinates)
          copy.updateMatrixWorld(true);
          top = new THREE.Box3().setFromObject(copy).max.y;
        }
        const halo = add(lid, G.halo, M.gold, 0, Math.max(0.45, top + 0.08), 0);
        halo.rotation.x = Math.PI / 2;
        this.hat.userData.halo = halo;
        break;
      }
      case 6: { // chicken: a yellow beak in two halves (it opens when you talk) and a red wattle under it
        const beak = (parent, y, flat) => {
          const b = add(parent, G.beak, M.beak, 0, y, -0.36);
          b.rotation.x = -Math.PI / 2; // point forwards
          b.scale.set(1.15, 1, flat); // (local z is up/down once it's turned)
          outline(b, 1.1);
          return b;
        };
        beak(lid, MOUTH_Y + 0.045, 0.55); // top half moves with the head
        beak(vis, MOUTH_Y - 0.028, 0.4); // bottom half stays on the body
        this.wattle = new THREE.Group(); // hangs from under the beak and wobbles
        this.wattle.position.set(0, MOUTH_Y - 0.045, -0.345);
        vis.add(this.wattle);
        for (const s of [-1, 1]) {
          const lobe = add(this.wattle, G.wattle, M.wattle, s * 0.02, -0.07, 0);
          lobe.scale.set(0.6, 1.55, 0.55);
          lobe.rotation.z = s * 0.12; // droops in a little V
          outline(lobe, 1.1);
        }
        break;
      }
      case 7: { // clown nose: a shiny red ball between the eyes and the mouth
        const nose = add(lid, G.knot, M.red, 0, -0.035, -0.33);
        nose.scale.setScalar(3.4);
        outline(nose, 1.1);
        add(nose, G.shine, M.white, 0.007, 0.008, -0.016).scale.setScalar(0.45);
        break;
      }
      case 8: { // monocle on the right eye, with a gold chain
        const eye = this.eyeMeshes[1], k = eye.userData.size;
        const ring = add(lid, new THREE.TorusGeometry(0.1 * k, 0.012, 6, 24), M.gold, eye.position.x, eye.position.y, eye.position.z - 0.095 * k);
        const glass = add(ring, new THREE.CircleGeometry(0.1 * k, 20), new THREE.MeshBasicMaterial({ color: '#cfefff', transparent: true, opacity: 0.25, depthWrite: false }), 0, 0, -0.002);
        glass.rotation.y = Math.PI;
        const chain = add(lid, new THREE.CylinderGeometry(0.005, 0.005, 0.22, 4), M.gold, eye.position.x + 0.09 * k, eye.position.y - 0.17 * k, eye.position.z - 0.06);
        chain.rotation.z = 0.35;
        break;
      }
      case 9: { // a stripy scarf round the neck, one end hanging down the front
        const knit = toon(tint(player.color, 0.5).lerp(new THREE.Color('#ff5d73'), 0.6));
        const stripe = toon('#ffffff');
        this.ownMats.push(knit, stripe);
        const wrap = add(vis, new THREE.TorusGeometry(0.31, 0.055, 8, 28), knit, 0, MOUTH_Y - 0.07, 0);
        wrap.rotation.x = Math.PI / 2;
        const end = add(vis, new RoundedBoxGeometry(0.12, 0.34, 0.05, 2, 0.02), knit, 0.13, MOUTH_Y - 0.25, -0.33);
        end.rotation.z = 0.12;
        for (const y of [-0.06, 0.06]) add(end, new THREE.BoxGeometry(0.125, 0.03, 0.055), stripe, 0, y, 0);
        break;
      }
      case 10: { // pirate eye patch on the left eye, its strap going up over the head
        const eye = this.eyeMeshes[0], k = eye.userData.size;
        const patch = add(lid, new THREE.SphereGeometry(0.106 * k, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), M.black, eye.position.x, eye.position.y, eye.position.z);
        patch.rotation.x = -Math.PI / 2; // the dome faces forwards and covers the eye
        const strap = add(lid, new THREE.TorusGeometry(0.305, 0.014, 6, 36), M.black, 0, 0.11, 0);
        strap.rotation.set(Math.PI / 2, -0.55, 0);
        break;
      }
      case 11: { // star-shaped sunglasses
        const lens = new THREE.ExtrudeGeometry(starShape(0.1), { depth: 0.02, bevelEnabled: false });
        for (const s of [-1, 1]) {
          const st = add(lid, lens, M.star, s * 0.12, 0.07, -0.34);
          st.rotation.y = Math.PI; // (extruded towards -z)
          st.rotation.z = s * 0.15;
        }
        add(lid, G.bridge, M.star, 0, 0.09, -0.35);
        break;
      }
      default:
    }

    // arms: an upper arm and a forearm meeting at an elbow, ending in real
    // hands. They're placed every frame (see placeArms), reaching for the VR
    // hands, or hanging and swinging at the sides.
    curOutline = this.ownMats[4];
    this.limbs = [-1, 1].map((s, i) => {
      const upper = new THREE.Mesh(G.upperArm, skinDark);
      outline(upper, 1.13, 1.04, 1.13);
      const sleeve = add(upper, G.sleeve, shirtPlain, 0, 0.07, 0);
      sleeve.scale.set(1.0, 1.1, 1.0);
      outline(sleeve, 1.1, 1, 1.1);
      this.shirtParts.push(sleeve);
      const fore = new THREE.Mesh(G.foreArm, skinDark);
      outline(fore, 1.14, 1.04, 1.14);
      const hand = new THREE.Mesh(HAND_GEO[i], skin);
      outline(hand, 1.1);
      this.group.add(upper, fore, hand);
      return { s, upper, fore, hand, wrist: new THREE.Vector3(), elbow: new THREE.Vector3() };
    });
    this.legs = [-1, 1].map(() => { const l = new THREE.Mesh(G.leg, skinDark); outline(l, 1.14, 1.02, 1.14); this.group.add(l); return l; });
    curOutline = null;
    // chunky cartoon sneakers
    this.shoes = [-1, 1].map(() => {
      const sh = new THREE.Group();
      const top = add(sh, G.shoe, M.shoe, 0, 0.055, -0.03);
      top.scale.set(0.9, 0.6, 1.35);
      outline(top, 1.1);
      const sole = add(sh, G.shoe, M.sole, 0, 0.025, -0.03);
      sole.scale.set(0.95, 0.25, 1.4);
      this.group.add(sh);
      return sh;
    });
    // worn on the back, and the winner's medal (both wobble with the body)
    const own = (m) => { this.ownMats.push(m); return m; };
    const mats = { toon: (c, extra) => own(blobify(toon(c, extra), U)), basic: (c, extra) => own(blobify(new THREE.MeshBasicMaterial({ color: c, ...extra }), U)), skin };
    curOutline = this.ownMats[4];
    this.back = makeBack(player.back || 0, player.color, mats);
    vis.add(this.back.group);
    lid.add(this.back.head);
    this.medal = makeMedal(mats);
    vis.add(this.medal.group);
    curOutline = null;
    this.setLoser(this.loser);
    this.setWinner(this.winner);
    // the character casts a real shadow (its outlines don't)
    for (const root of [vis, ...this.legs, ...this.shoes, ...this.limbs.flatMap((l) => [l.upper, l.fore, l.hand])]) {
      root.traverse((o) => { if (o.isMesh && o.material.isMeshToonMaterial) o.castShadow = true; });
    }
  }

  /** Put the Biggest Loser T-shirt on (or take it off). */
  /** Hang the gold medal round their neck (or take it off). */
  setWinner(on) {
    this.winner = !!on;
    if (this.medal) this.medal.group.visible = this.winner;
  }

  setLoser(on) {
    this.loser = !!on;
    for (const m of this.shirtParts || []) m.visible = this.loser;
  }

  update(player, badge) {
    Object.assign(this.target, { x: player.x, y: player.y, z: player.z, yaw: player.yaw, pitch: player.pitch });
    this.applyLook(player);
    const key = `${player.name}|${badge || ''}|${player.color}`;
    if (key !== this.labelKey) {
      this.labelKey = key;
      if (this.label) { this.group.remove(this.label); this.label.material.map.dispose(); }
      this.label = textSprite(badge ? `${player.name} ${badge}` : player.name, { color: player.color });
      this.group.add(this.label);
    }
    this.noLegs = player.gorilla; // Gorilla Tag movement: no legs
    this.handsData = player.hands ? [[player.lx, player.ly, player.lz], [player.rx, player.ry, player.rz]] : null;
  }

  setTaped(taped) { this.taped = taped; }

  tick(dt) {
    dt = Math.min(dt, 0.05);
    this.t += dt;
    const k = 1 - Math.exp(-dt * 14);
    const c = this.cur, t = this.target;
    c.x += (t.x - c.x) * k; c.y += (t.y - c.y) * k; c.z += (t.z - c.z) * k;
    let dy = t.yaw - c.yaw;
    dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    c.yaw += dy * k;
    c.pitch += (t.pitch - c.pitch) * k;

    // what they're standing on: the floor, or the stage, a step, a turntable…
    const floor = this.seated ? 0 : floorUnder(c.x, c.z, c.y - 0.75);
    const headY = this.noLegs ? Math.max(floor + 0.95, c.y) : Math.max(floor + 1.0, c.y); // gorillas sit low

    // ---- jelly: how fast the head is going, and the springs that follow it ----
    const vel = tmp.set(0, 0, 0);
    if (this.prev && dt > 0) vel.set((c.x - this.prev.x) / dt, (headY - this.prev.y) / dt, (c.z - this.prev.z) / dt);
    if (vel.lengthSq() > 400) vel.set(0, 0, 0); // a teleport, not a run
    this.prev = { x: c.x, y: headY, z: c.z };
    this.vy += (vel.y - this.vy) * Math.min(1, dt * 20);
    // landing: falling fast, then suddenly not
    if (this.vy < -1.2) this.fallSpeed = Math.min(this.fallSpeed, this.vy);
    else if (this.vy > -0.4 && this.fallSpeed < -1.2) {
      const hit = Math.min(5, -this.fallSpeed);
      this.squashV -= hit * 1.15;
      this.jigV.y = 0;
      this.wob = Math.min(0.03, this.wob + hit * 0.006);
      this.fallSpeed = 0;
    }
    const airborne = !this.seated && headY - floor > this.restLeg + 0.9 + 0.1;
    // squash and stretch: a bouncy spring, stretched a little while flying up
    const sqTarget = airborne ? THREE.MathUtils.clamp(this.vy * 0.035, -0.06, 0.12) : 0;
    this.squashV += ((sqTarget - this.squash) * 190 - this.squashV * 8.5) * dt;
    this.squash = THREE.MathUtils.clamp(this.squash + this.squashV * dt, -0.32, 0.25);
    // the belly trails behind as you move, then wobbles back when you stop
    const speed = Math.hypot(vel.x, vel.z);
    const jt = tmp2.set(-vel.x * 0.045, 0, -vel.z * 0.045);
    if (jt.length() > 0.14) jt.setLength(0.14);
    this.jigV.x += ((jt.x - this.jig.x) * 70 - this.jigV.x * 6) * dt;
    this.jigV.z += ((jt.z - this.jig.z) * 70 - this.jigV.z * 6) * dt;
    this.jig.addScaledVector(this.jigV, dt);
    this.wob += (0.004 + Math.min(0.016, speed * 0.006) - this.wob) * Math.min(1, dt * 2.5);
    const U = this.blobU;
    U.uBlobCenter.value.set(c.x, headY, c.z);
    U.uBlobJig.value.copy(this.jig);
    U.uBlobWob.value = this.wob;
    U.uBlobTime.value = this.t;

    // squash keeps the bottom of the bean where it was (the head comes down to meet it)
    const sh = this.shape || BODY_SCALE[0];
    const sq = this.squash;
    this.vis.scale.set(sh[0] * (1 - sq * 0.55), sh[1] * (1 + sq), sh[0] * (1 - sq * 0.55));
    const beanY = headY + -BODY_FOOT * sh[1] * sq;
    this.bean.position.set(c.x, beanY, c.z);
    // sitting, you can only twist so far round in the seat (seats face the screen, yaw 0)
    const yaw = this.seated ? THREE.MathUtils.clamp(Math.atan2(Math.sin(c.yaw), Math.cos(c.yaw)), -1.1, 1.1) : c.yaw;
    this.bean.rotation.set(0, yaw, 0);

    // legs reach from the bean to the floor, or dangle when you're in the air
    const hip = beanY - 0.9 * (1 + sq * 0.5);
    const reach = Math.max(0.1, hip - floor);
    if (!airborne && !this.seated) this.restLeg += (reach - this.restLeg) * Math.min(1, dt * (reach < this.restLeg ? 8 : 0.6));
    const legLen = Math.min(reach, this.restLeg + 0.04);
    const footY = hip - legLen;
    if (speed > 0.3 && !airborne) this.walkPhase += dt * speed * 4.2;
    const s = new THREE.Vector3(Math.cos(c.yaw), 0, -Math.sin(c.yaw));
    const fwd = new THREE.Vector3(-Math.sin(c.yaw), 0, -Math.cos(c.yaw));
    this.legs.forEach((l, i) => {
      l.visible = !this.noLegs;
      const side = i ? 1 : -1;
      const shoe = this.shoes[i];
      shoe.visible = !this.noLegs;
      if (this.seated) {
        // knees forward over the seat edge, feet on the floor (seats face the screen, -z)
        tmp.set(c.x + side * 0.14, SEAT_Y, c.z - 0.12); // hip
        tmp2.set(c.x + side * 0.16, 0.08, c.z - 0.55); // ankle
        const len = tmp.distanceTo(tmp2);
        l.position.copy(tmp).add(tmp2).multiplyScalar(0.5);
        l.quaternion.setFromUnitVectors(UP, tmp.sub(tmp2).normalize());
        l.scale.set(1, Math.max(0.1, len - 0.04) / 0.45, 1);
        shoe.position.set(tmp2.x, 0, tmp2.z - 0.02);
        shoe.rotation.y = 0;
        return;
      }
      // a little stride when walking; feet tuck up a bit in the air
      const stride = airborne ? 0 : Math.sin(this.walkPhase + i * Math.PI) * Math.min(0.12, speed * 0.05);
      const lift = airborne ? 0.06 : Math.max(0, Math.cos(this.walkPhase + i * Math.PI)) * Math.min(0.06, speed * 0.025);
      tmp.set(c.x + s.x * side * 0.13 + this.jig.x * 0.6, hip + 0.04, c.z + s.z * side * 0.13 + this.jig.z * 0.6); // hip (it moves with the belly)
      tmp2.set(c.x + s.x * side * 0.13 + fwd.x * stride, footY + lift, c.z + s.z * side * 0.13 + fwd.z * stride); // ankle
      const len = tmp.distanceTo(tmp2);
      l.position.copy(tmp).add(tmp2).multiplyScalar(0.5);
      l.quaternion.setFromUnitVectors(UP, tmp.sub(tmp2).normalize());
      l.scale.set(1, Math.max(0.1, len) / 0.45, 1);
      shoe.position.set(tmp2.x, footY + lift, tmp2.z);
      shoe.rotation.set(-stride * 1.2, c.yaw, 0, 'YXZ');
    });
    this.ring.position.set(c.x, floor + 0.03, c.z);
    this.shadow.position.set(c.x, floor + 0.014, c.z);
    this.shadow.scale.setScalar(Math.max(0.45, 1.2 - (headY - floor - 1.6) * 0.45) * (1 - sq * 0.4));
    if (this.label) this.label.position.set(c.x, headY + 0.72, c.z);
    if (this.hat.userData.spin) this.hat.userData.spin.rotation.y += dt * 12;

    // breathing, and blinking every few seconds
    this.body.scale.set(1 - Math.sin(this.t * 2.2) * 0.012, 1 + Math.sin(this.t * 2.2) * 0.02, 1 - Math.sin(this.t * 2.2) * 0.012);
    this.blinkAt -= dt;
    const blinking = this.blinkAt < 0.12 && this.blinkAt > 0;
    if (this.blinkAt <= 0) this.blinkAt = 2.5 + Math.random() * 3.5;
    this.eyeMeshes.forEach((e) => { e.scale.y = e.userData.size * (blinking ? 0.12 : 1); });
    // googly pupils wobble (more after a bump)
    this.pupils.forEach((p, i) => {
      p.position.x = Math.sin(this.t * 7 + i * 2) * 0.012 + this.jig.x * 0.05;
      p.position.y = (p.userData.baseY || 0) + Math.cos(this.t * 5 + i) * 0.012 + c.pitch * 0.03 - this.squash * 0.08;
    });

    // the popcorn bucket: on your lap, or in your right hand in VR
    const holding = this.hasPopcorn && !this.popcornGone; // (gone once they've thrown it)
    this.popcorn.visible = holding;
    if (holding) {
      if (this.handsData) {
        tmp.fromArray(this.handsData[1]);
        this.popcorn.position.copy(tmp).y -= 0.2;
        this.popcorn.rotation.set(0, c.yaw, 0);
      } else {
        const sx = this.vis?.scale.x || 1;
        tmp.set(0, this.seated ? SEAT_Y - headY + 0.04 : -0.85, -0.3 * sx - 0.06).applyAxisAngle(UP, yaw);
        this.popcorn.position.set(c.x + tmp.x, headY + tmp.y, c.z + tmp.z);
        this.popcorn.rotation.set(0, yaw, 0);
      }
    }
    this.placeArms(dt, k, beanY, yaw, speed, airborne, holding);
    this.back.tick(this.t, speed, airborne);
    if (this.winner) this.medal.tick(this.t, this.jig);

    // voice level -> mouth + ring
    let level = 0;
    if (this.analyser) {
      this.analyser.getFloatTimeDomainData(this.levelBuf);
      for (let i = 0; i < this.levelBuf.length; i++) level = Math.max(level, Math.abs(this.levelBuf[i]));
      level = Math.min(1, level * 5);
    }
    if (this.fakeTalk) level = 0.35 + 0.35 * Math.abs(Math.sin(this.t * 14)) * Math.abs(Math.sin(this.t * 4.3));
    if (this.taped) level = 0;
    this.level += (level - this.level) * 0.35;
    // the head is a lid: it tips up (and snaps shut) with the voice
    this.head.rotation.x = this.level * MOUTH_OPEN;
    if (this.wattle) { // the gobbler swings with your voice and as you move
      this.wattle.rotation.x = Math.sin(this.t * 9) * this.level * 0.5 + Math.sin(this.t * 2.1) * 0.06;
      this.wattle.rotation.z = Math.sin(this.t * 6.3) * this.level * 0.35;
    }
    this.brows.forEach((b, i) => { b.position.y = b.userData.baseY + this.level * 0.045 + Math.sin(this.t * 0.7 + i) * 0.004; });
    this.tape.visible = this.taped;
    this.ring.material.opacity = this.level * 0.8;
    this.ring.scale.setScalar(1 + this.level * 0.3);
    // a little "mmph" wiggle when taped
    this.tape.rotation.z = this.taped ? Math.sin(this.t * 3) * 0.04 : 0;
  }

  /**
   * Arms: find where each hand should be (the VR controller, the popcorn
   * bucket, or hanging and swinging at your side), then bend the arm at the
   * elbow to reach it. A stretch too far just makes the arm a bit longer:
   * it's a cartoon.
   */
  placeArms(dt, k, beanY, yaw, speed, airborne, holding) {
    const sh = this.shape || BODY_SCALE[0];
    const side = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
    const fwd = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
    const down = new THREE.Vector3(0, -1, 0);
    const shoulder = new THREE.Vector3(), target = new THREE.Vector3(), dir = new THREE.Vector3(), pole = new THREE.Vector3();
    this.limbs.forEach((L, i) => {
      const s = L.s;
      // the shoulder sits on the side of the body, and moves with the jelly
      shoulder.copy(this.bean.position).addScaledVector(side, s * 0.3 * sh[0] * (1 - this.squash * 0.55)).addScaledVector(down, 0.34 * sh[1] * (1 + this.squash));
      shoulder.addScaledVector(this.jig, 0.3);
      if (this.handsData) target.fromArray(this.handsData[i]);
      else if (holding) {
        // both hands on the bucket; the left one dips in for a handful now and then
        target.copy(this.popcorn.position).addScaledVector(side, s * 0.15).y += 0.18;
        if (!i) { const p = ((this.t + this.id.length) % 4.5) / 4.5; const dip = p < 0.3 ? Math.sin((p / 0.3) * Math.PI) : 0; target.y += dip * 0.12; target.addScaledVector(side, dip * 0.1); }
      } else {
        // hanging at your side, swinging as you walk, flung up in the air
        const swing = Math.sin(this.walkPhase + (i ? 0 : Math.PI)) * Math.min(0.2, speed * 0.08) + Math.sin(this.t * 2 + i * Math.PI) * 0.02;
        target.copy(shoulder).addScaledVector(side, s * (0.12 + (airborne ? 0.2 : 0))).addScaledVector(fwd, swing);
        target.y += airborne ? -0.18 : -0.46;
      }
      L.wrist.lerp(target, L.ready ? Math.min(1, k * 1.6) : 1);
      L.ready = true;
      // the wrist stops a hand's length short of where the hand is
      dir.subVectors(L.wrist, shoulder);
      let d = dir.length() || 1e-4;
      dir.divideScalar(d);
      const wrist = tmp.copy(L.wrist).addScaledVector(dir, -0.04);
      d = Math.max(0.05, d - 0.04);
      // bend: elbows point down, out and back
      const reach = ARM_UPPER + ARM_FORE;
      const scale = Math.max(1, d / (reach * 0.98)); // stretch rather than come apart
      const a = ARM_UPPER * scale, b = ARM_FORE * scale;
      const along = (a * a - b * b + d * d) / (2 * d);
      const h = Math.sqrt(Math.max(0, a * a - along * along));
      pole.copy(down).addScaledVector(side, s * 0.7).addScaledVector(fwd, -0.5);
      pole.addScaledVector(dir, -pole.dot(dir)).normalize();
      L.elbow.copy(shoulder).addScaledVector(dir, along).addScaledVector(pole, h);
      limb(L.upper, L.elbow, shoulder, 0.316);
      limb(L.fore, wrist, L.elbow, 0.3);
      // the hand points on along the forearm, palm turned in towards the body
      const y = tmp2.subVectors(wrist, L.elbow).normalize();
      const z = new THREE.Vector3().copy(side).multiplyScalar(s);
      z.addScaledVector(y, -z.dot(y));
      if (z.lengthSq() < 1e-4) z.copy(fwd);
      z.normalize();
      const x = new THREE.Vector3().crossVectors(y, z);
      L.hand.matrix.makeBasis(x, y, z);
      L.hand.quaternion.setFromRotationMatrix(L.hand.matrix);
      L.hand.position.copy(wrist);
    });
  }

  attachVoice(stream) {
    this.detachVoice();
    // Chrome only feeds remote WebRTC audio into WebAudio if a media element
    // is also consuming the stream.
    this.sink = new Audio();
    this.sink.muted = true;
    this.sink.srcObject = stream;
    this.sink.play().catch(() => {});
    const audio = new THREE.PositionalAudio(this.listener);
    audio.setMediaStreamSource(stream);
    audio.setRefDistance(2);
    audio.setRolloffFactor(1);
    audio.setDistanceModel('inverse');
    this.bean.add(audio);
    this.voice = audio;
    const ctx = this.listener.context;
    this.analyser = ctx.createAnalyser();
    this.analyser.fftSize = 256;
    this.levelBuf = new Float32Array(this.analyser.fftSize);
    // tap the stream before the volume control so the mouth still shows effort
    ctx.createMediaStreamSource(stream).connect(this.analyser);
  }

  setVoiceVolume(v) {
    if (this.voice && this.voice.getVolume() !== v) this.voice.setVolume(v);
  }

  detachVoice() {
    if (this.voice) {
      this.voice.disconnect();
      this.bean.remove(this.voice);
      this.voice = null;
    }
    if (this.sink) { this.sink.srcObject = null; this.sink = null; }
    this.analyser = null;
  }

  headWorldPosition(v) {
    return v.copy(this.bean.position);
  }

  dispose(scene) {
    this.detachVoice();
    scene.remove(this.group);
  }
}

// Floating emoji reactions.
export class Reactions {
  constructor(scene) {
    this.scene = scene;
    this.items = [];
  }
  spawn(emoji, pos) {
    const s = textSprite(emoji, { bg: null, height: 0.45, font: '128px system-ui, "Apple Color Emoji", "Noto Color Emoji", sans-serif' });
    s.position.copy(pos);
    s.position.y += 0.6;
    this.scene.add(s);
    this.items.push({ s, life: 0, vx: (Math.random() - 0.5) * 0.3 });
  }
  tick(dt) {
    this.items = this.items.filter((it) => {
      it.life += dt;
      it.s.position.y += dt * 0.6;
      it.s.position.x += it.vx * dt;
      it.s.material.opacity = Math.max(0, 1 - it.life / 2.2);
      if (it.life > 2.2) { this.scene.remove(it.s); it.s.material.map.dispose(); return false; }
      return true;
    });
  }
}
