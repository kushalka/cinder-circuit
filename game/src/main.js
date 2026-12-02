// Boot and the one loop: input is read every frame, the race advances in fixed 1/60 s steps (several
// in a slow frame, none in a fast one), and the renderer paints what is there. The game moves
// between a title, the race, a pause and the finish. ?shot=start|cover|drift|finish stages one
// scene and paints it twice for a screenshot instead of running the loop.

import { STEP } from './config.js';
import { createRace } from './race.js';
import { createAutopilot } from './ai.js';
import { ACTION_PAUSE, ACTION_RESTART, ACTION_START, createInput } from './input.js';
import { createRenderer, SCREEN_FINISH, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';
import { createRandom } from './random.js';

const MAX_FRAME = 0.25;
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : 7;

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const race = createRace(seed);
const renderer = createRenderer(canvas);
const autopilot = createAutopilot(race.track);
window.__cinder = race; // a read-only handle for the local play-test scripts
window.__autopilot = autopilot;

function paintShot(name) {
  const scene = stageShot(name, race);
  let painted = 0;
  function paint() {
    renderer.draw(race.state, scene.screen);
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
  let wasFinished = false;

  function announce(message) {
    status.textContent = message;
  }

  function begin() {
    race.reset();
    wasFinished = false;
    screen = SCREEN_PLAY;
    accumulator = 0;
    announce('Race started. Three laps.');
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_START && (screen === SCREEN_TITLE || screen === SCREEN_FINISH)) begin();
    else if (actions & ACTION_RESTART && screen === SCREEN_FINISH) begin();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_START) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Straight back to the race.');
    }
  }

  function step(screenNow) {
    if (screenNow === SCREEN_PLAY) {
      race.step(input.control(race.state.player));
      if (race.state.finished && !wasFinished) {
        wasFinished = true;
        screen = SCREEN_FINISH;
        announce(`Finished. Position ${race.state.player.place ?? 1}.`);
      }
    } else if (screenNow === SCREEN_TITLE) {
      race.step(autopilot.control(race.state.player, race.state.time));
      if (race.state.finished) race.reset();
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    while (accumulator >= STEP) {
      step(screen);
      accumulator -= STEP;
      if (screen === SCREEN_PAUSED || screen === SCREEN_FINISH) accumulator = 0;
    }
    renderer.draw(race.state, screen);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Cinder Circuit. Press Space or click to start.');
  requestAnimationFrame(frame);

  // A scene frozen for a screenshot wakes on the first real input.
  const release = () => {
    window.removeEventListener('keydown', release);
    window.removeEventListener('pointerdown', release);
    runGame();
  };
  window.addEventListener('keydown', release, { once: true });
  window.addEventListener('pointerdown', release, { once: true });
}

// Keep the module's imports honest: the random helper is part of the seeded world the race builds.
void createRandom;

if (shot) paintShot(shot);
else runGame();
