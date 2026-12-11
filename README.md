# Dub Night Live (WebXR MVP)

A multiplayer WebXR party game. 2–8 friends meet in a late-night TV studio (or on a rooftop, or a sunset beach),
split a video into 2-person scenes, and each record their voices over it in a
recording booth. Every take gets a rating, then everyone checks the results and
watches the finished dub together on the big screen.

Runs in desktop browsers and in the Meta Quest browser. Desktop and VR players
share the same rooms.

## How a round works

1. **Create a room:** the host picks how many people are coming (2–8), and the room fills to that size. In the lobby the host can change it with the + / − buttons, but never below the number of people already there. Everyone talks freely in the lobby.
2. **Vote:** everyone taps the clip they want at a console (tap again to undo), or **🎲 Random** for a surprise: if Random wins, a random clip is picked. The big screen shows every clip's poster and its votes live. The host presses **Lock in the vote**: the clip with the most votes wins, a tie is a coin flip, and if nobody voted it's a surprise pick.
   - 🤫 **Secret recording:** on every map, a small **SECRET RECORDING** button is hidden on the back of each console tablet. Pressing it votes for a clip that isn't on the vote list (press again to take it back). It only appears on the vote board once someone has found it, and Random or an empty vote never picks it.
3. **Casting:** the clip is split into scenes, and every scene is 2 people talking, so each scene has **Voice 1** and **Voice 2**. Players claim voices. A player can be in several scenes, but the 2 voices of a scene must be 2 different people. The host also picks the **map**: TV Studio, Rooftop, Sunset Beach, Snow Lodge or Space Station. When the show starts, open voices are handed out evenly.
4. **Recording booth:** each player works through their own roles at a console, in any order.
   - **Play clip** plays the scene so you can learn the lines. During your lines you hear the original; during the other voice's lines their voice is taken out and only the background music plays; when nobody is talking the original plays at full volume. The caption strip under the video shows your role, the line being said with **every word lit up as it's spoken**, a scrolling lane with every word of the scene at its time over a small loudness wave, and a thin overview of the whole scene (your lines in yellow). The **🔊 Clip sound** button switches the clip's audio off so you only hear yourself (with it on, **Play back** plays your take over the clip like the premiere will).
   - **Record** gives a 3-second countdown, then plays the scene with the original sound turned down as a guide while your mic records, so you can talk along with it.
   - After a take, **Silero VAD** (an open-source voice detector, MIT, running in the browser on onnxruntime-web) listens for where you actually talked, so music, beeps, bumps and mic hiss don't count as talking and quiet talking still does. Your take is also cleaned up: low rumble filtered out, the gaps between your words turned down, and the level evened out. If the detector can't load, scoring falls back to loudness with the mic's noise floor taken off.
   - Then you get a **rating** (how well your talking lines up with your lines, and how close your loudness is to the original). Only your own lines (the yellow parts) count: anything picked up while the other voice talks or between lines is ignored, and is cut out of your take. **Redo** to try again, **Play back** to hear it, **Keep** to send it in.
   - Voice chat is off during this phase.
5. **Results:** when every role has a kept take (or the host skips ahead), the big screen shows the overall %, a verdict like "Don't quit your day job!", and every take's score and waveform. The host presses **Watch all the clips**.
   - **Biggest Loser:** from the results on, whoever in the cast has the lowest average score (a role with no kept take counts as 0) wears a white T-shirt with **BIGGEST LOSER** in red, until the next round. They can admire it on the dressing-room mirror model.
   - **Gold medal:** the cast member with the highest average score wins: a short fanfare plays and they wear a gold medal (a gold disc with a star, on a red and blue ribbon, that swings with their wobbly body and glints now and then) with 🥇 next to their name, until the next round. There's no winner if everyone scored the same.
6. **Premiere (movie mode):** the lights shut off with a big breaker *clunk* (the sound is made in code, no file), everyone sits down in their seat and can't walk away until the end (in VR the stick and Gorilla movement are off, and your view drops to seat height), everyone holds a bucket of popcorn (desktop: click or press **E** to eat a handful; VR: squeeze grip with your free hand over the bucket to grab some, bring it to your mouth to eat it). **8 scoops** empty the bucket, and then you can **throw it** (desktop: click; VR: squeeze grip with the bucket hand, swing and let go). Everyone sees your bucket empty and fly, and the big screen grows and moves closer to the audience. A projector over the back door throws a visible beam of light with dust floating in it, and the screen's glow casts everyone's shadows on the back wall. When the clip ends the lights flicker back on and you can get up. The video plays again with all the recorded voices. When nobody is talking you hear the original at full volume; under the recorded lines you hear the clip's background music (voices removed); a line nobody recorded plays the original. The 2 avatars of the scene that's playing "talk", while live mics stay taped.
Any time, walk through the door behind the audience into the **dressing room** to change your character: colour, hat, eyes, body shape and an extra (shades, mustache, bow tie, blush, halo), or **🎲 Surprise me**. A preview of you spins on a turntable, everyone sees the change right away, and it's remembered for next time.

7. **Wrap:** free chat again, and the host can choose to watch again or start a new round.

## What's in it

| Feature | How it works |
|---|---|
| 3D studio | Three.js scene built from primitives with cheap Lambert lighting (`client/src/studio.js`) |
| Rooms of 2–8 + room codes | Colyseus room with a 4-letter code (`server/DubRoom.js`); invite links use `?room=ABCD` |
| Maps + dressing room | 5 maps built in code (`client/src/studio.js`), with painted-in shading, soft shadows, fake stage lighting (light beams and pools), rounded furniture, textured floors and walls, and instancing to keep draw calls low on Quest: TV Studio, Rooftop (city skyline, string lights, water tower), Sunset Beach (an island with the sea all round it: turquoise shallows, foam washing in and out, a jetty and rowboat, a lighthouse sweeping its beam, swaying palms, tiki torches), Snow Lodge (falling snow, northern lights, mountains and pine forest all round, a campfire with sparks, lanterns throwing light cones, a snowman, a chairlift, and a log-cabin dressing room with a smoking chimney) and Space Station (big windows onto the turning Earth, the moon, a nebula and a drifting satellite, ceiling lamps with light shafts, a hologram table, cargo crates, a shuttle pod, blinking server racks and an airlock dressing room). Each has a dressing room behind the audience with a menu, mirror bulbs and a turntable preview (`drawDressing` in `client/src/consoleUi.js`, looks in `shared/looks.js`) |
| Avatars | Original cartoon blobs with cartoon (toon) shading and an outline, a soft mottled, bumpy skin texture, eyebrows that lift when talking, shiny blinking eyes, sneakers and a soft shadow. The body is jelly (a world-space wobble in the vertex shader): the belly trails behind when you move, wobbles back when you stop and squashes and bounces when you land a jump. Arms have an upper arm, an elbow and a forearm, and end in real cartoon hands (a palm, three fingers and a thumb); they reach for your VR controllers, hold the popcorn bucket, or hang and swing as you walk. Each has a colour, one of 8 skin patterns (plain, spots, stripes, cow, galaxy, hearts, slime, tiger), one of 9 things worn on the back or nothing (angel wings, bat wings and fairy wings that flap, faster in the air; a cape that flutters as you run; a jetpack whose flames roar when you jump; dino spikes down the head and back; a backpack; a wagging tail; a turtle shell), one of 14 hats (cap, beanie, top hat, party hat, crown, propeller, chef hat, headphones, cowboy hat, Viking helmet, wizard hat, bunny ears, pirate tricorn, flower crown) or none, 4 eye styles, 3 body shapes and 11 extras (shades, mustache, bow tie, blush, halo, clown nose, monocle, scarf, eye patch, star specs, and **the Chicken**: a yellow beak in two halves that opens when you talk, and a red wattle that wobbles under it). The head is hinged at the back like a lid, so when you talk it tips up and down, opening a big mouth (tongue and teeth inside) between head and body. X-shaped tape seals it when you're muted (`client/src/avatar.js`) |
| Voice chat | Peer-to-peer WebRTC audio placed in 3D (`client/src/voice.js`). Muting is enforced twice: your own client turns off your mic, and every other client turns your volume to zero when it isn't your turn |
| Clips | 20 clips in `client/public/clips/` (Bloopers Countdown, Favourite Block Q&A, Fight Night Promo, More Records, Pringles Commercial, Bubble-Blowing Baby, DoodleBob, The Maniac, Hero League, McLovin, Who Are You?, Shirt Fight, Surprise!, Super Suit, Celebrity Interview, Skadoosh, Random Inspection, The Muffin Man, Penguins, plus the hidden Secret Recording), each with its original sound, a background-music track with the voices removed (`<id>.bg.m4a`, made with Demucs), a poster and a volume curve. Their scenes, lines, character names and timings are in `shared/clip.js` |
| Big screen | The portrait video plays as a video texture, kept in sync by nudging playback speed. Side panels show who's on now and who's next (`client/src/screen.js`) |
| Recording | An AudioWorklet captures the mic on the audio clock. Only your scene is kept, as a small 16 kHz WAV with its exact clip offset (`client/src/audio.js`) |
| Ratings | Each take is scored from 0–100%: 70% timing (talking during your lines) and 30% loudness match with the original (`client/src/score.js`) |
| Gorilla Tag movement | A **🦍 Gorilla Tag Movement** button at the top of every console. In VR it replaces stick movement: push your hands against the floor, walls, ceiling or stage to move, swing and let go to fling yourself, and gravity brings you down. Your body sits low like a gorilla, and other players see you with no legs. The choice is remembered (`client/src/gorilla.js`) |
| Reactions | 😂 👏 😮 🔥: keys 1–4 on desktop, A/B/X/Y on Quest, or console buttons |
| Collisions | Every map registers its furniture and props as simple solid shapes (boxes and upright cylinders, `solid()` / `solidRound()` in `client/src/studio.js`). You bump into seats, consoles, the desk, couch, cameras, palms, the water tower and so on; you can step up onto anything low (the stage's side steps, then the stage, the turntable) but not straight up the front of the stage; Gorilla Tag hands can grab all of them; other players' legs stand on whatever they're on; thrown popcorn buckets land on top of things. Nothing floats: lamps stand on stands, trusses hang from the ceiling, light strings hang on cables tied to poles and trunks, the projector sits on a shelf |
| UI text | Two free (OFL) fonts bundled with `@fontsource`: **Nunito** for everything you read, **Fredoka** for titles. The game waits for them before drawing. Every console, the big screen and name tags are drawn at 1.5–2× resolution so text stays sharp up close in VR, and long text shrinks to fit its button or box instead of running off the edge (`fitText` in `client/src/panel.js`) |
| Lighting | **Volumetric light beams** (a cone shader that's brightest through its middle and fades at the edges, with drifting haze and dust specks, `client/src/volumetric.js`) on the stage lights, follow-spots and the projector; **real-time shadows** from one key light (soft PCF shadow map, 2048 on desktop, 1024 in VR) cast by furniture, props and players; **ambient occlusion** on desktop (three.js GTAO post-processing). A **✨ Graphics HIGH/LOW** button on every console turns shadows and AO off for slower headsets. WebXR can't run post-processing, so in VR the baked soft shadows stand in for AO |

## Performance notes

- No real-time spotlights or point lights: one hemisphere light and one shadow-casting directional light, with Lambert materials. Light beams are faked with a cheap additive shader, not ray-marched fog. Graphics LOW turns the shadow map and AO off.
- The voice detector (about 13 MB of WebAssembly and model) only downloads the first time someone records.
- The video is decoded by the browser, so the cartoon is no longer drawn on a canvas every frame. The info panels and consoles redraw only when their text changes.
- Quest foveated rendering is on, and the desktop pixel ratio is capped at 1.5.
- Avatars share geometry and materials. Player positions are sent only when the player moves (20 Hz max, plus a 1 Hz heartbeat).
- Render's free plan sleeps when idle and adds a slow first load. A paid instance in the region closest to your players removes most network lag.

## Adding a clip

Put a video in `client/public/clips/`. Keep its audio (the booth plays it): `ffmpeg -i in.mp4 -movflags +faststart out.mp4`. Then add an entry to `CLIPS` in `shared/clip.js` with its `aspect`, `duration`, `voices` (people talking per scene), optional `voiceNames`, `poster`, `volume`, `bg` and `parts` (back-to-back time ranges, each with both voices' `lines`). It shows up in the vote automatically. To make the background track: `pip install demucs`, then `python -m demucs --two-stems=vocals -n htdemucs clip.wav` and encode `no_vocals.wav` with `ffmpeg -i no_vocals.wav -ac 1 -c:a aac -b:a 64k <id>.bg.m4a`.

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

- **Desktop:** click to capture the mouse, WASD to move, Space to jump, click console buttons with the crosshair, 1–4 to react, M to mute, Esc to release the mouse.
- **Quest:** left stick to move, right stick to snap-turn, push the right stick up (or click either stick) to jump, trigger to press console buttons, A/B/X/Y to react.

## Tests

```bash
npm test
```

Server integration tests run a real Colyseus server with SDK clients. They cover
codes, host-only actions, one role per player, upload validation, the premiere
start time, host handoff, signalling relay, clock ping, the 8-player cap, dressing-room looks, the host's map pick and the 🎲 Random vote. Unit tests check that only your own lines count toward your score. Unit tests cover Gorilla Tag movement and the walls and doorway of the dressing room.

## Deploying

- **Simplest:** one Node host (Render, Fly.io, Railway). Build, then `npm start`. The server serves the client, the API, and WebSockets on `PORT`.
- **Split:** put the static client (`npm run build` → `dist/`) on Netlify or Vercel with `VITE_SERVER_URL=https://your-game-server` set at build time. Run the server on a Node host. Netlify and Vercel can't run Colyseus themselves, because it needs a long-running process. Set `CORS_ORIGIN` on the server to your client's origin.
- **Voice behind strict networks:** set `TURN_URL` (comma-separated), `TURN_USERNAME` and `TURN_CREDENTIAL` on the server to add a TURN relay to the ICE config.

## Known limits / next steps

- Recordings are kept in server memory per room and vanish when the room closes.
- Sync accounts for audio output latency but not mic input latency (usually under 20 ms).
- The voice mesh is peer-to-peer. That works for 8 players; an SFU would be needed for more.
- Not built yet: voting and awards, leaderboard, hand tracking, GLB avatars.
- The background music is separated by an AI tool, so some clips may keep a faint trace of the voices or sound a bit watery.
- The clips are other people's footage. Keep the repository private, or swap in a clip you have the rights to, before sharing publicly.
