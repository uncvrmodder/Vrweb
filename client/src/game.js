// Ties everything together: room state -> avatars, screens, voice chat, the
// recording booth (play the scene, record along with it, redo, keep), the
// results with ratings, and the premiere.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { VRButton } from 'three/examples/jsm/webxr/VRButton.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { volumetricBeam, dustInBeam, volTime } from './volumetric.js';
import { CLIPS, getClip, partAt, roleKeys, voiceLabel, LEAD_SECONDS } from '../../shared/clip.js';
import { buildStudio, makeDimmer, SEATS, CONSOLES, SCREEN, DRESSING, MAPS, DEFAULT_MAP } from './studio.js';
import { makePopcorn, makeHandful, setPopcornLeft, Flyers, SCOOPS } from './popcorn.js';
import { cleanLook, randomLook } from '../../shared/looks.js';
import { BigScreen, voteBoard, titleCard, sidePanels, bigBadge, drawCaptionStrip, miniWave } from './screen.js';
import { Panel, textSprite, fitText, roundRect } from './panel.js';
import { Avatar, Reactions } from './avatar.js';
import { Controls } from './controls.js';
import { VoiceMesh } from './voice.js';
import { ServerClock, fetchConfig, serverUrl } from './net.js';
import { gateAndEncode } from './audio.js';
import { drawConsole, drawDressing, drawSecret, REACTIONS } from './consoleUi.js';
import { takeEnvelope, scoreTake, verdict, encodeEnv, decodeEnv, myLines } from './score.js';
import { detectSpeech, preloadVad, speechAt } from './vad.js';

const SEND_HZ = 20;
const LINE_PAD = 0.12; // seconds of the original kept either side of your lines
/** Is clip time t inside one of `voice`'s lines in this part (with a little padding)? */
function isMyLine(part, voice, t) {
  return part.lines.some((l) => l.v === voice && t >= l.start - LINE_PAD && t <= l.end + LINE_PAD);
}
/** The voices (1, 2) talking at clip time t in this part. */
function voicesAt(part, t) {
  const v = new Set();
  if (part) for (const l of part.lines) if (t >= l.start - LINE_PAD && t <= l.end + LINE_PAD) v.add(l.v);
  return v;
}
const GUIDE_VOLUME = 0.45; // the original's volume while you record along with it
const FADE = 0.15; // how far the original's volume moves per frame (a quick crossfade)
// Movie mode for the premiere: lights out, everyone seated with popcorn, a bigger, closer screen.
const DARK = 0.1; // how bright the room is with the lights off
const SEAT_DEPTH = 0.42; // how far back from the seat's spot you sit (into the chair)
const THEATER_SCREEN = { y: SCREEN.y - 0.3, z: -6.0, scale: 1.35 };
// The one shadow-casting light: high in front of the stage normally (long
// shadows towards the back), and the glow of the screen itself in movie mode.
const KEY_FROM = new THREE.Vector3(-8, 9, -11);
const KEY_TARGET = new THREE.Vector3(0, 0, 2);
const PROJECTOR = new THREE.Vector3(0, 6.3, 9.55); // the cinema projector over the back door

export class Game {
  constructor({ room, audio, hud }) {
    this.room = room;
    this.audio = audio;
    this.hud = hud;
    this.myId = room.sessionId;
    this.clips = Object.values(CLIPS).filter((c) => !c.secret); // the vote list (the secret clip is hidden)
    this.secretClip = Object.values(CLIPS).find((c) => c.secret) || null;
    this.clock = new ServerClock(room);
    this.avatars = new Map();
    this.voiceMuted = false;
    this.premiere = null; // { key, clipStart (ctx time) }
    // Recording booth (local to this player)
    this.booth = { role: null, mode: 'idle', take: null, error: '' };
    this.local = null; // { clipStart, part, mode: 'preview' | 'record' | 'playback' }
    this.capture = null;
    this.volume = null; // the clip's loudness track
    this.lastPhase = null;
    this.lastIds = '';
    this.uiKey = '';
    this.lastPose = null;
    this.lastPoseAt = 0;
    this.theater = false; // movie mode (premiere) on?
    this.theaterK = 0; // 0..1, how far the screen has grown
    this.dim = 1; // room brightness, 1 = lights on
    this.lightsAt = -10; // when the lights last switched (for the flicker)
    this.munchT = 0;
    this.clipSound = localStorage.getItem('dnl-clipsound') !== '0'; // booth: hear the clip's audio?
    this.fx = localStorage.getItem('dnl-fx') !== 'low'; // shadows + ambient occlusion

    this.initThree();
    this.initNetwork();
  }

  // ---- state helpers (also used by the console UI) -------------------------
  get state() { return this.room.state; }
  get me() { return this.state.players?.get(this.myId); }
  get isHost() { return this.state.hostId === this.myId; }
  get clip() { return getClip(this.state.clipId); }
  get hasMic() { return !!this.audio.mic; }

  /** Premiere clip time (s) on the shared clock. */
  clipTime() {
    if (!this.premiere) return -1;
    return this.audio.ctx.currentTime - this.audio.outputLatency - this.premiere.clipStart;
  }

  /** Booth clip time (s, whole-clip time) of what's playing locally. */
  localTime() {
    if (!this.local) return null;
    return this.local.part.start + (this.audio.ctx.currentTime - this.audio.outputLatency - this.local.clipStart);
  }

  currentPart() {
    return this.premiere ? partAt(this.clip, this.clipTime()) : null;
  }

  /** The players voicing a part (two per scene), in role order. */
  voicesOf(part) {
    if (!part || !this.clip) return [];
    return roleKeys(this.clip, part.id).map((k) => this.state.cast.get(k)).filter(Boolean);
  }

  /** Parts (scenes) where this player holds a voice. */
  partsOf(id) {
    return this.clip ? this.clip.parts.filter((p) => this.voicesOf(p).includes(id)) : [];
  }

  /** This player's roles: [{ key, part, voice }]. */
  rolesOf(id) {
    const clip = this.clip;
    if (!clip) return [];
    const out = [];
    for (const part of clip.parts) {
      roleKeys(clip, part.id).forEach((key, i) => { if (this.state.cast.get(key) === id) out.push({ key, part, voice: i + 1 }); });
    }
    return out;
  }

  roleByKey(key) {
    return this.rolesOf(this.myId).find((r) => r.key === key) || null;
  }

  /** Name of whoever voices `voice` in `part`. */
  voiceName(part, voice) {
    const id = this.state.cast.get(`${part.id}:${voice}`);
    return id === this.myId ? 'YOU' : this.state.players.get(id)?.name || voiceLabel(this.clip, voice);
  }

  /**
   * May this player be heard live right now? Only outside recording and the
   * premiere: while people record or watch, everyone's taped up.
   */
  canTalk(id) {
    const phase = this.state.phase;
    if (phase === 'record') return false;
    if (phase === 'premiere') return this.clipTime() > this.clip.duration;
    return true;
  }

  /** Who looks like they're talking: people in the booth, or the voices on screen. */
  talkingNow() {
    const s = this.state;
    if (s.phase === 'record') {
      const out = [];
      s.players.forEach((p, id) => { if (p.booth) out.push(id); });
      return out;
    }
    if (s.phase === 'premiere') return this.voicesOf(this.currentPart());
    return [];
  }

  // ---- setup --------------------------------------------------------------
  initThree() {
    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
    renderer.setSize(innerWidth, innerHeight);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.xr.enabled = true;
    renderer.xr.setReferenceSpaceType('local-floor');
    renderer.xr.setFoveation(1); // fewer pixels at the edges of the lenses
    renderer.xr.setFramebufferScaleFactor(1);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    document.body.appendChild(renderer.domElement);
    this.renderer = renderer;
    // headsets get a smaller shadow map
    renderer.xr.addEventListener('sessionstart', () => this.setShadowSize(1024));
    renderer.xr.addEventListener('sessionend', () => this.setShadowSize(2048));

    const vrButton = VRButton.createButton(renderer);
    vrButton.id = 'vr-button';
    document.body.appendChild(vrButton);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.05, 200);
    this.listener = new THREE.AudioListener();
    this.camera.add(this.listener);

    this.studio = buildStudio(this.scene);
    this.screen = new BigScreen({ width: SCREEN.w, height: SCREEN.h, position: new THREE.Vector3(0, SCREEN.y, SCREEN.z + 0.01) });
    this.scene.add(this.screen.group);

    this.controls = new Controls({ renderer, camera: this.camera, scene: this.scene, dom: renderer.domElement });
    this.controls.onReact = (i) => this.react(i);
    this.controls.onToggleMute = () => { this.voiceMuted = !this.voiceMuted; };
    if (localStorage.getItem('dnl-gorilla') === '1') this.setGorilla(true, true);

    this.consoles = CONSOLES.map((c) => {
      const p = new Panel({ width: 2.0, height: 1.125, draw: (ctx, P) => drawConsole(ctx, P, this) });
      p.onClick = (id) => this.handleClick(id);
      // a rounded pedestal with a glowing trim, the screen in a soft bezel
      const stand = new THREE.Group();
      const dark = new THREE.MeshLambertMaterial({ color: '#1c1a24' });
      const base = new THREE.Mesh(new RoundedBoxGeometry(0.9, 0.08, 0.6, 2, 0.03), dark);
      base.position.y = 0.04;
      const pole = new THREE.Mesh(new RoundedBoxGeometry(0.22, 1.0, 0.22, 2, 0.05), dark);
      pole.position.y = 0.55;
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.9, 0.01), new THREE.MeshBasicMaterial({ color: '#ff5d73', toneMapped: false }));
      strip.position.set(0, 0.55, -0.115);
      const back = new THREE.Mesh(new RoundedBoxGeometry(2.16, 1.26, 0.08, 2, 0.04), dark);
      back.position.set(0, 1.55, -0.05);
      back.rotation.x = -0.25;
      const glow = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.02, 0.02), strip.material);
      glow.position.set(0, 0.93, -0.18);
      glow.rotation.x = -0.25;
      p.mesh.position.set(0, 1.55, 0);
      p.mesh.rotation.x = -0.25;
      stand.add(base, pole, strip, back, glow, p.mesh);
      // 🤫 a small hidden button on the back of the tablet: votes for the secret recording
      const secret = new Panel({ width: 0.42, height: 0.24, px: 256, draw: (ctx, P) => drawSecret(ctx, P, this) });
      secret.onClick = () => this.pressSecret();
      secret.mesh.position.set(0, 1.42, -0.068);
      secret.mesh.rotation.set(-0.25, Math.PI, 0); // facing backwards, tilted with the bezel
      stand.add(secret.mesh);
      (this.secretPanels ||= []).push(secret);
      stand.position.set(c.x, 0, c.z);
      stand.rotation.y = c.ry;
      this.scene.add(stand);
      return p;
    });
    // dressing room: the customization screen and a preview of you on the turntable
    const dp = DRESSING.panel;
    this.dressing = new Panel({ width: dp.w, height: dp.h, draw: (ctx, P) => drawDressing(ctx, P, this) });
    this.dressing.onClick = (id) => this.handleClick(id);
    this.dressing.mesh.position.set(dp.x, dp.y, dp.z);
    this.dressing.mesh.rotation.y = dp.ry;
    this.scene.add(this.dressing.mesh);
    this.mannequin = null; // built once we know our own look
    this.controls.setTargets([...this.consoles.map((p) => p.mesh), this.dressing.mesh, ...this.secretPanels.map((p) => p.mesh)]);
    this.consoleDim = makeDimmer({ traverse: (fn) => this.consoles.forEach((p) => p.mesh.parent.traverse(fn)) });

    // the key light (casts the big shadows); in movie mode it becomes the screen's glow
    const key = new THREE.DirectionalLight('#fff1dc', 1.5);
    key.castShadow = this.fx;
    key.shadow.mapSize.set(2048, 2048);
    Object.assign(key.shadow.camera, { left: -17, right: 17, top: 17, bottom: -17, near: 1, far: 70 });
    key.shadow.bias = -0.0004;
    key.shadow.normalBias = 0.03;
    key.shadow.radius = 3;
    key.target.position.copy(KEY_TARGET);
    this.scene.add(key, key.target);
    this.keyLight = key;
    // the projector up at the back, and its beam of light over everyone's heads in movie mode
    const projector = new THREE.Group();
    const projMat = new THREE.MeshLambertMaterial({ color: '#24212c' });
    projector.add(new THREE.Mesh(new RoundedBoxGeometry(0.9, 0.55, 0.7, 2, 0.06), projMat));
    // it sits on a shelf held up by two posts standing on the dressing room's roof
    const shelf = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.05, 0.95), projMat);
    shelf.position.set(0, -0.3, 0.1);
    projector.add(shelf);
    for (const x of [-0.38, 0.38]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.07, 1.85, 0.07), projMat);
      post.position.set(x, -1.2, 0.48);
      projector.add(post);
    }
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.12, 20), new THREE.MeshBasicMaterial({ color: '#fffbe8', toneMapped: false }));
    lens.rotation.x = Math.PI / 2;
    lens.position.set(0, 0, -0.4);
    projector.add(lens);
    const glowTex = (() => {
      const c = document.createElement('canvas'); c.width = c.height = 64;
      const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
      g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.3, 'rgba(255,255,255,0.4)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      x.fillStyle = g; x.fillRect(0, 0, 64, 64);
      return new THREE.CanvasTexture(c);
    })();
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: '#dfe6ff', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    glow.scale.set(1.4, 1.4, 1);
    glow.position.set(0, 0, -0.5);
    projector.add(glow);
    projector.position.copy(PROJECTOR).add(new THREE.Vector3(0, 0, 0.1));
    this.scene.add(projector);
    this.projector = { lens, glow, beam: null, dust: null };
    this.buildProjectorBeam();
    this.screenHome = this.screen.group.position.clone();
    this.myPopcorn = makePopcorn();
    this.myPopcorn.visible = false;
    this.flyers = new Flyers(this.scene); // thrown buckets and dropped popcorn
    this.pop = { eaten: 0, handful: null, thrown: false, grabbing: false, anim: null };
    this.handVel = new Map(); // VR controller -> { prev, v } for throwing
    this.controls.onEmptyClick = () => this.munch();
    this.controls.onSqueeze = (c, down) => this.squeeze(c, down);
    this.controls.onJump = () => this.audio.sfx(this.audio.sound('boing'), 0.25);
    this.controls.onLand = (v) => this.audio.sfx(this.audio.sound('squish'), Math.min(0.5, v * 0.1));
    this.controls.onSeatedMove = () => {
      const now = performance.now();
      if (now - (this.seatToastAt || 0) < 5000) return;
      this.seatToastAt = now;
      this.hud.toast('🍿 You’re in your seat until the show is over!', 3000);
    };
    this.reactions = new Reactions(this.scene);

    // Your own tape status, floating at the bottom of your view.
    this.tapeSign = {
      taped: textSprite('🤐 TAPED: no talking right now', { color: '#ffd23f', height: 0.07 }),
      talk: textSprite('🔴 RECORDING: say your lines!', { color: '#ff7a7a', height: 0.07 }),
      quiet: textSprite('🔇 Voice chat is off while everyone records', { color: '#b9b4d6', height: 0.05 }),
    };
    for (const s of Object.values(this.tapeSign)) {
      s.position.set(0, -0.28, -0.8);
      s.material.depthTest = false;
      s.renderOrder = 10;
      s.visible = false;
      this.camera.add(s);
    }

    // ambient occlusion (desktop): soft darkening in corners, under seats and where things meet
    this.initComposer();

    addEventListener('resize', () => {
      this.camera.aspect = innerWidth / innerHeight;
      this.camera.updateProjectionMatrix();
      renderer.setSize(innerWidth, innerHeight);
      this.composer?.setSize(innerWidth, innerHeight);
    });

    this.timer = new THREE.Timer();
    renderer.setAnimationLoop(() => this.frame());
  }

  async initNetwork() {
    const room = this.room;
    room.onMessage('voteResult', ({ clipId, votes, tie, random }) => {
      const clip = getClip(clipId);
      if (!clip) return;
      if (random) { this.hud.toast(`🎲 Random won! Tonight’s clip: ${clip.title}!`, 5000); return; }
      if (clip.secret) { this.hud.toast('🤫 The SECRET RECORDING won! Nobody saw that coming…', 5000); return; }
      const why = votes === 0 ? 'Nobody voted, so it’s a surprise!' : tie ? `Tied at ${votes}, and the coin flip picked it!` : `${votes} vote${votes > 1 ? 's' : ''}`;
      this.hud.toast(`🗳 The vote is in: ${clip.title}! (${why})`, 5000);
    });
    room.onMessage('popcorn', ({ from, a, n, p, v }) => {
      const av = this.avatars.get(from);
      if (!av || !this.theater) return;
      if (a === 'scoop') setPopcornLeft(av.popcorn, n);
      if (a === 'throw') {
        av.popcornGone = true;
        const b = makePopcorn();
        b.scale.setScalar(1.35);
        setPopcornLeft(b, SCOOPS);
        b.position.fromArray(p);
        this.flyers.add(b, new THREE.Vector3().fromArray(v), { radius: 0.12 });
      }
    });
    room.onMessage('react', ({ from, emoji }) => {
      const pos = new THREE.Vector3();
      if (from === this.myId) {
        const dir = new THREE.Vector3();
        this.camera.getWorldDirection(dir);
        this.controls.headPosition(pos).addScaledVector(dir, 1.2).y -= 0.7;
      } else {
        const a = this.avatars.get(from);
        if (!a) return;
        a.headWorldPosition(pos);
      }
      this.reactions.spawn(emoji, pos);
    });
    room.onLeave(() => this.hud.toast('Disconnected from the room. Reload to rejoin.', 0));
    room.onError((code, msg) => console.warn('room error', code, msg));

    const placeOnce = () => {
      if (!this.me) return false;
      this.goToSeat();
      return true;
    };
    if (!placeOnce()) {
      const cb = () => { if (placeOnce()) room.onStateChange.remove(cb); };
      room.onStateChange(cb);
    }

    const config = await fetchConfig();
    this.voice = new VoiceMesh({
      room,
      micStream: this.audio.mic,
      iceServers: config.iceServers,
      onStream: (id, stream) => {
        const a = this.avatars.get(id);
        if (a) a.attachVoice(stream);
        else (this.pendingStreams ||= new Map()).set(id, stream);
      },
      onClose: (id) => this.avatars.get(id)?.detachVoice(),
    });
    this.lastIds = '';
  }

  /**
   * Desktop post-processing: the scene, then GTAO (ground-truth ambient
   * occlusion, three.js's best screen-space AO), then colour output. Headsets
   * can't run post-processing in WebXR, so in VR the baked soft shadows under
   * things stand in for it.
   */
  initComposer() {
    const r = this.renderer;
    const size = r.getDrawingBufferSize(new THREE.Vector2());
    const target = new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples: 4 });
    const composer = new EffectComposer(r, target);
    composer.setPixelRatio(r.getPixelRatio());
    composer.setSize(innerWidth, innerHeight);
    composer.addPass(new RenderPass(this.scene, this.camera));
    const ao = new GTAOPass(this.scene, this.camera, size.x, size.y);
    ao.blendIntensity = 1.0;
    ao.updateGtaoMaterial({ radius: 0.8, distanceExponent: 1.5, thickness: 1.5, scale: 1.6, samples: 12, distanceFallOff: 1 });
    ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 12 });
    // only solid things make AO: hide light beams, glows, soft shadows, sprites and dust while it looks
    const cache = ao._visibilityCache;
    ao._overrideVisibility = () => {
      this.scene.traverse((o) => {
        if (!o.visible) return;
        const m = o.material;
        if (o.isPoints || o.isLine || o.isSprite || (o.isMesh && m && (m.transparent || m.depthWrite === false))) { o.visible = false; cache.push(o); }
      });
    };
    composer.addPass(ao);
    composer.addPass(new OutputPass());
    this.composer = composer;
  }

  setShadowSize(n) {
    const sh = this.keyLight.shadow;
    sh.mapSize.set(n, n);
    if (sh.map) { sh.map.dispose(); sh.map = null; }
  }

  /** Graphics HIGH (shadows + AO) or LOW (neither: faster on slower headsets). */
  setFx(on) {
    this.fx = on;
    localStorage.setItem('dnl-fx', on ? 'high' : 'low');
    this.keyLight.castShadow = on;
    this.hud.toast(on ? '✨ Graphics: HIGH (shadows and ambient occlusion on)' : '⚡ Graphics: LOW (shadows and ambient occlusion off)', 3000);
  }

  /** The projector's beam: from the lens to the big screen in its movie-mode spot. */
  buildProjectorBeam() {
    const to = [0, THEATER_SCREEN.y, THEATER_SCREEN.z + 0.1];
    const from = PROJECTOR.toArray();
    const hh = (SCREEN.h * THEATER_SCREEN.scale) / 2, hw = (SCREEN.w * THEATER_SCREEN.scale) / 2;
    const beam = volumetricBeam(from, to, 0.11, hh * 1.05, '#dfe6ff', 0, { squash: hw / hh, flicker: 0.06, segments: 32 });
    const dust = dustInBeam(from, to, 0.15, hh, '#e8ecff', 260, { size: 0.03, opacity: 0 });
    beam.visible = dust.visible = false;
    this.scene.add(beam, dust);
    this.projector.beam = beam;
    this.projector.dust = dust;
  }

  goToSeat() {
    const s = SEATS[(this.me?.seat || 0) % SEATS.length];
    if (this.controls.seated) this.controls.sit(s.x, s.z + SEAT_DEPTH, 0, SCREEN.z);
    else this.controls.placeAt(s.x, s.z, 0, SCREEN.z);
  }

  // ---- movie mode (the premiere) --------------------------------------------
  /**
   * When the premiere starts the lights go out with a big clunk, everyone is
   * sat down in their seat (no walking off) holding a bucket of popcorn, and
   * the screen grows and moves closer. When the clip ends, the lights come
   * back on and you can get up again.
   */
  updateTheater(dt, t) {
    const s = this.state;
    const on = s.phase === 'premiere' && !!this.premiere && !!this.clip && this.clipTime() < this.clip.duration + 0.3;
    if (on !== this.theater) {
      this.theater = on;
      this.lightsAt = t;
      this.audio.sfx(this.audio.sound(on ? 'lightsOff' : 'lightsOn'), 0.8);
      this.resetPopcorn();
      if (on) {
        const seat = SEATS[(this.me?.seat || 0) % SEATS.length];
        this.controls.sit(seat.x, seat.z + SEAT_DEPTH, 0, SCREEN.z);
        this.hud.toast(this.renderer.xr.isPresenting ? '🍿 Lights out! Squeeze grip over your bucket to grab popcorn, then bring it to your mouth.' : '🍿 Lights out! Sit back and enjoy the show. (Click or E to eat popcorn)', 6000);
      } else {
        this.controls.stand();
        this.goToSeat(); // step out in front of the seat
      }
    }
    // lights: off drops most of the way at the clunk, then the bulbs fade out;
    // on flickers a couple of times before settling
    const since = t - this.lightsAt;
    let target;
    if (on) target = since < 0.06 ? 1 : DARK;
    else target = since < 0.07 ? 0.55 : since < 0.15 ? 0.2 : since < 0.22 ? 0.8 : since < 0.3 ? 0.45 : 1;
    const rate = on ? (since < 0.12 ? 1 : 1 - Math.exp(-dt * 3.5)) : (since < 0.3 ? 1 : 1 - Math.exp(-dt * 8));
    if (on && since >= 0.06 && since < 0.12) this.dim = Math.min(this.dim, 0.4);
    this.dim += (target - this.dim) * rate;
    this.studio.setDim?.(this.dim);
    this.consoleDim(this.dim);
    // the key light swings round to come from the screen as the room goes dark
    const dark = THREE.MathUtils.clamp((1 - this.dim) / (1 - DARK), 0, 1);
    const glow = new THREE.Vector3(0, THEATER_SCREEN.y, THEATER_SCREEN.z);
    const aim = KEY_TARGET.clone().lerp(new THREE.Vector3(0, 1, 3), dark);
    const src = KEY_FROM.clone().lerp(glow, dark);
    this.keyLight.position.copy(aim).addScaledVector(src.sub(aim).normalize(), 30);
    this.keyLight.target.position.copy(aim);
    this.keyLight.color.set('#fff1dc').lerp(new THREE.Color('#aab6ff'), dark);
    this.keyLight.intensity = THREE.MathUtils.lerp(1.5, 1.15, dark);
    // the projector beam fades in with the dark
    const pb = this.projector.beam, pd = this.projector.dust;
    pb.material.uniforms.opacity.value = 0.42 * dark;
    pd.material.uniforms.opacity.value = 0.9 * dark;
    this.projector.glow.material.opacity = 0.8 * dark;
    pb.visible = pd.visible = dark > 0.02;
    this.projector.lens.material.color.setScalar(0.25 + 0.75 * dark);

    // the screen grows towards the audience
    this.theaterK += ((on ? 1 : 0) - this.theaterK) * (1 - Math.exp(-dt * 2.2));
    const k = this.theaterK * this.theaterK * (3 - 2 * this.theaterK); // smooth
    const g = this.screen.group;
    g.position.set(0, THREE.MathUtils.lerp(this.screenHome.y, THEATER_SCREEN.y, k), THREE.MathUtils.lerp(this.screenHome.z, THEATER_SCREEN.z, k));
    g.scale.setScalar(THREE.MathUtils.lerp(1, THEATER_SCREEN.scale, k));

    // everyone else: sat down with popcorn
    for (const a of this.avatars.values()) { a.seated = on; a.hasPopcorn = on; }
    this.placeMyPopcorn(dt, on);
    this.updatePopcorn(dt);
    this.flyers.tick(dt);
  }

  /** Your own bucket: held low in the corner of your view, or in your right hand in VR. */
  placeMyPopcorn(dt, on) {
    const pc = this.myPopcorn;
    if (this.pop.thrown) return; // it's flying about the room now
    pc.visible = on;
    if (!on) return;
    this.munchT = Math.max(0, this.munchT - dt);
    const bob = Math.sin((this.munchT / 0.35) * Math.PI) * 0.04;
    if (this.renderer.xr.isPresenting) {
      const right = this.bucketHand();
      if (pc.parent !== this.controls.rig) this.controls.rig.add(pc);
      pc.position.copy(right.position);
      pc.position.y -= 0.17 - bob;
      pc.rotation.set(0, 0, 0);
      pc.scale.setScalar(1);
    } else {
      if (pc.parent !== this.camera) this.camera.add(pc);
      pc.position.set(0.36, -0.48 + bob, -0.66);
      pc.rotation.set(0.4, -0.3, 0);
      pc.scale.setScalar(1);
    }
  }

  bucketHand() {
    const cs = this.controls.controllers;
    return cs.find((c) => c.userData.handedness === 'right') || cs[1];
  }

  /** A fresh, full bucket for everyone (the premiere starts or ends). */
  resetPopcorn() {
    this.flyers.clear();
    if (this.pop.handful) this.pop.handful.parent?.remove(this.pop.handful);
    if (this.pop.anim) this.pop.anim.obj.parent?.remove(this.pop.anim.obj);
    this.pop = { eaten: 0, handful: null, thrown: false, grabbing: false, anim: null };
    setPopcornLeft(this.myPopcorn, 0);
    for (const a of this.avatars.values()) { a.popcornGone = false; setPopcornLeft(a.popcorn, 0); }
  }

  /** Took a scoop: the bucket gets emptier (everyone sees it). */
  tookScoop() {
    this.pop.eaten++;
    setPopcornLeft(this.myPopcorn, this.pop.eaten);
    this.room.send('popcorn', { a: 'scoop', n: this.pop.eaten });
  }

  /** Popcorn reached your mouth: crunch! */
  eat() {
    this.munchT = 0.35;
    this.audio.sfx(this.audio.sound('crunch'), 0.5);
    if (this.pop.eaten >= SCOOPS) {
      this.hud.toast(this.renderer.xr.isPresenting ? '🍿 All gone! Squeeze grip with your bucket hand, swing and let go to throw it!' : '🍿 All gone! Click (or E) to throw the bucket!', 5000);
    }
  }

  /** Desktop: click / E grabs a handful and eats it; once empty, throws the bucket. */
  munch() {
    if (!this.theater || this.pop.thrown || this.pop.anim) return;
    if (this.pop.eaten >= SCOOPS) {
      const dir = new THREE.Vector3();
      this.camera.getWorldDirection(dir);
      this.throwBucket(dir.multiplyScalar(6.5).add(new THREE.Vector3(0, 2.4, 0)));
      return;
    }
    this.tookScoop();
    const h = makeHandful();
    this.camera.add(h);
    const from = this.myPopcorn.position.clone().add(new THREE.Vector3(0, 0.2, 0));
    h.position.copy(from);
    this.pop.anim = { obj: h, t: 0, from, to: new THREE.Vector3(0, -0.07, -0.18) };
  }

  /** Throw your bucket with velocity v (world, m/s). */
  throwBucket(v) {
    const pc = this.myPopcorn;
    const p = new THREE.Vector3(), q = new THREE.Quaternion();
    pc.getWorldPosition(p);
    pc.getWorldQuaternion(q);
    this.scene.add(pc);
    pc.position.copy(p);
    pc.quaternion.copy(q);
    this.pop.thrown = true;
    this.flyers.add(pc, v, { radius: 0.1 });
    this.room.send('popcorn', { a: 'throw', p: p.toArray().map((x) => +x.toFixed(3)), v: v.toArray().map((x) => +x.toFixed(3)) });
  }

  /** VR grip: the free hand scoops from the bucket; the bucket hand throws it once it's empty. */
  squeeze(c, down) {
    if (!this.theater || this.pop.thrown) return;
    const bucketHand = this.bucketHand();
    const pos = new THREE.Vector3().setFromMatrixPosition(c.matrixWorld);
    if (c !== bucketHand) {
      if (down && !this.pop.handful && this.pop.eaten < SCOOPS) {
        const top = this.myPopcorn.localToWorld(new THREE.Vector3(0, 0.2, 0));
        if (pos.distanceTo(top) > 0.22) return; // not over the bucket
        this.tookScoop();
        const h = makeHandful();
        h.position.set(0, -0.02, -0.05);
        c.add(h);
        this.pop.handful = h;
      } else if (!down && this.pop.handful) {
        // let go without eating it: the popcorn falls on the floor
        const h = this.pop.handful;
        const p = new THREE.Vector3();
        h.getWorldPosition(p);
        c.remove(h);
        h.position.copy(p);
        this.flyers.add(h, this.handVel.get(c)?.v || new THREE.Vector3(), { life: 2.5, radius: 0.02 });
        this.pop.handful = null;
      }
      return;
    }
    if (down && this.pop.eaten >= SCOOPS) this.pop.grabbing = true;
    else if (!down && this.pop.grabbing) {
      this.pop.grabbing = false;
      const v = (this.handVel.get(c)?.v || new THREE.Vector3()).clone().multiplyScalar(1.3);
      this.throwBucket(v);
    }
  }

  /** Per frame: hand speeds (VR), a handful reaching your mouth, the desktop scoop animation. */
  updatePopcorn(dt) {
    if (this.renderer.xr.isPresenting) {
      for (const c of this.controls.controllers) {
        const p = new THREE.Vector3().setFromMatrixPosition(c.matrixWorld);
        const h = this.handVel.get(c) || { prev: p.clone(), v: new THREE.Vector3() };
        if (dt > 0) h.v.lerp(p.clone().sub(h.prev).divideScalar(dt), 0.5);
        h.prev.copy(p);
        this.handVel.set(c, h);
      }
    }
    if (this.pop.handful) {
      const p = new THREE.Vector3(), head = this.controls.headPosition();
      this.pop.handful.getWorldPosition(p);
      if (p.distanceTo(head.add(new THREE.Vector3(0, -0.08, 0))) < 0.2) {
        this.pop.handful.parent.remove(this.pop.handful);
        this.pop.handful = null;
        this.eat();
      }
    }
    const an = this.pop.anim;
    if (an) {
      an.t += dt / 0.45;
      const k = Math.min(1, an.t);
      an.obj.position.lerpVectors(an.from, an.to, k * k * (3 - 2 * k));
      an.obj.position.y += Math.sin(k * Math.PI) * 0.08;
      if (k >= 1) {
        an.obj.parent?.remove(an.obj);
        this.pop.anim = null;
        this.eat();
      }
    }
  }

  // ---- per-frame ----------------------------------------------------------
  frame() {
    this.timer.update();
    const dt = Math.min(0.1, this.timer.getDelta());
    const t = this.timer.getElapsed();
    if (!this.state?.players) { this.renderer.render(this.scene, this.camera); return; }

    this.handlePhase();
    this.controls.update(dt);
    this.syncAvatars(dt);
    this.updateBooth();
    this.updatePremiere();
    this.updateScreen();
    this.updateTheater(dt, t);
    volTime.value = t;
    this.studio.tick(t);
    this.reactions.tick(dt);
    this.sendPose(t);

    const key = this.computeUiKey();
    if (key !== this.uiKey) { this.uiKey = key; this.consoles.forEach((p) => { p.dirty = true; }); this.dressing.dirty = true; }
    this.consoles.forEach((p) => p.update());
    this.secretPanels.forEach((p) => { if (key !== p.key) { p.key = key; p.dirty = true; } p.update(); });
    this.dressing.update();
    this.updateMannequin(dt, t);
    this.updateMap();

    this.hud.update(this);
    if (this.fx && this.composer && !this.renderer.xr.isPresenting) this.composer.render(dt);
    else this.renderer.render(this.scene, this.camera);
  }

  /** Pose updates only when you actually moved (plus a slow heartbeat). */
  sendPose(t) {
    if (t - this.lastPoseAt < 1 / SEND_HZ) return;
    const head = this.controls.headPosition();
    const hands = this.controls.handPositions();
    const pose = [head.x, head.y, head.z, this.controls.headYaw(), this.controls.headPitch()];
    if (hands) pose.push(hands.l.x, hands.l.y, hands.l.z, hands.r.x, hands.r.y, hands.r.z);
    const moved = !this.lastPose || pose.length !== this.lastPose.length || pose.some((v, i) => Math.abs(v - this.lastPose[i]) > 0.005);
    if (!moved && t - this.lastPoseAt < 1) return;
    this.lastPose = pose;
    this.lastPoseAt = t;
    const msg = { x: pose[0], y: pose[1], z: pose[2], yaw: pose[3], pitch: pose[4], vr: this.renderer.xr.isPresenting, hands: !!hands };
    if (hands) Object.assign(msg, { lx: pose[5], ly: pose[6], lz: pose[7], rx: pose[8], ry: pose[9], rz: pose[10] });
    this.room.send('move', msg);
  }


  computeUiKey() {
    const s = this.state;
    let k = `${s.phase}|${s.hostId}|${s.clipId}|${s.recordings.size}|${this.voiceMuted}|${this.controls.gorilla}|${s.mapId}|${s.maxPlayers}|${this.booth.role}|${this.booth.mode}|${this.booth.error}|${this.booth.take?.score}|${this.clipSound}|${this.fx}`;
    s.players.forEach((p, id) => { k += `|${id}:${p.name}:${p.submitted}:${p.vr}:${p.booth}:${p.vote}:${p.color}:${p.look}:${p.eyes}:${p.body}:${p.extra}:${p.skin}:${p.back}`; });
    s.cast.forEach((id, role) => { k += `|${role}=${id}`; });
    s.recordings.forEach((r, role) => { k += `|${role}:${r.score}`; });
    if (this.local) k += `|${Math.ceil(this.localTime() - this.local.part.start)}`;
    if (this.premiere) k += `|${this.currentPart()?.id}|${Math.ceil(this.clipTime())}`;
    return k;
  }

  /**
   * The round's Biggest Loser: from the results on, whoever in the cast has the
   * lowest average score (a role they never kept a take for counts as 0).
   * Needs at least two people in the cast.
   */
  loserId() { return this.roundEnds()[1]; }
  /** The round's winner (highest average score): they get a gold medal. */
  winnerId() { return this.roundEnds()[0]; }
  /** [winner, loser] of the round, or nulls (needs two people in the cast, and a clear winner). */
  roundEnds() {
    const s = this.state;
    if (!['results', 'premiere', 'wrap'].includes(s.phase)) return [null, null];
    const totals = new Map();
    s.cast.forEach((id, role) => {
      if (!s.players.has(id)) return;
      const t = totals.get(id) || [0, 0];
      t[0] += s.recordings.get(role)?.score || 0;
      t[1]++;
      totals.set(id, t);
    });
    if (totals.size < 2) return [null, null];
    let worst = null, low = Infinity, best = null, high = -Infinity;
    for (const [id, [sum, n]] of totals) {
      if (sum / n < low) { low = sum / n; worst = id; }
      if (sum / n > high) { high = sum / n; best = id; }
    }
    return [high > low ? best : null, worst];
  }

  syncAvatars(dt) {
    const loser = this.loserId();
    if (loser !== this.lastLoser) {
      this.lastLoser = loser;
      if (loser) {
        const name = this.state.players.get(loser)?.name || 'Someone';
        this.hud.toast(loser === this.myId ? '👕 You’re tonight’s BIGGEST LOSER! Enjoy the shirt (check the dressing-room mirror).' : `👕 ${name} is tonight’s BIGGEST LOSER! Nice shirt!`, 6000);
      }
    }
    this.mannequin?.setLoser(loser === this.myId);
    const winner = this.winnerId();
    if (winner !== this.lastWinner) {
      this.lastWinner = winner;
      if (winner) {
        const name = this.state.players.get(winner)?.name || 'Someone';
        this.hud.toast(winner === this.myId ? '🥇 You WON tonight! Here’s your gold medal (check the dressing-room mirror).' : `🥇 ${name} WINS tonight and gets the gold medal!`, 6000);
        this.audio.sfx(this.audio.sound('fanfare'), 0.35);
      }
    }
    this.mannequin?.setWinner(winner === this.myId);
    const ids = [];
    const talking = this.talkingNow();
    const timed = this.state.phase === 'record' || this.state.phase === 'premiere';
    this.state.players.forEach((p, id) => {
      ids.push(id);
      if (id === this.myId) return;
      let a = this.avatars.get(id);
      if (!a) {
        a = new Avatar(id, p, this.listener);
        this.avatars.set(id, a);
        this.scene.add(a.group);
        const pending = this.pendingStreams?.get(id);
        if (pending) { a.attachVoice(pending); this.pendingStreams.delete(id); }
      }
      a.update(p, [p.booth ? '🔴' : id === this.state.hostId ? '👑' : '', id === winner ? '🥇' : ''].join(''));
      if (a.loser !== (id === loser)) a.setLoser(id === loser);
      if (a.winner !== (id === winner)) a.setWinner(id === winner);
      // Muted in game whenever talking isn't allowed, whatever their client does.
      const talk = this.canTalk(id);
      a.setVoiceVolume(talk ? 1 : 0);
      a.fakeTalk = talking.includes(id);
      a.setTaped(timed && !talk && !talking.includes(id));
      a.tick(dt);
    });
    for (const [id, a] of this.avatars) {
      if (!ids.includes(id)) { a.dispose(this.scene); this.avatars.delete(id); }
    }
    const idKey = ids.sort().join(',');
    if (idKey !== this.lastIds && this.voice) {
      this.lastIds = idKey;
      this.voice.sync(ids);
    }
    const iCanTalk = this.canTalk(this.myId);
    this.voice?.setMuted(this.voiceMuted || !iCanTalk);
    const recording = this.local?.mode === 'record';
    this.tapeSign.talk.visible = recording;
    const booth = this.state.phase === 'record';
    this.tapeSign.quiet.visible = booth && !recording && !this.local;
    this.tapeSign.taped.visible = timed && !booth && !iCanTalk && !(this.state.phase === 'premiere' && this.clipTime() < 0);
  }

  handlePhase() {
    const s = this.state;
    if (s.phase !== this.lastPhase) {
      const prev = this.lastPhase;
      this.lastPhase = s.phase;
      if (prev !== null) this.onPhaseChange(s.phase);
    }
    if (this.clip) {
      this.screen.load(this.clip);
      if (this.clip.volume && this.volumeFor !== this.clip.id) {
        this.volumeFor = this.clip.id;
        fetch(this.clip.volume).then((r) => r.json()).then((v) => { this.volume = v; }).catch(() => {});
      }
      this.musicFor(this.clip); // start loading the background music early

    }
    const key = s.phase === 'premiere' && s.premiereStart ? `${s.round}:${s.premiereStart}` : null;
    if (key !== (this.premiere?.key || null)) {
      this.audio.stopAll();
      this.premiere = null;
      if (key) this.startPremiere(key, s.premiereStart);
    }
  }

  onPhaseChange(phase) {
    const n = this.rolesOf(this.myId).length;
    const msgs = {
      casting: 'Casting time: every scene needs 2 voices. Claim yours at a console!',
      record: n ? `Recording time! You have ${n} role${n > 1 ? 's' : ''}. Pick one at a console and press PLAY.` : 'The cast is recording. Hang tight!',
      results: 'Results are in! 🏆',
      premiere: 'Premiere starting: here’s your dub!',
      wrap: 'That’s a wrap! 👏',
      lobby: 'Back in the green room.',
    };
    if (msgs[phase]) this.hud.toast(msgs[phase], 4500);
    if (phase !== 'record') {
      this.stopLocal();
      this.booth = { role: null, mode: 'idle', take: null, error: '' };
    }
    if (phase === 'record' || phase === 'premiere') this.goToSeat();
  }

  // ---- recording booth ------------------------------------------------------
  /** The role shown in the booth: the selected one, else the first without a kept take. */
  boothRole() {
    const mine = this.rolesOf(this.myId);
    return mine.find((r) => r.key === this.booth.role) || mine.find((r) => !this.state.recordings.has(r.key)) || mine[0] || null;
  }

  selectRole(key) {
    if (['countdown', 'recording', 'uploading', 'scoring'].includes(this.booth.mode)) return;
    this.stopLocal();
    this.booth = { role: key, mode: 'idle', take: null, error: '' };
  }

  /** Start local playback of a scene. mode: preview (original sound), record (guide sound + mic), playback (your take). */
  async startLocal(mode) {
    const role = this.boothRole();
    if (!role || this.state.phase !== 'record') return;
    this.stopLocal();
    await this.audio.resume();
    const music = await this.musicFor(this.clip);
    const lead = mode === 'record' ? 3.2 : 0.4;
    const clipStart = this.audio.ctx.currentTime + lead;
    this.booth.role = role.key;
    if (mode === 'record') {
      preloadVad();
      try {
        this.capture = await this.audio.startCapture();
      } catch (e) {
        this.booth.error = 'No microphone: allow the mic and reload to record.';
        return;
      }
      this.room.send('booth', { role: role.key });
    }
    if (mode === 'playback' && this.booth.take) {
      this.audio.schedule(this.booth.take.buffer, clipStart + (this.booth.take.offset - role.part.start), 1.3);
    }
    // Both start silent: updateBooth fades the original and the music in and out.
    this.screen.setSound(true, 0);
    const musicSrc = music ? this.audio.schedule(music, clipStart - role.part.start, 0) : null;
    this.local = { clipStart, part: role.part, role, mode, base: mode === 'record' ? GUIDE_VOLUME : 1, music: musicSrc?.gainNode || null };
    this.booth.mode = mode === 'record' ? 'countdown' : mode === 'preview' ? 'playing' : 'playback';
    this.booth.error = '';
  }

  stopLocal() {
    if (this.capture) { this.capture.stop(); this.capture = null; this.room.send('booth', { role: '' }); }
    this.audio.stopAll();
    this.local = null;
    this.screen.setSound(false);
  }

  updateBooth() {
    if (!this.local) return;
    const t = this.localTime();
    const { part, mode } = this.local;
    if (this.booth.mode === 'countdown' && t >= part.start) this.booth.mode = 'recording';
    // With the clip sound switched off you only hear yourself.
    const talking = voicesAt(part, t);
    const mine = isMyLine(part, this.local.role.voice, t);
    const on = this.clipSound ? 1 : 0;
    if (mode !== 'playback') {
      // Your own lines: the original plays as your guide.
      // The other person's lines: their voice is cut and only the background music plays.
      // Nobody talking: the original plays (full volume when just watching).
      const { base } = this.local;
      const other = !mine && talking.size > 0;
      this.mix(other ? 0 : base * on, other ? base * on : 0, this.local.music);
    } else {
      // Playing your take back over the clip, like the premiere: the background
      // music under your lines, the original everywhere else.
      this.mix(mine ? 0 : on, mine ? on : 0, this.local.music);
    }
    if (t > part.end + 0.4) {
      if (mode === 'record') this.finishTake();
      else { this.stopLocal(); this.booth.mode = this.booth.take ? 'review' : 'idle'; }
    }
  }

  async finishTake() {
    const { clipStart, role } = this.local;
    const res = this.capture.stop();
    this.capture = null;
    this.room.send('booth', { role: '' });
    this.local = null;
    this.screen.setSound(false);
    if (res.startTime === null || !res.chunks.length) {
      this.booth = { ...this.booth, mode: 'idle', error: 'No audio was captured. Check your microphone.' };
      return;
    }
    // clip time of capture sample 0, as the performer heard / saw it
    const zeroAt = role.part.start + (res.startTime - clipStart - this.audio.outputLatency);
    // keep only your own lines (with a little air around them): the rest of
    // the scene is silent in your take, so nothing leaks over your partner
    const mine = myLines(role.part, role.voice);
    const flat = new Float32Array(res.chunks.reduce((n, c) => n + c.length, 0));
    let o = 0;
    for (const c of res.chunks) { flat.set(c, o); o += c.length; }
    // the open-source voice detector listens for where you actually talked
    this.booth = { ...this.booth, mode: 'scoring' };
    const speech = await detectSpeech(flat, res.sampleRate, zeroAt, role.part.start - 0.5, role.part.end + 0.5);
    if (this.state.phase !== 'record') return;
    const { blob, offset } = gateAndEncode(res.chunks, res.sampleRate, zeroAt, mine, { speech, speechAt });
    const env = takeEnvelope(flat, res.sampleRate, zeroAt, role.part.start, role.part.end, myLines(role.part, role.voice, 0.25), speech);
    const score = scoreTake(env, role.part, role.voice, this.volume);
    this.lastSpeech = speech; // (for tests: did the detector run?)
    const buffer = await this.audio.decode(await blob.arrayBuffer());
    this.booth = { role: role.key, mode: 'review', error: '', take: { blob, offset, env, score, buffer } };
  }

  async keepTake() {
    const role = this.boothRole();
    const take = this.booth.take;
    if (!role || !take) return;
    this.stopLocal();
    this.booth.mode = 'uploading';
    const q = new URLSearchParams({ session: this.myId, role: role.key, offset: take.offset.toFixed(4), score: take.score.toFixed(2), env: encodeEnv(take.env) });
    try {
      const r = await fetch(`${serverUrl()}/api/recordings/${this.state.code}?${q}`, { method: 'POST', body: take.blob, headers: { 'Content-Type': 'audio/wav' } });
      if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || r.statusText);
      // move on to the next role that still needs a take
      const next = this.rolesOf(this.myId).find((x) => x.key !== role.key && !this.state.recordings.has(x.key));
      this.booth = { role: next ? next.key : role.key, mode: 'idle', take: null, error: '' };
      this.hud.toast(`Kept! ${take.score.toFixed(2)}%: ${verdict(take.score)}`, 3500);
    } catch (e) {
      this.booth = { ...this.booth, mode: 'review', error: `Upload failed: ${e.message}` };
    }
  }

  // ---- premiere -----------------------------------------------------------
  async startPremiere(key, startMs) {
    this.stopLocal();
    await this.audio.resume();
    const clipStart = this.audio.ctx.currentTime + (startMs - this.clock.now()) / 1000;
    this.premiere = { key, clipStart, music: null };
    this.goToSeat();
    this.screen.setSound(true, 0);
    this.musicFor(this.clip).then((buf) => {
      if (buf && this.premiere?.key === key) this.premiere.music = this.audio.schedule(buf, clipStart, 0)?.gainNode || null;
    });
    const recs = [];
    this.state.recordings.forEach((r) => recs.push({ url: r.url, offset: r.offset }));
    await Promise.all(recs.map(async (r) => {
      try {
        const res = await fetch(serverUrl() + r.url);
        const buf = await this.audio.decode(await res.arrayBuffer());
        if (this.premiere?.key === key) this.audio.schedule(buf, clipStart + r.offset, 1.4);
      } catch (e) {
        console.warn('Could not load a recording', e);
      }
    }));
  }

  /**
   * Premiere sound: when nobody is talking the original plays at full volume.
   * During a line, the original's voices are swapped for the background music
   * so the cast's takes play over it, unless nobody recorded that line, in
   * which case the original keeps playing.
   */
  updatePremiere() {
    if (!this.premiere || !this.clip) return;
    const ct = this.clipTime();
    if (ct < 0 || ct > this.clip.duration) { this.mix(0, 0, this.premiere.music); return; }
    const part = partAt(this.clip, ct);
    const talking = voicesAt(part, ct);
    const dubbed = talking.size > 0 && [...talking].every((v) => this.state.recordings.has(`${part.id}:${v}`));
    this.mix(dubbed ? 0 : 1, dubbed ? 1 : 0, this.premiere.music);
  }

  /** Fade the original's sound toward `orig` and the background music toward `music` (0..1). */
  mix(orig, music, musicGain) {
    const v = this.screen.video;
    v.volume = orig > v.volume ? Math.min(orig, v.volume + FADE) : Math.max(orig, v.volume - FADE);
    if (musicGain && musicGain.target !== music) {
      musicGain.target = music;
      musicGain.gain.setTargetAtTime(music, this.audio.ctx.currentTime, 0.04);
    }
  }

  /** The clip's background music (voices removed), decoded once and cached. */
  musicFor(clip) {
    if (!clip?.bg) return Promise.resolve(null);
    this.music ||= new Map();
    if (!this.music.has(clip.id)) {
      this.music.set(clip.id, fetch(clip.bg)
        .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(r.statusText))))
        .then((b) => this.audio.decode(b))
        .catch((e) => { console.warn('No background music for', clip.id, e); return null; }));
    }
    return this.music.get(clip.id);
  }

  // ---- character customization ----------------------------------------------
  /** My current look (from the server's copy of me). */
  myLook() {
    const p = this.me;
    return p ? { color: p.color, look: p.look, eyes: p.eyes, body: p.body, extra: p.extra, skin: p.skin, back: p.back } : null;
  }

  /** A dressing-room button: 'color:#hex', 'look:3', 'eyes:1', 'body:2', 'extra:4', 'skin:2', 'back:5' or 'random'. */
  customize(arg) {
    // build on the look we last asked for, not the server's copy, so quick
    // clicks don't undo each other while the server catches up
    const cur = this.pendingLook || this.myLook();
    if (!cur) return;
    let next;
    if (arg === 'random') next = randomLook();
    else {
      const i = arg.indexOf(':');
      const field = arg.slice(0, i), value = arg.slice(i + 1);
      next = { ...cur, [field]: field === 'color' ? value : Number(value) };
    }
    next = cleanLook(next);
    if (!next.color) next.color = cur.color;
    localStorage.setItem('dnl-look', JSON.stringify(next));
    this.pendingLook = next;
    this.room.send('customize', next);
  }

  /** Send the look saved from last time, once, after joining. */
  restoreLook() {
    if (this.lookRestored || !this.me) return;
    this.lookRestored = true;
    try {
      const saved = JSON.parse(localStorage.getItem('dnl-look') || 'null');
      if (saved) this.room.send('customize', cleanLook(saved));
    } catch { /* ignore a broken save */ }
  }

  /** The preview of you, spinning on the dressing-room turntable. */
  updateMannequin(dt, t) {
    this.restoreLook();
    const server = this.myLook();
    if (!server) return;
    const p = this.pendingLook;
    if (p && ['color', 'look', 'eyes', 'body', 'extra', 'skin', 'back'].every((k) => p[k] === server[k])) this.pendingLook = null;
    const look = this.pendingLook || server; // show your change straight away
    const m = DRESSING.mannequin;
    const fake = { ...look, name: 'You', gorilla: false, hands: false, x: m.x, y: 1.62, z: m.z, yaw: t * 0.6, pitch: 0 };
    if (!this.mannequin) {
      this.mannequin = new Avatar('preview', fake, this.listener);
      this.scene.add(this.mannequin.group);
    }
    this.mannequin.update(fake, '');
    this.mannequin.fakeTalk = t % 5 < 1.4; // says something now and then, so you see the mouth
    this.mannequin.tick(dt);
    if (this.studio.turntable) this.studio.turntable.rotation.y = t * 0.6;
  }

  // ---- maps ----------------------------------------------------------------------
  /** Rebuild the world when the host picks another map. */
  updateMap() {
    const id = this.state.mapId || DEFAULT_MAP;
    if (id === this.studio.mapId) return;
    this.studio.dispose();
    this.studio = buildStudio(this.scene, id);
    const map = MAPS.find((m) => m.id === id);
    if (map) this.hud.toast(`${map.emoji} Map: ${map.name}`, 3500);
  }

  /** Gorilla Tag movement on/off (remembered for next time). */
  setGorilla(on, quiet = false) {
    this.controls.setGorilla(on);
    localStorage.setItem('dnl-gorilla', on ? '1' : '0');
    this.room.send('gorilla', { on });
    if (quiet) return;
    const vr = this.renderer.xr.isPresenting;
    this.hud.toast(on
      ? (vr ? '🦍 Gorilla Tag movement ON: push the floor and walls with your hands to move!' : '🦍 Gorilla Tag movement ON: it works in VR (push off surfaces with your hands). On desktop, WASD still moves you.')
      : 'Gorilla Tag movement OFF: back to stick movement.', 5000);
  }

  // ---- clicks from consoles -----------------------------------------------
  handleClick(id) {
    this.audio.resume();
    const i = id.indexOf(':');
    const cmd = i < 0 ? id : id.slice(0, i);
    const arg = i < 0 ? '' : id.slice(i + 1); // role keys contain ':' too
    switch (cmd) {
      case 'mute': this.voiceMuted = !this.voiceMuted; return;
      case 'gorilla': return this.setGorilla(!this.controls.gorilla);
      case 'fx': return this.setFx(!this.fx);
      case 'cust': return this.customize(arg);
      case 'map': return this.room.send('chooseMap', { mapId: arg });
      case 'size': return this.room.send('setSize', { size: this.state.maxPlayers + (arg === '+' ? 1 : -1) });
      case 'vote': return this.room.send('vote', { clipId: arg });
      case 'lockVote': return this.room.send('lockVote');
      case 'claim': return this.room.send('claim', { role: arg });
      case 'startShow': return this.room.send('startShow');
      case 'role': return this.selectRole(arg);
      case 'play': return this.startLocal('preview');
      case 'record': return this.startLocal('record');
      case 'playback': return this.startLocal('playback');
      case 'stop': this.stopLocal(); this.booth.mode = this.booth.take ? 'review' : 'idle'; return;
      case 'keep': return this.keepTake();
      case 'forceResults': return this.room.send('forceResults');
      case 'watchAll': return this.room.send('watchAll');
      case 'watchAgain': return this.room.send('watchAgain');
      case 'newRound': return this.room.send('newRound');
      case 'react': return this.react(Number(arg));
      case 'clipSound':
        this.clipSound = !this.clipSound;
        localStorage.setItem('dnl-clipsound', this.clipSound ? '1' : '0');
        this.hud.toast(this.clipSound ? '🔊 Clip sound on' : '🔇 Clip sound off: you only hear yourself', 2500);
        return;
    }
  }

  /** The hidden button: vote for the secret recording (press again to take it back). */
  pressSecret() {
    const clip = this.secretClip;
    if (!clip) return;
    if (this.state.phase !== 'lobby') { this.hud.toast('🤫 Psst… come back to this button when everyone’s voting.', 3500); return; }
    const had = this.me?.vote === clip.id;
    this.room.send('vote', { clipId: clip.id });
    this.hud.toast(had ? '🤫 Secret vote taken back.' : '🤫 You found the SECRET RECORDING! Your vote is on it.', 4500);
  }

  react(i) {
    if (REACTIONS[i]) this.room.send('react', { emoji: REACTIONS[i] });
  }

  // ---- big screen -----------------------------------------------------------
  updateScreen() {
    const s = this.state, clip = this.clip, sc = this.screen;
    const pname = (id) => (id === this.myId ? 'YOU' : s.players.get(id)?.name || '—');
    const color = (id) => s.players.get(id)?.color || '#999';

    if (s.phase === 'record' && clip) {
      const role = this.boothRole();
      sc.layout(true);
      sc.showVideo(true);
      if (!role) { // audience while others record
        sc.hold(clip.parts[0].start + 1);
        sc.draw(`RA|${s.recordings.size}`, (ctx) => sidePanels(ctx, sc.videoFrac, [['RECORDING', '#ff2a45', 34], ['The cast is in the booth', '#fff', 26]], [[`Takes kept: ${s.recordings.size}/${s.cast.size}`, '#ffd23f', 30]]));
        sc.drawStrip('RA', (ctx, W, H) => drawCaptionStrip(ctx, W, H, { role: 'You’re in the audience this round', status: '🤐 taped while others record' }));
        return;
      }
      const t = this.localTime();
      if (this.local) sc.follow(t, role.part.start, role.part.end); else sc.hold(role.part.start);
      const len = `${Math.round(role.part.end - role.part.start)}s clip`;
      const take = this.booth.take || (s.recordings.get(role.key) && { score: s.recordings.get(role.key).score, env: decodeEnv(s.recordings.get(role.key).env) });
      const mode = this.booth.mode;
      const status = {
        idle: ['Press PLAY to watch', '#aaa'], playing: ['▶ Watch + listen', '#4dd2ff'], countdown: ['Get ready…', '#ffd23f'],
        recording: ['🔴 RECORDING', '#ff4f6a'], review: [`${take?.score?.toFixed(2)}%`, '#ff4fd8'], playback: ['▶ Your take', '#ff4fd8'], uploading: ['Saving…', '#aaa'], scoring: ['👂 Listening to your take…', '#4dd2ff'],
      }[mode] || ['', '#aaa'];
      const kept = s.recordings.get(role.key);
      const left = [['YOUR ROLE', '#aaa', 24], [voiceLabel(this.clip, role.voice), '#ffd23f', 40], [role.part.name, '#fff', 28], [len, '#aaa', 24]];
      let right;
      if (mode === 'countdown') right = [['RECORDING IN', '#fff', 28], [String(Math.max(1, Math.ceil(role.part.start - t))), '#ff2a45', 110]];
      else if (mode === 'review' && take) right = [['YOUR RATING', '#aaa', 24], [`${take.score.toFixed(2)}%`, '#ff4fd8', 54], [verdict(take.score), '#fff', 28]];
      else if (kept && mode === 'idle') right = [['KEPT ✓', '#7ee081', 30], [`${kept.score.toFixed(2)}%`, '#ff4fd8', 44], ['Press RECORD to redo', '#aaa', 22]];
      else right = [['YOU SAY', '#aaa', 24], ...role.part.lines.filter((l) => l.v === role.voice).slice(0, 3).map((l) => [`“${l.text}”`, '#fff', 22])];
      sc.draw(`R|${role.key}|${mode}|${right.map((r) => r[0]).join('/')}`, (ctx) => sidePanels(ctx, sc.videoFrac, left, right, mode === 'recording' || mode === 'countdown' ? '#ff2a45' : '#4dd2ff'));
      const tq = t == null ? 'idle' : Math.round(t * 20);
      sc.drawStrip(`R|${role.key}|${mode}|${tq}|${!!this.volume}|${take?.score}`, (ctx, W, H) => drawCaptionStrip(ctx, W, H, {
        role: `YOUR ROLE: ${voiceLabel(this.clip, role.voice)} · ${role.part.name}`,
        status: mode === 'idle' ? len : status[0], statusColor: status[1],
        part: role.part, t: this.local ? t : null, myVoice: role.voice,
        names: { 1: this.voiceName(role.part, 1), 2: this.voiceName(role.part, 2) },
        volume: this.volume, env: (mode === 'review' || mode === 'playback' || (kept && mode === 'idle')) ? take?.env : null,
      }));
      return;
    }

    if (s.phase === 'premiere' && clip && this.premiere) {
      const ct = this.clipTime();
      sc.layout(true);
      sc.showVideo(true);
      sc.follow(ct, 0, clip.duration); // its sound is mixed in updatePremiere
      const cur = partAt(clip, ct);
      const next = clip.parts.find((p) => p.start > Math.max(0, ct));
      const names = (part) => (part ? [1, 2].map((v) => [`🎤 ${this.voiceName(part, v)}`, color(s.cast.get(`${part.id}:${v}`)), 30]) : []);
      sc.draw(`P|${cur?.id}|${next?.id}|${ct < 0 ? Math.ceil(-ct) : ''}|${ct > clip.duration}`, (ctx) => {
        let left, right;
        if (ct < 0) {
          left = [['🎬 PREMIERE', '#ff2a45', 34], ['STARTS IN', '#fff', 30], [String(Math.ceil(-ct)), '#ffd23f', 110]];
          right = [['FIRST UP', '#aaa', 26], [clip.parts[0].name, '#fff', 30], ...names(clip.parts[0])];
        } else if (ct > clip.duration) {
          left = [['🎬 PREMIERE', '#ff2a45', 34], ['THAT’S A WRAP!', '#ffd23f', 40]];
          right = [['Thanks for watching', '#fff', 28]];
        } else {
          left = [['🎬 PREMIERE', '#ff2a45', 34], ['NOW', '#aaa', 26], [cur?.name || '', '#fff', 30], ...names(cur)];
          right = next ? [['UP NEXT', '#aaa', 26], [next.name, '#fff', 30], ...names(next)] : [['LAST ONE!', '#ffd23f', 34]];
        }
        sidePanels(ctx, sc.videoFrac, left, right);
      });
      const tq = Math.round(ct * 20);
      sc.drawStrip(`P|${cur?.id}|${tq}`, (ctx, W, H) => drawCaptionStrip(ctx, W, H, {
        role: cur ? cur.name : '', status: cur ? `${this.voiceName(cur, 1)} + ${this.voiceName(cur, 2)}` : '',
        part: cur, t: cur ? ct : null, myVoice: cur ? roleKeys(clip, cur.id).findIndex((k) => s.cast.get(k) === this.myId) + 1 : 0,
        names: cur ? { 1: this.voiceName(cur, 1), 2: this.voiceName(cur, 2) } : {},
      }));
      return;
    }

    if (s.phase === 'casting' && clip) {
      sc.layout(false);
      sc.showVideo(true);
      sc.setSound(false);
      sc.loop();
      let castKey = '';
      s.cast.forEach((id, role) => { castKey += `${role}=${id}:${s.players.get(id)?.name};`; });
      sc.draw(`C|${castKey}`, (ctx) => {
        const right = clip.parts.map((p) => {
          const ids = roleKeys(clip, p.id).map((k) => s.cast.get(k));
          const filled = ids.filter(Boolean).length;
          return [`${p.name}: ${ids.map((id) => (id ? pname(id) : 'open')).join(' + ')}`, filled === ids.length ? '#7ee081' : filled ? '#ffd23f' : '#888', 18];
        });
        sidePanels(ctx, sc.videoFrac, [['NOW CASTING', '#ff2a45', 34], [clip.title, '#fff', 30], ['Every scene is 2 people talking. Claim a voice at a console.', '#aaa', 22]], right);
      });
      return;
    }

    sc.stop();
    sc.showVideo(false);
    sc.layout(false);
    if (s.phase === 'results' && clip) {
      let k = 'RES';
      s.recordings.forEach((r, role) => { k += `|${role}:${r.score}`; });
      sc.draw(k + !!this.volume, (ctx) => this.drawResults(ctx));
    } else if (s.phase === 'wrap' && clip) {
      let k = 'W';
      s.recordings.forEach((r, role) => { k += `|${role}:${r.score}`; });
      sc.draw(k, (ctx) => titleCard(ctx, [['STARRING', '#fff', 32], ...this.leaderboard().map((row, i) => [`${i === 0 ? '🏆 ' : ''}${row.name}: ${row.avg.toFixed(2)}%`, row.color, 28])]));
    } else {
      const waiting = s.maxPlayers - s.players.size;
      const tally = this.voteTally();
      const top = Math.max(0, ...tally.values());
      const cards = this.clips.map((clip) => {
        const voters = [];
        s.players.forEach((p) => { if (p.vote === clip.id) voters.push(p.color); });
        return { title: clip.title, poster: this.poster(clip), votes: voters.length, voters, leading: voters.length > 0 && voters.length === top, info: `${clip.parts.length} scenes · ${Math.round(clip.duration)}s` };
      });
      const rv = [];
      s.players.forEach((p) => { if (p.vote === 'random') rv.push(p.color); });
      cards.push({ title: '🎲 Random', dice: true, votes: rv.length, voters: rv, leading: rv.length > 0 && rv.length === top, info: 'a surprise clip' });
      // the secret clip only shows up once someone has found its button
      const sv = [];
      if (this.secretClip) s.players.forEach((p) => { if (p.vote === this.secretClip.id) sv.push(p.color); });
      if (sv.length) cards.push({ title: '🤫 Secret!', secret: true, votes: sv.length, voters: sv, leading: sv.length === top, info: 'someone found it…' });
      const voted = [...s.players.values()].filter((p) => p.vote).length;
      const footer = `Room ${s.code} · ${s.players.size}/${s.maxPlayers} joined${waiting > 0 ? ` · waiting for ${waiting} more` : ''} · ${voted} voted`;
      sc.draw(`V|${footer}|${cards.map((c) => c.voters.join(',')).join('/')}|${this.postersLoaded}`, (ctx) => voteBoard(ctx, cards, footer));
    }
  }

  /** Votes per clip id in the lobby. */
  voteTally() {
    const tally = new Map([...this.clips.map((c) => c.id), 'random', ...(this.secretClip ? [this.secretClip.id] : [])].map((id) => [id, 0]));
    this.state.players.forEach((p) => { if (tally.has(p.vote)) tally.set(p.vote, tally.get(p.vote) + 1); });
    return tally;
  }

  /** A clip's poster image (loads once; the vote board redraws when it arrives). */
  poster(clip) {
    this.posters ??= new Map();
    this.postersLoaded ??= 0;
    if (!this.posters.has(clip.id)) {
      const img = new Image();
      img.onload = () => { this.postersLoaded++; };
      img.src = clip.poster;
      this.posters.set(clip.id, img);
    }
    const img = this.posters.get(clip.id);
    return img.complete && img.naturalWidth ? img : null;
  }

  /** Average score per player, best first. */
  leaderboard() {
    const by = new Map();
    this.state.recordings.forEach((r) => {
      const row = by.get(r.sessionId) || { name: r.playerName, color: this.state.players.get(r.sessionId)?.color || '#999', total: 0, n: 0 };
      row.total += r.score; row.n++;
      by.set(r.sessionId, row);
    });
    return [...by.values()].map((r) => ({ ...r, avg: r.total / r.n })).sort((a, b) => b.avg - a.avg);
  }

  /** Results card: overall rating + every scene's two takes with waveforms. */
  drawResults(ctx) {
    const s = this.state, clip = this.clip;
    const bg = ctx.createLinearGradient(0, 0, 1024, 576);
    bg.addColorStop(0, '#1b0f3a'); bg.addColorStop(1, '#4a1240');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 1024, 576);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffd23f';
    fitText(ctx, '🏆 RESULTS', 512, 36, 900, '600 46px Fredoka, Nunito, sans-serif');
    ctx.fontKerning = 'auto';
    const scores = [...s.recordings.values()].map((r) => r.score);
    const overall = scores.length ? scores.reduce((a, b) => a + b, 0) / scores.length : 0;
    ctx.fillStyle = '#ff4fd8';
    ctx.font = '900 56px Nunito, system-ui, sans-serif';
    ctx.fillText(`${overall.toFixed(2)}%`, 512, 100);
    ctx.fillStyle = '#fff';
    fitText(ctx, verdict(overall), 512, 146, 900, '700 30px Nunito, system-ui, sans-serif');
    // one row per scene: its name, then each voice's player, score and wave
    const rows = clip.parts.length;
    const top = 178, rowH = Math.min(64, (576 - top - 12) / rows);
    clip.parts.forEach((part, i) => {
      const y = top + i * rowH;
      ctx.fillStyle = i % 2 ? 'rgba(255,255,255,0.04)' : 'rgba(255,255,255,0.08)';
      roundRect(ctx, 10, y + 2, 1004, rowH - 4, 10); ctx.fill();
      ctx.textAlign = 'left';
      ctx.fillStyle = '#fff';
      fitText(ctx, part.name, 22, y + rowH / 2, 200, `800 ${Math.min(22, rowH * 0.4)}px Nunito, system-ui, sans-serif`);
      [1, 2].forEach((v) => {
        const key = `${part.id}:${v}`;
        const rec = s.recordings.get(key);
        const x = 236 + (v - 1) * 390;
        const fs = Math.min(18, rowH * 0.32);
        ctx.fillStyle = s.players.get(s.cast.get(key))?.color || '#bbb';
        fitText(ctx, rec ? rec.playerName : '—', x, y + rowH * 0.33, 116, `800 ${fs}px Nunito, system-ui, sans-serif`);
        ctx.fillStyle = rec ? '#fff' : '#9a93b8';
        fitText(ctx, rec ? `${rec.score.toFixed(2)}%` : 'no take', x, y + rowH * 0.7, 116, `${rec ? 800 : 600} ${fs}px Nunito, system-ui, sans-serif`);
        miniWave(ctx, x + 124, y + 7, 250, rowH - 14, part, this.volume, rec ? decodeEnv(rec.env) : null);
      });
    });
  }

  dispose() {
    this.renderer.setAnimationLoop(null);
    this.voice?.dispose();
    this.clock.dispose();
  }
}
