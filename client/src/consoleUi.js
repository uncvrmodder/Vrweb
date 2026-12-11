// Draws the producer console screen for the current phase. Each button id is
// handled in Game.handleClick.
import { roundRect, fitText } from './panel.js';
import { roleKeys, voiceLabel } from '../../shared/clip.js';
import { verdict } from './score.js';
import { LOOK_COLORS, HATS, HAT_ORDER, EYES, BODIES, EXTRAS, SKINS, BACKS } from '../../shared/looks.js';
import { MAPS } from './studio.js';

export const REACTIONS = ['😂', '👏', '😮', '🔥'];

function header(ctx, P, g) {
  ctx.fillStyle = '#141024';
  ctx.fillRect(0, 0, P.W, P.H);
  ctx.fillStyle = '#ff2a45';
  ctx.fillRect(0, 0, P.W, 70);
  ctx.fillStyle = '#fff';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  fitText(ctx, `DUB NIGHT LIVE · ROOM ${g.state.code}`, 24, 37, 340, '600 25px Fredoka, Nunito, sans-serif');
  ctx.fontKerning = 'auto';
  // fancy lighting (shadows, ambient occlusion) on or off, for slower headsets
  P.button('fx', P.W - 640, 10, 140, 50, `✨ GRAPHICS\n${g.fx ? 'HIGH' : 'LOW'}`, {
    color: g.fx ? '#6a3fd1' : '#3a3358', text: '#fff', font: '800 17px Nunito, system-ui, sans-serif',
  });
  const on = g.controls.gorilla;
  P.button('gorilla', P.W - 490, 10, 230, 50, `🦍 GORILLA TAG\nMOVEMENT: ${on ? 'ON' : 'OFF'}`, {
    color: on ? '#8b5a2b' : '#3a3358', text: '#fff', font: '800 17px Nunito, system-ui, sans-serif',
  });
  P.button('mute', P.W - 250, 10, 230, 50, g.voiceMuted ? '🔇 MUTED' : '🎙 MIC ON', {
    color: g.voiceMuted ? '#555' : '#1f9d55', text: '#fff', font: '800 26px Nunito, system-ui, sans-serif',
  });
}

function title(ctx, text, sub) {
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd23f';
  fitText(ctx, text, 24, 122, 976, '600 42px Fredoka, Nunito, sans-serif');
  if (sub) {
    ctx.fillStyle = '#c9c3e0';
    fitText(ctx, sub, 24, 156, 976, '600 24px Nunito, system-ui, sans-serif');
  }
}

function playerList(ctx, g, x, y, { rowH = 38, size = 26, extra } = {}) {
  ctx.font = `600 ${size}px Nunito, system-ui, sans-serif`;
  ctx.textAlign = 'left';
  let i = 0;
  g.state.players.forEach((p, id) => {
    const yy = y + i * rowH;
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(x + 10, yy - 8, 10, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff';
    const name = p.name + (id === g.state.hostId ? ' 👑' : '') + (id === g.myId ? ' (you)' : '') + (p.vr ? ' 🥽' : '');
    ctx.fillText(name, x + 30, yy);
    if (extra) {
      const [text, color] = extra(p, id);
      ctx.fillStyle = color;
      ctx.fillText(text, x + 40 + ctx.measureText(name).width, yy);
    }
    i++;
  });
}

/** The running order: every part, who has it, and what's live now. */
function schedule(ctx, g, x, y, w, current) {
  ctx.textAlign = 'left';
  g.clip.parts.forEach((part, i) => {
    const voices = g.voicesOf(part);
    const live = current?.id === part.id;
    const yy = y + i * 40;
    if (live) { ctx.fillStyle = 'rgba(255,210,63,0.25)'; roundRect(ctx, x - 8, yy - 30, w, 38, 8); ctx.fill(); }
    ctx.fillStyle = live ? '#ffd23f' : '#ddd';
    ctx.font = `${live ? '800 ' : '600 '}24px Nunito, system-ui, sans-serif`;
    const at = Math.round(part.start);
    fitText(ctx, `${Math.floor(at / 60)}:${String(at % 60).padStart(2, '0')}  ${part.name}`, x, yy, w * 0.54, ctx.font);
    let vx = x + w * 0.56;
    ctx.font = `${live ? '800 ' : '600 '}22px Nunito, system-ui, sans-serif`;
    voices.forEach((id, k) => {
      const p = g.state.players.get(id);
      const label = (k ? '+ ' : '') + (id === g.myId ? '★YOU' : (p?.name || '?').slice(0, 9));
      ctx.fillStyle = p?.color || '#777';
      ctx.fillText(label, vx, yy);
      vx += ctx.measureText(label).width + 10;
    });
  });
}

export function drawConsole(ctx, P, g) {
  header(ctx, P, g);
  const phase = g.state.phase;
  const isHost = g.isHost;

  if (phase === 'lobby') {
    const n = g.state.maxPlayers, here = g.state.players.size;
    const tally = g.voteTally();
    const voted = [...g.state.players.values()].filter((p) => p.vote).length;
    const myVote = g.me?.vote || '';
    const GX = 440, GW = 1000 - GX; // the vote grid's left edge and width
    title(ctx, 'The Green Room', `Invite friends with code ${g.state.code} · ${here}/${n} joined · vote for a clip!`);
    playerList(ctx, g, 24, 214, { rowH: 32, size: 22, extra: (p) => (p.vote ? ['✓ voted', '#7ee081'] : ['…', '#777']) });
    // how many people are coming
    ctx.fillStyle = '#fff'; ctx.font = '800 22px Nunito, system-ui, sans-serif'; ctx.textAlign = 'left';
    ctx.fillText('Players coming:', 24, 486);
    if (isHost) {
      P.button('size:-', 210, 456, 60, 56, '−', { color: '#3a3358', text: '#fff', disabled: n <= Math.max(2, here) });
      P.button('size:+', 360, 456, 60, 56, '+', { color: '#3a3358', text: '#fff', disabled: n >= 8 });
    }
    ctx.fillStyle = '#ffd23f'; ctx.font = '800 40px Nunito, system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(String(n), isHost ? 315 : 240, 500);
    // the vote
    ctx.textAlign = 'left'; ctx.fillStyle = '#fff'; ctx.font = '800 24px Nunito, system-ui, sans-serif';
    ctx.fillText('🗳 Vote for tonight’s clip:', GX, 198);
    const top = Math.max(0, ...tally.values());
    // one column for up to 4 clips, then 2, 3 or 4 columns as the list grows
    const items = [...g.clips, { id: 'random', title: '🎲 Random', random: true }];
    // the secret clip joins the list (so you can see and undo it) only once someone found its button
    if (g.secretClip && (tally.get(g.secretClip.id) || 0) > 0) items.push({ ...g.secretClip, title: '🤫 Secret!', duration: g.secretClip.duration });
    const cols = items.length > 15 ? 4 : items.length > 10 ? 3 : items.length > 4 ? 2 : 1;
    const rowsN = Math.ceil(items.length / cols);
    const gap = cols > 3 ? 6 : cols > 2 ? 7 : 8;
    const bw = (GW - gap * (cols - 1)) / cols, bh = [60, 66, 54, 52][cols - 1], step = bh + (cols > 2 ? 4 : 6);
    for (const [i, clip] of items.entries()) {
      const votes = tally.get(clip.id) || 0;
      const mine = myVote === clip.id;
      const lead = votes > 0 && votes === top;
      const x = GX + (i % cols) * (bw + gap), by = 212 + Math.floor(i / cols) * step;
      const len = clip.random ? 'surprise!' : `${Math.round(clip.duration)}s`;
      const count = votes ? ` · 🗳 ${votes}${lead ? ' 🔥' : ''}` : '';
      const label = cols > 1
        ? `${mine ? '✓ ' : ''}${clip.title}\n${len}${count}`
        : `${mine ? '✓ ' : ''}${clip.title} · ${len}${count}`;
      P.button(`vote:${clip.id}`, x, by, bw, bh, label,
        { color: mine ? '#ffd23f' : clip.random ? '#5b3fa8' : '#2b2546', text: mine ? '#141024' : '#fff', font: `800 ${cols > 3 ? 17 : cols > 2 ? 18 : cols > 1 ? 20 : 22}px Nunito, system-ui, sans-serif` });
    }
    const y = 212 + rowsN * step + 2;
    if (isHost) {
      P.button('lockVote', GX, y, GW, 566 - y, `🎬 LOCK IN THE VOTE (${voted}/${here} voted)`,
        { color: '#ff2a45', text: '#fff', font: '800 26px Nunito, system-ui, sans-serif' });
    } else {
      ctx.fillStyle = '#bbb'; ctx.font = '600 22px Nunito, system-ui, sans-serif';
      fitText(ctx, myVote ? `${voted}/${here} voted · the host locks it in` : 'Tap a clip to vote (tap again to undo)', GX, y + 34, GW, ctx.font);
    }
    return;
  }

  if (phase === 'casting') {
    const clip = g.clip;
    title(ctx, `Casting: ${clip.title}`, 'Pick a voice in the scenes you want. Two different players per scene.');
    const rowH = 50, y0 = 168;
    clip.parts.forEach((part, i) => {
      const y = y0 + i * (rowH + 4);
      ctx.fillStyle = '#fff'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      fitText(ctx, part.name, 24, y + rowH / 2, 266, '800 22px Nunito, system-ui, sans-serif');
      ctx.fillStyle = '#999'; ctx.font = '600 18px Nunito, system-ui, sans-serif';
      ctx.fillText(`${(part.end - part.start).toFixed(0)}s`, 300, y + rowH / 2);
      const keys = roleKeys(clip, part.id);
      const iHaveOne = keys.some((k) => g.state.cast.get(k) === g.myId);
      keys.forEach((key, k) => {
        const owner = g.state.cast.get(key);
        const mine = owner === g.myId;
        const op = owner ? g.state.players.get(owner) : null;
        P.button(`claim:${key}`, 350 + k * 215, y, 205, rowH, `${voiceLabel(clip, k + 1)}: ${op ? (mine ? '★ YOU' : op.name.slice(0, 8)) : 'open'}`, {
          color: op ? op.color : '#3a3358', text: op ? '#111' : '#fff', font: '800 20px Nunito, system-ui, sans-serif',
          disabled: (!!owner && !mine) || (!owner && iHaveOne), dimmed: owner ? 0.8 : 0.3, selected: mine,
        });
      });
    });
    ctx.textBaseline = 'alphabetic';
    // pick the map before recording starts
    const mapId = g.state.mapId || 'studio';
    ctx.fillStyle = '#fff'; ctx.font = '800 20px Nunito, system-ui, sans-serif'; ctx.textAlign = 'left';
    ctx.fillText(isHost ? '🗺 Pick the map:' : '🗺 Map (host picks):', 800, 300);
    MAPS.forEach((m, i) => {
      const on = m.id === mapId;
      P.button(`map:${m.id}`, 800, 310 + i * 37, 200, 33, `${m.emoji} ${m.name}`, {
        color: on ? '#ffd23f' : '#2b2546', text: on ? '#141024' : '#fff', font: '800 18px Nunito, system-ui, sans-serif',
        selected: on, disabled: !isHost && !on, dimmed: 0.6,
      });
    });
    if (isHost) {
      P.button('startShow', 800, 168, 200, 108, '🎙 START\nRECORDING', { color: '#ff2a45', text: '#fff', font: '800 28px Nunito, system-ui, sans-serif' });
      P.button('newRound', 800, 506, 200, 52, '↩ Back to vote', { color: '#444', text: '#fff', font: '800 20px Nunito, system-ui, sans-serif' });
    } else {
      ctx.fillStyle = '#bbb'; ctx.font = '600 18px Nunito, system-ui, sans-serif';
      ['Every scene is 2 people.', 'Watch it, then record', 'along with the clip.'].forEach((l, i) => ctx.fillText(l, 800, 190 + i * 24));
    }
    return;
  }

  if (phase === 'record') {
    const mine = g.rolesOf(g.myId);
    const kept = g.state.recordings.size, total = g.state.cast.size;
    if (!mine.length) {
      title(ctx, 'Recording booth', `You’re in the audience this round · takes kept: ${kept}/${total}`);
      playerProgress(ctx, g, 24, 210);
    } else {
      const sel = g.boothRole();
      title(ctx, 'Recording booth', `Pick a role, watch it, then record along · takes kept: ${kept}/${total}`);
      // your roles
      mine.forEach((r, i) => {
        const rec = g.state.recordings.get(r.key);
        const label = `${r.part.name} · ${voiceLabel(g.clip, r.voice)} · ${Math.round(r.part.end - r.part.start)}s${rec ? `  ✓ ${rec.score.toFixed(0)}%` : ''}`;
        P.button(`role:${r.key}`, 24, 172 + i * 54, 540, 48, label, {
          color: sel?.key === r.key ? '#ffd23f' : rec ? '#244a33' : '#2e2850', text: sel?.key === r.key ? '#111' : '#fff',
          font: '800 21px Nunito, system-ui, sans-serif', selected: sel?.key === r.key,
        });
      });
      // hear the clip's sound in the booth, or only yourself
      P.button('clipSound', 24, 172 + Math.max(mine.length, 3) * 54 + 10, 340, 46, g.clipSound ? '🔊 CLIP SOUND: ON' : '🔇 CLIP SOUND: OFF', {
        color: g.clipSound ? '#2e2850' : '#ff9f1c', text: g.clipSound ? '#fff' : '#111', font: '800 20px Nunito, system-ui, sans-serif',
      });
      // transport for the selected role
      const b = g.booth, x = 590, w = 410;
      const busy = ['countdown', 'recording', 'playing', 'playback'].includes(b.mode);
      if (b.mode === 'countdown' || b.mode === 'recording') {
        ctx.fillStyle = '#ff4f6a'; ctx.font = '800 30px Nunito, system-ui, sans-serif'; ctx.textAlign = 'left';
        fitText(ctx, b.mode === 'countdown' ? 'Get ready…' : '🔴 Recording: say your lines!', x, 196, w, ctx.font);
        P.button('stop', x, 220, w, 90, '■ STOP', { color: '#444', text: '#fff' });
      } else if (b.mode === 'playing' || b.mode === 'playback') {
        P.button('stop', x, 172, w, 90, '■ STOP', { color: '#444', text: '#fff' });
      } else if (b.mode === 'uploading' || b.mode === 'scoring') {
        ctx.fillStyle = '#fff'; ctx.font = '800 28px Nunito, system-ui, sans-serif'; ctx.textAlign = 'left';
        fitText(ctx, b.mode === 'scoring' ? '👂 Listening to your take…' : 'Saving your take…', x, 200, w, ctx.font);
      } else {
        P.button('play', x, 172, w, 80, '▶ PLAY CLIP', { color: '#4dd2ff', font: '800 32px Nunito, system-ui, sans-serif' });
        P.button('record', x, 262, w, 80, b.take || g.state.recordings.has(sel?.key) ? '↺ REDO / RECORD' : '● RECORD', { color: '#ff2a45', text: '#fff', font: '800 32px Nunito, system-ui, sans-serif', disabled: !g.hasMic });
        if (b.mode === 'review' && b.take) {
          ctx.fillStyle = '#ff4fd8'; ctx.font = '800 34px Nunito, system-ui, sans-serif'; ctx.textAlign = 'left';
          const pct = `${b.take.score.toFixed(2)}%`;
          ctx.fillText(pct, x, 374);
          const vx = x + ctx.measureText(pct).width + 14;
          ctx.fillStyle = '#fff';
          fitText(ctx, verdict(b.take.score), vx, 372, x + w - vx, '700 22px Nunito, system-ui, sans-serif');
          P.button('playback', x, 392, 195, 70, '▶ PLAY BACK', { color: '#c18cff', font: '800 24px Nunito, system-ui, sans-serif' });
          P.button('keep', x + 215, 392, 195, 70, '✔ KEEP', { color: '#1f9d55', text: '#fff', font: '800 28px Nunito, system-ui, sans-serif' });
        }
      }
      if (!g.hasMic && !busy) {
        ctx.fillStyle = '#ff7a7a'; ctx.font = '600 20px Nunito, system-ui, sans-serif'; ctx.textAlign = 'left';
        fitText(ctx, 'No microphone: allow it and reload to record.', x, 470, w, ctx.font);
      }
      if (b.error) {
        ctx.fillStyle = '#ff7a7a'; ctx.font = '600 20px Nunito, system-ui, sans-serif'; ctx.textAlign = 'left';
        fitText(ctx, b.error.slice(0, 90), 24, P.H - 14, 640, ctx.font);
      }
    }
    if (isHost && kept > 0 && kept < total) {
      P.button('forceResults', P.W - 330, P.H - 76, 310, 64, '⏭ Skip to results', { color: '#c18cff', font: '800 24px Nunito, system-ui, sans-serif' });
    }
    return;
  }

  if (phase === 'results') {
    const mine = g.rolesOf(g.myId);
    title(ctx, '🏆 Results', isHost ? 'Check your ratings, then watch everyone’s clips.' : 'Waiting for the host to start the premiere…');
    const board = g.leaderboard();
    ctx.font = '600 26px Nunito, system-ui, sans-serif'; ctx.textAlign = 'left';
    board.forEach((row, i) => {
      ctx.fillStyle = row.color;
      fitText(ctx, `${i + 1}. ${row.name}: ${row.avg.toFixed(2)}%${i === 0 ? ' 🏆' : ''}`, 24, 210 + i * 36, 510, ctx.font);
    });
    ctx.fillStyle = '#aaa'; ctx.font = '600 20px Nunito, system-ui, sans-serif';
    mine.forEach((r, i) => {
      const rec = g.state.recordings.get(r.key);
      fitText(ctx, `${r.part.name} · ${voiceLabel(g.clip, r.voice)}: ${rec ? rec.score.toFixed(2) + '%' : 'no take'}`, 560, 200 + i * 28, 440, ctx.font);
    });
    if (isHost) P.button('watchAll', 24, P.H - 110, 976, 90, '▶ WATCH ALL THE CLIPS', { color: '#ffd23f', font: '800 38px Nunito, system-ui, sans-serif' });
    return;
  }

  if (phase === 'premiere') {
    const current = g.currentPart();
    title(ctx, '🎬 The Premiere', 'React with 1–4 (desktop) or A / B / X / Y (Quest)');
    schedule(ctx, g, 24, 210, 640, current);
    REACTIONS.forEach((e, i) => P.button(`react:${i}`, 690 + (i % 2) * 160, 180 + Math.floor(i / 2) * 140, 140, 120, e, { color: '#2a2440', font: '600 64px Nunito, system-ui, sans-serif' }));
    return;
  }

  if (phase === 'wrap') {
    title(ctx, 'That’s a wrap!', 'Tonight’s cast:');
    schedule(ctx, g, 24, 210, 640, null);
    REACTIONS.forEach((e, i) => P.button(`react:${i}`, 690 + (i % 2) * 160, 180 + Math.floor(i / 2) * 120, 140, 105, e, { color: '#2a2440', font: '600 56px Nunito, system-ui, sans-serif' }));
    if (isHost) {
      P.button('watchAgain', 24, P.H - 86, 470, 72, '▶ WATCH AGAIN', { color: '#ffd23f', font: '800 30px Nunito, system-ui, sans-serif' });
      P.button('newRound', 520, P.H - 86, 480, 72, '★ NEW ROUND', { color: '#ff2a45', text: '#fff', font: '800 30px Nunito, system-ui, sans-serif' });
    }
  }
}

function playerProgress(ctx, g, x, y) {
  ctx.font = '600 24px Nunito, system-ui, sans-serif';
  ctx.textAlign = 'left';
  let i = 0;
  g.state.players.forEach((p, id) => {
    const roles = g.rolesOf(id);
    if (!roles.length) return;
    const done = roles.filter((r) => g.state.recordings.has(r.key)).length;
    ctx.fillStyle = p.color;
    ctx.fillText(`${p.name}: ${done}/${roles.length} takes${p.booth ? '  🔴 recording' : ''}`, x, y + i++ * 36);
  });
}


/** The dressing-room screen: change your colour, hat, eyes, body and extra. */
export function drawDressing(ctx, P, g) {
  ctx.fillStyle = '#141024';
  ctx.fillRect(0, 0, P.W, P.H);
  ctx.fillStyle = '#ff7ad9';
  ctx.fillRect(0, 0, P.W, 64);
  ctx.fillStyle = '#fff';
  ctx.font = '800 32px Nunito, system-ui, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText('👕 DRESSING ROOM · make your character', 24, 33);
  const me = g.me;
  if (!me) return;
  const label = (text, y, x = 24) => {
    ctx.fillStyle = '#ffd23f'; ctx.font = '800 22px Nunito, system-ui, sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText(text, x, y);
  };
  // a row (or two) of choices from x0 to x1; `order` lists which option goes where
  const H = 34;
  const row = (name, y, options, field, current, perRow, { order = options.map((_, i) => i), x0 = 150, x1 = 1012, lx = 24 } = {}) => {
    label(name, y + H / 2, lx);
    const w = Math.floor((x1 - x0) / perRow) - 4;
    order.forEach((i, k) => P.button(`cust:${field}:${i}`, x0 + (k % perRow) * (w + 4), y + Math.floor(k / perRow) * (H + 4), w, H, options[i], {
      color: i === current ? '#ffd23f' : '#2b2546', text: i === current ? '#141024' : '#fff',
      font: '800 17px Nunito, system-ui, sans-serif', selected: i === current,
    }));
  };
  // colours
  label('Colour', 94);
  LOOK_COLORS.forEach((c, i) => {
    const on = c === me.color;
    P.button(`cust:color:${c}`, 150 + i * 54, 74, 48, 40, on ? '✓' : '', { color: c, text: c === '#f5f5f5' || c === '#ffd23f' || c === '#b6ff3b' ? '#141024' : '#fff', font: '800 24px Nunito, system-ui, sans-serif', selected: on });
  });
  row('Hat', 122, HATS, 'look', me.look, Math.ceil(HATS.length / 2), { order: HAT_ORDER });
  row('Eyes', 200, EYES, 'eyes', me.eyes, 4, { x1: 560 });
  row('Body', 200, BODIES, 'body', me.body, 3, { x0: 650, lx: 578 });
  row('Extra', 240, EXTRAS, 'extra', me.extra, Math.ceil(EXTRAS.length / 2));
  row('Pattern', 318, SKINS, 'skin', me.skin || 0, SKINS.length);
  row('Back', 358, BACKS, 'back', me.back || 0, Math.ceil(BACKS.length / 2));
  P.button('cust:random', 150, 444, 280, 60, '🎲 Surprise me', { color: '#c18cff', text: '#141024', font: '800 28px Nunito, system-ui, sans-serif' });
  ctx.fillStyle = '#bbb'; ctx.font = '600 22px Nunito, system-ui, sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText('Everyone sees your new look right away.', 460, 460);
  ctx.fillText('← Preview on the left · saved for next time.', 460, 490);
  ctx.fillStyle = '#777'; ctx.font = '600 18px Nunito, system-ui, sans-serif';
  ctx.fillText('Head back through the door to rejoin the show.', 150, 546);
}

/** The hidden button on the back of a console. */
export function drawSecret(ctx, P, g) {
  ctx.fillStyle = '#16121f';
  ctx.fillRect(0, 0, P.W, P.H);
  const on = g.secretClip && g.me?.vote === g.secretClip.id;
  P.button('secret', 10, 10, P.W - 20, P.H - 20, on ? '🤫 SECRET\nVOTED ✓' : '🤫 SECRET\nRECORDING', {
    color: on ? '#7ee081' : '#b0102a', text: on ? '#111' : '#fff', font: '800 30px Nunito, system-ui, sans-serif',
  });
}
