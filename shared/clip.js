// The clips players can dub. Everything server and clients must agree on
// lives here: the video, its length, and the "parts" — the stretches of the
// clip where one player gets to talk. Outside your part you're taped up.
//
// When you press Play (and while you record) the clip plays with its original
// sound so you can talk along with it. At the premiere it plays muted, with
// everyone's takes instead.

export const CLIPS = {
  bloopers: {
    id: 'bloopers',
    title: 'Funniest Bloopers Countdown',
    video: '/clips/bloopers.mp4',
    poster: '/clips/bloopers.jpg',
    aspect: 576 / 1024, // width / height (portrait)
    duration: 68.0, // seconds
    voices: 2, // every scene is two people talking: two roles per part
    volume: '/clips/bloopers.volume.json', // loudness of the original audio, for the meter under the video
    // Captions were auto-transcribed and tidied by hand: who says what (v: 1 or 2)
    // is a best guess. Edit freely; times are in seconds of the whole clip.
    parts: [
      { id: 'p7', name: '#7 I’ll Take It', start: 0.0, end: 7.4, color: '#ff9f43', lines: [
        { v: 1, start: 0.0, end: 3.0, text: 'I will skewer you with my d***, yeah?' },
        { v: 2, start: 3.3, end: 3.8, text: 'Oh, yeah.' },
        { v: 1, start: 3.9, end: 4.7, text: 'I’ll take it.' },
        { v: 2, start: 5.0, end: 6.2, text: 'What else do you want?' },
        { v: 1, start: 6.8, end: 7.4, text: '(laughs)' },
      ] },
      { id: 'p6', name: '#6 The Magazine', start: 7.4, end: 19.0, color: '#ff5d73', lines: [
        { v: 1, start: 7.6, end: 12.9, text: 'You would try to even think about just dropping straight… and I can’t.' },
        { v: 2, start: 13.5, end: 16.6, text: '(cracks up laughing)' },
        { v: 1, start: 16.9, end: 18.6, text: 'I’m going to stay in this zone now.' },
      ] },
      { id: 'p5', name: '#5 Belching', start: 19.0, end: 30.6, color: '#7ee081', lines: [
        { v: 1, start: 19.1, end: 20.6, text: 'Oh… (laughs)' },
        { v: 2, start: 20.7, end: 21.4, text: 'Hold on one second.' },
        { v: 1, start: 21.9, end: 22.6, text: 'I’m going to wait here.' },
        { v: 2, start: 23.0, end: 23.6, text: 'Wait a second.' },
        { v: 1, start: 24.0, end: 25.5, text: 'I got caught up. I’m caught up.' },
        { v: 2, start: 25.6, end: 25.9, text: 'Hold up.' },
        { v: 1, start: 26.5, end: 27.5, text: '(belches) …about to break.' },
      ] },
      { id: 'p4', name: '#4 No Papi', start: 30.6, end: 36.0, color: '#4dd2ff', lines: [
        { v: 1, start: 30.6, end: 32.8, text: 'No Papi, no Papi, no Papi, no!' },
        { v: 2, start: 33.3, end: 34.5, text: 'He’s talking about “no Papi.”' },
      ] },
      { id: 'p3', name: '#3 Mark with a K', start: 36.0, end: 46.5, color: '#c18cff', lines: [
        { v: 1, start: 36.0, end: 37.8, text: 'That’s what I’m going to do.' },
        { v: 2, start: 40.4, end: 41.7, text: 'Mark… with a K.' },
      ] },
      { id: 'p2', name: '#2 Aaaalright', start: 46.5, end: 54.6, color: '#ffd23f', lines: [
        { v: 1, start: 46.5, end: 49.4, text: 'Destination wedding in Acapulco, June 27th.' },
        { v: 2, start: 50.6, end: 51.5, text: 'Aaaalright.' },
      ] },
      { id: 'p1', name: '#1 Toilet Incident', start: 54.6, end: 68.0, color: '#5ef0d0', lines: [
        { v: 1, start: 57.8, end: 59.5, text: 'F***in’…' },
        { v: 2, start: 60.1, end: 61.5, text: 'F***in’…' },
        { v: 1, start: 65.9, end: 68.0, text: 'F***in’… (loses it)' },
      ] },
    ],
  },

  minecon: {
    id: 'minecon',
    title: 'Favourite Block Q&A',
    video: '/clips/minecon.mp4',
    poster: '/clips/minecon.jpg',
    aspect: 576 / 1022,
    duration: 50.2,
    voices: 2,
    voiceNames: ['Fan', 'Speaker'],
    volume: '/clips/minecon.volume.json',
    parts: [
      { id: 'm1', name: 'Favourite Block', start: 0, end: 17.2, color: '#7ee081', lines: [
        { v: 1, start: 1.56, end: 4.92, text: 'What is your favourite block in Minecraft?' },
        { v: 2, start: 6.02, end: 12.86, text: 'Favourite block. I’ve got to say, I like the slime blocks because you can bounce around and do interesting stuff with that.' },
        { v: 2, start: 13.38, end: 16.76, text: 'But a diamond block, I guess. Of course.' },
      ] },
      { id: 'm2', name: 'Take It Away', start: 17.2, end: 31.5, color: '#4dd2ff', lines: [
        { v: 1, start: 17.38, end: 26.02, text: 'I’ve got one more question. If you had the power to, what block would you take away from Minecraft?' },
        { v: 2, start: 26.5, end: 28.74, text: 'Take away… that’s a really good question.' },
      ] },
      { id: 'm3', name: 'Soul Sand', start: 31.5, end: 50.2, color: '#ff9f43', lines: [
        { v: 2, start: 32.22, end: 33.64, text: 'Soul sand I find pretty annoying.' },
        { v: 2, start: 34.12, end: 38.96, text: 'The Nether is really… I always die in the Nether multiple times, I’m sure you know.' },
        { v: 2, start: 39.48, end: 40.96, text: 'But soul sand just makes it so much worse.' },
        { v: 2, start: 41.08, end: 44.58, text: 'Say you’re running away from a ghast, you get stuck on soul sand, it’s not going to end well.' },
        { v: 2, start: 44.92, end: 46.68, text: 'So maybe soul sand. I’m not too sure.' },
        { v: 1, start: 47.8, end: 48.3, text: 'Thank you.' },
        { v: 2, start: 48.68, end: 49.3, text: 'No worries.' },
      ] },
    ],
  },

  fightpromo: {
    id: 'fightpromo',
    title: 'Fight Night Promo',
    video: '/clips/fightpromo.mp4',
    poster: '/clips/fightpromo.jpg',
    aspect: 576 / 634,
    duration: 100.5,
    voices: 2,
    voiceNames: ['Trash Talker', 'Preacher'],
    volume: '/clips/fightpromo.volume.json',
    parts: [
      { id: 'f1', name: 'This Old Man', start: 0, end: 16.9, color: '#ff5d73', lines: [
        { v: 1, start: 0, end: 3.12, text: 'As far as I’m concerned, this Saturday night…' },
        { v: 1, start: 3.42, end: 4.7, text: '…there’s not even going to be a fight.' },
        { v: 1, start: 5.32, end: 7.06, text: 'I’m going to mercy kill this old man.' },
        { v: 2, start: 7.8, end: 11.42, text: 'Derek is a very rude person, but soon he will learn manners.' },
        { v: 2, start: 12.8, end: 16.62, text: 'I will torture his body so that his soul learns to be humble.' },
      ] },
      { id: 'f2', name: 'God’s Instrument', start: 16.9, end: 39.5, color: '#ffd23f', lines: [
        { v: 1, start: 17.2, end: 21.8, text: 'I’m going to dance around him while he’s trying to hit me with his cane, old man.' },
        { v: 2, start: 23.06, end: 24.64, text: 'God chose me for this fight.' },
        { v: 2, start: 25.48, end: 30.18, text: 'God is the teacher. Derek is the student, and I am God’s instrument.' },
        { v: 2, start: 31.94, end: 35.84, text: 'When I squeeze your lungs, Derek, and you beg me for life…' },
        { v: 2, start: 36.66, end: 39.0, text: '…then your heart will open up to the Lord.' },
      ] },
      { id: 'f3', name: 'Round One', start: 39.5, end: 67.5, color: '#c18cff', lines: [
        { v: 1, start: 39.9, end: 42.1, text: 'I’m going to knock him out round one, b****.' },
        { v: 1, start: 43.06, end: 45.56, text: 'Wait. What did he say there?' },
        { v: 1, start: 46.44, end: 47.6, text: 'Look, God chose him?' },
        { v: 1, start: 49.18, end: 51.6, text: 'That doesn’t even make sense, really.' },
        { v: 2, start: 52.62, end: 66.1, text: 'When you are paralyzed from the neck down, then your family will gather around your hospital bed to see the new day.' },
      ] },
      { id: 'f4', name: 'Is This Crazy?', start: 67.5, end: 86.0, color: '#5ef0d0', lines: [
        { v: 1, start: 68.96, end: 75.68, text: 'Okay, he know we just talking here, right? I mean, we just getting people interested in the fight.' },
        { v: 1, start: 76.0, end: 78.06, text: 'Because I’m sorry, is this ***** crazy?' },
        { v: 2, start: 79.44, end: 83.36, text: 'God’s lessons are so beautiful.' },
      ] },
      { id: 'f5', name: 'Not Fair', start: 86.0, end: 100.5, color: '#ff7ad9', lines: [
        { v: 2, start: 87.66, end: 89.16, text: 'God’s lessons are beautiful.' },
        { v: 1, start: 89.56, end: 91.16, text: 'I was like, who put this fight together?' },
        { v: 1, start: 92.06, end: 98.68, text: 'If y’all got an actual crazy person for me to fight, well, that’s not fair to me.' },
        { v: 1, start: 99.22, end: 99.84, text: 'Or him.' },
      ] },
    ],
  },

  morerecords: {
    id: 'morerecords',
    title: 'More Records',
    video: '/clips/morerecords.mp4',
    poster: '/clips/morerecords.jpg',
    aspect: 576 / 1024,
    duration: 24.4,
    voices: 2,
    voiceNames: ['Guest', 'Coach'],
    volume: '/clips/morerecords.volume.json',
    parts: [
      { id: 'r1', name: 'More Successful', start: 0, end: 8.95, color: '#4dd2ff', lines: [
        { v: 1, start: 0, end: 0.78, text: 'What do you want from me?' },
        { v: 1, start: 2.12, end: 3.8, text: 'How much more successful do you want me to be?' },
        { v: 2, start: 4.36, end: 4.98, text: 'More successful.' },
        { v: 1, start: 5.58, end: 7.3, text: 'How many records can my records break?' },
        { v: 2, start: 8.0, end: 8.88, text: 'More records.' },
      ] },
      { id: 'r2', name: 'Same Beast', start: 8.95, end: 24.4, color: '#ffd23f', lines: [
        { v: 1, start: 9.5, end: 10.82, text: 'But I’m the best.' },
        { v: 2, start: 11.44, end: 14.74, text: 'But are you a different animal and the same beast?' },
        { v: 1, start: 16.4, end: 18.24, text: 'What the f*** does that mean?!' },
        { v: 2, start: 20.32, end: 20.96, text: 'You’re welcome.' },
        { v: 1, start: 22.56, end: 24.12, text: 'What the f*** is he talking about?' },
      ] },
    ],
  },
};

export const DEFAULT_CLIP_ID = 'bloopers';
export const MAX_PLAYERS = 8;
export const PLAYER_COLORS = ['#ff5d73', '#4dd2ff', '#ffd23f', '#7ee081', '#c18cff', '#ff9f43', '#5ef0d0', '#ff7ad9'];

// Seconds of countdown before a take / the premiere starts.
export const LEAD_SECONDS = 5;

export function getClip(id) {
  return CLIPS[id] || null;
}

/** Every role in a clip: one per voice per part. key = 'partId:n' (n from 1). */
export function rolesOf(clip) {
  if (!clip) return [];
  const n = clip.voices || 1;
  return clip.parts.flatMap((part) => Array.from({ length: n }, (_, i) => ({ key: `${part.id}:${i + 1}`, part, n: i + 1 })));
}

/** What a voice is called in this clip: a character name if the clip has one, else 'Voice n'. */
export function voiceLabel(clip, n) {
  return clip?.voiceNames?.[n - 1] || `Voice ${n}`;
}

/** Role keys of one part. */
export function roleKeys(clip, partId) {
  return Array.from({ length: clip.voices || 1 }, (_, i) => `${partId}:${i + 1}`);
}

/** The caption line playing at clip time t within a part, or null. */
export function lineAt(part, t) {
  return part?.lines?.find((l) => t >= l.start && t < l.end) || null;
}

/** The part playing at clip time t, or null. */
export function partAt(clip, t) {
  return clip?.parts.find((p) => t >= p.start && t < p.end) || null;
}
