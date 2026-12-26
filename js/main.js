import { CONFIG } from './config.js';
import { MAPS, LOCATION_TYPES } from './maps.js';
import { Game } from './game.js';
import { Renderer } from './render.js';
import { TiltInput, JoypadInput, KeyboardInput } from './input.js';
import { Sound } from './sound.js';
import { drawIcon } from './icons.js';

const $ = (id) => document.getElementById(id);
const saved = {
  get(key) {
    try {
      return localStorage.getItem(`bus-game.${key}`);
    } catch {
      return null;
    }
  },
  set(key, value) {
    try {
      localStorage.setItem(`bus-game.${key}`, value);
    } catch {
      // Private browsing: carry on without remembering.
    }
  },
};

const HINTS = {
  tilt: 'Hold your phone however is comfy. Tip it to drive that way, level it to stop.',
  joypad: 'Drag anywhere to drive, let go to stop. Arrow keys work too.',
};

const map = MAPS.town;
const tilt = new TiltInput();
const joypad = new JoypadInput($('stage'), $('joypad'));
const keyboard = new KeyboardInput();
const sound = new Sound(saved.get('muted') === 'yes');
const renderer = new Renderer($('stage'));

// state is one of: menu, starting, countdown, playing, paused, over
export const app = { state: 'menu', control: saved.get('control') ?? 'tilt', game: null };

const uprightNeeded = matchMedia('(orientation: landscape) and (max-height: 500px) and (pointer: coarse)');

function newGame() {
  app.game = new Game(map);
  renderer.setGame(app.game);
}

function layout() {
  renderer.resize(window.innerWidth, window.innerHeight, $('hud').offsetHeight);
}

function steering() {
  const keys = keyboard.read();
  if (keys.x || keys.y) return keys;
  return app.control === 'tilt' ? tilt.read() : joypad.read();
}

// --- Screens ---------------------------------------------------------------

function showMenu(state) {
  app.state = state;
  const paused = state === 'paused';
  const over = state === 'over';
  $('title').textContent = paused ? 'Paused' : over ? 'Shift over!' : 'Bus Game';
  $('play').textContent = paused ? 'Carry on' : over ? 'Play again' : 'Play';
  $('intro').hidden = over;
  $('places').hidden = over;
  $('result').hidden = !over;
  $('restart').hidden = !paused;
  $('joypad').hidden = true;
  $('count').hidden = true;
  $('menu').hidden = false;
  showSettings();
}

function showSettings() {
  $(`control-${app.control}`).checked = true;
  $('hint').textContent = HINTS[app.control];
  $('mute').textContent = sound.muted ? 'Sound off' : 'Sound on';
  const best = saved.get('best');
  $('best').hidden = best === null;
  $('best').textContent = `Best score: ${best}`;
}

function setControl(control) {
  app.control = control;
  showSettings();
}

let toastTimer;
function toast(text) {
  $('toast').textContent = text;
  $('toast').hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => ($('toast').hidden = true), 4000);
}

async function start(fresh) {
  if (app.state === 'starting') return;
  app.state = 'starting';
  sound.unlock();
  $('play').disabled = true;
  if (app.control === 'tilt' && !(await tilt.start())) {
    setControl('joypad');
    toast('No tilt sensor available, so here’s the joypad');
  }
  $('play').disabled = false;
  if (app.control === 'tilt') await keepUpright();
  stayAwake();
  if (fresh) newGame();
  $('menu').hidden = true;
  joypad.setEnabled(app.control === 'joypad');
  app.state = 'countdown';
  app.countdown = 3;
  app.shownCount = null;
  $('count').hidden = false;
  if (document.hidden) pause();
}

// Android can hold the screen in portrait while full screen. Elsewhere this
// quietly does nothing.
async function keepUpright() {
  if (!matchMedia('(pointer: coarse)').matches || !screen.orientation?.lock) return;
  try {
    await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
    await screen.orientation.lock('portrait');
  } catch {
    // Not supported here.
  }
}

// Tilting involves no touches, so without this the screen would dim mid-game.
let wakeLock;
async function stayAwake() {
  try {
    if (!wakeLock || wakeLock.released) wakeLock = await navigator.wakeLock.request('screen');
  } catch {
    // Not supported here.
  }
}

function pause() {
  if (app.state === 'playing' || app.state === 'countdown') showMenu('paused');
}

function finish() {
  const { score, delivered, missed } = app.game;
  const best = saved.get('best');
  const record = best === null || score > Number(best);
  if (record) saved.set('best', score);
  $('final').textContent = score;
  $('tally').textContent = `${delivered} dropped off, ${missed} gave up waiting.${record && best !== null ? ' New best!' : ''}`;
  showMenu('over');
  wakeLock?.release().catch(() => {});
}

// --- Main loop ---------------------------------------------------------------

function countDown(dt) {
  app.countdown -= dt;
  if (app.countdown <= 0) {
    tilt.calibrate();
    sound.play('go');
    $('count').hidden = true;
    app.state = 'playing';
    return;
  }
  const shown = Math.ceil(app.countdown);
  if (shown === app.shownCount) return;
  app.shownCount = shown;
  const number = document.createElement('b');
  number.textContent = shown;
  $('count').replaceChildren(number, app.control === 'tilt' ? 'Hold your phone how you’d like to play' : 'Get ready');
  sound.play('tick');
}

function handleEvents() {
  for (const event of app.game.events.splice(0)) {
    sound.play(event.type);
    if (event.type === 'over') {
      finish();
      continue;
    }
    renderer.react(event);
    if (event.type === 'delivered') navigator.vibrate?.(30);
    if (event.type.startsWith('missed')) navigator.vibrate?.([60, 40, 60]);
  }
}

function updateHud() {
  const seconds = Math.ceil(app.game.timeLeft);
  const time = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
  if ($('time').textContent !== time) $('time').textContent = time;
  if ($('score').textContent !== String(app.game.score)) $('score').textContent = app.game.score;
  $('time').classList.toggle('low', seconds <= 15);
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
  last = now;
  if (app.state === 'countdown') countDown(dt);
  if (app.state === 'playing') {
    app.game.update(dt, steering());
    handleEvents();
  }
  updateHud();
  renderer.draw(app.state === 'paused' ? 0 : dt);
  requestAnimationFrame(frame);
}

// --- Set up ------------------------------------------------------------------

for (const id of Object.keys(map.locations)) {
  const { name, color } = LOCATION_TYPES[id];
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 132;
  const c = canvas.getContext('2d');
  c.fillStyle = color;
  c.beginPath();
  c.arc(66, 66, 66, 0, 7);
  c.fill();
  drawIcon(c, id, 66, 66, 78, '#fff', color);
  const item = document.createElement('li');
  item.append(canvas, name);
  $('places').append(item);
}

$('play').addEventListener('click', () => start(app.state !== 'paused'));
$('restart').addEventListener('click', () => start(true));
$('pause').addEventListener('click', pause);
$('mute').addEventListener('click', () => {
  sound.muted = !sound.muted;
  saved.set('muted', sound.muted ? 'yes' : 'no');
  showSettings();
});
$('controls').addEventListener('change', (e) => {
  setControl(e.target.value);
  saved.set('control', app.control);
});
window.addEventListener('keydown', (e) => e.code === 'Escape' && pause());
window.addEventListener('resize', layout);
document.addEventListener('visibilitychange', () => document.hidden && pause());
uprightNeeded.addEventListener('change', (e) => e.matches && pause());

newGame();
layout();
showMenu('menu');
document.fonts?.load('18px "Lilita One"').catch(() => {});
requestAnimationFrame(frame);
