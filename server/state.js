import { schema, t } from '@colyseus/schema';

export const Player = schema({
  name: t.string().default('Player'),
  color: t.string().default('#ffffff'),
  character: t.string().default(''), // clip character id, '' = audience
  submitted: t.boolean().default(false), // recording uploaded for this round
  vr: t.boolean().default(false),
  // head position (world, metres) + yaw/pitch (radians)
  x: t.number().default(0),
  y: t.number().default(1.6),
  z: t.number().default(0),
  yaw: t.number().default(0),
  pitch: t.number().default(0),
  // hand positions (VR only; zero when absent)
  lx: t.number().default(0), ly: t.number().default(0), lz: t.number().default(0),
  rx: t.number().default(0), ry: t.number().default(0), rz: t.number().default(0),
  hands: t.boolean().default(false),
  seat: t.uint8().default(0),
}, 'Player');

export const Recording = schema({
  sessionId: t.string(),
  playerName: t.string(),
  url: t.string(),
  offset: t.float64().default(0), // seconds: buffer start relative to clip time 0
}, 'Recording');

export const DubState = schema({
  code: t.string(),
  phase: t.string().default('lobby'), // lobby | casting | recording | premiere | wrap
  hostId: t.string().default(''),
  clipId: t.string().default(''),
  premiereStart: t.float64().default(0), // server epoch ms when clip time 0 plays
  round: t.uint16().default(0),
  players: t.map(Player),
  recordings: t.map(Recording), // key: character id
}, 'DubState');
