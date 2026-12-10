import { schema, t } from '@colyseus/schema';

export const Player = schema({
  name: t.string().default('Player'),
  color: t.string().default('#ffffff'),
  look: t.uint8().default(0), // which hat / avatar style
  submitted: t.boolean().default(false), // has kept a take for every role this round
  booth: t.string().default(''), // role key being recorded right now ('' = not recording)
  vote: t.string().default(''), // clip id this player voted for in the lobby ('' = no vote yet)
  vr: t.boolean().default(false),
  gorilla: t.boolean().default(false), // uses Gorilla Tag movement: shown with no legs
  // head position (world, metres) + yaw/pitch (radians)
  x: t.float32().default(0),
  y: t.float32().default(1.6),
  z: t.float32().default(0),
  yaw: t.float32().default(0),
  pitch: t.float32().default(0),
  // hand positions (VR only)
  hands: t.boolean().default(false),
  lx: t.float32().default(0), ly: t.float32().default(0), lz: t.float32().default(0),
  rx: t.float32().default(0), ry: t.float32().default(0), rz: t.float32().default(0),
  seat: t.uint8().default(0),
}, 'Player');

export const Recording = schema({
  sessionId: t.string(),
  playerName: t.string(),
  url: t.string(),
  offset: t.float64().default(0), // seconds: audio sample 0 relative to clip time 0
  score: t.float32().default(0), // 0–100: how well the take matches the original line timing + loudness
  env: t.string().default(''), // the take's loudness over the scene (comma-separated 0–100, every 0.1 s), for the results waveform
}, 'Recording');

export const DubState = schema({
  code: t.string(),
  phase: t.string().default('lobby'), // lobby | casting | record | results | premiere | wrap
  hostId: t.string().default(''),
  maxPlayers: t.uint8().default(8), // how many people are coming (host picks 2–8)
  clipId: t.string().default(''),
  round: t.uint16().default(0),
  premiereStart: t.float64().default(0), // server epoch ms of clip time 0 in the premiere
  players: t.map(Player),
  cast: t.map('string'), // role key ('partId:n') -> sessionId
  recordings: t.map(Recording), // role key -> the take that player kept
}, 'DubState');
