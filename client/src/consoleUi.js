// Draws the producer console screen for the current phase. Each button id is
// handled in Game.handleClick.
import { roundRect } from './panel.js';

const REACTIONS = ['😂', '👏', '😮', '🔥'];
export { REACTIONS };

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
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 40px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(text, 24, 122);
  if (sub) {
    ctx.fillStyle = '#bbb';
    ctx.font = '24px system-ui, sans-serif';
    ctx.fillText(sub, 24, 156);
  }
}

function playerList(ctx, g, x, y, { showChar = false, showDone = false } = {}) {
  ctx.font = '26px system-ui, sans-serif';
  ctx.textAlign = 'left';
  let i = 0;
  g.state.players.forEach((p, id) => {
    const yy = y + i * 38;
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(x + 10, yy - 8, 10, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff';
    let s = p.name + (id === g.state.hostId ? ' 👑' : '') + (id === g.myId ? ' (you)' : '') + (p.vr ? ' 🥽' : '');
    if (showChar) s += p.character ? ` — ${g.charName(p.character)}` : ' — audience';
    if (showDone && p.character) s += p.submitted ? '  ✅' : '  ⏺ recording…';
    ctx.fillText(s, x + 30, yy);
    i++;
  });
}

export function drawConsole(ctx, P, g) {
  header(ctx, P, g);
  const phase = g.state.phase;
  const isHost = g.isHost;

  if (phase === 'lobby') {
    title(ctx, 'The Green Room', `Invite friends with code ${g.state.code} · ${g.state.players.size}/8 players`);
    playerList(ctx, g, 24, 210);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillText(isHost ? 'Pick tonight’s clip:' : 'Waiting for the host to pick a clip…', 540, 200);
    if (isHost) {
      for (const [i, clip] of g.clips.entries()) {
        P.button(`clip:${clip.id}`, 540, 222 + i * 150, 460, 130,
          `▶ ${clip.title}\n${clip.characters.length} roles · ${clip.duration}s`, { font: 'bold 30px system-ui, sans-serif' });
      }
    }
    return;
  }

  if (phase === 'casting') {
    const clip = g.clip;
    title(ctx, `Casting: ${clip.title}`, 'Point at a role and press to claim it. Press again to give it up.');
    const n = clip.characters.length;
    const w = (P.W - 48 - (n - 1) * 16) / n;
    clip.characters.forEach((c, i) => {
      const owner = g.ownerOf(c.id);
      const mine = owner === g.myId;
      const ownerP = owner ? g.state.players.get(owner) : null;
      const x = 24 + i * (w + 16);
      const label = `${c.name}\n${c.blurb.length > 16 ? c.blurb.slice(0, 15) + '…' : c.blurb}\n${ownerP ? (mine ? '★ YOU' : ownerP.name) : 'open'}`;
      P.button(`claim:${c.id}`, x, 190, w, 220, label, {
        color: ownerP ? ownerP.color : c.color,
        text: '#111',
        font: 'bold 26px system-ui, sans-serif',
        disabled: !!owner && !mine,
        dimmed: 0.75,
        selected: mine,
      });
    });
    if (isHost) {
      const any = clip.characters.some((c) => g.ownerOf(c.id));
      P.button('startRecording', 24, 440, 620, 110, '● START RECORDING', { color: '#ff2a45', text: '#fff', disabled: !any });
      P.button('newRound', 670, 440, 330, 110, '↩ Change clip', { color: '#444', text: '#fff', font: 'bold 30px system-ui, sans-serif' });
    } else {
      ctx.fillStyle = '#bbb'; ctx.font = '26px system-ui, sans-serif';
      ctx.fillText('The host starts recording when everyone has a role.', 24, 490);
    }
    return;
  }

  if (phase === 'recording') {
    const me = g.me;
    if (!me?.character) {
      title(ctx, 'Recording in progress', 'You’re in the audience this round. The cast:');
      playerList(ctx, g, 24, 210, { showChar: true, showDone: true });
    } else {
      const r = g.rec;
      title(ctx, `You are ${g.charName(me.character)}`, recSubtitle(g));
      // teleprompter: my lines
      const lines = g.clip.lines.filter((l) => l.c === me.character);
      ctx.font = '22px system-ui, sans-serif';
      ctx.textAlign = 'left';
      lines.forEach((l, i) => {
        const active = r.clipTime >= l.start && r.clipTime <= l.end;
        ctx.fillStyle = active ? '#ffd23f' : '#ddd';
        ctx.fillText(`${l.start.toFixed(1)}s  ${l.text}`.slice(0, 64), 24, 200 + i * 30);
      });
      const by = 360;
      if (r.state === 'idle') {
        if (!g.hasMic) {
          ctx.fillStyle = '#ff7a7a'; ctx.font = 'bold 26px system-ui, sans-serif';
          ctx.fillText('No microphone access. Allow the mic and reload to record.', 24, by + 40);
        } else {
          P.button('record', 24, by, 600, 120, '● RECORD TAKE', { color: '#ff2a45', text: '#fff' });
          ctx.fillStyle = '#bbb'; ctx.font = '22px system-ui, sans-serif';
          ctx.fillText('Headphones recommended. Watch the big screen for your cues.', 24, by + 160);
        }
      } else if (r.state === 'countdown' || r.state === 'recording') {
        P.button('stop', 24, by, 300, 120, '■ STOP', { color: '#444', text: '#fff' });
        // level meter
        ctx.fillStyle = '#333'; roundRect(ctx, 350, by + 40, 640, 40, 10); ctx.fill();
        ctx.fillStyle = r.level > 0.9 ? '#ff2a45' : '#1f9d55';
        roundRect(ctx, 350, by + 40, 640 * Math.min(1, r.level * 1.5), 40, 10); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.font = 'bold 28px system-ui, sans-serif';
        ctx.fillText(r.clipTime < 0 ? `Starting in ${Math.ceil(-r.clipTime)}…` : `⏺ ${r.clipTime.toFixed(1)}s / ${g.clip.duration}s`, 350, by + 120);
      } else if (r.state === 'review' || r.state === 'previewing') {
        P.button('preview', 24, by, 300, 120, r.state === 'previewing' ? '■ STOP' : '▶ PREVIEW', { color: '#4dd2ff' });
        P.button('record', 344, by, 300, 120, '↺ RETAKE', { color: '#444', text: '#fff' });
        P.button('submit', 664, by, 336, 120, '✔ SUBMIT', { color: '#1f9d55', text: '#fff' });
      } else if (r.state === 'uploading') {
        ctx.fillStyle = '#fff'; ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.fillText('Uploading your take…', 24, by + 60);
      } else if (r.state === 'done') {
        ctx.fillStyle = '#7ee081'; ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.fillText('✅ Submitted! Waiting for the rest of the cast…', 24, by + 40);
        P.button('record', 24, by + 70, 420, 90, '↺ Re-record', { color: '#444', text: '#fff', font: 'bold 30px system-ui, sans-serif' });
      }
      if (r.error) {
        ctx.fillStyle = '#ff7a7a'; ctx.font = '22px system-ui, sans-serif';
        ctx.fillText(r.error, 24, P.H - 14);
      }
    }
    if (isHost) {
      P.button('forcePremiere', P.W - 330, P.H - 90, 310, 76, '⏭ Premiere now', {
        color: '#c18cff', font: 'bold 28px system-ui, sans-serif',
        disabled: g.state.recordings.size === 0,
      });
    }
    return;
  }

  if (phase === 'premiere' || phase === 'wrap') {
    title(ctx, phase === 'premiere' ? '🎬 The Premiere' : 'That’s a wrap!', phase === 'premiere' ? 'React! (desktop: keys 1–4 · Quest: A / B / X / Y)' : 'Starring:');
    REACTIONS.forEach((e, i) => P.button(`react:${i}`, 24 + i * 160, 190, 140, 120, e, { color: '#2a2440', font: '72px system-ui, sans-serif' }));
    if (phase === 'wrap') {
      ctx.font = '26px system-ui, sans-serif';
      ctx.textAlign = 'left';
      let i = 0;
      g.clip.characters.forEach((c) => {
        const r = g.state.recordings.get(c.id);
        ctx.fillStyle = '#fff';
        ctx.fillText(`${c.name} …… ${r ? r.playerName : '(silent)'}`, 690, 210 + i++ * 36);
      });
      if (isHost) {
        P.button('watchAgain', 24, 400, 470, 110, '▶ WATCH AGAIN', { color: '#ffd23f' });
        P.button('newRound', 520, 400, 480, 110, '★ NEW ROUND', { color: '#ff2a45', text: '#fff' });
      } else {
        ctx.fillStyle = '#bbb';
        ctx.fillText('Waiting for the host…', 24, 460);
      }
    }
  }
}

function recSubtitle(g) {
  const n = g.clip.lines.filter((l) => l.c === g.me.character).length;
  return `${n} lines · your lines show in yellow on the big screen`;
}
