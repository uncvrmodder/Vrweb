// The studio's big screen: a 16:9 info canvas (redrawn only when its text
// changes) with the portrait clip video in the middle as a VideoTexture
// (decoded by the browser, no per-frame canvas work: cheap on Quest).
import * as THREE from 'three';
import { roundRect, fitText } from './panel.js';

export const INFO_W = 1024;
export const INFO_H = 576;
const INFO_SHARP = 2; // canvases are drawn this many times bigger than their layout size, for crisp text
const STRIP_W = 1024, STRIP_H = 300, STRIP_SHARP = 1.5;

export class BigScreen {
  constructor({ width, height, position }) {
    this.width = width;
    this.height = height;
    this.group = new THREE.Group();
    this.group.position.copy(position);

    this.canvas = document.createElement('canvas');
    this.canvas.width = INFO_W * INFO_SHARP;
    this.canvas.height = INFO_H * INFO_SHARP;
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
    this.strip.width = STRIP_W * STRIP_SHARP;
    this.strip.height = STRIP_H * STRIP_SHARP;
    this.stripCtx = this.strip.getContext('2d');
    this.stripTex = new THREE.CanvasTexture(this.strip);
    this.stripTex.colorSpace = THREE.SRGBColorSpace;
    this.stripTex.anisotropy = 4;
    const sw = width * 0.5, sh = sw * (STRIP_H / STRIP_W);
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
    ctx.setTransform(STRIP_SHARP, 0, 0, STRIP_SHARP, 0, 0);
    ctx.clearRect(0, 0, STRIP_W, STRIP_H);
    fn(ctx, STRIP_W, STRIP_H);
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
    ctx.setTransform(INFO_SHARP, 0, 0, INFO_SHARP, 0, 0);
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
  ctx.shadowColor = 'rgba(255,120,40,0.55)'; ctx.shadowBlur = 24;
  fitText(ctx, 'DUB NIGHT LIVE', INFO_W / 2, 160, INFO_W - 80, '600 88px Fredoka, Nunito, sans-serif');
  ctx.shadowBlur = 0;
  ctx.fontKerning = 'auto';
  lines.forEach(([text, color = '#fff', size = 30], i) => {
    ctx.fillStyle = color;
    fitText(ctx, text, INFO_W / 2, 240 + i * 46, INFO_W - 80, `800 ${size}px Nunito, system-ui, sans-serif`);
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
  fitText(ctx, 'VOTE FOR TONIGHT’S CLIP', INFO_W / 2, 56, INFO_W - 60, '600 46px Fredoka, Nunito, sans-serif');
  ctx.fontKerning = 'auto';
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
    if (c.secret) {
      ctx.font = `${Math.min(cw, ph) * 0.55}px Nunito, system-ui, sans-serif`;
      ctx.textBaseline = 'middle';
      ctx.fillText('🤫', x + cw / 2, top + ph / 2);
      ctx.textBaseline = 'alphabetic';
    } else if (c.dice) {
      ctx.font = `${Math.min(cw, ph) * 0.6}px Nunito, system-ui, sans-serif`;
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
    fitText(ctx, c.title, x + cw / 2, top + ph + (rows > 2 ? 17 : rows > 1 ? 24 : 32), cw - 8, `800 ${rows > 2 ? 15 : cols > 5 ? 16 : rows > 1 ? 19 : 24}px Nunito, system-ui, sans-serif`);
    let y = top + ph + (rows > 2 ? 38 : rows > 1 ? 52 : 96);
    if (rows === 1) {
      ctx.font = '600 18px Nunito, system-ui, sans-serif';
      ctx.fillStyle = dark ? '#3a2a00' : '#bbb';
      ctx.fillText(c.info, x + cw / 2, top + ph + 56);
    }
    // the vote count, then a dot in each voter's colour, centred together under the title
    const vs = rows > 2 ? 16 : rows > 1 ? 22 : 30;
    ctx.font = `800 ${vs}px Nunito, system-ui, sans-serif`;
    ctx.fillStyle = dark ? '#141024' : '#ffd23f';
    const label = `🗳 ${c.votes}`, lw = ctx.measureText(label).width;
    const dots = Math.min(4, c.voters.length), r = rows > 2 ? 4.5 : 6, dw = dots ? 8 + dots * (r * 2 + 3) : 0;
    const lx = x + cw / 2 - (lw + dw) / 2;
    ctx.textAlign = 'left';
    ctx.fillText(label, lx, y);
    c.voters.slice(0, 8).forEach((col2, k) => {
      ctx.fillStyle = col2;
      const twoRows = c.voters.length > 4;
      ctx.beginPath(); ctx.arc(lx + lw + 8 + r + (k % 4) * (r * 2 + 3), y - vs * 0.36 + (twoRows ? (Math.floor(k / 4) - 0.5) * (r * 2 + 1) : 0), r, 0, Math.PI * 2); ctx.fill();
    });
    ctx.textAlign = 'center';
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ccc';
  ctx.font = '600 22px Nunito, system-ui, sans-serif';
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
  // a column of text; shrunk as a whole if it would run off the bottom
  const col = (items, x0) => {
    const run = (k, draw) => {
      let y = 70;
      for (const [text, color = '#fff', size = 30] of items) {
        const sz = Math.round(size * k);
        ctx.fillStyle = color;
        ctx.font = `800 ${sz}px Nunito, system-ui, sans-serif`;
        ctx.textAlign = 'center';
        for (const line of wrap(ctx, text, pw - 36)) {
          if (draw) ctx.fillText(line, x0 + pw / 2, y, pw - 24);
          y += sz * 1.2;
        }
        y += 14 * k;
      }
      return y;
    };
    let k = 1;
    while (k > 0.55 && run(k, false) > INFO_H - 24) k -= 0.05;
    run(k, true);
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
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  fitText(ctx, text, pw / 2, INFO_H - 75, pw - 60, '900 34px Nunito, system-ui, sans-serif');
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
/**
 * Every word of a line with an estimated start and end time: the line's time is
 * shared out by word length (longer words take longer to say).
 */
const wordCache = new WeakMap();
export function lineWords(line) {
  if (wordCache.has(line)) return wordCache.get(line);
  const words = line.text.split(/\s+/).filter(Boolean);
  const weight = words.map((w) => w.replace(/[^\p{L}\p{N}]/gu, '').length + 2);
  const total = weight.reduce((a, b) => a + b, 0) || 1;
  let t = line.start;
  const out = words.map((w, i) => {
    const d = ((line.end - line.start) * weight[i]) / total;
    const o = { text: w, start: t, end: t + d, v: line.v };
    t += d;
    return o;
  });
  wordCache.set(line, out);
  return out;
}

const LANE_SECONDS = 4; // how much of the scene the scrolling word lane shows
const PLAYHEAD = 0.3; // where "now" sits in the lane (fraction of its width)

/**
 * The strip under the video:
 *  - your role and status
 *  - the line playing now, every word, lit up word by word as it's said
 *  - a scrolling lane with every word of the scene at its time over a small
 *    loudness wave (yours in pink), the red playhead marking "now"
 *  - a thin overview of the whole scene with your lines in yellow
 */
export function drawCaptionStrip(ctx, W, H, o) {
  ctx.fillStyle = '#0b0918';
  ctx.fillRect(0, 0, W, H);
  ctx.textBaseline = 'middle';
  ctx.font = '800 22px Nunito, system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd23f';
  ctx.fillText(o.role || '', 16, 20);
  ctx.textAlign = 'right';
  ctx.fillStyle = o.statusColor || '#aaa';
  ctx.fillText(o.status || o.length || '', W - 16, 20);

  const part = o.part;
  if (!part) return;
  const t = o.t;
  const mineV = o.myVoice;

  // 1. the current (or next) line, all of its words, karaoke style
  const now = t == null ? null : part.lines.find((l) => t >= l.start && t < l.end);
  const next = t == null ? part.lines.find((l) => l.v === mineV) : part.lines.find((l) => l.start >= t);
  const line = now || next;
  if (line) {
    const mine = line.v === mineV;
    const who = mine ? 'YOU' : o.names?.[line.v] || `Voice ${line.v}`;
    const words = lineWords(line);
    let size = 30;
    const prefix = `${now ? '' : 'NEXT · '}${who}: `;
    const measure = () => { ctx.font = `800 ${size}px Nunito, system-ui, sans-serif`; return ctx.measureText(prefix + words.map((w) => w.text).join(' ')).width; };
    // wrap onto two rows rather than shrinking the words too small
    while (measure() > (W - 32) * 2 && size > 18) size -= 2;
    const rows = measure() > W - 32 ? 2 : 1;
    const items = [{ text: prefix, color: mine ? '#ffd23f' : '#9b96c0' }, ...words.map((w) => {
      const said = now && t >= w.start, saying = now && t >= w.start && t < w.end;
      const base = mine ? '#ffd23f' : '#ffffff';
      return { text: `${w.text} `, color: saying ? '#ff4fd8' : said || !now ? base : mine ? 'rgba(255,210,63,0.45)' : 'rgba(255,255,255,0.4)' };
    })];
    ctx.font = `800 ${size}px Nunito, system-ui, sans-serif`;
    // lay the words out in rows, centred
    const lines = [[]];
    let w = 0;
    const maxW = rows === 1 ? W - 32 : (measure() / 2) + size * 2;
    for (const it of items) {
      const iw = ctx.measureText(it.text).width;
      if (w + iw > maxW && lines[lines.length - 1].length && lines.length < 2) { lines.push([]); w = 0; }
      lines[lines.length - 1].push({ ...it, w: iw });
      w += iw;
    }
    ctx.globalAlpha = now ? 1 : 0.6;
    ctx.textAlign = 'left';
    lines.forEach((row, r) => {
      const rw = row.reduce((a, b) => a + b.w, 0);
      let x = (W - rw) / 2;
      const y = (lines.length === 1 ? 64 : 52 + r * (size + 4));
      for (const it of row) { ctx.fillStyle = it.color; ctx.fillText(it.text, x, y); x += it.w; }
    });
    ctx.globalAlpha = 1;
  }

  // 2. scrolling word lane, zoomed in around "now"
  const lx0 = 16, lx1 = W - 16, ly0 = 104, ly1 = 236;
  const focus = t ?? (part.lines.find((l) => l.v === mineV)?.start ?? part.start) + 1;
  const tl = focus - LANE_SECONDS * PLAYHEAD;
  const LX = (time) => lx0 + ((time - tl) / LANE_SECONDS) * (lx1 - lx0);
  ctx.save();
  ctx.beginPath(); ctx.rect(lx0, ly0, lx1 - lx0, ly1 - ly0); ctx.clip();
  ctx.fillStyle = '#120f26';
  ctx.fillRect(lx0, ly0, lx1 - lx0, ly1 - ly0);
  const wy0 = ly0 + 46, wy1 = ly1 - 46, wmid = (wy0 + wy1) / 2; // the small wave in the middle
  for (const l of part.lines) {
    ctx.fillStyle = l.v === mineV ? 'rgba(255,210,63,0.2)' : 'rgba(255,255,255,0.06)';
    ctx.fillRect(LX(l.start), ly0, LX(l.end) - LX(l.start), ly1 - ly0);
  }
  if (o.volume) {
    ctx.fillStyle = 'rgba(77,210,255,0.8)';
    const st = o.volume.step;
    for (let time = Math.max(part.start, Math.floor(tl / st) * st); time < Math.min(part.end, tl + LANE_SECONDS); time += st) {
      const v = (o.volume.values[Math.round(time / st)] || 0) / 100;
      const h = Math.max(2, v * (wy1 - wy0));
      ctx.fillRect(LX(time), wmid - h / 2, Math.max(1.5, ((lx1 - lx0) * st) / LANE_SECONDS - 1.5), h);
    }
  }
  if (o.env?.length) {
    ctx.strokeStyle = '#ff4fd8'; ctx.lineWidth = 3; ctx.beginPath();
    o.env.forEach((v, i) => { const x = LX(part.start + i * 0.1), y = wmid - v * (wy1 - wy0) * 0.5; if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); });
    ctx.stroke();
  }
  // every word at its time: voice 1 above the wave, voice 2 below, staggered so they don't collide
  ctx.textAlign = 'left';
  for (const l of part.lines) {
    if (l.end < tl - 1 || l.start > tl + LANE_SECONDS + 1) continue;
    const mine = l.v === mineV;
    lineWords(l).forEach((wd, i) => {
      const saying = t != null && t >= wd.start && t < wd.end;
      ctx.font = `${saying ? '800 ' : '600 '}${mine ? 21 : 18}px Nunito, system-ui, sans-serif`;
      const top = l.v === 1;
      const y = top ? ly0 + 12 + (i % 2) * 22 : ly1 - 12 - (i % 2) * 22;
      ctx.fillStyle = saying ? '#ff4fd8' : mine ? '#ffd23f' : '#d8d4f0';
      ctx.fillText(wd.text, LX(wd.start), y);
    });
  }
  ctx.restore();
  // the playhead
  const px = LX(focus);
  ctx.fillStyle = t == null ? 'rgba(255,42,69,0.35)' : '#ff2a45';
  ctx.fillRect(px - 2, ly0 - 4, 4, ly1 - ly0 + 8);

  // 3. thin overview of the whole scene
  const ox0 = 16, ox1 = W - 16, oy0 = 250, oy1 = H - 12;
  const span = part.end - part.start;
  const X = (time) => ox0 + ((time - part.start) / span) * (ox1 - ox0);
  ctx.fillStyle = '#120f26';
  ctx.fillRect(ox0, oy0, ox1 - ox0, oy1 - oy0);
  for (const l of part.lines) {
    ctx.fillStyle = l.v === mineV ? 'rgba(255,210,63,0.45)' : 'rgba(255,255,255,0.12)';
    ctx.fillRect(X(l.start), oy0, X(l.end) - X(l.start), oy1 - oy0);
  }
  if (o.env?.length) {
    ctx.fillStyle = 'rgba(255,79,216,0.8)';
    const mid = (oy0 + oy1) / 2;
    o.env.forEach((v, i) => { const h = Math.max(1, v * (oy1 - oy0)); ctx.fillRect(X(part.start + i * 0.1), mid - h / 2, Math.max(1, ((ox1 - ox0) * 0.1) / span - 0.5), h); });
  }
  // the bit the lane is showing
  ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 1.5;
  ctx.strokeRect(X(Math.max(part.start, tl)), oy0 - 1, X(Math.min(part.end, tl + LANE_SECONDS)) - X(Math.max(part.start, tl)), oy1 - oy0 + 2);
  if (t != null && t >= part.start && t <= part.end) { ctx.fillStyle = '#ff2a45'; ctx.fillRect(X(t) - 1.5, oy0 - 3, 3, oy1 - oy0 + 6); }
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
