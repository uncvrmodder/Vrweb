// Peer-to-peer voice chat over WebRTC (full mesh, fine for <= 8 players).
// Signalling goes through the Colyseus room ('signal' messages).
// The lexicographically smaller sessionId always makes the offer, so two
// peers never offer to each other at once.

export class VoiceMesh {
  constructor({ room, micStream, iceServers, onStream, onClose }) {
    this.room = room;
    this.myId = room.sessionId;
    this.iceServers = iceServers;
    this.onStream = onStream;
    this.onClose = onClose;
    this.peers = new Map(); // id -> { pc, pending: [] }
    // A separate track for chat so it can be muted without touching recording.
    this.track = micStream ? micStream.getAudioTracks()[0].clone() : null;
    this.muted = false;
    room.onMessage('signal', ({ from, data }) => this.handle(from, data));
  }

  setMuted(m) {
    this.muted = m;
    if (this.track) this.track.enabled = !m;
  }

  /** Call whenever the player list changes. */
  sync(ids) {
    for (const id of ids) {
      if (id !== this.myId && !this.peers.has(id) && this.myId < id) this.call(id);
    }
    for (const id of [...this.peers.keys()]) if (!ids.includes(id)) this.drop(id);
  }

  createPeer(id) {
    const pc = new RTCPeerConnection({ iceServers: this.iceServers });
    const peer = { pc, pending: [] };
    this.peers.set(id, peer);
    if (this.track) pc.addTrack(this.track, new MediaStream([this.track]));
    else pc.addTransceiver('audio', { direction: 'recvonly' });
    pc.onicecandidate = (e) => { if (e.candidate) this.send(id, { candidate: e.candidate.toJSON() }); };
    pc.ontrack = (e) => this.onStream(id, e.streams[0] || new MediaStream([e.track]));
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'failed') {
        this.drop(id);
        if (this.myId < id) setTimeout(() => this.call(id), 1000); // retry
      }
    };
    return peer;
  }

  async call(id) {
    if (this.peers.has(id)) return;
    const { pc } = this.createPeer(id);
    await pc.setLocalDescription(await pc.createOffer());
    this.send(id, { sdp: pc.localDescription.toJSON() });
  }

  async handle(from, data) {
    try {
      let peer = this.peers.get(from);
      if (data.sdp) {
        if (data.sdp.type === 'offer') {
          if (peer) this.drop(from); // renegotiate from scratch
          peer = this.createPeer(from);
        }
        if (!peer) return;
        await peer.pc.setRemoteDescription(data.sdp);
        for (const c of peer.pending) await peer.pc.addIceCandidate(c);
        peer.pending = [];
        if (data.sdp.type === 'offer') {
          await peer.pc.setLocalDescription(await peer.pc.createAnswer());
          this.send(from, { sdp: peer.pc.localDescription.toJSON() });
        }
      } else if (data.candidate && peer) {
        if (peer.pc.remoteDescription) await peer.pc.addIceCandidate(data.candidate);
        else peer.pending.push(data.candidate);
      }
    } catch (e) {
      console.warn('voice signalling error', e);
    }
  }

  send(to, data) { this.room.send('signal', { to, data }); }

  drop(id) {
    const p = this.peers.get(id);
    if (!p) return;
    p.pc.close();
    this.peers.delete(id);
    this.onClose?.(id);
  }

  dispose() {
    for (const id of [...this.peers.keys()]) this.drop(id);
    this.track?.stop();
  }
}
