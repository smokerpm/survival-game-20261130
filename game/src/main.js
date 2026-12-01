// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), and the
// renderer paints what is there. The game moves between four screens:
// title, play, paused and game over.
//
// ?seed=N fixes the world. ?shot=start|day|night|end (with &seed=N) stages
// that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_BUILD, EVENT_CHOP, EVENT_DAY, EVENT_EAT, EVENT_FIRE_OUT, EVENT_GATHER, EVENT_HIT, EVENT_NIGHT, EVENT_OVER, EVENT_WIN, EVENT_WOLF_DOWN, PHASE_OVER, PHASE_PLAY, stepWorld } from './world.js';
import {
  ACTION_ATTACK, ACTION_CONFIRM, ACTION_EAT, ACTION_FEED, ACTION_GATHER,
  ACTION_MUTE, ACTION_PAUSE, ACTION_TORCH, ACTION_WALL, createInput,
} from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function runShot(name) {
  const scene = stageShot(name, world, seed);
  let painted = 0;
  function paint() {
    renderer.draw(world, scene.screen);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes and each hit.
  function announce(message) {
    status.textContent = message;
  }

  function playEvents(events) {
    if (events & EVENT_CHOP) audio.chop();
    if (events & EVENT_GATHER) audio.pickup();
    if (events & EVENT_HIT) audio.hurt();
    if (events & EVENT_WOLF_DOWN) audio.wolfDown();
    if (events & EVENT_NIGHT) audio.night();
    if (events & EVENT_DAY) audio.dawn();
    if (events & EVENT_BUILD) audio.build();
    if (events & EVENT_EAT) audio.eat();
    if (events & EVENT_FIRE_OUT) audio.fireOut();
    if (events & EVENT_WIN) audio.win();
    if (events & EVENT_OVER) audio.over();
  }

  function startGame() {
    const fresh = createWorld(createRandom(Math.floor(Math.random() * 4294967296)));
    Object.keys(world).forEach((key) => delete world[key]);
    Object.assign(world, fresh);
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Gather wood and food, feed the fire, survive the night.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    const s = world.nightsSurvived;
    announce(`Game over. You survived ${s} ${s === 1 ? 'night' : 'nights'}.`);
  }

  function step() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      announce(muted ? 'Muted.' : 'Sound on.');
    }
    if (screen === SCREEN_TITLE) {
      if (actions & (ACTION_CONFIRM | ACTION_ATTACK)) startGame();
      return;
    }
    if (screen === SCREEN_OVER) {
      if (actions & ACTION_CONFIRM) startGame();
      return;
    }
    if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
      return;
    }
    if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
      return;
    }
    if (screen !== SCREEN_PLAY) return;

    const mouse = input.takeMouse();
    const intent = {
      move: input.direction(),
      gather: Boolean(actions & ACTION_GATHER),
      attack: Boolean(actions & ACTION_ATTACK),
      eat: Boolean(actions & ACTION_EAT),
      build: actions & ACTION_WALL ? 'wall' : actions & ACTION_TORCH ? 'torch' : null,
      feed: Boolean(actions & ACTION_FEED),
    };
    if (mouse) {
      // A click attacks toward the click: translate CSS pixels to field pixels.
      const rect = canvas.getBoundingClientRect();
      const scale = Math.min(rect.width / 1280, rect.height / 720);
      const ox = (rect.width - 1280 * scale) / 2;
      const oy = (rect.height - 720 * scale) / 2;
      intent.aimX = (mouse.x - ox) / scale;
      intent.aimY = (mouse.y - oy) / scale;
    }
    const events = stepWorld(world, intent, STEP);
    playEvents(events);
    if (events & EVENT_OVER || world.phase === PHASE_OVER) endGame();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    if (screen === SCREEN_TITLE) {
      // The title lives over a slow dawn: the world idles, nothing hunts.
      world.time += STEP;
      world.periodT = Math.min(world.periodT + STEP, 9);
      step();
      renderer.draw(world, screen);
      return;
    }
    if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP) {
        step();
        accumulator -= STEP;
        if (screen !== SCREEN_PLAY) break;
      }
    } else {
      accumulator = 0;
      // Paused and game-over screens still paint, so a resize redraws them.
      if (screen === SCREEN_PAUSED || screen === SCREEN_OVER) step();
    }
    renderer.draw(world, screen);
  }

  // Leaving the tab pauses a running game rather than letting wolves hunt unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Emberfall. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
