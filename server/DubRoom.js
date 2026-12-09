import { Room } from '@colyseus/core';
import { DubState, Player, Recording } from './state.js';
import { getClip, MAX_PLAYERS } from '../shared/clip.js';

// Room code -> live room, so the HTTP upload route can find a room.
export const roomsByCode = new Map();

const CODE_LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; // no I / O
const PLAYER_COLORS = ['#ff5d73', '#4dd2ff', '#ffd23f', '#7ee081', '#c18cff', '#ff9f43', '#5ef0d0', '#ff7ad9'];
const PREMIERE_LEAD_MS = 6000; // time to gather + download recordings
const MAX_RECORDING_BYTES = 8 * 1024 * 1024;

function makeCode() {
  for (let i = 0; i < 1000; i++) {
    let code = '';
    for (let j = 0; j < 4; j++) code += CODE_LETTERS[Math.floor(Math.random() * CODE_LETTERS.length)];
    if (!roomsByCode.has(code)) return code;
  }
  throw new Error('No free room codes');
}

const num = (v, lo = -50, hi = 50) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : 0);

export class DubRoom extends Room {
  maxClients = MAX_PLAYERS;

  onCreate() {
    const code = makeCode();
    this.roomId = code;
    roomsByCode.set(code, this);
    this.audio = new Map(); // characterId -> { buf, mime }
    this.premiereTimer = null;

    const state = new DubState();
    state.code = code;
    this.setState(state);
    this.patchRate = 1000 / 20;

    this.onMessage('move', (client, m) => {
      const p = this.state.players.get(client.sessionId);
      if (!p || !m) return;
      p.x = num(m.x); p.y = num(m.y, -5, 10); p.z = num(m.z);
      p.yaw = num(m.yaw, -10, 10); p.pitch = num(m.pitch, -3, 3);
      p.vr = !!m.vr;
      p.hands = !!m.hands;
      if (m.hands) {
        p.lx = num(m.lx); p.ly = num(m.ly, -5, 10); p.lz = num(m.lz);
        p.rx = num(m.rx); p.ry = num(m.ry, -5, 10); p.rz = num(m.rz);
      }
    });

    this.onMessage('ping', (client, m) => client.send('pong', { t0: m?.t0, s: Date.now() }));

    // WebRTC signalling relay for voice chat.
    this.onMessage('signal', (client, m) => {
      if (!m || typeof m.to !== 'string') return;
      const target = this.clients.find((c) => c.sessionId === m.to);
      target?.send('signal', { from: client.sessionId, data: m.data });
    });

    this.onMessage('react', (client, m) => {
      const emoji = typeof m?.emoji === 'string' ? m.emoji.slice(0, 8) : '';
      if (emoji) this.broadcast('react', { from: client.sessionId, emoji });
    });

    this.onMessage('chooseClip', (client, m) => {
      if (!this.isHost(client) || !['lobby', 'wrap'].includes(this.state.phase)) return;
      const clip = getClip(m?.clipId);
      if (!clip) return;
      this.state.clipId = clip.id;
      this.resetRound();
      this.state.phase = 'casting';
    });

    this.onMessage('claim', (client, m) => {
      if (this.state.phase !== 'casting') return;
      const p = this.state.players.get(client.sessionId);
      const clip = getClip(this.state.clipId);
      if (!p || !clip) return;
      const charId = m?.character || '';
      if (charId === '' || charId === p.character) { p.character = ''; return; } // unclaim
      if (!clip.characters.some((c) => c.id === charId)) return;
      if (this.ownerOf(charId)) return; // one player per character
      p.character = charId;
    });

    this.onMessage('startRecording', (client) => {
      if (!this.isHost(client) || this.state.phase !== 'casting') return;
      if (this.castPlayers().length === 0) return;
      this.state.players.forEach((p) => { p.submitted = false; });
      this.state.recordings.clear();
      this.audio.clear();
      this.state.round++;
      this.state.phase = 'recording';
    });

    // Host can start the premiere without waiting for everyone.
    this.onMessage('forcePremiere', (client) => {
      if (!this.isHost(client) || this.state.phase !== 'recording') return;
      this.startPremiere();
    });

    this.onMessage('watchAgain', (client) => {
      if (!this.isHost(client) || this.state.phase !== 'wrap') return;
      this.startPremiere();
    });

    this.onMessage('newRound', (client) => {
      if (!this.isHost(client) || !['wrap', 'casting'].includes(this.state.phase)) return;
      this.resetRound();
      this.state.phase = 'lobby';
      this.state.clipId = '';
    });
  }

  onJoin(client, options = {}) {
    const p = new Player();
    p.name = String(options.name || '').trim().slice(0, 16) || `Player ${this.clients.length}`;
    const used = new Set([...this.state.players.values()].map((q) => q.color));
    p.color = PLAYER_COLORS.find((c) => !used.has(c)) || PLAYER_COLORS[0];
    const seats = new Set([...this.state.players.values()].map((q) => q.seat));
    let seat = 0;
    while (seats.has(seat)) seat++;
    p.seat = seat;
    this.state.players.set(client.sessionId, p);
    if (!this.state.hostId) this.state.hostId = client.sessionId;
  }

  onLeave(client) {
    const id = client.sessionId;
    this.state.players.delete(id);
    if (this.state.hostId === id) {
      const next = this.state.players.keys().next();
      this.state.hostId = next.done ? '' : next.value;
    }
    if (this.state.phase === 'recording') this.checkAllSubmitted();
  }

  onDispose() {
    clearTimeout(this.premiereTimer);
    roomsByCode.delete(this.state.code);
  }

  // ---- helpers ------------------------------------------------------------

  isHost(client) {
    return client.sessionId === this.state.hostId;
  }

  ownerOf(charId) {
    for (const [id, p] of this.state.players) if (p.character === charId) return id;
    return null;
  }

  castPlayers() {
    return [...this.state.players.values()].filter((p) => p.character);
  }

  resetRound() {
    clearTimeout(this.premiereTimer);
    this.state.players.forEach((p) => { p.character = ''; p.submitted = false; });
    this.state.recordings.clear();
    this.audio.clear();
    this.state.premiereStart = 0;
  }

  checkAllSubmitted() {
    const cast = this.castPlayers();
    if (cast.length > 0 && cast.every((p) => p.submitted)) this.startPremiere();
    else if (cast.length === 0) this.state.phase = 'casting';
  }

  startPremiere() {
    const clip = getClip(this.state.clipId);
    if (!clip) return;
    clearTimeout(this.premiereTimer);
    this.state.premiereStart = Date.now() + PREMIERE_LEAD_MS;
    this.state.phase = 'premiere';
    this.premiereTimer = setTimeout(() => {
      if (this.state.phase === 'premiere') this.state.phase = 'wrap';
    }, PREMIERE_LEAD_MS + clip.duration * 1000 + 1500);
  }

  /** Called by the HTTP upload route. Returns an error string or null. */
  acceptRecording(sessionId, charId, offset, buf, mime) {
    if (this.state.phase !== 'recording') return 'not recording';
    const p = this.state.players.get(sessionId);
    if (!p) return 'unknown player';
    if (!p.character || p.character !== charId) return 'not your character';
    if (!buf?.length || buf.length > MAX_RECORDING_BYTES) return 'bad size';
    if (!Number.isFinite(offset) || Math.abs(offset) > 30) return 'bad offset';

    const take = (this.audio.get(charId)?.take || 0) + 1;
    this.audio.set(charId, { buf, mime: mime || 'audio/wav', take });
    const rec = new Recording();
    rec.sessionId = sessionId;
    rec.playerName = p.name;
    rec.offset = offset;
    rec.url = `/api/recordings/${this.state.code}/${charId}?r=${this.state.round}&t=${take}`;
    this.state.recordings.set(charId, rec);
    p.submitted = true;
    this.checkAllSubmitted();
    return null;
  }

  getAudio(charId) {
    return this.audio.get(charId) || null;
  }
}
