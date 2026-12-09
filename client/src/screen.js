// The studio's big screen: a 16:9 info canvas (redrawn only when its text
// changes) with the portrait clip video in the middle as a VideoTexture
// (decoded by the browser, no per-frame canvas work: cheap on Quest).
import * as THREE from 'three';
import { roundRect } from './panel.js';

export const INFO_W = 1024;
export const INFO_H = 576;

export class BigScreen {
  constructor({ width, height, position }) {
    this.width = width;
    this.height = height;
    this.group = new THREE.Group();
    this.group.position.copy(position);

    this.canvas = document.createElement('canvas');
    this.canvas.width = INFO_W;
    this.canvas.height = INFO_H;
    this.ctx = this.canvas.getContext('2d');
    this.infoTex = new THREE.CanvasTexture(this.canvas);
    this.infoTex.colorSpace = THREE.SRGBColorSpace;
    this.infoTex.anisotropy = 4;
    const info = new THREE.Mesh(new THREE.PlaneGeometry(width, height), new THREE.MeshBasicMaterial({ map: this.infoTex, toneMapped: false }));
    this.group.add(info);

    this.video = document.createElement('video');
    this.video.muted = true; // players provide every voice
    this.video.playsInline = true;
    this.video.crossOrigin = 'anonymous';
    this.video.preload = 'auto';
    this.videoTex = new THREE.VideoTexture(this.video);
    this.videoTex.colorSpace = THREE.SRGBColorSpace;
    this.videoMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: this.videoTex, toneMapped: false }));
    this.videoMesh.position.z = 0.01;
    this.videoMesh.visible = false;
    this.group.add(this.videoMesh);

    this.key = '';
    this.clipId = null;
  }

  /** Fraction of the screen width the portrait video covers. */
  get videoFrac() { return this.videoMesh.scale.x / this.width; }

  load(clip) {
    if (this.clipId === clip.id) return;
    this.clipId = clip.id;
    this.video.src = clip.video;
    this.video.poster = clip.poster || '';
    this.video.load();
    const h = this.height, w = h * clip.aspect;
    this.videoMesh.scale.set(w, h, 1);
  }

  /** Redraw the info canvas only when `key` changes. */
  draw(key, fn) {
    if (key === this.key) return;
    this.key = key;
    const { ctx } = this;
    ctx.save();
    fn(ctx, this);
    ctx.restore();
    this.infoTex.needsUpdate = true;
  }

  showVideo(v) { this.videoMesh.visible = v; }

  /** Free-running muted loop (casting preview). */
  loop() {
    this.video.loop = true;
    this.video.playbackRate = 1;
    if (this.video.paused) this.video.play().catch(() => {});
  }

  /**
   * Keep the video at clip time `t` (seconds, from the shared clock). Small
   * drift is corrected by nudging the playback rate; big drift by seeking.
   */
  follow(t, duration) {
    const v = this.video;
    v.loop = false;
    if (t < 0) {
      if (!v.paused) v.pause();
      if (v.currentTime > 0.05 && !v.seeking) v.currentTime = 0;
      return;
    }
    if (t >= duration) { if (!v.paused) v.pause(); return; }
    if (v.paused) v.play().catch(() => {});
    if (v.seeking) return;
    const drift = v.currentTime - t;
    if (Math.abs(drift) > 0.35) {
      v.currentTime = t + 0.05; // seek a hair ahead to cover the seek time
      v.playbackRate = 1;
    } else {
      v.playbackRate = 1 - Math.max(-0.06, Math.min(0.06, drift * 0.6));
    }
  }

  stop() {
    if (!this.video.paused) this.video.pause();
  }
}

// ---- drawing helpers for the info canvas ---------------------------------

export function titleCard(ctx, lines) {
  const g = ctx.createLinearGradient(0, 0, INFO_W, INFO_H);
  g.addColorStop(0, '#1b0f3a'); g.addColorStop(1, '#4a1240');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, INFO_W, INFO_H);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 84px Georgia, serif';
  ctx.fillText('DUB NIGHT LIVE', INFO_W / 2, 160);
  lines.forEach(([text, color = '#fff', size = 30], i) => {
    ctx.fillStyle = color;
    ctx.font = `${size}px system-ui, sans-serif`;
    ctx.fillText(text, INFO_W / 2, 240 + i * 46);
  });
}

/** Side panels around the video. left/right: arrays of [text, color, size]. */
export function sidePanels(ctx, frac, left, right, accent = '#ff2a45') {
  ctx.fillStyle = '#0d0a1a';
  ctx.fillRect(0, 0, INFO_W, INFO_H);
  const vw = INFO_W * frac;
  const pw = (INFO_W - vw) / 2;
  ctx.fillStyle = accent;
  ctx.fillRect(pw - 6, 0, 6, INFO_H);
  ctx.fillRect(pw + vw, 0, 6, INFO_H);
  const col = (items, x0) => {
    let y = 70;
    for (const [text, color = '#fff', size = 30] of items) {
      ctx.fillStyle = color;
      ctx.font = `bold ${size}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      for (const line of wrap(ctx, text, pw - 40)) {
        ctx.fillText(line, x0 + pw / 2, y);
        y += size * 1.2;
      }
      y += 14;
    }
  };
  col(left, 0);
  col(right, pw + vw + 6);
}

export function bigBadge(ctx, frac, text, color) {
  const vw = INFO_W * frac, pw = (INFO_W - vw) / 2;
  ctx.fillStyle = color;
  roundRect(ctx, 20, INFO_H - 120, pw - 40, 90, 18);
  ctx.fill();
  ctx.fillStyle = '#111';
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, pw / 2, INFO_H - 75);
  ctx.textBaseline = 'alphabetic';
}

function wrap(ctx, text, maxW) {
  const words = String(text).split(' ');
  const out = [];
  let cur = '';
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w;
    if (ctx.measureText(next).width > maxW && cur) { out.push(cur); cur = w; } else cur = next;
  }
  if (cur) out.push(cur);
  return out;
}
