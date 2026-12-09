# Dub Night Live (WebXR MVP)

A multiplayer WebXR party game. 2–8 friends meet in a late-night TV studio,
claim characters in a cartoon, record their lines over the clip with the
original voices removed, then watch the finished dub together on the big screen.

Runs in desktop browsers and in the Meta Quest browser. Desktop and VR players
share the same rooms.

## What's in the MVP

| Feature | How it works |
|---|---|
| 3D studio | Three.js scene built from primitives (`client/src/studio.js`): stage, big screen, host desk, couch, seats, lights |
| Rooms of 2–8 + room codes | Colyseus room with a 4-letter code (`server/DubRoom.js`). Join with the code or an invite link (`?room=ABCD`) |
| Avatars | Body, head with headphones, hands in VR, name tag + character badge, a ring that lights up when the player talks (`client/src/avatar.js`) |
| Voice chat | Peer-to-peer WebRTC audio placed at each avatar's head (`client/src/voice.js`). The server only relays connection setup |
| One playable clip | *Midnight Snack*, an original 43-second cartoon drawn live on a canvas (`client/src/clipRenderer.js`), with a synthesized music + SFX track that has no voices (`client/src/soundtrack.js`). Script and timing are in `shared/clip.js` |
| Character selection | The host picks the clip and players claim roles at the producer consoles. One player per role, enforced on the server |
| Synchronized recording | Each cast member records on their own (with retakes and preview). The mic is captured with an AudioWorklet on the same clock as the soundtrack, so each take stores its exact offset from clip time 0. Voice chat is muted both ways while you record |
| Synchronized premiere | The server picks a start time 6 s ahead. Clients sync their clocks to the server and schedule the soundtrack and every take on the audio clock. Everyone is moved to the seats, and player names appear next to their characters |
| Reactions | 😂 👏 😮 🔥: keys 1–4 on desktop, A/B/X/Y on Quest, or console buttons |

## Run it locally

```bash
npm install
```

Desktop development (Vite on :5173, game server on :2567):

```bash
npm run dev
```

Open http://localhost:5173 in two browser windows (or invite someone on your LAN).

Production-style, single server (also serves the built client):

```bash
npm run build
```

```bash
npm start
```

Then open http://localhost:2567.

### Testing on a Quest

WebXR and the microphone need HTTPS. Run the production-style server above, then
expose it with any HTTPS tunnel. For example:

```bash
cloudflared tunnel --url http://localhost:2567
```

Open the tunnel URL in the Quest browser and press **Enter VR**.

### Controls

- **Desktop:** click to capture the mouse, WASD to move, click console buttons with the crosshair, 1–4 to react, M to mute, Esc to release the mouse.
- **Quest:** left stick to move, right stick to snap-turn, trigger to press console buttons, A/B/X/Y to react.

## Tests

```bash
npm test
```

Server integration tests run a real Colyseus server with SDK clients. They cover
codes, host-only actions, one role per player, upload validation, the premiere
start time, host handoff, signalling relay, clock ping, and the 8-player cap.

## Deploying

- **Simplest:** one Node host (Render, Fly.io, Railway). Build, then `npm start`. The server serves the client, the API, and WebSockets on `PORT`.
- **Split:** put the static client (`npm run build` → `dist/`) on Netlify or Vercel with `VITE_SERVER_URL=https://your-game-server` set at build time. Run the server on a Node host. Netlify and Vercel can't run Colyseus themselves, because it needs a long-running process. Set `CORS_ORIGIN` on the server to your client's origin.
- **Voice behind strict networks:** set `TURN_URL` (comma-separated), `TURN_USERNAME` and `TURN_CREDENTIAL` on the server to add a TURN relay to the ICE config.

## Known limits / next steps

- Recordings are kept in server memory per room and vanish when the room closes.
- Sync accounts for audio output latency but not mic input latency. That is usually under 20 ms; a calibration step would remove it.
- The voice mesh is peer-to-peer. That works for 8 players; an SFU would be needed for more.
- Not built yet: voting and awards, leaderboard, hand tracking, GLB avatars, more clips. To add a clip, put an entry in `shared/clip.js`. A real video with a voice-free audio track can replace `drawClipFrame` with an HTML5 `<video>` texture driven by the same clip clock.
