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
