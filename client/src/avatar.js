// Simple stylized 3D avatars for remote players, with spatialized voice.
import * as THREE from 'three';
import { textSprite } from './panel.js';

const tmp = new THREE.Vector3();

export class Avatar {
  constructor(id, player, listener) {
    this.id = id;
    this.listener = listener;
    this.group = new THREE.Group();
    this.color = player.color;
    const m = new THREE.MeshStandardMaterial({ color: player.color, roughness: 0.5 });
    const dark = new THREE.MeshStandardMaterial({ color: '#15121f', roughness: 0.3, metalness: 0.4 });

    this.body = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.6, 6, 14), m);
    this.group.add(this.body);

    this.head = new THREE.Group();
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.17, 20, 16), m);
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.09, 0.08), dark);
    visor.position.set(0, 0.02, -0.14);
    const eyeMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
    for (const s of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), eyeMat);
      eye.position.set(s * 0.05, 0.025, -0.185);
      this.head.add(eye);
    }
    // little headphones: it's a dubbing studio
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.015, 6, 20, Math.PI), dark);
    band.rotation.z = 0;
    const cups = [-1, 1].map((s) => { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.04, 12), dark); c.rotation.z = Math.PI / 2; c.position.x = s * 0.18; return c; });
    this.head.add(skull, visor, band, ...cups);
    this.group.add(this.head);

    this.hands = [0, 1].map(() => {
      const h = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), m);
      h.visible = false;
      this.group.add(h);
      return h;
    });

    // speaking ring
    this.ring = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.02, 6, 32), new THREE.MeshBasicMaterial({ color: player.color, transparent: true, opacity: 0 }));
    this.ring.rotation.x = Math.PI / 2;
    this.group.add(this.ring);

    this.label = null;
    this.labelKey = '';
    this.target = { x: player.x, y: player.y, z: player.z, yaw: player.yaw, pitch: player.pitch };
    this.cur = { ...this.target };
    this.voice = null;
    this.analyser = null;
    this.levelBuf = null;
  }

  update(player, clipChars) {
    Object.assign(this.target, { x: player.x, y: player.y, z: player.z, yaw: player.yaw, pitch: player.pitch });
    const charName = player.character ? clipChars?.find((c) => c.id === player.character)?.name : '';
    const key = `${player.name}|${charName}`;
    if (key !== this.labelKey) {
      this.labelKey = key;
      if (this.label) { this.group.remove(this.label); this.label.material.map.dispose(); }
      this.label = textSprite(charName ? `${player.name} · ${charName}` : player.name, { color: player.color });
      this.group.add(this.label);
    }
    this.handsData = player.hands ? [[player.lx, player.ly, player.lz], [player.rx, player.ry, player.rz]] : null;
  }

  tick(dt) {
    const k = 1 - Math.exp(-dt * 12);
    const c = this.cur, t = this.target;
    c.x += (t.x - c.x) * k; c.y += (t.y - c.y) * k; c.z += (t.z - c.z) * k;
    let dy = t.yaw - c.yaw;
    dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    c.yaw += dy * k;
    c.pitch += (t.pitch - c.pitch) * k;

    const headY = Math.max(0.9, c.y);
    this.head.position.set(c.x, headY, c.z);
    this.head.rotation.set(c.pitch, c.yaw, 0, 'YXZ');
    const bodyH = Math.max(0.5, headY - 0.35);
    this.body.position.set(c.x, bodyH / 2 + 0.05, c.z);
    this.body.scale.set(1, bodyH / 1.04, 1);
    this.body.rotation.y = c.yaw;
    this.ring.position.set(c.x, 0.03, c.z);
    if (this.label) this.label.position.set(c.x, headY + 0.38, c.z);

    this.hands.forEach((h, i) => {
      if (this.handsData) {
        h.visible = true;
        tmp.fromArray(this.handsData[i]);
        h.position.lerp(tmp, k);
      } else h.visible = false;
    });

    // voice activity
    if (this.analyser) {
      this.analyser.getFloatTimeDomainData(this.levelBuf);
      let m = 0;
      for (let i = 0; i < this.levelBuf.length; i++) m = Math.max(m, Math.abs(this.levelBuf[i]));
      const o = Math.min(1, m * 6);
      this.ring.material.opacity += (o - this.ring.material.opacity) * 0.3;
      this.ring.scale.setScalar(1 + this.ring.material.opacity * 0.4);
    }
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
    audio.setRefDistance(1.5);
    audio.setRolloffFactor(1.2);
    audio.setDistanceModel('inverse');
    this.head.add(audio);
    this.voice = audio;
    const ctx = this.listener.context;
    this.analyser = ctx.createAnalyser();
    this.analyser.fftSize = 256;
    this.levelBuf = new Float32Array(this.analyser.fftSize);
    audio.getOutput().connect(this.analyser);
  }

  setVoiceVolume(v) {
    this.voice?.setVolume(v);
  }

  detachVoice() {
    if (this.voice) {
      this.voice.disconnect();
      this.head.remove(this.voice);
      this.voice = null;
    }
    if (this.sink) { this.sink.srcObject = null; this.sink = null; }
    this.analyser = null;
    this.ring.material.opacity = 0;
  }

  headWorldPosition(v) {
    return v.copy(this.head.position);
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
    this.cache = new Map();
  }
  spawn(emoji, pos) {
    const s = textSprite(emoji, { bg: null, height: 0.45, font: '64px system-ui, "Apple Color Emoji", "Noto Color Emoji", sans-serif' });
    s.position.copy(pos);
    s.position.y += 0.5;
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
