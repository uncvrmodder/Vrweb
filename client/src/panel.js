// Interactive in-world screens: a canvas texture on a plane with clickable
// button rectangles. Works with VR controller rays and the desktop crosshair
// (both just hand us the hit UV).
import * as THREE from 'three';

// The UI's fonts (both free, OFL): Nunito, round and easy to read even small
// and far away in a headset, and Fredoka, a chunky rounded display face for
// titles. They're bundled (see main.js), and the game waits for them to load
// before drawing anything.
export const UI_FONT = 'Nunito, system-ui, sans-serif';
export const TITLE_FONT = 'Fredoka, Nunito, system-ui, sans-serif';
export function loadFonts() {
  if (!document.fonts?.load) return Promise.resolve();
  const faces = ['400 20px Nunito', '600 20px Nunito', '700 20px Nunito', '800 20px Nunito', '900 20px Nunito', '500 20px Fredoka', '600 20px Fredoka', '700 20px Fredoka'];
  return Promise.race([Promise.all(faces.map((f) => document.fonts.load(f))), new Promise((r) => setTimeout(r, 3000))]).catch(() => {});
}

/** Is this colour light (so text on it should be dark, and light text needs a shadow)? */
function isLight(color) {
  const m = /^#([0-9a-f]{6})$/i.exec(color);
  if (!m) return false;
  const n = parseInt(m[1], 16);
  return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) > 150;
}

/**
 * Write `text` at (x, y) in `font`, shrinking the font size (not squashing the
 * letters) until it fits in maxW. Returns the size used.
 */
export function fitText(ctx, text, x, y, maxW, font) {
  const m = /(\d+(?:\.\d+)?)px/.exec(font);
  let size = m ? Number(m[1]) : 24;
  const min = Math.max(10, size * 0.55);
  ctx.font = font;
  ctx.fontKerning = /Fredoka/.test(font) ? 'none' : 'auto';
  while (size > min && ctx.measureText(text).width > maxW) { size -= 1; ctx.font = font.replace(/\d+(?:\.\d+)?px/, `${size}px`); }
  ctx.fillText(text, x, y, maxW); // (only squashes if even the smallest size won't fit)
  return size;
}

export class Panel {
  /**
   * px: the drawing's width in layout units (draw code uses these). The canvas
   * itself is `sharp` times bigger, so text stays crisp up close in VR.
   */
  constructor({ width, height, px = 1024, sharp = 2, draw }) {
    this.sharp = sharp;
    this.lw = px;
    this.lh = Math.round(px * (height / width));
    this.canvas = document.createElement('canvas');
    this.canvas.width = this.lw * sharp;
    this.canvas.height = this.lh * sharp;
    this.ctx = this.canvas.getContext('2d');
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.anisotropy = 4;
    this.mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(width, height),
      new THREE.MeshBasicMaterial({ map: this.texture, toneMapped: false }),
    );
    this.mesh.userData.panel = this;
    this.drawFn = draw;
    this.buttons = [];
    this.hover = null;
    this.onClick = null;
    this.dirty = true;
  }

  get W() { return this.lw; }
  get H() { return this.lh; }

  redraw() {
    const { ctx } = this;
    this.buttons = [];
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.setTransform(this.sharp, 0, 0, this.sharp, 0, 0);
    this.drawFn(ctx, this);
    this.texture.needsUpdate = true;
    this.dirty = false;
  }

  update() { if (this.dirty) this.redraw(); }

  /** Registers + draws a button. Call from inside draw(). */
  button(id, x, y, w, h, label, { color = '#ffd23f', text = '#1a1206', disabled = false, font = `800 34px ${UI_FONT}`, selected = false, dimmed = 0.35 } = {}) {
    const { ctx } = this;
    const hovered = this.hover === id && !disabled;
    ctx.save();
    ctx.globalAlpha = disabled ? dimmed : 1;
    ctx.fillStyle = color;
    roundRect(ctx, x, y, w, h, 14);
    ctx.fill();
    // a soft sheen on top and shade at the bottom, so buttons look pressable
    const sheen = ctx.createLinearGradient(0, y, 0, y + h);
    sheen.addColorStop(0, 'rgba(255,255,255,0.16)'); sheen.addColorStop(0.5, 'rgba(255,255,255,0)'); sheen.addColorStop(1, 'rgba(0,0,0,0.14)');
    ctx.fillStyle = sheen;
    ctx.fill();
    if (hovered || selected) {
      ctx.lineWidth = 6;
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();
    }
    ctx.fillStyle = text;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    // light text gets a soft shadow so it stands off bright buttons
    if (!isLight(text)) { ctx.shadowColor = 'rgba(0,0,0,0.45)'; ctx.shadowOffsetY = 2; ctx.shadowBlur = 3; }
    const lines = String(label).split('\n');
    // one size for every line: the biggest that fits the button's width and height
    let size = Number(/(\d+(?:\.\d+)?)px/.exec(font)?.[1]) || 30;
    const sized = (s) => font.replace(/\d+(?:\.\d+)?px/, `${s}px`);
    ctx.font = font;
    const widest = () => Math.max(...lines.map((l) => ctx.measureText(l).width));
    while (size > 11 && (widest() > w - 12 || size * 1.18 * lines.length > h - 6)) { size -= 1; ctx.font = sized(size); }
    const lineH = size * 1.18;
    lines.forEach((l, i) => ctx.fillText(l, x + w / 2, y + h / 2 + (i - (lines.length - 1) / 2) * lineH + size * 0.04, w - 12));
    ctx.restore();
    if (!disabled) this.buttons.push({ id, x, y, w, h });
  }

  hitTest(uv) {
    const x = uv.x * this.W, y = (1 - uv.y) * this.H;
    const b = this.buttons.find((b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h);
    return b ? b.id : null;
  }

  setHover(id) {
    if (id !== this.hover) { this.hover = id; this.dirty = true; }
  }
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** A floating text label (name tags, the tape sign): drawn at double size so it stays sharp. */
export function textSprite(text, { color = '#ffffff', bg = 'rgba(12,10,28,0.8)', height = 0.18, font = `800 112px ${UI_FONT}` } = {}) {
  const H = 160;
  const c = document.createElement('canvas');
  const ctx = c.getContext('2d');
  ctx.font = font;
  const w = Math.ceil(ctx.measureText(text).width) + 96;
  c.width = w; c.height = H;
  ctx.font = font;
  if (bg) {
    ctx.fillStyle = bg; roundRect(ctx, 4, 4, w - 8, H - 8, (H - 8) / 2); ctx.fill();
    ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(255,255,255,0.18)'; ctx.stroke();
  }
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  // a dark outline keeps it readable over anything
  ctx.lineJoin = 'round'; ctx.lineWidth = 10; ctx.strokeStyle = 'rgba(0,0,0,0.55)';
  ctx.strokeText(text, w / 2, H / 2 + 6);
  ctx.fillStyle = color;
  ctx.fillText(text, w / 2, H / 2 + 6);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthWrite: false, toneMapped: false }));
  s.scale.set(height * (w / H), height, 1);
  return s;
}
