// Draws the "Midnight Snack" cartoon at any clip time onto a 2D canvas.
// Pure function of time, so every client renders the same frame for the same
// clip time with no video file to stream or sync.

export const CLIP_W = 1024;
export const CLIP_H = 576;

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
const lerp = (a, b, k) => a + (b - a) * k;

function activeLine(clip, t) {
  return clip.lines.find((l) => t >= l.start && t <= l.end) || null;
}

function mouthOpen(clip, id, t) {
  const l = activeLine(clip, t);
  if (!l || l.c !== id) return 0;
  return 0.25 + 0.75 * Math.abs(Math.sin(t * 17 + id.length)) * Math.abs(Math.sin(t * 5.3));
}

function blink(t, seed) {
  const p = (t + seed) % 3.7;
  return p < 0.12 ? 0.1 : 1;
}

function eyes(ctx, x, y, gap, r, t, seed, look = 0) {
  const k = blink(t, seed);
  for (const s of [-1, 1]) {
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.ellipse(x + s * gap, y, r, r * k, 0, 0, Math.PI * 2);
    ctx.fill();
    if (k > 0.5) {
      ctx.fillStyle = '#1a1a22';
      ctx.beginPath();
      ctx.arc(x + s * gap + look * r * 0.4, y + r * 0.1, r * 0.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function mouth(ctx, x, y, w, open, color = '#3a1520') {
  ctx.fillStyle = color;
  ctx.beginPath();
  if (open > 0.05) ctx.ellipse(x, y, w, Math.max(2, w * 0.8 * open), 0, 0, Math.PI * 2);
  else { ctx.ellipse(x, y, w * 0.8, 2.5, 0, 0, Math.PI * 2); }
  ctx.fill();
}

// --- character positions (for drawing + name labels) ----------------------

function chipPos(t) {
  if (t < 13.0) return null;
  const jump = clamp((t - 13.0) / 0.9);
  const x = lerp(425, 445, jump);
  const yFeet = lerp(190, 382, ease(jump)) - Math.sin(jump * Math.PI) * 70;
  let bounce = 0;
  if (t > 37.2 && t < 39.4) bounce = Math.abs(Math.sin((t - 37.2) * 6)) * 18;
  return { x, yFeet: yFeet - bounce };
}

export function characterAnchors(t) {
  const c = chipPos(t);
  return {
    gus: { x: 195, y: 392 },
    pearl: { x: 600, y: 392 },
    chip: c ? { x: c.x, y: c.yFeet + 10 } : null,
    dolores: { x: 860, y: 548 },
  };
}

// --- scene pieces ------------------------------------------------------------

function drawRoom(ctx, t) {
  const g = ctx.createLinearGradient(0, 0, 0, CLIP_H);
  g.addColorStop(0, '#26244a');
  g.addColorStop(1, '#3b3263');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, CLIP_W, CLIP_H);
  // tiles
  ctx.strokeStyle = 'rgba(255,255,255,0.05)';
  ctx.lineWidth = 2;
  for (let y = 230; y < 380; y += 30) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(760, y); ctx.stroke(); }
  for (let x = 0; x < 760; x += 30) { ctx.beginPath(); ctx.moveTo(x, 230); ctx.lineTo(x, 380); ctx.stroke(); }
  // window + moon
  ctx.fillStyle = '#0f1430';
  ctx.fillRect(60, 40, 210, 160);
  ctx.fillStyle = '#f6f1c7';
  ctx.beginPath(); ctx.arc(205, 95, 28, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#0f1430';
  ctx.beginPath(); ctx.arc(218, 88, 24, 0, Math.PI * 2); ctx.fill();
  for (let i = 0; i < 14; i++) {
    const tw = 0.5 + 0.5 * Math.sin(t * 2 + i * 1.7);
    ctx.fillStyle = `rgba(255,255,255,${0.3 + 0.6 * tw})`;
    ctx.fillRect(70 + ((i * 53) % 190), 50 + ((i * 37) % 140), 2, 2);
  }
  ctx.strokeStyle = '#5b4a7a';
  ctx.lineWidth = 8;
  ctx.strokeRect(60, 40, 210, 160);
  ctx.beginPath(); ctx.moveTo(165, 40); ctx.lineTo(165, 200); ctx.stroke();
  // clock
  ctx.fillStyle = '#efe6d2';
  ctx.beginPath(); ctx.arc(640, 110, 34, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#222'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(640, 110); ctx.lineTo(640 + 20 * Math.cos(-Math.PI / 2 + 3 * Math.PI / 6), 110 + 20 * Math.sin(-Math.PI / 2 + 3 * Math.PI / 6)); ctx.stroke();
  const m = (t / 43) * Math.PI * 2 - Math.PI / 2;
  ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(640, 110); ctx.lineTo(640 + 28 * Math.cos(m), 110 + 28 * Math.sin(m)); ctx.stroke();
}

function drawCabinet(ctx, t) {
  const x = 320, y = 30, w = 210, h = 170;
  ctx.fillStyle = '#6b4a35';
  ctx.fillRect(x, y, w, h);
  const open = ease((t - 12.95) / 0.25);
  if (open > 0) {
    ctx.fillStyle = '#21160f';
    ctx.fillRect(x + 6, y + 6, w - 12, h - 12);
    // cereal boxes
    ctx.fillStyle = '#d94f4f'; ctx.fillRect(x + 20, y + 60, 40, 100);
    ctx.fillStyle = '#f2c94c'; ctx.fillRect(x + 150, y + 75, 38, 85);
  }
  // doors swing open (drawn foreshortened)
  const dw = (w / 2) * (1 - open * 0.85);
  ctx.fillStyle = '#8a6046';
  ctx.fillRect(x, y, dw, h);
  ctx.fillRect(x + w - dw, y, dw, h);
  ctx.fillStyle = '#d8b26e';
  if (dw > 20) {
    ctx.fillRect(x + dw - 14, y + h / 2 - 12, 5, 24);
    ctx.fillRect(x + w - dw + 9, y + h / 2 - 12, 5, 24);
  }
}

function drawCounter(ctx) {
  ctx.fillStyle = '#c9c2b8';
  ctx.fillRect(0, 380, 760, 22);
  ctx.fillStyle = '#7a5640';
  ctx.fillRect(0, 402, 760, CLIP_H - 402);
  ctx.strokeStyle = '#5b3f2f';
  ctx.lineWidth = 4;
  for (let x = 10; x < 760; x += 190) ctx.strokeRect(x, 420, 170, 140);
  ctx.fillStyle = '#d8b26e';
  for (let x = 10; x < 760; x += 190) ctx.fillRect(x + 75, 432, 20, 5);
}

function drawGus(ctx, clip, t) {
  const talk = mouthOpen(clip, 'gus', t);
  const bob = talk ? Math.sin(t * 11) * 3 : 0;
  const angry = t > 25.2 && t < 27.8;
  const x = 130, y = 290 + bob, w = 130, h = 90;
  ctx.fillStyle = '#b8bcc6';
  roundRect(ctx, x, y, w, h, 18); ctx.fill();
  ctx.fillStyle = angry ? '#e05a4a' : '#e8a33d';
  roundRect(ctx, x + 6, y + 30, w - 12, h - 36, 12); ctx.fill();
  // bread slots
  ctx.fillStyle = '#2a2a33';
  ctx.fillRect(x + 25, y - 2, 30, 8); ctx.fillRect(x + 75, y - 2, 30, 8);
  // lever
  ctx.fillStyle = '#333'; ctx.fillRect(x + w, y + 40, 12, 8);
  eyes(ctx, x + w / 2, y + 52, 22, 9, t, 0.3, angry ? 0 : -0.5);
  // grumpy brows
  ctx.strokeStyle = '#222'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(x + 32, y + 36); ctx.lineTo(x + 56, y + 42); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x + w - 32, y + 36); ctx.lineTo(x + w - 56, y + 42); ctx.stroke();
  mouth(ctx, x + w / 2, y + 72, 12, talk);
  if (angry) { // steam
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    for (let i = 0; i < 3; i++) {
      const k = ((t * 1.5 + i / 3) % 1);
      ctx.beginPath(); ctx.arc(x + 40 + i * 25, y - 10 - k * 50, 6 + k * 8, 0, Math.PI * 2); ctx.fill();
    }
  }
}

function drawPearl(ctx, clip, t) {
  const talk = mouthOpen(clip, 'pearl', t);
  const panic = (t > 8.2 && t < 10.6) || (t > 31.2 && t < 33.8);
  const shake = panic ? Math.sin(t * 40) * 3 : 0;
  const bob = talk ? Math.sin(t * 9) * 4 : 0;
  const cx = 600 + shake, cy = 330 + bob;
  ctx.fillStyle = '#3f6b2a';
  ctx.beginPath(); ctx.ellipse(cx, cy, 48, 58, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#b6dd7a';
  ctx.beginPath(); ctx.ellipse(cx, cy + 4, 40, 50, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#8a5a35';
  ctx.beginPath(); ctx.arc(cx, cy + 22, 18, 0, Math.PI * 2); ctx.fill();
  const covering = t > 31.2 && t < 33.8;
  eyes(ctx, cx, cy - 22, 15, 8, t, 1.1, Math.sin(t) * 0.8);
  // lashes
  ctx.strokeStyle = '#222'; ctx.lineWidth = 2;
  for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(cx + s * 15, cy - 31); ctx.lineTo(cx + s * 19, cy - 38); ctx.stroke(); }
  mouth(ctx, cx, cy - 4, 8, talk);
  if (covering) { // little hands over eyes
    ctx.fillStyle = '#3f6b2a';
    ctx.beginPath(); ctx.ellipse(cx - 15, cy - 22, 13, 9, 0.3, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(cx + 15, cy - 22, 13, 9, -0.3, 0, Math.PI * 2); ctx.fill();
  }
}

function drawChip(ctx, clip, t) {
  const p = chipPos(t);
  if (!p) return;
  const talk = mouthOpen(clip, 'chip', t);
  const bob = talk ? Math.sin(t * 13) * 4 : 0;
  const x = p.x, y = p.yFeet + bob;
  // tail
  ctx.fillStyle = '#6c7080';
  ctx.beginPath(); ctx.ellipse(x + 48, y - 40, 16, 40, 0.6 + Math.sin(t * 4) * 0.2, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#2d2f38';
  for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.ellipse(x + 50 + i * 6, y - 60 + i * 16, 12, 4, 0.6, 0, Math.PI * 2); ctx.fill(); }
  // body
  ctx.fillStyle = '#8a8fa3';
  ctx.beginPath(); ctx.ellipse(x, y - 45, 34, 45, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#c9ccd6';
  ctx.beginPath(); ctx.ellipse(x, y - 38, 20, 30, 0, 0, Math.PI * 2); ctx.fill();
  // necktie
  ctx.fillStyle = '#d9314a';
  ctx.beginPath(); ctx.moveTo(x - 6, y - 74); ctx.lineTo(x + 6, y - 74); ctx.lineTo(x + 8, y - 44); ctx.lineTo(x, y - 34); ctx.lineTo(x - 8, y - 44); ctx.closePath(); ctx.fill();
  // head
  const hy = y - 100;
  ctx.fillStyle = '#8a8fa3';
  ctx.beginPath(); ctx.ellipse(x, hy, 38, 32, 0, 0, Math.PI * 2); ctx.fill();
  for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(x + s * 18, hy - 22); ctx.lineTo(x + s * 32, hy - 46); ctx.lineTo(x + s * 38, hy - 16); ctx.fill(); }
  // mask
  ctx.fillStyle = '#2d2f38';
  ctx.beginPath(); ctx.ellipse(x, hy - 4, 34, 12, 0, 0, Math.PI * 2); ctx.fill();
  eyes(ctx, x, hy - 4, 14, 7, t, 2.2, 0.3);
  ctx.fillStyle = '#1a1a22';
  ctx.beginPath(); ctx.arc(x, hy + 10, 5, 0, Math.PI * 2); ctx.fill();
  mouth(ctx, x, hy + 20, 9, talk);
  // bagel in paws after snatch
  if (t > 24.9) {
    const hug = t > 28 && t < 30.8;
    drawBagel(ctx, x + (hug ? 0 : 26), y - (hug ? 52 : 46), hug ? 1.1 : 0.9);
  }
}

function drawBagel(ctx, x, y, s = 1) {
  ctx.fillStyle = '#c98a3e';
  ctx.beginPath(); ctx.ellipse(x, y, 22 * s, 13 * s, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#e8c27a';
  ctx.beginPath(); ctx.ellipse(x, y - 2 * s, 18 * s, 9 * s, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#3b3263';
  ctx.beginPath(); ctx.ellipse(x, y - 2 * s, 6 * s, 3 * s, 0, 0, Math.PI * 2); ctx.fill();
}

function drawDolores(ctx, clip, t) {
  const talk = mouthOpen(clip, 'dolores', t);
  const x = 770, y = 110, w = 190, h = 466;
  const doorOpen = ease((t - 33.8) / 0.5) * (t < 38.5 ? 1 : 1 - ease((t - 38.5) / 0.6));
  if (doorOpen > 0) {
    const glow = ctx.createRadialGradient(x + w / 2, y + 250, 10, x + w / 2, y + 250, 420);
    glow.addColorStop(0, `rgba(255,250,220,${0.55 * doorOpen})`);
    glow.addColorStop(1, 'rgba(255,250,220,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, CLIP_W, CLIP_H);
  }
  ctx.fillStyle = '#d7eef7';
  roundRect(ctx, x, y, w, h, 16); ctx.fill();
  ctx.fillStyle = '#b5d6e3';
  ctx.fillRect(x, y + 170, w, 6);
  // lower door opens to reveal light
  if (doorOpen > 0) {
    ctx.fillStyle = '#fffbe6';
    ctx.fillRect(x + 10, y + 186, w - 20, h - 196);
    ctx.fillStyle = '#e45b5b'; ctx.fillRect(x + 30, y + 230, 40, 50);
    ctx.fillStyle = '#7fbf4d'; ctx.fillRect(x + 100, y + 240, 50, 40);
    ctx.fillStyle = '#f2c94c'; ctx.fillRect(x + 40, y + 330, 110, 30);
    ctx.fillStyle = '#a9cfde';
    ctx.fillRect(x + w - (w - 20) * doorOpen * 0.2, y + 186, (w - 20) * 0.2 * doorOpen + 4, h - 196);
  }
  ctx.fillStyle = '#9ab';
  ctx.fillRect(x + 20, y + 120, 8, 40);
  if (doorOpen < 0.5) ctx.fillRect(x + 20, y + 200, 8, 60);
  // face on the freezer door
  eyes(ctx, x + w / 2, y + 60, 30, 13, t, 0.7, -0.6);
  ctx.strokeStyle = '#557'; ctx.lineWidth = 3; // reading glasses
  for (const s of [-1, 1]) { ctx.beginPath(); ctx.arc(x + w / 2 + s * 30, y + 60, 18, 0, Math.PI * 2); ctx.stroke(); }
  ctx.beginPath(); ctx.moveTo(x + w / 2 - 12, y + 60); ctx.lineTo(x + w / 2 + 12, y + 60); ctx.stroke();
  mouth(ctx, x + w / 2, y + 115, 16, talk);
  // fridge magnets
  ctx.fillStyle = '#ff7ad9'; ctx.beginPath(); ctx.arc(x + 150, y + 30, 8, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffd23f'; ctx.fillRect(x + 30, y + 140, 14, 14);
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function wrapText(ctx, text, maxW) {
  const words = text.split(' ');
  const lines = [];
  let cur = '';
  for (const w of words) {
    const next = cur ? cur + ' ' + w : w;
    if (ctx.measureText(next).width > maxW && cur) { lines.push(cur); cur = w; } else cur = next;
  }
  if (cur) lines.push(cur);
  return lines;
}

/**
 * opts:
 *  captions: boolean - show the current line as subtitles
 *  myChar: character id to highlight (recording mode)
 *  labels: { [charId]: { name, color } } - player name tags next to characters
 */
export function drawClipFrame(ctx, clip, t, opts = {}) {
  const tc = clamp(t, 0, clip.duration);
  ctx.save();
  drawRoom(ctx, tc);
  drawCabinet(ctx, tc);
  drawDolores(ctx, clip, tc);
  drawCounter(ctx);
  if (tc < 24.9) drawBagel(ctx, 445 + (tc > 14 ? 30 : 0), 372);
  drawGus(ctx, clip, tc);
  drawPearl(ctx, clip, tc);
  drawChip(ctx, clip, tc);

  // night vignette
  const v = ctx.createRadialGradient(CLIP_W / 2, CLIP_H / 2, CLIP_H * 0.4, CLIP_W / 2, CLIP_H / 2, CLIP_H);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(1, 'rgba(0,0,10,0.55)');
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, CLIP_W, CLIP_H);

  const anchors = characterAnchors(tc);
  const line = activeLine(clip, tc);
  const charById = Object.fromEntries(clip.characters.map((c) => [c.id, c]));

  // name tags under characters
  if (opts.labels) {
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.textAlign = 'center';
    for (const c of clip.characters) {
      const a = anchors[c.id];
      const lab = opts.labels[c.id];
      if (!a || !lab) continue;
      const speaking = line?.c === c.id;
      const text = `🎤 ${lab.name}`;
      const w = ctx.measureText(text).width + 22;
      ctx.globalAlpha = speaking ? 1 : 0.8;
      ctx.fillStyle = 'rgba(10,10,20,0.75)';
      roundRect(ctx, a.x - w / 2, a.y - 4, w, 30, 15); ctx.fill();
      ctx.strokeStyle = lab.color; ctx.lineWidth = speaking ? 4 : 2;
      ctx.stroke();
      ctx.fillStyle = '#fff';
      ctx.fillText(text, a.x, a.y + 18);
      ctx.globalAlpha = 1;
    }
  }

  // "this is you" marker during recording
  if (opts.myChar && anchors[opts.myChar]) {
    const a = anchors[opts.myChar];
    const by = Math.sin(t * 4) * 4;
    ctx.fillStyle = charById[opts.myChar].color;
    ctx.font = 'bold 18px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('YOU', a.x, a.y + 26 + by);
  }

  if (opts.captions && line) {
    const mine = opts.myChar && line.c === opts.myChar;
    ctx.font = `${mine ? 'bold 30px' : '24px'} system-ui, sans-serif`;
    ctx.textAlign = 'center';
    const text = `${charById[line.c].name}: ${line.text}`;
    const rows = wrapText(ctx, text, CLIP_W - 120);
    const lh = mine ? 38 : 32;
    const boxH = rows.length * lh + 18;
    ctx.fillStyle = mine ? 'rgba(255,210,63,0.92)' : 'rgba(0,0,0,0.7)';
    roundRect(ctx, 40, CLIP_H - boxH - 16, CLIP_W - 80, boxH, 12); ctx.fill();
    ctx.fillStyle = mine ? '#1a1206' : (opts.myChar ? '#bbb' : '#fff');
    rows.forEach((r, i) => ctx.fillText(r, CLIP_W / 2, CLIP_H - boxH - 16 + 34 + i * lh - (mine ? 0 : 4)));
    if (mine) { // progress bar through the line
      const k = clamp((tc - line.start) / (line.end - line.start));
      ctx.fillStyle = '#d9314a';
      ctx.fillRect(40, CLIP_H - 20, (CLIP_W - 80) * k, 6);
    }
  }

  // countdown to my next line
  if (opts.myChar) {
    const next = clip.lines.find((l) => l.c === opts.myChar && l.start > tc);
    if (next && next.start - tc < 2.5 && !(line && line.c === opts.myChar)) {
      const s = next.start - tc;
      ctx.fillStyle = 'rgba(255,210,63,0.95)';
      ctx.font = 'bold 26px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`YOUR LINE IN ${Math.ceil(s)}…  “${next.text}”`, CLIP_W / 2, 40);
    }
  }

  // title + end cards
  if (t < 2.4) {
    const a = t < 0 ? 1 : 1 - ease((t - 1.8) / 0.6);
    ctx.globalAlpha = a;
    ctx.fillStyle = 'rgba(8,6,20,0.85)';
    ctx.fillRect(0, 0, CLIP_W, CLIP_H);
    ctx.fillStyle = '#ffd23f';
    ctx.font = 'bold 72px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(clip.title.toUpperCase(), CLIP_W / 2, CLIP_H / 2);
    ctx.fillStyle = '#ccc';
    ctx.font = 'italic 24px Georgia, serif';
    ctx.fillText('a Dub Night Live original', CLIP_W / 2, CLIP_H / 2 + 50);
    ctx.globalAlpha = 1;
  }
  if (t > 39.6) {
    const a = ease((t - 39.6) / 0.8);
    ctx.globalAlpha = a;
    ctx.fillStyle = 'rgba(8,6,20,0.85)';
    ctx.fillRect(0, 0, CLIP_W, CLIP_H);
    ctx.fillStyle = '#ffd23f';
    ctx.font = 'bold 80px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('THE END', CLIP_W / 2, CLIP_H / 2);
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}
