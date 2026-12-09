// Draws the producer console screen for the current phase. Each button id is
// handled in Game.handleClick.
import { roundRect } from './panel.js';
import { roleKeys } from '../../shared/clip.js';

export const REACTIONS = ['😂', '👏', '😮', '🔥'];

function header(ctx, P, g) {
  ctx.fillStyle = '#141024';
  ctx.fillRect(0, 0, P.W, P.H);
  ctx.fillStyle = '#ff2a45';
  ctx.fillRect(0, 0, P.W, 70);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText(`DUB NIGHT LIVE · ROOM ${g.state.code}`, 24, 36);
  P.button('mute', P.W - 250, 10, 230, 50, g.voiceMuted ? '🔇 MUTED' : '🎙 MIC ON', {
    color: g.voiceMuted ? '#555' : '#1f9d55', text: '#fff', font: 'bold 26px system-ui, sans-serif',
  });
}

function title(ctx, text, sub) {
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 40px system-ui, sans-serif';
  ctx.fillText(text, 24, 122);
  if (sub) {
    ctx.fillStyle = '#bbb';
    ctx.font = '24px system-ui, sans-serif';
    ctx.fillText(sub, 24, 156);
  }
}

function playerList(ctx, g, x, y) {
  ctx.font = '26px system-ui, sans-serif';
  ctx.textAlign = 'left';
  let i = 0;
  g.state.players.forEach((p, id) => {
    const yy = y + i * 38;
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(x + 10, yy - 8, 10, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.fillText(p.name + (id === g.state.hostId ? ' 👑' : '') + (id === g.myId ? ' (you)' : '') + (p.vr ? ' 🥽' : ''), x + 30, yy);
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
    ctx.font = `${live ? 'bold ' : ''}24px system-ui, sans-serif`;
    ctx.fillText(`${part.start.toFixed(0).padStart(2, '0')}s  ${part.name}`, x, yy);
    let vx = x + w * 0.56;
    ctx.font = `${live ? 'bold ' : ''}22px system-ui, sans-serif`;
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
    title(ctx, 'The Green Room', `Invite friends with code ${g.state.code} · ${here}/${n} joined`);
    playerList(ctx, g, 24, 210);
    // how many people are coming
    ctx.fillStyle = '#fff'; ctx.font = 'bold 24px system-ui, sans-serif'; ctx.textAlign = 'left';
    ctx.fillText('Players coming:', 540, 430);
    if (isHost) {
      P.button('size:-', 540, 450, 70, 64, '−', { color: '#3a3358', text: '#fff', disabled: n <= Math.max(2, here) });
      P.button('size:+', 720, 450, 70, 64, '+', { color: '#3a3358', text: '#fff', disabled: n >= 8 });
    }
    ctx.fillStyle = '#ffd23f'; ctx.font = 'bold 44px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(String(n), isHost ? 665 : 760, isHost ? 498 : 432);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillText(isHost ? 'Pick tonight’s clip:' : 'Waiting for the host to pick a clip…', 540, 200);
    if (isHost) {
      for (const [i, clip] of g.clips.entries()) {
        P.button(`clip:${clip.id}`, 540, 222 + i * 150, 460, 130,
          `▶ ${clip.title}\n${clip.parts.length} scenes · ${clip.voices || 1} voices each`, { font: 'bold 28px system-ui, sans-serif' });
      }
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
      ctx.font = 'bold 22px system-ui, sans-serif';
      ctx.fillText(part.name, 24, y + rowH / 2);
      ctx.fillStyle = '#999'; ctx.font = '18px system-ui, sans-serif';
      ctx.fillText(`${(part.end - part.start).toFixed(0)}s`, 300, y + rowH / 2);
      const keys = roleKeys(clip, part.id);
      const iHaveOne = keys.some((k) => g.state.cast.get(k) === g.myId);
      keys.forEach((key, k) => {
        const owner = g.state.cast.get(key);
        const mine = owner === g.myId;
        const op = owner ? g.state.players.get(owner) : null;
        P.button(`claim:${key}`, 350 + k * 215, y, 205, rowH, `Voice ${k + 1}: ${op ? (mine ? '★ YOU' : op.name.slice(0, 8)) : 'open'}`, {
          color: op ? op.color : '#3a3358', text: op ? '#111' : '#fff', font: 'bold 20px system-ui, sans-serif',
          disabled: (!!owner && !mine) || (!owner && iHaveOne), dimmed: owner ? 0.8 : 0.3, selected: mine,
        });
      });
    });
    ctx.textBaseline = 'alphabetic';
    if (isHost) {
      P.button('startShow', 800, 168, 200, 200, '🎬 START\nTHE SHOW', { color: '#ff2a45', text: '#fff', font: 'bold 28px system-ui, sans-serif' });
      P.button('newRound', 800, 384, 200, 60, '↩ Change clip', { color: '#444', text: '#fff', font: 'bold 22px system-ui, sans-serif' });
    }
    ctx.fillStyle = '#bbb'; ctx.font = '18px system-ui, sans-serif'; ctx.textAlign = 'left';
    const hint = ['Every scene is 2 people talking.', 'You can only talk', 'during your scenes.', 'Open roles get', 'handed out.'];
    hint.forEach((l, i) => ctx.fillText(l, 800, (isHost ? 470 : 190) + i * 22));
    return;
  }

  if (phase === 'show' || phase === 'premiere') {
    const ct = g.clipTime();
    const current = g.currentPart();
    const live = phase === 'show';
    title(ctx, live ? '🔴 LIVE: perform your parts!' : '🎬 The Premiere', live ? statusLine(g, ct) : 'React with 1–4 (desktop) or A / B / X / Y (Quest)');
    schedule(ctx, g, 24, 210, 640, current);
    if (live) {
      const myTurn = g.canTalk(g.myId);
      ctx.fillStyle = myTurn ? '#1f9d55' : '#6b6658';
      roundRect(ctx, 690, 180, 310, 180, 18); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.textAlign = 'center';
      ctx.font = 'bold 34px system-ui, sans-serif';
      ctx.fillText(myTurn ? '🎤 TALK!' : '🤐 TAPED', 845, 255);
      ctx.font = '22px system-ui, sans-serif';
      ctx.fillText(myTurn ? 'everyone hears you' : 'wait for your part', 845, 300);
      if (g.state.players.get(g.myId)?.submitted) ctx.fillText('✅ take saved', 845, 335);
      if (isHost && ct > g.clip.duration) {
        P.button('forcePremiere', 690, 380, 310, 80, '⏭ Premiere now', { color: '#c18cff', font: 'bold 26px system-ui, sans-serif' });
      }
    } else {
      REACTIONS.forEach((e, i) => P.button(`react:${i}`, 690 + (i % 2) * 160, 180 + Math.floor(i / 2) * 140, 140, 120, e, { color: '#2a2440', font: '64px system-ui, sans-serif' }));
    }
    return;
  }

  if (phase === 'wrap') {
    title(ctx, 'That’s a wrap!', 'Tonight’s cast:');
    schedule(ctx, g, 24, 210, 640, null);
    REACTIONS.forEach((e, i) => P.button(`react:${i}`, 690 + (i % 2) * 160, 180 + Math.floor(i / 2) * 120, 140, 105, e, { color: '#2a2440', font: '56px system-ui, sans-serif' }));
    if (isHost) {
      P.button('watchAgain', 24, P.H - 86, 470, 72, '▶ WATCH AGAIN', { color: '#ffd23f', font: 'bold 30px system-ui, sans-serif' });
      P.button('newRound', 520, P.H - 86, 480, 72, '★ NEW ROUND', { color: '#ff2a45', text: '#fff', font: 'bold 30px system-ui, sans-serif' });
    }
  }
}

function statusLine(g, ct) {
  if (ct < 0) return `Show starts in ${Math.ceil(-ct)}…`;
  if (ct > g.clip.duration) return 'Show over! Saving everyone’s takes…';
  const next = g.nextPartFor(g.myId, ct);
  if (g.canTalk(g.myId)) return 'Your part is live: go go go!';
  return next ? `Your next part in ${Math.ceil(next.start - ct)}s` : 'You’re done: enjoy the show!';
}
