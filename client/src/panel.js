// Interactive in-world screens: a canvas texture on a plane with clickable
// button rectangles. Works with VR controller rays and the desktop crosshair
// (both just hand us the hit UV).
import * as THREE from 'three';

export class Panel {
  constructor({ width, height, px = 1024, draw }) {
    this.canvas = document.createElement('canvas');
    this.canvas.width = px;
    this.canvas.height = Math.round(px * (height / width));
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

  get W() { return this.canvas.width; }
  get H() { return this.canvas.height; }

  redraw() {
    const { ctx } = this;
    this.buttons = [];
    ctx.clearRect(0, 0, this.W, this.H);
    this.drawFn(ctx, this);
    this.texture.needsUpdate = true;
    this.dirty = false;
  }

  update() { if (this.dirty) this.redraw(); }

  /** Registers + draws a button. Call from inside draw(). */
  button(id, x, y, w, h, label, { color = '#ffd23f', text = '#1a1206', disabled = false, font = 'bold 34px system-ui, sans-serif', selected = false, dimmed = 0.35 } = {}) {
    const { ctx } = this;
    const hovered = this.hover === id && !disabled;
    ctx.save();
    ctx.globalAlpha = disabled ? dimmed : 1;
    ctx.fillStyle = color;
    roundRect(ctx, x, y, w, h, 14);
    ctx.fill();
    if (hovered || selected) {
      ctx.lineWidth = 6;
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();
    }
    ctx.fillStyle = text;
    ctx.font = font;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const lines = String(label).split('\n');
    const lineH = Math.round((Number(/(\d+)px/.exec(font)?.[1]) || 30) * 1.25);
    lines.forEach((l, i) => ctx.fillText(l, x + w / 2, y + h / 2 + (i - (lines.length - 1) / 2) * lineH, w - 10)); // squeeze long text to fit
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

export function textSprite(text, { color = '#ffffff', bg = 'rgba(10,10,25,0.75)', height = 0.18, font = 'bold 56px system-ui, sans-serif' } = {}) {
  const c = document.createElement('canvas');
  const ctx = c.getContext('2d');
  ctx.font = font;
  const w = Math.ceil(ctx.measureText(text).width) + 48;
  c.width = w; c.height = 80;
  ctx.font = font;
  if (bg) { ctx.fillStyle = bg; roundRect(ctx, 0, 0, w, 80, 40); ctx.fill(); }
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, w / 2, 42);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthWrite: false, toneMapped: false }));
  s.scale.set(height * (w / 80), height, 1);
  return s;
}
