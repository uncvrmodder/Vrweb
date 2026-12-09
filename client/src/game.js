// Ties everything together: room state -> avatars, screens, voice, recording
// and the synchronized premiere.
import * as THREE from 'three';
import { VRButton } from 'three/examples/jsm/webxr/VRButton.js';
import { CLIPS, getClip } from '../../shared/clip.js';
import { buildStudio, SEATS, CONSOLES, SCREEN } from './studio.js';
import { drawClipFrame, CLIP_W, CLIP_H } from './clipRenderer.js';
import { Panel, roundRect } from './panel.js';
import { Avatar, Reactions } from './avatar.js';
import { Controls } from './controls.js';
import { VoiceMesh } from './voice.js';
import { ServerClock, fetchConfig, serverUrl } from './net.js';
import { encodeWav } from './audio.js';
import { drawConsole, REACTIONS } from './consoleUi.js';

export class Game {
  constructor({ room, audio, hud }) {
    this.room = room;
    this.audio = audio;
    this.hud = hud;
    this.myId = room.sessionId;
    this.clips = Object.values(CLIPS);
    this.clock = new ServerClock(room);
    this.avatars = new Map();
    this.voiceMuted = false;
    this.rec = { state: 'idle', clipTime: 0, level: 0, error: '' };
    this.take = null;
    this.local = null; // { clipStart (ctx time), myChar? } for take/preview playback
    this.premiere = null; // { key, clipStart }
    this.lastPhase = null;
    this.lastIds = '';
    this.uiKey = '';

    this.initThree();
    this.initNetwork();
  }

  // ---- state helpers used by the console UI --------------------------------
  get state() { return this.room.state; }
  get me() { return this.state.players?.get(this.myId); }
  get isHost() { return this.state.hostId === this.myId; }
  get clip() { return getClip(this.state.clipId); }
  get hasMic() { return !!this.audio.mic; }
  charName(id) { return this.clip?.characters.find((c) => c.id === id)?.name || id; }
  ownerOf(charId) {
    let owner = null;
    this.state.players.forEach((p, id) => { if (p.character === charId) owner = id; });
    return owner;
  }

  // ---- setup --------------------------------------------------------------
  initThree() {
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.setSize(innerWidth, innerHeight);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.xr.enabled = true;
    renderer.xr.setReferenceSpaceType('local-floor');
    document.body.appendChild(renderer.domElement);
    this.renderer = renderer;

    const vrButton = VRButton.createButton(renderer);
    vrButton.id = 'vr-button';
    document.body.appendChild(vrButton);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.05, 100);
    this.listener = new THREE.AudioListener();
    this.camera.add(this.listener);

    this.clipCanvas = document.createElement('canvas');
    this.clipCanvas.width = CLIP_W;
    this.clipCanvas.height = CLIP_H;
    this.clipCtx = this.clipCanvas.getContext('2d');
    this.studio = buildStudio(this.scene, this.clipCanvas);

    this.controls = new Controls({ renderer, camera: this.camera, scene: this.scene, dom: renderer.domElement });
    this.controls.onReact = (i) => this.react(i);
    this.controls.onToggleMute = () => this.toggleMute();

    this.consoles = CONSOLES.map((c) => {
      const p = new Panel({ width: 2.0, height: 1.125, draw: (ctx, P) => drawConsole(ctx, P, this) });
      p.onClick = (id) => this.handleClick(id);
      const stand = new THREE.Group();
      const pole = new THREE.Mesh(new THREE.BoxGeometry(0.25, 1.0, 0.25), new THREE.MeshStandardMaterial({ color: '#222', metalness: 0.6 }));
      pole.position.y = 0.5;
      const back = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.2, 0.06), new THREE.MeshStandardMaterial({ color: '#111' }));
      back.position.set(0, 1.55, -0.04);
      back.rotation.x = -0.25;
      p.mesh.position.set(0, 1.55, 0);
      p.mesh.rotation.x = -0.25;
      stand.add(pole, back, p.mesh);
      stand.position.set(c.x, 0, c.z);
      stand.rotation.y = c.ry;
      this.scene.add(stand);
      return p;
    });
    this.controls.setTargets(this.consoles.map((p) => p.mesh));
    this.reactions = new Reactions(this.scene);

    addEventListener('resize', () => {
      this.camera.aspect = innerWidth / innerHeight;
      this.camera.updateProjectionMatrix();
      renderer.setSize(innerWidth, innerHeight);
    });

    this.timer = new THREE.Timer();
    this.lastSend = 0;
    this.lastClipDraw = 0;
    renderer.setAnimationLoop(() => this.frame());
  }

  async initNetwork() {
    const room = this.room;
    room.onMessage('react', ({ from, emoji }) => {
      const pos = new THREE.Vector3();
      if (from === this.myId) {
        const dir = new THREE.Vector3();
        this.camera.getWorldDirection(dir);
        this.controls.headPosition(pos).addScaledVector(dir, 1.2).y -= 0.6;
      } else {
        const a = this.avatars.get(from);
        if (!a) return;
        a.headWorldPosition(pos);
      }
      this.reactions.spawn(emoji, pos);
    });
    room.onLeave(() => this.hud.toast('Disconnected from the room. Reload to rejoin.', 0));
    room.onError((code, msg) => console.warn('room error', code, msg));

    // Spawn at my seat.
    const placeOnce = () => {
      const me = this.me;
      if (!me) return false;
      const s = SEATS[me.seat % SEATS.length];
      this.controls.placeAt(s.x, s.z);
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
      onStream: (id, stream) => this.avatars.get(id)?.attachVoice(stream) ?? (this.pendingStreams ||= new Map()).set(id, stream),
      onClose: (id) => this.avatars.get(id)?.detachVoice(),
    });
    this.lastIds = ''; // force a voice sync
  }

  // ---- per-frame ----------------------------------------------------------
  frame() {
    this.timer.update();
    const dt = Math.min(0.1, this.timer.getDelta());
    const t = this.timer.getElapsed();
    const state = this.state;
    if (!state?.players) { this.renderer.render(this.scene, this.camera); return; }

    this.controls.update(dt);
    this.syncAvatars(dt);
    this.handlePhase();
    this.updateRecording();
    this.studio.tick(t);
    this.reactions.tick(dt);

    // send my pose at ~15 Hz
    if (t - this.lastSend > 1 / 15) {
      this.lastSend = t;
      const head = this.controls.headPosition();
      const hands = this.controls.handPositions();
      const msg = { x: head.x, y: head.y, z: head.z, yaw: this.controls.headYaw(), pitch: this.controls.headPitch(), vr: this.renderer.xr.isPresenting, hands: !!hands };
      if (hands) Object.assign(msg, { lx: hands.l.x, ly: hands.l.y, lz: hands.l.z, rx: hands.r.x, ry: hands.r.y, rz: hands.r.z });
      this.room.send('move', msg);
    }

    // big screen at ~30 fps
    if (t - this.lastClipDraw > 1 / 30) {
      this.lastClipDraw = t;
      this.drawScreen();
      this.studio.screenTex.needsUpdate = true;
    }

    // console UI: redraw on state change (and continuously while recording)
    const key = this.computeUiKey();
    if (key !== this.uiKey) { this.uiKey = key; this.consoles.forEach((p) => { p.dirty = true; }); }
    this.consoles.forEach((p) => p.update());

    this.hud.update(this);
    this.renderer.render(this.scene, this.camera);
  }

  computeUiKey() {
    const s = this.state;
    let k = `${s.phase}|${s.hostId}|${s.clipId}|${s.recordings.size}|${this.voiceMuted}|${this.rec.state}|${this.rec.error}`;
    s.players.forEach((p, id) => { k += `|${id}:${p.name}:${p.character}:${p.submitted}:${p.vr}`; });
    if (this.rec.state === 'countdown' || this.rec.state === 'recording') k += `|${Math.floor(this.rec.clipTime * 8)}|${this.rec.level.toFixed(2)}`;
    return k;
  }

  syncAvatars(dt) {
    const ids = [];
    const chars = this.clip?.characters;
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
      a.update(p, chars);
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
    // Nobody hears chat while I'm recording a take.
    const recording = this.rec.state === 'countdown' || this.rec.state === 'recording';
    for (const a of this.avatars.values()) a.setVoiceVolume(recording ? 0 : 1);
    this.voice?.setMuted(this.voiceMuted || recording);
  }

  handlePhase() {
    const s = this.state;
    if (s.phase !== this.lastPhase) {
      const prev = this.lastPhase;
      this.lastPhase = s.phase;
      if (prev !== null) this.onPhaseChange(prev, s.phase);
    }
    if (s.phase === 'premiere') {
      const key = `${s.round}:${s.premiereStart}`;
      if (this.premiere?.key !== key) this.startPremiere(key);
    }
  }

  onPhaseChange(prev, phase) {
    const msgs = {
      casting: `Casting for “${this.clip?.title}”: claim a role at a console!`,
      recording: this.me?.character ? 'Recording time! Press RECORD TAKE at a console.' : 'The cast is recording. Hang tight!',
      premiere: 'Premiere starting: grab a seat!',
      wrap: 'That’s a wrap! 👏',
      lobby: 'Back in the green room.',
    };
    if (msgs[phase]) this.hud.toast(msgs[phase]);
    if (phase !== 'recording') {
      this.stopLocal();
      this.rec = { state: 'idle', clipTime: 0, level: 0, error: '' };
      this.take = null;
    }
    if (phase !== 'premiere') {
      this.audio.stopAll();
      this.premiere = null;
    }
  }

  // ---- clicks from consoles -----------------------------------------------
  handleClick(id) {
    this.audio.resume();
    const [cmd, arg] = id.split(':');
    switch (cmd) {
      case 'mute': return this.toggleMute();
      case 'clip': return this.room.send('chooseClip', { clipId: arg });
      case 'claim': return this.room.send('claim', { character: arg });
      case 'startRecording': return this.room.send('startRecording');
      case 'forcePremiere': return this.room.send('forcePremiere');
      case 'watchAgain': return this.room.send('watchAgain');
      case 'newRound': return this.room.send('newRound');
      case 'react': return this.react(Number(arg));
      case 'record': return this.startTake();
      case 'stop': return this.finishTake();
      case 'preview': return this.rec.state === 'previewing' ? this.stopPreview() : this.preview();
      case 'submit': return this.submitTake();
    }
  }

  react(i) {
    if (REACTIONS[i]) this.room.send('react', { emoji: REACTIONS[i] });
  }

  toggleMute() {
    this.voiceMuted = !this.voiceMuted;
  }

  // ---- recording ----------------------------------------------------------
  async startTake() {
    if (this.state.phase !== 'recording' || !this.me?.character) return;
    if (['countdown', 'recording', 'uploading'].includes(this.rec.state)) return;
    this.stopLocal();
    try {
      await this.audio.resume();
      const track = await this.audio.soundtrack(this.clip);
      this.capture = await this.audio.startCapture();
      const ctx = this.audio.ctx;
      const clipStart = ctx.currentTime + 3.2; // countdown
      this.audio.schedule(track, clipStart);
      this.local = { clipStart, myChar: this.me.character };
      this.rec = { state: 'countdown', clipTime: -3.2, level: 0, error: '' };
    } catch (e) {
      console.error(e);
      this.rec = { state: 'idle', clipTime: 0, level: 0, error: `Could not start recording: ${e.message}` };
    }
  }

  updateRecording() {
    if (!this.local) return;
    const ct = this.localClipTime();
    this.rec.clipTime = ct;
    if (this.rec.state === 'countdown' && ct >= 0) this.rec.state = 'recording';
    if (this.capture) this.rec.level = this.capture.level();
    if (ct > this.clip.duration + 0.4) {
      if (this.rec.state === 'recording') this.finishTake();
      else if (this.rec.state === 'previewing') this.stopPreview();
    }
  }

  localClipTime() {
    return this.audio.ctx.currentTime - this.audio.outputLatency - this.local.clipStart;
  }

  finishTake() {
    if (!this.capture) return;
    const res = this.capture.stop();
    this.capture = null;
    const clipStart = this.local.clipStart;
    this.stopLocal();
    if (res.startTime === null || res.chunks.length === 0) {
      this.rec = { state: 'idle', clipTime: 0, level: 0, error: 'No audio was captured. Check your microphone.' };
      return;
    }
    // Buffer sample 0 relative to clip time 0, compensating for the delay
    // between scheduling audio and the performer actually hearing it.
    const offset = res.startTime - clipStart - this.audio.outputLatency;
    const len = res.chunks.reduce((n, c) => n + c.length, 0);
    const buffer = this.audio.ctx.createBuffer(1, len, res.sampleRate);
    const data = buffer.getChannelData(0);
    let o = 0;
    for (const c of res.chunks) { data.set(c, o); o += c.length; }
    this.take = { chunks: res.chunks, sampleRate: res.sampleRate, offset, buffer };
    this.rec = { state: 'review', clipTime: 0, level: 0, error: '' };
  }

  async preview() {
    if (!this.take) return;
    this.stopLocal();
    const track = await this.audio.soundtrack(this.clip);
    const clipStart = this.audio.ctx.currentTime + 0.3;
    this.audio.schedule(track, clipStart);
    this.audio.schedule(this.take.buffer, clipStart + this.take.offset);
    this.local = { clipStart, myChar: this.me?.character };
    this.rec.state = 'previewing';
  }

  stopPreview() {
    this.stopLocal();
    this.rec.state = 'review';
  }

  stopLocal() {
    if (this.capture) { this.capture.stop(); this.capture = null; }
    this.audio.stopAll();
    this.local = null;
  }

  async submitTake() {
    if (!this.take || !this.me?.character) return;
    this.stopLocal();
    this.rec.state = 'uploading';
    try {
      const wav = encodeWav(this.take.chunks, this.take.sampleRate);
      const url = `${serverUrl()}/api/recordings/${this.state.code}/${this.me.character}?session=${encodeURIComponent(this.myId)}&offset=${this.take.offset.toFixed(4)}`;
      const r = await fetch(url, { method: 'POST', body: wav, headers: { 'Content-Type': 'audio/wav' } });
      if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || r.statusText);
      this.rec = { state: 'done', clipTime: 0, level: 0, error: '' };
    } catch (e) {
      this.rec = { state: 'review', clipTime: 0, level: 0, error: `Upload failed: ${e.message}` };
    }
  }

  // ---- premiere -----------------------------------------------------------
  async startPremiere(key) {
    this.stopLocal();
    this.audio.stopAll();
    const ctx = this.audio.ctx;
    await this.audio.resume();
    const clipStart = ctx.currentTime + (this.state.premiereStart - this.clock.now()) / 1000;
    this.premiere = { key, clipStart };

    // gather everyone in front of the big screen
    const me = this.me;
    if (me) {
      const s = SEATS[me.seat % SEATS.length];
      this.controls.placeAt(s.x, s.z, 0, SCREEN.z);
    }

    const clip = this.clip;
    const track = await this.audio.soundtrack(clip);
    if (this.premiere?.key !== key) return;
    this.audio.schedule(track, clipStart);

    const recs = [];
    this.state.recordings.forEach((r, charId) => recs.push({ ...r.toJSON(), charId }));
    await Promise.all(recs.map(async (r) => {
      try {
        const res = await fetch(serverUrl() + r.url);
        const buf = await this.audio.decode(await res.arrayBuffer());
        if (this.premiere?.key === key) this.audio.schedule(buf, clipStart + r.offset, 1.4);
      } catch (e) {
        console.warn('Could not load recording for', r.charId, e);
      }
    }));
  }

  premiereClipTime() {
    return this.audio.ctx.currentTime - this.audio.outputLatency - this.premiere.clipStart;
  }

  // ---- big screen ---------------------------------------------------------
  drawScreen() {
    const ctx = this.clipCtx;
    const s = this.state;
    const clip = this.clip;

    if (this.local && clip) { // my take / preview
      drawClipFrame(ctx, clip, this.localClipTime(), { captions: true, myChar: this.local.myChar });
      if (this.rec.state === 'countdown') bigText(ctx, String(Math.ceil(-this.localClipTime())), '#ff2a45');
      if (this.rec.state === 'recording') recDot(ctx);
      return;
    }

    if (s.phase === 'premiere' && clip && this.premiere) {
      const ct = this.premiereClipTime();
      const labels = {};
      s.recordings.forEach((r, charId) => {
        const p = s.players.get(r.sessionId);
        labels[charId] = { name: r.playerName, color: p?.color || '#fff' };
      });
      drawClipFrame(ctx, clip, ct, { captions: true, labels });
      if (ct < 0) bigText(ctx, `PREMIERE IN ${Math.ceil(-ct)}`, '#ffd23f');
      return;
    }

    if (s.phase === 'casting' && clip) {
      const labels = {};
      s.players.forEach((p) => { if (p.character) labels[p.character] = { name: p.name, color: p.color }; });
      drawClipFrame(ctx, clip, 22.5, { labels });
      banner(ctx, `NOW CASTING: ${clip.title.toUpperCase()}`);
      return;
    }

    // title cards for lobby / recording / wrap
    const g = ctx.createLinearGradient(0, 0, CLIP_W, CLIP_H);
    g.addColorStop(0, '#1b0f3a'); g.addColorStop(1, '#4a1240');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, CLIP_W, CLIP_H);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#ffd23f';
    ctx.font = 'bold 84px Georgia, serif';
    ctx.fillText('DUB NIGHT LIVE', CLIP_W / 2, 170);
    ctx.fillStyle = '#fff';
    ctx.font = '32px system-ui, sans-serif';
    if (s.phase === 'lobby') {
      ctx.fillText(`Room code: ${s.code}`, CLIP_W / 2, 250);
      ctx.fillStyle = '#ccc';
      ctx.font = '26px system-ui, sans-serif';
      ctx.fillText(`${s.players.size} of 8 players · the host picks a clip at a console`, CLIP_W / 2, 300);
    } else if (s.phase === 'recording') {
      ctx.fillText('🔴 RECORDING IN PROGRESS', CLIP_W / 2, 250);
      let i = 0;
      ctx.font = '28px system-ui, sans-serif';
      s.players.forEach((p) => {
        if (!p.character) return;
        ctx.fillStyle = p.color;
        ctx.fillText(`${p.name} as ${this.charName(p.character)} ${p.submitted ? '✅' : '⏺'}`, CLIP_W / 2, 320 + i++ * 42);
      });
    } else if (s.phase === 'wrap' && clip) {
      ctx.fillText('STARRING', CLIP_W / 2, 250);
      ctx.font = '30px system-ui, sans-serif';
      clip.characters.forEach((c, i) => {
        const r = s.recordings.get(c.id);
        const p = r && s.players.get(r.sessionId);
        ctx.fillStyle = p?.color || '#999';
        ctx.fillText(`${r ? r.playerName : '(silent)'} as ${c.name}`, CLIP_W / 2, 305 + i * 46);
      });
    }
  }

  dispose() {
    this.renderer.setAnimationLoop(null);
    this.voice?.dispose();
    this.clock.dispose();
  }
}

function bigText(ctx, text, color) {
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.fillRect(0, CLIP_H / 2 - 80, CLIP_W, 160);
  ctx.fillStyle = color;
  ctx.font = 'bold 110px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, CLIP_W / 2, CLIP_H / 2);
  ctx.restore();
}

function recDot(ctx) {
  ctx.save();
  if (Math.floor(performance.now() / 500) % 2) {
    ctx.fillStyle = '#ff2a45';
    ctx.beginPath(); ctx.arc(CLIP_W - 120, 40, 14, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('REC', CLIP_W - 98, 41);
  ctx.restore();
}

function banner(ctx, text) {
  ctx.save();
  ctx.fillStyle = 'rgba(255,42,69,0.92)';
  roundRect(ctx, 140, 20, CLIP_W - 280, 64, 16);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, CLIP_W / 2, 53);
  ctx.restore();
}
