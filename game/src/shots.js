// The staged screenshot scenes behind ?shot=start|cover|drift|finish. Each one resets the race and
// plays the real rules forward with the autopilot steering the player's car, so every frame is what
// the game really shows at that moment and the same seed always paints the same picture. The drift
// scene leans the car into a slide at a corner and lets the physics carry it for a few steps before
// the frame freezes.

import { STEP } from './config.js';
import { SCREEN_FINISH, SCREEN_PLAY } from './render.js';
import { createAutopilot } from './ai.js';

function runUntil(race, pilot, seconds) {
  const state = race.state;
  const limit = Math.round(seconds / STEP);
  for (let i = 0; i < limit && !state.finished; i += 1) {
    race.step(pilot.control(state.player, state.time));
  }
}

/** Set `race` to the named scene and return the screen to draw over it. */
export function stageShot(name, race) {
  const pilot = createAutopilot(race.track);
  race.reset();
  const state = race.state;

  if (name === 'start') {
    // The grid, a heartbeat before the lights change.
    state.countdown = 2.35;
    return { screen: SCREEN_PLAY };
  }

  // Skip the countdown and put the field on its way with the autopilot.
  state.countdown = 0;
  state.started = true;
  state.time = 0;

  if (name === 'cover') {
    runUntil(race, pilot, 20);
    return { screen: SCREEN_PLAY };
  }

  if (name === 'drift') {
    runUntil(race, pilot, 20.2);
    const car = state.player;
    // Lean the car into the corner: the heading turns further than the velocity, so it travels
    // sideways and the tyres paint a pair of marks for the next few physics steps.
    const velocityAngle = Math.atan2(car.vy, car.vx);
    car.angle = velocityAngle + 0.38;
    for (let i = 0; i < 8; i += 1) race.step({ throttle: 1, brake: 0, steer: 0.5 });
    return { screen: SCREEN_PLAY };
  }

  // finish: run the whole three-lap race, then park the player on the line for the result panel.
  runUntil(race, pilot, 300);
  const index = race.track.startIndex;
  const point = race.track.points[index];
  const tangent = race.track.tangents[index];
  state.player.x = point[0] - tangent[0] * 12;
  state.player.y = point[1] - tangent[1] * 12;
  state.player.angle = Math.atan2(tangent[1], tangent[0]);
  state.player.vx = 0;
  state.player.vy = 0;
  state.finished = true;
  return { screen: SCREEN_FINISH };
}
