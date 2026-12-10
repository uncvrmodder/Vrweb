// Cartoon "bean" avatars: big googly eyes, one of eight hats, and a head
// that's hinged at the back like a lid: when the player talks, the whole
// head tips up and down, opening and closing a big mouth between head and
// body. Duct tape seals the mouth shut whenever it's not their turn to talk.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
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
/** Add a slightly larger black back-face copy of `mesh` as its outline. */
function outline(mesh, sx = 1.07, sy = sx, sz = sx) {
  const o = new THREE.Mesh(mesh.geometry, OUTLINE);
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
  bodyCyl: new THREE.CylinderGeometry(0.3, 0.3, 0.47, 32, 1, true),
  bodyBottom: new THREE.SphereGeometry(0.3, 32, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2),
  // head: short open cylinder + dome, with the mouth's roof underneath
  headCyl: new THREE.CylinderGeometry(0.3, 0.3, 0.15, 32, 1, true),
  headTop: new THREE.SphereGeometry(0.3, 32, 14, 0, Math.PI * 2, 0, Math.PI / 2),
  mouthDisc: new THREE.CircleGeometry(0.295, 32),
  belly: new THREE.CylinderGeometry(0.302, 0.302, 0.32, 16, 1, true, Math.PI - 0.62, 1.24),
  shine: new THREE.SphereGeometry(0.014, 8, 6),
  brow: new THREE.CapsuleGeometry(0.018, 0.075, 2, 8),
  shoe: new THREE.SphereGeometry(0.1, 14, 10),
  thumb: new THREE.SphereGeometry(0.035, 8, 6),
  shadow: new THREE.CircleGeometry(0.45, 24),
  tongue: new THREE.SphereGeometry(0.12, 14, 8),
  tooth: new THREE.BoxGeometry(0.05, 0.05, 0.02),
  hinge: new THREE.CylinderGeometry(0.025, 0.025, 0.08, 8),
  leg: new THREE.CapsuleGeometry(0.075, 0.3, 4, 12),
  arm: new THREE.CapsuleGeometry(0.06, 0.3, 4, 12),
  hand: new THREE.SphereGeometry(0.075, 14, 10),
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
  shirt: new THREE.CylinderGeometry(0.314, 0.322, 0.43, 32, 1, true),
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
const MOUTH_Y = -0.14; // where the head meets the body
const BODY_BOTTOM = -0.61; // centre of the rounded bottom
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
    this.popcornGone = false;
    this.popcorn = makePopcorn();
    this.popcorn.scale.setScalar(1.35);
    this.popcorn.visible = false;
    this.group.add(this.popcorn);
    this.t = Math.random() * 10;
    this.applyLook(player);
  }

  /** (Re)build the character from the player's look: colour, hat, eyes, body, extra. */
  applyLook(player) {
    const key = `${player.color}|${player.look}|${player.eyes || 0}|${player.body || 0}|${player.extra || 0}`;
    if (key === this.lookKey) return;
    this.lookKey = key;
    this.wattle = null;
    // throw away the old look
    if (this.vis) {
      this.bean.remove(this.vis);
      for (const m of [...this.legs, ...this.hands, ...this.shoes]) this.group.remove(m);
      this.ownMats.forEach((m) => m.dispose());
    }
    const skin = toon(player.color);
    const skinDark = toon(tint(player.color, 0.78));
    const bellyMat = toon(new THREE.Color(player.color).lerp(new THREE.Color('#ffffff'), 0.25), { map: bellyMask(), alphaTest: 0.5 });
    const browMat = toon(tint(player.color, 0.35));
    this.ownMats = [skin, skinDark, bellyMat, browMat];
    this.ring.material.color.set(player.color);
    const add = (parent, geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m; };

    const vis = new THREE.Group();
    this.vis = vis;
    this.bean.add(vis);
    const shape = BODY_SCALE[player.body || 0] || BODY_SCALE[0];
    vis.scale.set(shape[0], shape[1], shape[0]);

    // lower body; the mouth line (where the head meets the body) is at MOUTH_Y
    this.body = new THREE.Group(); // breathes (a gentle squash and stretch)
    vis.add(this.body);
    outline(add(this.body, G.bodyCyl, skin, 0, (MOUTH_Y + BODY_BOTTOM) / 2, 0), 1.06, 1, 1.06);
    outline(add(this.body, G.bodyBottom, skin, 0, BODY_BOTTOM, 0), 1.06);
    add(this.body, G.belly, bellyMat, 0, BODY_BOTTOM + 0.19, 0);
    // the Biggest Loser T-shirt (only shown on the round's loser)
    const lm = loserShirt();
    this.shirtParts = [];
    const shirt = add(this.body, G.shirt, lm.shirt, 0, MOUTH_Y - 0.035 - 0.215, 0);
    outline(shirt, 1.035, 1, 1.035);
    const collar = add(this.body, G.collar, lm.plain, 0, MOUTH_Y - 0.035, 0);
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

    // arms end in little mittens with a thumb
    const mitten = (parent, s, y) => {
      const h = add(parent, G.hand, skin, 0, y, 0);
      outline(h, 1.12);
      add(h, G.thumb, skin, -s * 0.05, 0.03, -0.04);
      return h;
    };
    this.arms = [-1, 1].map((s) => {
      const a = new THREE.Mesh(G.arm, skinDark);
      a.position.set(s * 0.34, -0.42, 0);
      a.rotation.z = s * 0.35;
      // the shoulder the arm swings from (the capsule's top end)
      a.userData.shoulder = new THREE.Vector3(0, 0.21, 0).applyEuler(a.rotation).add(a.position);
      outline(a, 1.14, 1.04, 1.14);
      mitten(a, s, -0.22);
      const sleeve = add(a, G.sleeve, loserShirt().plain, 0, 0.11, 0);
      outline(sleeve, 1.1, 1, 1.1);
      this.shirtParts.push(sleeve);
      vis.add(a);
      return a;
    });
    this.legs = [-1, 1].map(() => { const l = new THREE.Mesh(G.leg, skinDark); outline(l, 1.14, 1.02, 1.14); this.group.add(l); return l; });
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
    this.hands = [-1, 1].map((s) => { const g = new THREE.Group(); mitten(g, s, 0); g.visible = false; this.group.add(g); return g; });
    this.setLoser(this.loser);
    // the character casts a real shadow (its outlines don't)
    for (const root of [vis, ...this.legs, ...this.shoes, ...this.hands]) {
      root.traverse((o) => { if (o.isMesh && o.material !== OUTLINE && o.material.isMeshToonMaterial) o.castShadow = true; });
    }
  }

  /** Put the Biggest Loser T-shirt on (or take it off). */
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
    this.bean.position.set(c.x, headY, c.z);
    // sitting, you can only twist so far round in the seat (seats face the screen, yaw 0)
    const yaw = this.seated ? THREE.MathUtils.clamp(Math.atan2(Math.sin(c.yaw), Math.cos(c.yaw)), -1.1, 1.1) : c.yaw;
    this.bean.rotation.set(0, yaw, 0);

    // legs reach from the bean to the floor
    const hip = headY - 0.9;
    const legLen = Math.max(0.1, hip - floor);
    const s = new THREE.Vector3(Math.cos(c.yaw), 0, -Math.sin(c.yaw));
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
      l.quaternion.identity();
      l.position.set(c.x + s.x * side * 0.13, floor + legLen / 2 + 0.04, c.z + s.z * side * 0.13);
      l.scale.set(1, Math.max(0.1, legLen - 0.04) / 0.45, 1);
      shoe.position.set(c.x + s.x * side * 0.13, floor, c.z + s.z * side * 0.13);
      shoe.rotation.y = c.yaw;
    });
    this.ring.position.set(c.x, floor + 0.03, c.z);
    this.shadow.position.set(c.x, floor + 0.014, c.z);
    this.shadow.scale.setScalar(Math.max(0.6, 1.2 - (headY - floor - 1.6) * 0.3));
    if (this.label) this.label.position.set(c.x, headY + 0.72, c.z);
    if (this.hat.userData.spin) this.hat.userData.spin.rotation.y += dt * 12;

    // breathing, and blinking every few seconds
    this.body.scale.set(1 - Math.sin(this.t * 2.2) * 0.008, 1 + Math.sin(this.t * 2.2) * 0.015, 1 - Math.sin(this.t * 2.2) * 0.008);
    this.blinkAt -= dt;
    const blinking = this.blinkAt < 0.12 && this.blinkAt > 0;
    if (this.blinkAt <= 0) this.blinkAt = 2.5 + Math.random() * 3.5;
    this.eyeMeshes.forEach((e) => { e.scale.y = e.userData.size * (blinking ? 0.12 : 1); });
    // googly pupils wobble
    this.pupils.forEach((p, i) => {
      p.position.x = Math.sin(this.t * 7 + i * 2) * 0.012;
      p.position.y = (p.userData.baseY || 0) + Math.cos(this.t * 5 + i) * 0.012 + c.pitch * 0.03;
    });

    // VR hands replace the hanging arms
    this.hands.forEach((h, i) => {
      if (this.handsData) {
        h.visible = true;
        tmp.fromArray(this.handsData[i]);
        h.position.lerp(tmp, k);
      } else h.visible = false;
    });
    this.arms.forEach((a, i) => {
      a.visible = !this.handsData;
      const s = i ? 1 : -1;
      let rx = Math.sin(this.t * 2 + i * Math.PI) * 0.08, rz = s * 0.35;
      if (this.hasPopcorn && !this.popcornGone) {
        // both mittens on the bucket; the left one dips in for a handful now and then
        const p = ((this.t + this.id.length) % 4.5) / 4.5;
        const dip = p < 0.3 ? Math.sin((p / 0.3) * Math.PI) : 0;
        rx = i ? 1.0 : 0.95 + dip * 0.55;
        rz = i ? -0.05 : 0.1 + dip * 0.25;
      }
      a.rotation.set(rx, 0, rz);
      if (a.userData.shoulder) a.position.copy(tmp.set(0, -0.21, 0).applyEuler(a.rotation).add(a.userData.shoulder));
    });
    // the popcorn bucket: on your lap, or in your right hand in VR
    const holding = this.hasPopcorn && !this.popcornGone; // (gone once they've thrown it)
    this.popcorn.visible = holding;
    if (holding) {
      if (this.handsData) {
        this.popcorn.position.copy(this.hands[1].position).y -= 0.2;
        this.popcorn.rotation.set(0, c.yaw, 0);
      } else {
        const sx = this.vis?.scale.x || 1;
        tmp.set(0, this.seated ? SEAT_Y - headY + 0.04 : -0.85, -0.3 * sx - 0.06).applyAxisAngle(UP, yaw);
        this.popcorn.position.set(c.x + tmp.x, headY + tmp.y, c.z + tmp.z);
        this.popcorn.rotation.set(0, yaw, 0);
      }
    }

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
