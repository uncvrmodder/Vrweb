import test from 'node:test';
import assert from 'node:assert/strict';
import { Client } from '@colyseus/sdk';
import { createServer } from '../server/index.js';

const PORT = 25670 + Math.floor(Math.random() * 100);
const BASE = `http://localhost:${PORT}`;
let server;

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function until(fn, ms = 3000) {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    if (fn()) return;
    await wait(20);
  }
  throw new Error('timed out waiting for condition');
}

test.before(async () => {
  server = createServer();
  await server.listen(PORT);
});
test.after(async () => {
  await server.gracefullyShutdown(false);
});

test('full round: code join, casting rules, recording upload, premiere', async () => {
  const client = new Client(BASE);
  const host = await client.create('dub', { name: 'Hosty' });
  const code = host.roomId;
  assert.match(code, /^[A-Z]{4}$/);

  const guest = await new Client(BASE).joinById(code, { name: 'Guesty' });
  await until(() => host.state.players?.size === 2);
  assert.equal(host.state.hostId, host.sessionId);
  assert.notEqual(host.state.players.get(host.sessionId).color, host.state.players.get(guest.sessionId).color);

  // Only the host can choose the clip.
  guest.send('chooseClip', { clipId: 'midnight-snack' });
  await wait(150);
  assert.equal(host.state.phase, 'lobby');
  host.send('chooseClip', { clipId: 'midnight-snack' });
  await until(() => host.state.phase === 'casting');

  // One player per character.
  host.send('claim', { character: 'gus' });
  await until(() => host.state.players.get(host.sessionId).character === 'gus');
  guest.send('claim', { character: 'gus' });
  await wait(150);
  assert.equal(host.state.players.get(guest.sessionId).character, '');
  guest.send('claim', { character: 'chip' });
  await until(() => host.state.players.get(guest.sessionId).character === 'chip');

  host.send('startRecording');
  await until(() => host.state.phase === 'recording');

  // Can't upload for someone else's character.
  const wav = new Uint8Array(2000).fill(1);
  let res = await fetch(`${BASE}/api/recordings/${code}/gus?session=${guest.sessionId}&offset=-3`, { method: 'POST', body: wav, headers: { 'content-type': 'audio/wav' } });
  assert.equal(res.status, 400);

  res = await fetch(`${BASE}/api/recordings/${code}/gus?session=${host.sessionId}&offset=-3.1`, { method: 'POST', body: wav, headers: { 'content-type': 'audio/wav' } });
  assert.equal(res.status, 200);
  await until(() => host.state.recordings.has('gus'));
  assert.equal(host.state.phase, 'recording'); // still waiting for guest

  res = await fetch(`${BASE}/api/recordings/${code}/chip?session=${guest.sessionId}&offset=-2.9`, { method: 'POST', body: wav, headers: { 'content-type': 'audio/wav' } });
  assert.equal(res.status, 200);
  await until(() => host.state.phase === 'premiere');
  // Full-precision epoch ms (float32 would be off by minutes).
  assert.ok(Math.abs(host.state.premiereStart - (Date.now() + 6000)) < 500);
  assert.equal(host.state.recordings.get('chip').offset, -2.9);
  assert.equal(host.state.recordings.get('chip').playerName, 'Guesty');

  const dl = await fetch(BASE + host.state.recordings.get('gus').url);
  assert.equal(dl.status, 200);
  assert.equal((await dl.arrayBuffer()).byteLength, 2000);

  // Host leaving hands host to the guest.
  await host.leave();
  await until(() => guest.state.hostId === guest.sessionId);
  await guest.leave();
});

test('signal relay and clock ping', async () => {
  const a = await new Client(BASE).create('dub', { name: 'A' });
  const b = await new Client(BASE).joinById(a.roomId, { name: 'B' });
  const got = new Promise((r) => b.onMessage('signal', r));
  a.onMessage('pong', () => {});
  a.send('signal', { to: b.sessionId, data: { hello: 1 } });
  const msg = await got;
  assert.deepEqual(msg, { from: a.sessionId, data: { hello: 1 } });

  const pong = new Promise((r) => a.onMessage('pong', r));
  a.send('ping', { t0: 123 });
  const p = await pong;
  assert.equal(p.t0, 123);
  assert.ok(Math.abs(p.s - Date.now()) < 1000);
  await a.leave();
  await b.leave();
});

test('rejects a ninth player', async () => {
  const rooms = [];
  const first = await new Client(BASE).create('dub', { name: 'P0' });
  rooms.push(first);
  for (let i = 1; i < 8; i++) rooms.push(await new Client(BASE).joinById(first.roomId, { name: `P${i}` }));
  await assert.rejects(new Client(BASE).joinById(first.roomId, { name: 'P8' }));
  for (const r of rooms) await r.leave();
});
