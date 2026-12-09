import { Client } from '@colyseus/sdk';

export function serverUrl() {
  if (import.meta.env.VITE_SERVER_URL) return import.meta.env.VITE_SERVER_URL.replace(/\/$/, '');
  if (import.meta.env.DEV) return `${location.protocol}//${location.hostname}:2567`;
  return location.origin; // production: server also serves the client
}

export async function connect({ name, code, size }) {
  const client = new Client(serverUrl());
  const room = code
    ? await client.joinById(code.trim().toUpperCase(), { name })
    : await client.create('dub', { name, size });
  return room;
}

export async function fetchConfig() {
  try {
    const r = await fetch(`${serverUrl()}/api/config`);
    return await r.json();
  } catch {
    return { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] };
  }
}

/** NTP-style clock offset against the room server. serverNow() ≈ Date.now() on the server. */
export class ServerClock {
  constructor(room) {
    this.room = room;
    this.offset = 0;
    this.bestRtt = Infinity;
    room.onMessage('pong', ({ t0, s }) => {
      const t1 = Date.now();
      const rtt = t1 - t0;
      // Prefer the lowest-RTT samples; slowly relax so drift can be corrected.
      if (rtt <= this.bestRtt * 1.2) {
        this.offset = s + rtt / 2 - t1;
        this.bestRtt = Math.min(this.bestRtt, rtt);
      }
      this.bestRtt *= 1.02;
    });
    for (let i = 0; i < 6; i++) setTimeout(() => this.ping(), i * 150);
    this.timer = setInterval(() => this.ping(), 5000);
  }
  ping() { this.room.send('ping', { t0: Date.now() }); }
  now() { return Date.now() + this.offset; }
  dispose() { clearInterval(this.timer); }
}
