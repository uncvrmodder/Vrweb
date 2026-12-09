import { Room } from '@colyseus/core';
import { DubState, Player, Recording } from './state.js';
import { getClip, rolesOf, roleKeys, MAX_PLAYERS, PLAYER_COLORS, LEAD_SECONDS } from '../shared/clip.js';

// Room code -> live room, so the HTTP upload route can find a room.
export const roomsByCode = new Map();

const CODE_LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; // no I / O
const MAX_RECORDING_BYTES = 8 * 1024 * 1024;
const UPLOAD_GRACE_MS = 20000; // how long after the show we wait for stragglers

function makeCode() {
  for (let i = 0; i < 1000; i++) {
    let code = '';
    for (let j = 0; j < 4; j++) code += CODE_LETTERS[Math.floor(Math.random() * CODE_LETTERS.length)];
    if (!roomsByCode.has(code)) return code;
  }
  throw new Error('No free room codes');
}

const clampSize = (n) => Math.min(MAX_PLAYERS, Math.max(2, Math.round(Number(n)) || MAX_PLAYERS));
const num = (v, lo = -50, hi = 50) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : 0);

export class DubRoom extends Room {
  maxClients = MAX_PLAYERS;

  onCreate(options = {}) {
    const code = makeCode();
    this.roomId = code;
    roomsByCode.set(code, this);
    this.audio = new Map(); // sessionId -> { buf, mime, take }
    this.timers = [];

    const state = new DubState();
    state.code = code;
    state.maxPlayers = clampSize(options.size);
    this.maxClients = state.maxPlayers;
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
      this.clients.find((c) => c.sessionId === m.to)?.send('signal', { from: client.sessionId, data: m.data });
    });

    this.onMessage('react', (client, m) => {
      const emoji = typeof m?.emoji === 'string' ? m.emoji.slice(0, 8) : '';
      if (emoji) this.broadcast('react', { from: client.sessionId, emoji });
    });

    // Host changes how many people are coming (never below who's already here).
    this.onMessage('setSize', (client, m) => {
      if (!this.isHost(client) || this.state.phase !== 'lobby') return;
      const size = Math.max(clampSize(m?.size), this.clients.length, 2);
      this.state.maxPlayers = size;
      this.setMatchmaking({ maxClients: size });
    });

    this.onMessage('chooseClip', (client, m) => {
      if (!this.isHost(client) || !['lobby', 'wrap'].includes(this.state.phase)) return;
      const clip = getClip(m?.clipId);
      if (!clip) return;
      this.resetRound();
      this.state.clipId = clip.id;
      this.state.phase = 'casting';
    });

    // Toggle a role. A player may hold several roles, a role has one player,
    // and the two voices of one scene must be two different players.
    this.onMessage('claim', (client, m) => {
      if (this.state.phase !== 'casting') return;
      const clip = this.clip();
      const role = rolesOf(clip).find((r) => r.key === m?.role);
      if (!role) return;
      const owner = this.state.cast.get(role.key);
      if (owner === client.sessionId) { this.state.cast.delete(role.key); return; }
      if (owner) return;
      const sibling = roleKeys(clip, role.part.id).some((k) => k !== role.key && this.state.cast.get(k) === client.sessionId);
      if (sibling) return;
      this.state.cast.set(role.key, client.sessionId);
    });

    this.onMessage('startShow', (client) => {
      if (!this.isHost(client) || this.state.phase !== 'casting') return;
      this.autoAssign();
      this.state.players.forEach((p) => { p.submitted = false; });
      this.state.recordings.clear();
      this.audio.clear();
      this.state.round++;
      this.state.showStart = Date.now() + LEAD_SECONDS * 1000;
      this.state.phase = 'show';
      const clip = this.clip();
      const showEnd = LEAD_SECONDS * 1000 + clip.duration * 1000;
      this.later(showEnd + UPLOAD_GRACE_MS, () => { if (this.state.phase === 'show') this.startPremiere(); });
    });

    this.onMessage('forcePremiere', (client) => {
      if (!this.isHost(client) || this.state.phase !== 'show') return;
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
    });
  }

  onJoin(client, options = {}) {
    const p = new Player();
    p.name = String(options.name || '').trim().slice(0, 16) || `Player ${this.clients.length}`;
    const players = [...this.state.players.values()];
    const usedLooks = new Set(players.map((q) => q.look));
    let look = 0;
    while (usedLooks.has(look)) look++;
    p.look = look;
    p.color = PLAYER_COLORS[look % PLAYER_COLORS.length];
    const seats = new Set(players.map((q) => q.seat));
    let seat = 0;
    while (seats.has(seat)) seat++;
    p.seat = seat;
    this.state.players.set(client.sessionId, p);
    if (!this.state.hostId) this.state.hostId = client.sessionId;
  }

  onLeave(client) {
    const id = client.sessionId;
    this.state.players.delete(id);
    if (this.state.phase === 'casting') {
      for (const [role, owner] of [...this.state.cast.entries()]) if (owner === id) this.state.cast.delete(role);
    }
    if (this.state.hostId === id) {
      const next = this.state.players.keys().next();
      this.state.hostId = next.done ? '' : next.value;
    }
    if (this.state.phase === 'show') this.checkAllSubmitted();
  }

  onDispose() {
    this.timers.forEach(clearTimeout);
    roomsByCode.delete(this.state.code);
  }

  // ---- helpers ------------------------------------------------------------

  clip() { return getClip(this.state.clipId); }
  isHost(client) { return client.sessionId === this.state.hostId; }

  later(ms, fn) { this.timers.push(setTimeout(fn, ms)); }
  clearTimers() { this.timers.forEach(clearTimeout); this.timers = []; }

  /**
   * Give every open role to the player holding the fewest roles, keeping the
   * two voices of a scene on different players whenever possible.
   */
  autoAssign() {
    const ids = [...this.state.players.keys()];
    if (!ids.length) return;
    const clip = this.clip();
    const count = new Map(ids.map((id) => [id, 0]));
    this.state.cast.forEach((owner) => count.set(owner, (count.get(owner) || 0) + 1));
    for (const role of rolesOf(clip)) {
      if (this.state.cast.has(role.key)) continue;
      const taken = new Set(roleKeys(clip, role.part.id).map((k) => this.state.cast.get(k)).filter(Boolean));
      const pool = ids.filter((id) => !taken.has(id));
      const from = pool.length ? pool : ids;
      const pick = from.reduce((a, b) => (count.get(b) < count.get(a) ? b : a));
      this.state.cast.set(role.key, pick);
      count.set(pick, count.get(pick) + 1);
    }
  }

  castIds() {
    return new Set([...this.state.cast.values()].filter((id) => this.state.players.has(id)));
  }

  resetRound() {
    this.clearTimers();
    this.state.cast.clear();
    this.state.players.forEach((p) => { p.submitted = false; });
    this.state.recordings.clear();
    this.audio.clear();
    this.state.showStart = 0;
    this.state.premiereStart = 0;
  }

  checkAllSubmitted() {
    const cast = [...this.castIds()];
    if (cast.length === 0) { this.startPremiere(); return; }
    if (cast.every((id) => this.state.players.get(id).submitted)) this.startPremiere();
  }

  startPremiere() {
    const clip = this.clip();
    if (!clip) return;
    this.clearTimers();
    this.state.premiereStart = Date.now() + LEAD_SECONDS * 1000;
    this.state.phase = 'premiere';
    this.later(LEAD_SECONDS * 1000 + clip.duration * 1000 + 1500, () => {
      if (this.state.phase === 'premiere') this.state.phase = 'wrap';
    });
  }

  /** Called by the HTTP upload route. Returns an error string or null. */
  acceptRecording(sessionId, offset, buf, mime) {
    if (this.state.phase !== 'show') return 'not recording';
    const p = this.state.players.get(sessionId);
    if (!p) return 'unknown player';
    if (!this.castIds().has(sessionId)) return 'not in the cast';
    if (!buf?.length || buf.length > MAX_RECORDING_BYTES) return 'bad size';
    if (!Number.isFinite(offset) || Math.abs(offset) > 120) return 'bad offset';

    const take = (this.audio.get(sessionId)?.take || 0) + 1;
    this.audio.set(sessionId, { buf, mime: mime || 'audio/wav', take });
    const rec = new Recording();
    rec.playerName = p.name;
    rec.offset = offset;
    rec.url = `/api/recordings/${this.state.code}/${sessionId}?r=${this.state.round}&t=${take}`;
    this.state.recordings.set(sessionId, rec);
    p.submitted = true;
    this.checkAllSubmitted();
    return null;
  }

  getAudio(sessionId) {
    return this.audio.get(sessionId) || null;
  }
}
