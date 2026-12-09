// The one playable clip for the MVP: an original cartoon, drawn live in the
// browser (client/src/clipRenderer.js) with a synthesized music + SFX track
// that contains no voices (client/src/soundtrack.js).
//
// Everything that has to agree between server and clients lives here:
// characters, the script and its timing, and the clip length.

export const CLIPS = {
  'midnight-snack': {
    id: 'midnight-snack',
    title: 'Midnight Snack',
    logline: 'A raccoon in a necktie raids the kitchen at 3 a.m.',
    duration: 43, // seconds
    characters: [
      { id: 'gus', name: 'GUS', blurb: 'A grumpy toaster', color: '#e8a33d' },
      { id: 'pearl', name: 'PEARL', blurb: 'A very dramatic avocado', color: '#7fbf4d' },
      { id: 'chip', name: 'CHIP', blurb: 'A raccoon "snack inspector"', color: '#8a8fa3' },
      { id: 'dolores', name: 'DOLORES', blurb: 'The wise old fridge', color: '#6fb7d9' },
    ],
    // start/end in seconds of clip time
    lines: [
      { c: 'gus', start: 2.5, end: 5.0, text: 'Three a.m. Again. Who keeps opening the fridge?' },
      { c: 'dolores', start: 5.3, end: 7.8, text: "Not me, sweetie. I'm a fridge. I don't have hands." },
      { c: 'pearl', start: 8.2, end: 10.5, text: 'Gus! Gus! Something is in the cereal cabinet!' },
      { c: 'gus', start: 10.8, end: 12.8, text: "If it's the cat again, I'm calling the toaster union." },
      { c: 'chip', start: 13.2, end: 16.0, text: 'Nobody panic! I am a licensed snack inspector!' },
      { c: 'pearl', start: 16.4, end: 18.6, text: 'That is a raccoon wearing a tiny necktie.' },
      { c: 'chip', start: 19.0, end: 21.8, text: "It's a business tie. I'm here on official crumb business." },
      { c: 'dolores', start: 22.2, end: 24.8, text: 'Wipe your paws, dear. I just defrosted.' },
      { c: 'gus', start: 25.2, end: 27.6, text: 'Put. The bagel. Down.' },
      { c: 'chip', start: 28.0, end: 30.8, text: 'This bagel and I have a deep emotional connection.' },
      { c: 'pearl', start: 31.2, end: 33.6, text: "I can't watch! Somebody hold my pit!" },
      { c: 'dolores', start: 34.0, end: 36.8, text: 'Fine. Everybody gets a snack. Then everybody goes to bed.' },
      { c: 'chip', start: 37.2, end: 39.2, text: 'Best. Inspection. Ever.' },
    ],
  },
};

export const DEFAULT_CLIP_ID = 'midnight-snack';

export function getClip(id) {
  return CLIPS[id] || null;
}

export const MAX_PLAYERS = 8;
