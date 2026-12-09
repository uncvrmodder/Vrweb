// The clips players can dub. Everything server and clients must agree on
// lives here: the video, its length, and the "parts" — the stretches of the
// clip where one player gets to talk. Outside your part you're taped up.
//
// The video file is played muted (its audio track is removed), so every voice
// in the show comes from the players.

export const CLIPS = {
  bloopers: {
    id: 'bloopers',
    title: 'Funniest Bloopers Countdown',
    video: '/clips/bloopers.mp4',
    poster: '/clips/bloopers.jpg',
    aspect: 576 / 1024, // width / height (portrait)
    duration: 68.0, // seconds
    voices: 2, // every scene is two people talking: two roles per part
    parts: [
      { id: 'p7', name: '#7 I’ll Take It', start: 0.0, end: 7.4, color: '#ff9f43' },
      { id: 'p6', name: '#6 The Magazine', start: 7.4, end: 19.0, color: '#ff5d73' },
      { id: 'p5', name: '#5 Belching', start: 19.0, end: 30.6, color: '#7ee081' },
      { id: 'p4', name: '#4 No Papi', start: 30.6, end: 36.0, color: '#4dd2ff' },
      { id: 'p3', name: '#3 Mark with a K', start: 36.0, end: 46.5, color: '#c18cff' },
      { id: 'p2', name: '#2 Aaaalright', start: 46.5, end: 54.6, color: '#ffd23f' },
      { id: 'p1', name: '#1 Toilet Incident', start: 54.6, end: 68.0, color: '#5ef0d0' },
    ],
  },
};

export const DEFAULT_CLIP_ID = 'bloopers';
export const MAX_PLAYERS = 8;
export const PLAYER_COLORS = ['#ff5d73', '#4dd2ff', '#ffd23f', '#7ee081', '#c18cff', '#ff9f43', '#5ef0d0', '#ff7ad9'];

// Seconds of countdown before the show / premiere starts.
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

/** Role keys of one part. */
export function roleKeys(clip, partId) {
  return Array.from({ length: clip.voices || 1 }, (_, i) => `${partId}:${i + 1}`);
}

/** The part playing at clip time t, or null. */
export function partAt(clip, t) {
  return clip?.parts.find((p) => t >= p.start && t < p.end) || null;
}
