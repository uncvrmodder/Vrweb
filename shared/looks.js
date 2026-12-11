// Character customization options, shared by the server (to check what
// players send) and the client (to draw the dressing-room menu).

export const LOOK_COLORS = [
  '#ff5d73', '#ff9f43', '#ffd23f', '#7ee081', '#2fbf71', '#5ef0d0', '#4dd2ff', '#3b6cff',
  '#c18cff', '#ff7ad9', '#a0522d', '#f5f5f5', '#8a8a99', '#333344', '#ff2a45', '#b6ff3b',
];
// (new ones go on the end, so everyone's saved look keeps its number)
export const HATS = ['Cap', 'Beanie', 'Top hat', 'Party hat', 'Crown', 'Propeller', 'Chef hat', 'Headphones', 'No hat',
  'Cowboy hat', 'Viking', 'Wizard hat', 'Bunny ears', 'Pirate hat', 'Flowers'];
export const NO_HAT = 8;
/** The order the dressing room shows hats in ("No hat" last). */
export const HAT_ORDER = HATS.map((_, i) => i).filter((i) => i !== NO_HAT).concat(NO_HAT);
export const EYES = ['Googly', 'Big', 'Sleepy', 'Mixed'];
export const BODIES = ['Classic', 'Tall', 'Round'];
export const EXTRAS = ['None', 'Shades', 'Mustache', 'Bow tie', 'Blush', 'Halo', 'Chicken',
  'Clown nose', 'Monocle', 'Scarf', 'Eye patch', 'Star specs'];
// patterns painted on the blob's skin, and things worn on its back
export const SKINS = ['Plain', 'Spots', 'Stripes', 'Cow', 'Galaxy', 'Hearts', 'Slime', 'Tiger'];
export const BACKS = ['Nothing', 'Angel wings', 'Bat wings', 'Fairy wings', 'Cape', 'Jetpack', 'Dino spikes', 'Backpack', 'Tail', 'Turtle shell'];

const pick = (v, n, fallback = 0) => (Number.isInteger(v) && v >= 0 && v < n ? v : fallback);

/** A safe copy of a look someone sent (anything invalid falls back to a default). */
export function cleanLook(m = {}) {
  return {
    color: typeof m.color === 'string' && /^#[0-9a-f]{6}$/i.test(m.color) ? m.color.toLowerCase() : null,
    look: pick(m.look, HATS.length),
    eyes: pick(m.eyes, EYES.length),
    body: pick(m.body, BODIES.length),
    extra: pick(m.extra, EXTRAS.length),
    skin: pick(m.skin, SKINS.length),
    back: pick(m.back, BACKS.length),
  };
}

/** A random look, for the "Surprise me" button. */
export function randomLook() {
  const r = (n) => Math.floor(Math.random() * n);
  return { color: LOOK_COLORS[r(LOOK_COLORS.length)], look: r(HATS.length), eyes: r(EYES.length), body: r(BODIES.length), extra: r(EXTRAS.length), skin: r(SKINS.length), back: r(BACKS.length) };
}
