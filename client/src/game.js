// Ties everything together: room state -> avatars, screens, voice, the live
// show (talk only during your parts, taped otherwise) and the premiere.
import * as THREE from 'three';
import { VRButton } from 'three/examples/jsm/webxr/VRButton.js';
import { CLIPS, getClip, partAt, roleKeys } from '../../shared/clip.js';
import { buildStudio, SEATS, CONSOLES, SCREEN } from './studio.js';
import { BigScreen, titleCard, sidePanels, bigBadge } from './screen.js';
import { Panel, textSprite } from './panel.js';
import { Avatar, Reactions } from './avatar.js';
import { Controls } from './controls.js';
import { VoiceMesh } from './voice.js';
import { ServerClock, fetchConfig, serverUrl } from './net.js';
import { gateAndEncode } from './audio.js';
import { drawConsole, REACTIONS } from './consoleUi.js';

const SEND_HZ = 20;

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
    this.timed = null; // { key, phase, clipStart (ctx time) } for show / premiere
    this.capture = null;
    this.lastPhase = null;
    this.lastIds = '';
    this.uiKey = '';
    this.lastPose = null;
    this.lastPoseAt = 0;

    this.initThree();
    this.initNetwork();
  }

  // ---- state helpers (also used by the console UI) -------------------------
  get state() { return this.room.state; }
  get me() { return this.state.players?.get(this.myId); }
  get isHost() { return this.state.hostId === this.myId; }
  get clip() { return getClip(this.state.clipId); }
  get hasMic() { return !!this.audio.mic; }

  /** Clip time (s) of the live show / premiere, on the shared clock. */
  clipTime() {
    if (!this.timed) return -1;
    return this.audio.ctx.currentTime - this.audio.outputLatency - this.timed.clipStart;
  }

  currentPart() {
    if (!this.timed) return null;
    return partAt(this.clip, this.clipTime());
  }

  /** The players voicing a part (two per scene), in role order. */
  voicesOf(part) {
    if (!part || !this.clip) return [];
    return roleKeys(this.clip, part.id).map((k) => this.state.cast.get(k)).filter(Boolean);
  }

  nextPartFor(id, ct) {
    return this.clip?.parts.find((p) => p.start > ct && this.voicesOf(p).includes(id)) || null;
  }

  /** Parts (scenes) where this player holds a voice. */
  partsOf(id) {
    return this.clip ? this.clip.parts.filter((p) => this.voicesOf(p).includes(id)) : [];
  }

  /** May this player be heard live right now? */
  canTalk(id) {
    const phase = this.state.phase;
    if (phase !== 'show' && phase !== 'premiere') return true;
    const ct = this.clipTime();
    if (ct > this.clip.duration) return true; // show's over: chat freely
    if (phase === 'premiere' || ct < 0) return false; // recordings are playing / countdown
    return this.voicesOf(this.currentPart()).includes(id); // both voices of the scene
  }

  /** Whose recorded scene is playing in the premiere (their avatars "talk"). */
  premiereSpeakers() {
    if (this.state.phase !== 'premiere') return [];
    return this.voicesOf(this.currentPart());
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
    document.body.appendChild(renderer.domElement);
    this.renderer = renderer;

    const vrButton = VRButton.createButton(renderer);
    vrButton.id = 'vr-button';
    document.body.appendChild(vrButton);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.05, 60);
    this.listener = new THREE.AudioListener();
    this.camera.add(this.listener);

    this.studio = buildStudio(this.scene);
    this.screen = new BigScreen({ width: SCREEN.w, height: SCREEN.h, position: new THREE.Vector3(0, SCREEN.y, SCREEN.z + 0.01) });
    this.scene.add(this.screen.group);

    this.controls = new Controls({ renderer, camera: this.camera, scene: this.scene, dom: renderer.domElement });
    this.controls.onReact = (i) => this.react(i);
    this.controls.onToggleMute = () => { this.voiceMuted = !this.voiceMuted; };

    this.consoles = CONSOLES.map((c) => {
      const p = new Panel({ width: 2.0, height: 1.125, draw: (ctx, P) => drawConsole(ctx, P, this) });
      p.onClick = (id) => this.handleClick(id);
      const stand = new THREE.Group();
      const pole = new THREE.Mesh(new THREE.BoxGeometry(0.25, 1.0, 0.25), new THREE.MeshLambertMaterial({ color: '#222' }));
      pole.position.y = 0.5;
      const back = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.2, 0.06), new THREE.MeshLambertMaterial({ color: '#111' }));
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

    // Your own tape status, floating at the bottom of your view.
    this.tapeSign = { taped: textSprite('🤐 TAPED: wait for your part', { color: '#ffd23f', height: 0.07 }), talk: textSprite('🎤 YOUR TURN: TALK!', { color: '#7ee081', height: 0.07 }) };
    for (const s of Object.values(this.tapeSign)) {
      s.position.set(0, -0.28, -0.8);
      s.material.depthTest = false;
      s.renderOrder = 10;
      s.visible = false;
      this.camera.add(s);
    }

    addEventListener('resize', () => {
      this.camera.aspect = innerWidth / innerHeight;
      this.camera.updateProjectionMatrix();
      renderer.setSize(innerWidth, innerHeight);
    });

    this.timer = new THREE.Timer();
    renderer.setAnimationLoop(() => this.frame());
  }

  async initNetwork() {
    const room = this.room;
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

  goToSeat() {
    const s = SEATS[(this.me?.seat || 0) % SEATS.length];
    this.controls.placeAt(s.x, s.z, 0, SCREEN.z);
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
    this.updateShow();
    this.updateScreen();
    this.studio.tick(t);
    this.reactions.tick(dt);
    this.sendPose(t);

    const key = this.computeUiKey();
    if (key !== this.uiKey) { this.uiKey = key; this.consoles.forEach((p) => { p.dirty = true; }); }
    this.consoles.forEach((p) => p.update());

    this.hud.update(this);
    this.renderer.render(this.scene, this.camera);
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
    let k = `${s.phase}|${s.hostId}|${s.clipId}|${s.recordings.size}|${this.voiceMuted}|${s.maxPlayers}`;
    s.players.forEach((p, id) => { k += `|${id}:${p.name}:${p.submitted}:${p.vr}`; });
    s.cast.forEach((id, part) => { k += `|${part}=${id}`; });
    if (this.timed) {
      const ct = this.clipTime();
      k += `|${this.currentPart()?.id}|${Math.ceil(ct)}|${ct > this.clip.duration}`;
    }
    return k;
  }

  syncAvatars(dt) {
    const ids = [];
    const speakers = this.premiereSpeakers();
    const timed = this.state.phase === 'show' || this.state.phase === 'premiere';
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
      a.update(p, id === this.state.hostId ? '👑' : '');
      // Muted in game whenever it's not their turn, whatever their client does.
      const talk = this.canTalk(id);
      a.setVoiceVolume(talk ? 1 : 0);
      a.fakeTalk = speakers.includes(id);
      a.setTaped(!talk && !speakers.includes(id));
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
    const showSign = timed && this.clipTime() <= this.clip.duration;
    this.tapeSign.taped.visible = showSign && !iCanTalk;
    this.tapeSign.talk.visible = showSign && iCanTalk;
  }

  handlePhase() {
    const s = this.state;
    if (s.phase !== this.lastPhase) {
      const prev = this.lastPhase;
      this.lastPhase = s.phase;
      if (prev !== null) this.onPhaseChange(s.phase);
    }
    if (this.clip) this.screen.load(this.clip);
    const start = s.phase === 'show' ? s.showStart : s.phase === 'premiere' ? s.premiereStart : 0;
    const key = start ? `${s.phase}:${s.round}:${start}` : null;
    if (key !== (this.timed?.key || null)) {
      this.endTimed();
      if (key) this.beginTimed(key, s.phase, start);
    }
  }

  onPhaseChange(phase) {
    const parts = this.partsOf(this.myId).length;
    const msgs = {
      casting: 'Casting time: every scene needs 2 voices. Claim yours at a console!',
      show: parts ? `The show is starting! You have ${parts} part${parts > 1 ? 's' : ''}. Talk only when it’s your turn.` : 'The show is starting. Enjoy!',
      premiere: 'Premiere starting: here’s your dub!',
      wrap: 'That’s a wrap! 👏',
      lobby: 'Back in the green room.',
    };
    if (msgs[phase]) this.hud.toast(msgs[phase], 4500);
  }

  // ---- show + premiere timing ----------------------------------------------
  async beginTimed(key, phase, startMs) {
    await this.audio.resume();
    const ctx = this.audio.ctx;
    const clipStart = ctx.currentTime + (startMs - this.clock.now()) / 1000;
    this.timed = { key, phase, clipStart, uploaded: false };
    this.goToSeat();

    if (phase === 'show' && this.partsOf(this.myId).length) {
      if (this.audio.mic) {
        try { this.capture = await this.audio.startCapture(); } catch (e) { console.error(e); }
      }
      if (!this.capture) this.hud.toast('No microphone: your parts will be silent.', 5000);
    }

    if (phase === 'premiere') {
      const recs = [];
      this.state.recordings.forEach((r) => recs.push({ url: r.url, offset: r.offset }));
      await Promise.all(recs.map(async (r) => {
        try {
          const res = await fetch(serverUrl() + r.url);
          const buf = await this.audio.decode(await res.arrayBuffer());
          if (this.timed?.key === key) this.audio.schedule(buf, clipStart + r.offset, 1.4);
        } catch (e) {
          console.warn('Could not load a recording', e);
        }
      }));
    }
  }

  endTimed() {
    if (this.capture) { this.capture.stop(); this.capture = null; }
    this.audio.stopAll();
    this.timed = null;
  }

  updateShow() {
    const tm = this.timed;
    if (!tm || tm.phase !== 'show' || tm.uploaded) return;
    if (this.clipTime() < this.clip.duration + 0.4) return;
    tm.uploaded = true;
    if (this.partsOf(this.myId).length) this.uploadTake(tm);
  }

  async uploadTake(tm) {
    const windows = this.partsOf(this.myId);
    let blob, offset;
    if (this.capture) {
      const res = this.capture.stop();
      this.capture = null;
      // clip time of capture sample 0, as the performer heard/saw it
      const zeroAt = res.startTime - tm.clipStart - this.audio.outputLatency;
      ({ blob, offset } = gateAndEncode(res.chunks, res.sampleRate, zeroAt, windows));
    } else {
      ({ blob, offset } = gateAndEncode([new Float32Array(128)], 48000, 0, windows)); // silent placeholder
    }
    const url = `${serverUrl()}/api/recordings/${this.state.code}?session=${encodeURIComponent(this.myId)}&offset=${offset.toFixed(4)}`;
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const r = await fetch(url, { method: 'POST', body: blob, headers: { 'Content-Type': 'audio/wav' } });
        if (r.ok) return;
        console.warn('upload refused', await r.text());
        return;
      } catch (e) {
        console.warn('upload failed, retrying', e);
        await new Promise((res) => setTimeout(res, 1000));
      }
    }
    this.hud.toast('Couldn’t upload your take.', 5000);
  }

  // ---- clicks from consoles -----------------------------------------------
  handleClick(id) {
    this.audio.resume();
    const i = id.indexOf(':');
    const cmd = i < 0 ? id : id.slice(0, i);
    const arg = i < 0 ? '' : id.slice(i + 1); // role keys contain ':' too
    switch (cmd) {
      case 'mute': this.voiceMuted = !this.voiceMuted; return;
      case 'size': return this.room.send('setSize', { size: this.state.maxPlayers + (arg === '+' ? 1 : -1) });
      case 'clip': return this.room.send('chooseClip', { clipId: arg });
      case 'claim': return this.room.send('claim', { role: arg });
      case 'startShow': return this.room.send('startShow');
      case 'forcePremiere': return this.room.send('forcePremiere');
      case 'watchAgain': return this.room.send('watchAgain');
      case 'newRound': return this.room.send('newRound');
      case 'react': return this.react(Number(arg));
    }
  }

  react(i) {
    if (REACTIONS[i]) this.room.send('react', { emoji: REACTIONS[i] });
  }

  // ---- big screen -----------------------------------------------------------
  updateScreen() {
    const s = this.state, clip = this.clip, sc = this.screen;
    const name = (id) => (id === this.myId ? 'YOU' : s.players.get(id)?.name || '—');
    const color = (id) => s.players.get(id)?.color || '#999';

    if ((s.phase === 'show' || s.phase === 'premiere') && clip && this.timed) {
      const ct = this.clipTime();
      sc.showVideo(true);
      sc.follow(ct, clip.duration);
      const cur = partAt(clip, ct);
      const curVoices = this.voicesOf(cur);
      const next = clip.parts.find((p) => p.start > Math.max(0, ct));
      const nextVoices = this.voicesOf(next);
      const names = (ids) => ids.map((id) => [`🎤 ${name(id)}`, color(id), 34]);
      const label = s.phase === 'show' ? '🔴 LIVE' : '🎬 PREMIERE';
      const myTurn = s.phase === 'show' && curVoices.includes(this.myId);
      const key = `T|${s.phase}|${cur?.id}|${curVoices}|${next?.id}|${nextVoices}|${Math.ceil(next ? next.start - ct : 0)}|${ct < 0 ? Math.ceil(-ct) : ''}|${ct > clip.duration}`;
      sc.draw(key, (ctx) => {
        let left, right;
        if (ct < 0) {
          left = [[label, '#ff2a45', 34], ['STARTS IN', '#fff', 30], [String(Math.ceil(-ct)), '#ffd23f', 110]];
          right = [['FIRST UP', '#aaa', 26], [clip.parts[0].name, '#fff', 30], ...names(this.voicesOf(clip.parts[0]))];
        } else if (ct > clip.duration) {
          left = [[label, '#ff2a45', 34], ['THAT’S THE SHOW!', '#ffd23f', 40]];
          right = [[s.phase === 'show' ? 'Saving takes…' : 'Thanks for watching', '#fff', 28]];
        } else {
          left = [[label, '#ff2a45', 34], ['NOW', '#aaa', 26], [cur?.name || '', '#fff', 30], ...names(curVoices)];
          right = next
            ? [['UP NEXT', '#aaa', 26], [next.name, '#fff', 30], ...names(nextVoices), [`in ${Math.ceil(next.start - ct)}s`, '#ffd23f', 34]]
            : [['LAST ONE!', '#ffd23f', 34]];
        }
        sidePanels(ctx, sc.videoFrac, left, right);
        if (myTurn) bigBadge(ctx, sc.videoFrac, 'YOUR TURN: TALK!', '#7ee081');
      });
      return;
    }

    if (s.phase === 'casting' && clip) {
      sc.showVideo(true);
      sc.loop();
      let castKey = '';
      s.cast.forEach((id, part) => { castKey += `${part}=${id}:${s.players.get(id)?.name};`; });
      sc.draw(`C|${castKey}`, (ctx) => {
        const right = clip.parts.map((p) => {
          const ids = roleKeys(clip, p.id).map((k) => s.cast.get(k));
          const filled = ids.filter(Boolean).length;
          return [`${p.name}: ${ids.map((id) => (id ? name(id) : 'open')).join(' + ')}`, filled === ids.length ? '#7ee081' : filled ? '#ffd23f' : '#888', 18];
        });
        sidePanels(ctx, sc.videoFrac, [['NOW CASTING', '#ff2a45', 34], [clip.title, '#fff', 30], ['Claim parts at a console', '#aaa', 24]], right);
      });
      return;
    }

    sc.stop();
    sc.showVideo(false);
    if (s.phase === 'wrap' && clip) {
      let k = 'W';
      s.cast.forEach((id, part) => { k += `|${part}=${id}`; });
      sc.draw(k, (ctx) => titleCard(ctx, [['STARRING', '#fff', 32], ...[...new Set(s.cast.values())].map((id) => [`${s.players.get(id)?.name || 'someone who left'}: ${this.partsOf(id).map((p) => p.name.split(' ')[0]).join(', ')}`, color(id), 28])]));
    } else {
      const waiting = s.maxPlayers - s.players.size;
      sc.draw(`L|${s.code}|${s.players.size}|${s.maxPlayers}`, (ctx) => titleCard(ctx, [[`Room code: ${s.code}`, '#fff', 34], [`${s.players.size} of ${s.maxPlayers} joined`, '#ffd23f', 30], [waiting > 0 ? `Waiting for ${waiting} more…` : 'Everyone’s here! The host picks a clip at a console.', '#ccc', 26]]));
    }
  }

  dispose() {
    this.renderer.setAnimationLoop(null);
    this.voice?.dispose();
    this.clock.dispose();
  }
}
