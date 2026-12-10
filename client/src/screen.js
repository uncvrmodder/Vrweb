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

    // Caption strip under the video: your role, the line to say, and the
    // original's loudness. Small canvas, redrawn only while it changes.
    this.strip = document.createElement('canvas');
    this.strip.width = 1024;
    this.strip.height = 300;
    this.stripCtx = this.strip.getContext('2d');
    this.stripTex = new THREE.CanvasTexture(this.strip);
    this.stripTex.colorSpace = THREE.SRGBColorSpace;
    this.stripTex.anisotropy = 4;
    const sw = width * 0.5, sh = sw * (300 / 1024);
    this.stripMesh = new THREE.Mesh(new THREE.PlaneGeometry(sw, sh), new THREE.MeshBasicMaterial({ map: this.stripTex, toneMapped: false }));
    this.stripMesh.position.set(0, -height / 2 + sh / 2 + 0.04, 0.012);
    this.stripMesh.visible = false;
    this.group.add(this.stripMesh);
    this.stripH = sh;
    this.stripKey = '';

    this.key = '';
    this.clipId = null;
  }

  /** Fraction of the screen width the portrait video covers. */
  get videoFrac() { return this.videoMesh.scale.x / this.width; }

  load(clip) {
    if (this.clipId === clip.id) return;
    this.clipId = clip.id;
    this.clipAspect = clip.aspect;
    this.video.src = clip.video;
    this.video.poster = clip.poster || '';
    this.video.load();
    this.withStrip = null; // force a re-layout for the new clip's shape
    this.layout(false);
  }

  /** withStrip: shrink the video to leave room for the caption strip below it. */
  layout(withStrip) {
    if (this.withStrip === withStrip && this.clipAspect) return;
    this.withStrip = withStrip;
    const clip = { aspect: this.clipAspect || 576 / 1024 };
    const room = withStrip ? this.height - this.stripH - 0.12 : this.height;
    // wide (landscape) clips are capped so the side panels keep some room
    const w = Math.min(room * clip.aspect, this.width * 0.6);
    const h = w / clip.aspect;
    this.videoMesh.scale.set(w, h, 1);
    this.videoMesh.position.y = (this.height - room) / 2; // centred in the area above the strip
    this.stripMesh.visible = withStrip;
    this.key = ''; // side panels depend on the video width
  }

  drawStrip(key, fn) {
    if (key === this.stripKey) return;
    this.stripKey = key;
    const ctx = this.stripCtx;
    ctx.save();
    fn(ctx, this.strip.width, this.strip.height);
    ctx.restore();
    this.stripTex.needsUpdate = true;
  }

  /** Play the clip's own sound (true) or keep it silent (false). */
  setSound(on, volume = 1) {
    this.video.muted = !on;
    this.video.volume = volume;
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
  follow(t, from, to) {
    const v = this.video;
    v.loop = false;
    if (t < from) {
      if (!v.paused) v.pause();
      if (Math.abs(v.currentTime - from) > 0.05 && !v.seeking) v.currentTime = from;
      return;
    }
    if (t >= to) { if (!v.paused) v.pause(); return; }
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

  /** Paused on a given frame. */
  hold(t) {
    const v = this.video;
    if (!v.paused) v.pause();
    if (Math.abs(v.currentTime - t) > 0.05 && !v.seeking) v.currentTime = t;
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

/**
 * Lobby vote: one card per clip with its poster, title and votes.
 * cards: [{title, info, poster (Image|null), votes, voters: [colors], leading}]
 */
export function voteBoard(ctx, cards, footer) {
  const g = ctx.createLinearGradient(0, 0, INFO_W, INFO_H);
  g.addColorStop(0, '#1b0f3a'); g.addColorStop(1, '#4a1240');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, INFO_W, INFO_H);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 44px Georgia, serif';
  ctx.fillText('VOTE FOR TONIGHT’S CLIP', INFO_W / 2, 56);
  // one row for up to 4 clips, two rows up to 14, three beyond that
  const n = cards.length, gap = n > 14 ? 10 : 16;
  const rows = n > 14 ? 3 : n > 4 ? 2 : 1, cols = Math.ceil(n / rows);
  const cw = Math.min(230, (INFO_W - gap * (cols + 1)) / cols);
  const ch = (INFO_H - 80 - 40 - gap * (rows - 1)) / rows;
  const ph = ch - (rows > 2 ? 44 : rows > 1 ? 66 : 110); // poster height
  cards.forEach((c, i) => {
    const row = Math.floor(i / cols), col = i % cols;
    const inRow = Math.min(cols, n - row * cols);
    const x0 = (INFO_W - (cw * inRow + gap * (inRow - 1))) / 2;
    const x = x0 + col * (cw + gap), top = 76 + row * (ch + gap);
    ctx.fillStyle = c.leading ? '#ffd23f' : 'rgba(255,255,255,0.12)';
    roundRect(ctx, x - 5, top - 5, cw + 10, ch + 4, 14); ctx.fill();
    ctx.fillStyle = '#0d0a1a';
    ctx.fillRect(x, top, cw, ph);
    if (c.dice) {
      ctx.font = `${Math.min(cw, ph) * 0.6}px system-ui, sans-serif`;
      ctx.textBaseline = 'middle';
      ctx.fillText('🎲', x + cw / 2, top + ph / 2);
      ctx.textBaseline = 'alphabetic';
    } else if (c.poster) {
      // fit the poster inside the box, keeping its shape
      const k = Math.min(cw / c.poster.naturalWidth, ph / c.poster.naturalHeight);
      const w = c.poster.naturalWidth * k, h = c.poster.naturalHeight * k;
      ctx.drawImage(c.poster, x + (cw - w) / 2, top + (ph - h) / 2, w, h);
    }
    const dark = c.leading;
    ctx.textAlign = 'center';
    ctx.fillStyle = dark ? '#141024' : '#fff';
    ctx.font = `bold ${rows > 2 ? 15 : cols > 5 ? 16 : rows > 1 ? 19 : 24}px system-ui, sans-serif`;
    ctx.fillText(c.title, x + cw / 2, top + ph + (rows > 2 ? 17 : rows > 1 ? 24 : 32), cw - 8);
    let y = top + ph + (rows > 2 ? 38 : rows > 1 ? 52 : 96);
    if (rows === 1) {
      ctx.font = '18px system-ui, sans-serif';
      ctx.fillStyle = dark ? '#3a2a00' : '#bbb';
      ctx.fillText(c.info, x + cw / 2, top + ph + 56);
    }
    ctx.font = `bold ${rows > 2 ? 18 : rows > 1 ? 24 : 30}px system-ui, sans-serif`;
    ctx.fillStyle = dark ? '#141024' : '#ffd23f';
    ctx.fillText(`🗳 ${c.votes}`, x + cw / 2 - 30, y);
    c.voters.slice(0, 8).forEach((col2, k) => {
      ctx.fillStyle = col2;
      ctx.beginPath(); ctx.arc(x + cw / 2 + 18 + (k % 4) * 16, y - 16 + Math.floor(k / 4) * 15, 6, 0, Math.PI * 2); ctx.fill();
    });
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ccc';
  ctx.font = '22px system-ui, sans-serif';
  ctx.fillText(footer, INFO_W / 2, INFO_H - 12);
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

// ---- caption strip ----------------------------------------------------------

/**
 * opts: { role, length, part, t, myVoice, names: {1: name, 2: name}, volume, env, status }
 *  role/length: header text; t: clip time (null when idle); env: your take's loudness
 */
export function drawCaptionStrip(ctx, W, H, o) {
  ctx.fillStyle = '#0b0918';
  ctx.fillRect(0, 0, W, H);
  ctx.textBaseline = 'middle';
  // header: your role + how long the scene is
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd23f';
  ctx.fillText(o.role || '', 20, 26);
  ctx.textAlign = 'right';
  ctx.fillStyle = o.statusColor || '#aaa';
  ctx.fillText(o.status || o.length || '', W - 20, 26);

  // caption: the line playing now (or coming up)
  const part = o.part;
  const t = o.t;
  const now = t == null ? null : part?.lines.find((l) => t >= l.start && t < l.end);
  const next = t == null ? part?.lines.find((l) => l.v === o.myVoice) : part?.lines.find((l) => l.start >= t);
  const line = now || next;
  if (line) {
    const mine = line.v === o.myVoice;
    const who = o.names?.[line.v] || `Voice ${line.v}`;
    ctx.textAlign = 'center';
    ctx.globalAlpha = now ? 1 : 0.55;
    ctx.fillStyle = mine ? '#ffd23f' : '#ffffff';
    ctx.font = `bold ${mine ? 34 : 30}px system-ui, sans-serif`;
    const label = `${now ? '' : 'NEXT · '}${mine ? 'YOU' : who}: “${line.text}”`;
    fitText(ctx, label, W / 2, 82, W - 40, mine ? 34 : 30);
    ctx.globalAlpha = 1;
  }

  // volume meter of the original over the scene, your lines shaded
  if (!part) return;
  const x0 = 20, x1 = W - 20, y0 = 120, y1 = H - 16, mid = (y0 + y1) / 2;
  const span = part.end - part.start;
  const X = (time) => x0 + ((time - part.start) / span) * (x1 - x0);
  for (const l of part.lines) {
    ctx.fillStyle = l.v === o.myVoice ? 'rgba(255,210,63,0.22)' : 'rgba(255,255,255,0.07)';
    ctx.fillRect(X(l.start), y0, X(l.end) - X(l.start), y1 - y0);
  }
  if (o.volume) {
    ctx.fillStyle = '#4dd2ff';
    for (let time = part.start; time < part.end; time += o.volume.step) {
      const v = (o.volume.values[Math.round(time / o.volume.step)] || 0) / 100;
      const h = Math.max(2, v * (y1 - y0) * 0.95);
      ctx.fillRect(X(time), mid - h / 2, Math.max(1.5, (x1 - x0) * o.volume.step / span - 1), h);
    }
  }
  if (o.env?.length) { // your take, drawn over the original
    ctx.strokeStyle = '#ff4fd8';
    ctx.lineWidth = 3;
    ctx.beginPath();
    o.env.forEach((v, i) => {
      const x = X(part.start + i * 0.1), y = mid - v * (y1 - y0) * 0.47;
      if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y);
    });
    ctx.stroke();
  }
  if (t != null && t >= part.start && t <= part.end) {
    ctx.fillStyle = '#ff2a45';
    ctx.fillRect(X(t) - 2, y0 - 6, 4, y1 - y0 + 12);
  }
}

function fitText(ctx, text, x, y, maxW, size) {
  let s = size;
  ctx.font = `bold ${s}px system-ui, sans-serif`;
  while (ctx.measureText(text).width > maxW && s > 16) { s -= 2; ctx.font = `bold ${s}px system-ui, sans-serif`; }
  ctx.fillText(text, x, y);
}

/** Small waveform: original loudness (blue) with a take (pink) on top. */
export function miniWave(ctx, x, y, w, h, part, volume, env) {
  ctx.fillStyle = '#120f26';
  ctx.fillRect(x, y, w, h);
  const span = part.end - part.start, mid = y + h / 2;
  if (volume) {
    ctx.fillStyle = '#2f9fd0';
    for (let t = part.start; t < part.end; t += volume.step) {
      const v = (volume.values[Math.round(t / volume.step)] || 0) / 100;
      const hh = Math.max(1, v * h * 0.9);
      ctx.fillRect(x + ((t - part.start) / span) * w, mid - hh / 2, Math.max(1, (w * volume.step) / span), hh);
    }
  }
  if (env?.length) {
    ctx.fillStyle = 'rgba(255,79,216,0.75)';
    env.forEach((v, i) => {
      const hh = Math.max(1, v * h * 0.9);
      ctx.fillRect(x + ((i * 0.1) / span) * w, mid - hh / 2, Math.max(1, (w * 0.1) / span - 0.5), hh);
    });
  }
}
