import { AudioEngine } from './audio.js';
import { connect } from './net.js';
import { Game } from './game.js';
import { loadFonts } from './panel.js';
// The UI fonts, bundled so they work offline and look the same everywhere.
import '@fontsource/nunito/latin-400.css';
import '@fontsource/nunito/latin-600.css';
import '@fontsource/nunito/latin-700.css';
import '@fontsource/nunito/latin-800.css';
import '@fontsource/nunito/latin-900.css';
import '@fontsource/fredoka/latin-500.css';
import '@fontsource/fredoka/latin-600.css';
import '@fontsource/fredoka/latin-700.css';

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);

$('name').value = localStorage.getItem('dnl-name') || '';
$('code').value = (params.get('room') || '').toUpperCase();
if ($('code').value) $('joinBtn').classList.add('primary');

let size = Number(localStorage.getItem('dnl-size')) || 4;
const sizeButtons = [...document.querySelectorAll('#sizes button')];
const showSize = () => sizeButtons.forEach((b) => b.classList.toggle('on', Number(b.dataset.n) === size));
sizeButtons.forEach((b) => { b.onclick = () => { size = Number(b.dataset.n); localStorage.setItem('dnl-size', size); showSize(); }; });
showSize();

const hud = {
  toast(text, ms = 3500) {
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = text;
    $('toasts').appendChild(el);
    if (ms) setTimeout(() => el.remove(), ms);
  },
  update(game) {
    const locked = game.controls.isLocked;
    $('crosshair').hidden = !locked || game.renderer.xr.isPresenting;
    const me = game.me;
    const status = [
      game.hasMic ? (game.voiceMuted ? '🔇 Mic muted' : '🎙 Mic on') : '⚠️ No microphone',
      game.partsOf(game.myId).length ? `Your parts: ${game.partsOf(game.myId).length}` : '',
      game.isHost ? '👑 Host' : '',
      `${game.state.players.size}/${game.state.maxPlayers} joined`,
    ].filter(Boolean).join(' · ');
    if ($('hudStatus').textContent !== status) $('hudStatus').textContent = status;
  },
};

async function start(code) {
  const name = $('name').value.trim() || 'Player';
  localStorage.setItem('dnl-name', name);
  $('create').disabled = $('joinBtn').disabled = true;
  $('joinError').textContent = '';
  try {
    // Must happen inside the click: audio + mic permissions need a user gesture.
    const audio = new AudioEngine();
    await audio.resume();
    await audio.requestMic();

    const room = await connect({ name, code, size });
    history.replaceState(null, '', `?room=${room.roomId}`);
    $('join').remove();
    $('hud').hidden = false;
    $('hudRoom').textContent = `Room ${room.roomId}`;
    $('copyLink').onclick = async () => {
      await navigator.clipboard?.writeText(location.href).catch(() => {});
      hud.toast('Invite link copied!');
    };
    await loadFonts(); // the 3D screens draw text once, so the fonts must be ready first
    const game = new Game({ room, audio, hud });
    window.__game = game; // handy for debugging
    hud.toast(audio.mic ? 'Welcome to the studio! Click to look around.' : 'No microphone: you can watch, but not record or talk.', 5000);
  } catch (e) {
    console.error(e);
    const msg = String(e?.message || e);
    $('joinError').textContent = /not found|invalid|locked|full/i.test(msg)
      ? 'That room doesn’t exist or is full.'
      : `Couldn’t connect: ${msg}`;
    $('create').disabled = $('joinBtn').disabled = false;
  }
}

$('create').onclick = () => start(null);
$('joinBtn').onclick = () => {
  const code = $('code').value.trim().toUpperCase();
  if (!/^[A-Z]{4}$/.test(code)) { $('joinError').textContent = 'Room codes are 4 letters.'; return; }
  start(code);
};
$('code').addEventListener('keydown', (e) => { if (e.key === 'Enter') $('joinBtn').click(); });
