// Cartoon "bean" avatars: big googly eyes, one of eight hats, and a head
// that's hinged at the back like a lid: when the player talks, the whole
// head tips up and down, opening and closing a big mouth between head and
// body. Duct tape seals the mouth shut whenever it's not their turn to talk.
import * as THREE from 'three';
import { textSprite } from './panel.js';
import { NO_HAT } from '../../shared/looks.js';

const tmp = new THREE.Vector3();

// Shared geometry/materials keep memory + draw setup low with 8 players.
const G = {
  // lower body: open cylinder + rounded bottom, with the mouth's floor on top
  bodyCyl: new THREE.CylinderGeometry(0.3, 0.3, 0.47, 22, 1, true),
  bodyBottom: new THREE.SphereGeometry(0.3, 22, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2),
  // head: short open cylinder + dome, with the mouth's roof underneath
  headCyl: new THREE.CylinderGeometry(0.3, 0.3, 0.15, 22, 1, true),
  headTop: new THREE.SphereGeometry(0.3, 22, 10, 0, Math.PI * 2, 0, Math.PI / 2),
  mouthDisc: new THREE.CircleGeometry(0.295, 22),
  tongue: new THREE.SphereGeometry(0.12, 14, 8),
  tooth: new THREE.BoxGeometry(0.05, 0.05, 0.02),
  hinge: new THREE.CylinderGeometry(0.025, 0.025, 0.08, 8),
  leg: new THREE.CapsuleGeometry(0.075, 0.3, 2, 8),
  arm: new THREE.CapsuleGeometry(0.06, 0.3, 2, 8),
  hand: new THREE.SphereGeometry(0.075, 10, 8),
  eye: new THREE.SphereGeometry(0.1, 16, 12),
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
};
const M = {
  white: new THREE.MeshBasicMaterial({ color: '#ffffff' }), // unlit = crisp cartoon eyes
  black: new THREE.MeshBasicMaterial({ color: '#141018' }),
  mouth: new THREE.MeshBasicMaterial({ color: '#3a0d18', side: THREE.DoubleSide }),
  tongue: new THREE.MeshLambertMaterial({ color: '#ff6f8a', emissive: '#3a0a14' }),
  tape: new THREE.MeshLambertMaterial({ color: '#b9b6ad', emissive: '#2a2a28' }),
  dark: new THREE.MeshLambertMaterial({ color: '#1b1726' }),
  gold: new THREE.MeshLambertMaterial({ color: '#ffcc33', emissive: '#332200' }),
  brown: new THREE.MeshLambertMaterial({ color: '#4a2c1a' }),
  red: new THREE.MeshLambertMaterial({ color: '#e0203c', emissive: '#2a0008' }),
  blush: new THREE.MeshBasicMaterial({ color: '#ff8fb1', transparent: true, opacity: 0.75 }),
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
  const accent = new THREE.MeshLambertMaterial({ color: tint(color, 0.55) });
  const mesh = (geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); g.add(m); return m; };
  if (look >= NO_HAT) return g; // no hat
  switch (look % 8) {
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
    default: // studio headphones
      mesh(new THREE.TorusGeometry(0.31, 0.025, 6, 20, Math.PI), M.dark, 0, -0.18, 0);
      for (const s of [-1, 1]) mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.07, 14), accent, s * 0.31, -0.2, 0).rotation.z = Math.PI / 2;
  }
  return g;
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
    this.t = Math.random() * 10;
    this.applyLook(player);
  }

  /** (Re)build the character from the player's look: colour, hat, eyes, body, extra. */
  applyLook(player) {
    const key = `${player.color}|${player.look}|${player.eyes || 0}|${player.body || 0}|${player.extra || 0}`;
    if (key === this.lookKey) return;
    this.lookKey = key;
    // throw away the old look
    if (this.vis) {
      this.bean.remove(this.vis);
      for (const m of [...this.legs, ...this.hands]) this.group.remove(m);
      this.ownMats.forEach((m) => m.dispose());
    }
    const skin = new THREE.MeshLambertMaterial({ color: player.color });
    const skinDark = new THREE.MeshLambertMaterial({ color: tint(player.color, 0.75) });
    this.ownMats = [skin, skinDark];
    this.ring.material.color.set(player.color);
    const add = (parent, geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m; };

    const vis = new THREE.Group();
    this.vis = vis;
    this.bean.add(vis);
    const shape = BODY_SCALE[player.body || 0] || BODY_SCALE[0];
    vis.scale.set(shape[0], shape[1], shape[0]);

    // lower body; the mouth line (where the head meets the body) is at MOUTH_Y
    add(vis, G.bodyCyl, skin, 0, (MOUTH_Y + BODY_BOTTOM) / 2, 0);
    add(vis, G.bodyBottom, skin, 0, BODY_BOTTOM, 0);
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
    add(lid, G.headCyl, skin, 0, MOUTH_Y + 0.075, 0);
    add(lid, G.headTop, skin, 0, MOUTH_Y + 0.15, 0);
    add(lid, G.mouthDisc, M.mouth, 0, MOUTH_Y + 0.005, 0).rotation.x = Math.PI / 2;
    for (const sx of [-1, 1]) add(lid, G.tooth, M.white, sx * 0.03, MOUTH_Y - 0.015, -0.27);

    // eyes
    this.face = new THREE.Group();
    lid.add(this.face);
    this.pupils = [];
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
        const halo = add(lid, G.halo, M.gold, 0, player.look === NO_HAT ? 0.45 : 0.72, 0);
        halo.rotation.x = Math.PI / 2;
        this.hat.userData.halo = halo;
        break;
      }
      default:
    }

    this.arms = [-1, 1].map((s) => {
      const a = new THREE.Mesh(G.arm, skinDark);
      a.position.set(s * 0.34, -0.42, 0);
      a.rotation.z = s * 0.35;
      vis.add(a);
      return a;
    });
    this.legs = [-1, 1].map(() => { const l = new THREE.Mesh(G.leg, skinDark); this.group.add(l); return l; });
    this.hands = [0, 1].map(() => { const h = new THREE.Mesh(G.hand, skin); h.visible = false; this.group.add(h); return h; });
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

    const headY = this.noLegs ? Math.max(0.95, c.y) : Math.max(1.0, c.y); // gorillas sit low
    this.bean.position.set(c.x, headY, c.z);
    this.bean.rotation.set(0, c.yaw, 0);

    // legs reach from the bean to the floor
    const hip = headY - 0.9;
    const legLen = Math.max(0.1, hip);
    const s = new THREE.Vector3(Math.cos(c.yaw), 0, -Math.sin(c.yaw));
    this.legs.forEach((l, i) => {
      l.visible = !this.noLegs;
      const side = i ? 1 : -1;
      l.position.set(c.x + s.x * side * 0.13, legLen / 2, c.z + s.z * side * 0.13);
      l.scale.set(1, legLen / 0.45, 1);
    });
    this.ring.position.set(c.x, 0.03, c.z);
    if (this.label) this.label.position.set(c.x, headY + 0.72, c.z);
    if (this.hat.userData.spin) this.hat.userData.spin.rotation.y += dt * 12;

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
      a.rotation.x = Math.sin(this.t * 2 + i * Math.PI) * 0.08;
    });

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
    const s = textSprite(emoji, { bg: null, height: 0.45, font: '64px system-ui, "Apple Color Emoji", "Noto Color Emoji", sans-serif' });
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
