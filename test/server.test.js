import test from 'node:test';
import assert from 'node:assert/strict';
import { Client } from '@colyseus/sdk';
import { createServer } from '../server/index.js';
import { CLIPS, getClip, partAt, rolesOf } from '../shared/clip.js';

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
const upload = (code, session, role, offset = 1.5, body = new Uint8Array(2000).fill(1)) =>
  fetch(`${BASE}/api/recordings/${code}?session=${session}&role=${encodeURIComponent(role)}&offset=${offset}&score=46.19&env=0,10,80,30`, { method: 'POST', body, headers: { 'content-type': 'audio/wav' } });

test.before(async () => {
  server = createServer();
  await server.listen(PORT);
});
test.after(async () => {
  await server.gracefullyShutdown(false);
});

test('clip parts cover the clip in order, two voices each', () => {
  const bloopers = getClip('bloopers');
  assert.equal(partAt(bloopers, 20).id, 'p5');
  assert.equal(partAt(bloopers, 99), null);
  assert.equal(rolesOf(bloopers).length, 14, 'two voices per scene');
  assert.ok(Object.keys(CLIPS).length >= 4, 'several clips to vote on');
  for (const clip of Object.values(CLIPS)) {
    let t = 0;
    for (const p of clip.parts) {
      assert.equal(p.start, t, `${clip.id}/${p.id} starts where the last ended`);
      assert.ok(p.end > p.start);
      t = p.end;
      assert.ok(p.lines.length > 0, `${clip.id}/${p.id} has captions`);
      for (const l of p.lines) assert.ok(l.start >= p.start && l.end <= p.end && [1, 2].includes(l.v), `${clip.id}/${p.id} line inside its scene`);
      assert.deepEqual(new Set(p.lines.map((l) => l.v)), new Set([1, 2]), `${clip.id}/${p.id} both voices talk`);
    }
    assert.equal(t, clip.duration, `${clip.id} parts reach the end`);
  }
});

test('full round: codes, casting, auto-assign, show uploads, premiere', async () => {
  const host = await new Client(BASE).create('dub', { name: 'Hosty' });
  const code = host.roomId;
  assert.match(code, /^[A-Z]{4}$/);

  const guest = await new Client(BASE).joinById(code, { name: 'Guesty' });
  await until(() => host.state.players?.size === 2);
  assert.equal(host.state.hostId, host.sessionId);
  const [hp, gp] = [host.state.players.get(host.sessionId), host.state.players.get(guest.sessionId)];
  assert.notEqual(hp.look, gp.look);
  assert.notEqual(hp.color, gp.color);

  // Everyone votes on the clip; only the host can close the vote.
  let result = null;
  host.onMessage('voteResult', (m) => { result = m; });
  guest.send('vote', { clipId: 'nope' });
  host.send('vote', { clipId: 'minecon' });
  guest.send('vote', { clipId: 'bloopers' });
  await until(() => host.state.players.get(guest.sessionId).vote === 'bloopers' && hp.vote === 'minecon');
  host.send('vote', { clipId: 'minecon' }); // voting again takes it back
  await until(() => hp.vote === '');
  host.send('vote', { clipId: 'bloopers' });
  await until(() => hp.vote === 'bloopers');
  guest.send('lockVote');
  await wait(150);
  assert.equal(host.state.phase, 'lobby');
  host.send('lockVote');
  await until(() => host.state.phase === 'casting' && result);
  assert.equal(host.state.clipId, 'bloopers');
  assert.deepEqual(result, { clipId: 'bloopers', votes: 2, tie: false, random: false });
  assert.equal(hp.vote, '');

  // One player per role; two voices of a scene must be different players;
  // claiming again releases.
  host.send('claim', { role: 'p7:1' });
  await until(() => host.state.cast.get('p7:1') === host.sessionId);
  guest.send('claim', { role: 'p7:1' });
  await wait(150);
  assert.equal(host.state.cast.get('p7:1'), host.sessionId);
  host.send('claim', { role: 'p7:2' }); // same scene, same player: refused
  await wait(150);
  assert.equal(host.state.cast.has('p7:2'), false);
  guest.send('claim', { role: 'p7:2' });
  guest.send('claim', { role: 'p5:1' });
  await until(() => host.state.cast.get('p5:1') === guest.sessionId);
  assert.equal(host.state.cast.get('p7:2'), guest.sessionId);
  host.send('claim', { role: 'p7:1' });
  await until(() => !host.state.cast.has('p7:1'));

  // Guest can't start the show.
  guest.send('startShow');
  await wait(150);
  assert.equal(host.state.phase, 'casting');

  host.send('startShow');
  await until(() => host.state.phase === 'record');
  assert.equal(host.state.cast.size, 14, 'every role in all 7 scenes assigned');
  for (const p of getClip('bloopers').parts) {
    assert.notEqual(host.state.cast.get(`${p.id}:1`), host.state.cast.get(`${p.id}:2`), `two different voices in ${p.id}`);
  }

  // Booth status only for your own roles.
  const hostRoles = [...host.state.cast.entries()].filter(([, id]) => id === host.sessionId).map(([r]) => r);
  const guestRoles = [...host.state.cast.entries()].filter(([, id]) => id === guest.sessionId).map(([r]) => r);
  host.send('booth', { role: hostRoles[0] });
  await until(() => host.state.players.get(host.sessionId).booth === hostRoles[0]);
  host.send('booth', { role: guestRoles[0] });
  await wait(150);
  assert.equal(host.state.players.get(host.sessionId).booth, '');

  // Uploads: only for your own role; redoing a take replaces it.
  assert.equal((await upload(code, 'nobody', hostRoles[0])).status, 400);
  assert.equal((await upload(code, guest.sessionId, hostRoles[0])).status, 400);
  assert.equal((await upload(code, host.sessionId, hostRoles[0], 1.0)).status, 200);
  assert.equal((await upload(code, host.sessionId, hostRoles[0], 1.25)).status, 200);
  await until(() => host.state.recordings.get(hostRoles[0])?.offset === 1.25);
  assert.match(host.state.recordings.get(hostRoles[0]).url, /t=2$/);
  for (const r of hostRoles.slice(1)) assert.equal((await upload(code, host.sessionId, r, 2)).status, 200);
  await until(() => host.state.players.get(host.sessionId).submitted);
  assert.equal(host.state.phase, 'record'); // still waiting for guest
  for (const r of guestRoles) assert.equal((await upload(code, guest.sessionId, r, 3)).status, 200);
  // Everyone kept their takes: results (with ratings) come before the premiere.
  await until(() => host.state.phase === 'results');
  assert.ok(Math.abs(host.state.recordings.get(guestRoles[0]).score - 46.19) < 0.01);
  assert.equal(host.state.recordings.get(guestRoles[0]).env, '0,10,80,30');
  guest.send('watchAll'); // host only
  await wait(150);
  assert.equal(host.state.phase, 'results');
  host.send('watchAll');
  await until(() => host.state.phase === 'premiere');
  // Full-precision epoch ms (float32 would be off by minutes).
  assert.ok(Math.abs(host.state.premiereStart - (Date.now() + 5000)) < 500);
  assert.equal(host.state.recordings.size, 14);
  assert.equal(host.state.recordings.get(guestRoles[0]).playerName, 'Guesty');

  const dl = await fetch(BASE + host.state.recordings.get(guestRoles[0]).url);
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
  assert.deepEqual(await got, { from: a.sessionId, data: { hello: 1 } });

  const pong = new Promise((r) => a.onMessage('pong', r));
  a.send('ping', { t0: 123 });
  const p = await pong;
  assert.equal(p.t0, 123);
  assert.ok(Math.abs(p.s - Date.now()) < 1000);
  await a.leave();
  await b.leave();
});

test('host picks how many people are coming', async () => {
  const host = await new Client(BASE).create('dub', { name: 'H', size: 3 });
  await until(() => host.state.maxPlayers === 3);
  const b = await new Client(BASE).joinById(host.roomId, { name: 'B' });
  const c = await new Client(BASE).joinById(host.roomId, { name: 'C' });
  await assert.rejects(new Client(BASE).joinById(host.roomId, { name: 'D' }), 'room of 3 is full');
  host.send('setSize', { size: 2 }); // can't go below the 3 already here
  await wait(150);
  assert.equal(host.state.maxPlayers, 3);
  b.send('setSize', { size: 6 }); // only the host
  await wait(150);
  assert.equal(host.state.maxPlayers, 3);
  host.send('setSize', { size: 4 });
  await until(() => host.state.maxPlayers === 4);
  const d = await new Client(BASE).joinById(host.roomId, { name: 'D' });
  for (const r of [host, b, c, d]) await r.leave();
});

test('dressing room looks and the host’s map pick sync to everyone', async () => {
  const host = await new Client(BASE).create('dub', { name: 'Hosty' });
  const guest = await new Client(BASE).joinById(host.roomId, { name: 'Guesty' });
  await until(() => host.state.players?.size === 2);
  assert.equal(host.state.mapId, 'studio');

  guest.send('customize', { color: '#3b6cff', look: 2, eyes: 2, body: 1, extra: 5, skin: 4, back: 5 });
  await until(() => host.state.players.get(guest.sessionId).extra === 5);
  const gp = host.state.players.get(guest.sessionId);
  assert.deepEqual([gp.color, gp.look, gp.eyes, gp.body, gp.extra, gp.skin, gp.back], ['#3b6cff', 2, 2, 1, 5, 4, 5]);
  guest.send('customize', { color: 'red; evil', look: 99, eyes: -1 }); // junk is ignored or clamped
  await wait(150);
  assert.equal(host.state.players.get(guest.sessionId).color, '#3b6cff');

  guest.send('chooseMap', { mapId: 'beach' }); // only the host picks
  await wait(150);
  assert.equal(host.state.mapId, 'studio');
  host.send('chooseMap', { mapId: 'nowhere' });
  host.send('chooseMap', { mapId: 'rooftop' });
  await until(() => guest.state.mapId === 'rooftop');
  for (const id of ['snow', 'space']) { host.send('chooseMap', { mapId: id }); await until(() => guest.state.mapId === id); }
  host.send('chooseMap', { mapId: 'rooftop' });
  await until(() => guest.state.mapId === 'rooftop');
  await host.leave(); await guest.leave();
});

test('the 🎲 Random vote picks a random clip when it wins', async () => {
  const host = await new Client(BASE).create('dub', { name: 'Hosty' });
  const guest = await new Client(BASE).joinById(host.roomId, { name: 'Guesty' });
  await until(() => host.state.players?.size === 2);
  let result = null;
  host.onMessage('voteResult', (m) => { result = m; });
  host.send('vote', { clipId: 'random' });
  guest.send('vote', { clipId: 'random' });
  await until(() => host.state.players.get(guest.sessionId).vote === 'random');
  host.send('lockVote');
  await until(() => host.state.phase === 'casting' && result);
  assert.equal(result.random, true);
  assert.ok(CLIPS[host.state.clipId], 'a real clip was picked');
  assert.equal(result.clipId, host.state.clipId);
  await host.leave(); await guest.leave();
});

test('the secret recording wins when voted for, but Random and "nobody voted" never pick it', async () => {
  const secretId = Object.keys(CLIPS).find((id) => CLIPS[id].secret);
  assert.ok(secretId, 'there is a secret clip');
  // voted for (from the hidden button): it wins
  const host = await new Client(BASE).create('dub', { name: 'Hosty' });
  host.send('vote', { clipId: secretId });
  await until(() => host.state.players?.get(host.sessionId)?.vote === secretId);
  host.send('lockVote');
  await until(() => host.state.phase === 'casting');
  assert.equal(host.state.clipId, secretId);
  await host.leave();
  // Random and empty votes, many times over: never the secret one
  for (let i = 0; i < 12; i++) {
    const h = await new Client(BASE).create('dub', { name: 'H' });
    await until(() => h.state.players?.size === 1);
    if (i % 2) { h.send('vote', { clipId: 'random' }); await until(() => h.state.players.get(h.sessionId).vote === 'random'); }
    h.send('lockVote');
    await until(() => h.state.phase === 'casting');
    assert.notEqual(h.state.clipId, secretId);
    await h.leave();
  }
});

test('rejects a ninth player', async () => {
  const rooms = [];
  const first = await new Client(BASE).create('dub', { name: 'P0' });
  rooms.push(first);
  for (let i = 1; i < 8; i++) rooms.push(await new Client(BASE).joinById(first.roomId, { name: `P${i}` }));
  await assert.rejects(new Client(BASE).joinById(first.roomId, { name: 'P8' }));
  for (const r of rooms) await r.leave();
});
