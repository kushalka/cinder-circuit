// The race: the grid, the countdown, the rival drivers, contact between cars, lap counting, the
// live standings and the small effects the renderer shows (skid marks, dust, sparks). It owns the
// state the renderer paints and advances it in fixed steps; the browser loop only feeds it the
// player's controls and measures how many steps to run.

import { CAR, RACE, RIVALS, PLAYER, STEP } from './config.js';
import { TRACK_PATH, frameAt, gridSlot, locate, wrapIndex } from './track.js';
import { createCar, stepCar } from './car.js';
import { createDriver, drive } from './ai.js';
import { createRandom } from './random.js';

const SKID_LIMIT = 520;

export function createRace(seed) {
  const track = TRACK_PATH;
  const random = createRandom(seed);
  const drivers = [];
  let cars = [];
  let player = null;

  const skids = [];
  const particles = [];
  const state = {
    cars,
    player,
    time: 0,
    countdown: RACE.countdown,
    started: false,
    finished: false,
    standings: [],
    skids,
    particles,
    shake: 0,
    flash: 0,
    lapFlash: 0,
  };

  function makeCar(spec, row, side, isPlayer) {
    const slot = gridSlot(track, row, side);
    const car = createCar(spec, slot, isPlayer);
    car.driver = createDriver(spec, random);
    car.base = slot.index / track.count;
    car.travel = 0;
    return car;
  }

  function reset() {
    drivers.length = 0;
    skids.length = 0;
    particles.length = 0;
    // The player starts third, with a car each side: the first corner is a fight, not a time trial.
    const order = [
      RIVALS[0], PLAYER, RIVALS[1], RIVALS[2], RIVALS[3], RIVALS[4],
    ];
    cars = order.map((spec, index) => makeCar(spec, Math.floor(index / 2), index % 2 === 0 ? -13 : 13, spec === PLAYER));
    player = cars[1];
    state.cars = cars;
    state.player = player;
    state.time = 0;
    state.countdown = RACE.countdown;
    state.started = false;
    state.finished = false;
    state.shake = 0;
    state.flash = 0;
    state.lapFlash = 0;
    state.standings = rankCars();
    return state;
  }

  function rankCars() {
    const sorted = cars.slice().sort((a, b) => {
      const pa = a.laps + a.lastIndex / track.count;
      const pb = b.laps + b.lastIndex / track.count;
      return pb - pa;
    });
    sorted.forEach((car, index) => {
      car.place = index + 1;
    });
    return sorted;
  }

  function addSkid(car) {
    if (skids.length >= SKID_LIMIT) skids.shift();
    skids.push({ x: car.x, y: car.y, angle: car.angle, life: 1 });
  }

  function addParticle(x, y, vx, vy, color, life, size) {
    if (particles.length > 160) particles.shift();
    particles.push({ x, y, vx, vy, color, life, max: life, size });
  }

  function collide() {
    for (let a = 0; a < cars.length; a += 1) {
      for (let b = a + 1; b < cars.length; b += 1) {
        const one = cars[a];
        const two = cars[b];
        const dx = two.x - one.x;
        const dy = two.y - one.y;
        const distance = Math.hypot(dx, dy);
        const min = CAR.radius * 2;
        if (distance > 0 && distance < min) {
          const nx = dx / distance;
          const ny = dy / distance;
          const push = (min - distance) / 2;
          one.x -= nx * push;
          one.y -= ny * push;
          two.x += nx * push;
          two.y += ny * push;
          const relative = (two.vx - one.vx) * nx + (two.vy - one.vy) * ny;
          if (relative < 0) {
            const bounce = relative * 0.45;
            one.vx += nx * bounce;
            one.vy += ny * bounce;
            two.vx -= nx * bounce;
            two.vy -= ny * bounce;
          }
          one.contact = Math.max(one.contact, 0.25);
          two.contact = Math.max(two.contact, 0.25);
          state.shake = Math.max(state.shake, 2.4);
          for (let spark = 0; spark < 3; spark += 1) {
            addParticle((one.x + two.x) / 2, (one.y + two.y) / 2, (random() - 0.5) * 140, (random() - 0.5) * 140, spark % 2 ? '#ffd27a' : '#ff8a5c', 0.35, 2);
          }
        }
      }
    }
  }

  function updateLap(car, previousIndex) {
    let delta = car.lastIndex - previousIndex;
    if (delta > track.count / 2) delta -= track.count;
    if (delta < -track.count / 2) delta += track.count;
    car.travel += delta * (track.total / track.count);
    const laps = Math.max(car.laps, Math.floor(car.base + car.travel / track.total));
    if (laps > car.laps) {
      const lapTime = state.time - car.lapStart;
      car.laps = laps;
      car.lapStart = state.time;
      if (laps > 1) car.lastLap = lapTime;
      if (laps > 1 && (car.bestLap === 0 || lapTime < car.bestLap)) car.bestLap = lapTime;
      if (car.isPlayer) state.lapFlash = 1.6;
      if (car.isPlayer && car.laps >= RACE.laps && !state.finished) {
        car.finished = true;
        state.finished = true;
      }
    }
  }

  /**
   * One fixed step. `playerControl` is the human's {throttle, brake, steer}; during the countdown
   * the field holds on the grid and the engine only revs.
   */
  function step(playerControl) {
    const dt = STEP;
    if (state.countdown > 0) {
      state.countdown -= dt;
      if (state.countdown <= 0) {
        state.countdown = 0;
        state.started = true;
      }
      for (const car of cars) {
        car.vx = 0;
        car.vy = 0;
        car.angle = car.angle;
      }
      state.time += 0;
      return;
    }
    state.time += dt;
    state.shake = Math.max(0, state.shake - dt * 8);
    state.flash = Math.max(0, state.flash - dt * 3);
    state.lapFlash = Math.max(0, state.lapFlash - dt);

    const playerProgress = state.player.laps + state.player.lastIndex / track.count;
    for (const car of cars) {
      if (car.isPlayer && state.finished) {
        car.vx *= 0.985;
        car.vy *= 0.985;
        steerToStop(car);
        continue;
      }
      let control;
      if (car.isPlayer) control = playerControl;
      else {
        // Gentle rubber band: a rival too far behind finds a little more speed, one too far ahead
        // lifts slightly, so the pack stays in the same screenshot.
        const gap = playerProgress - (car.laps + car.lastIndex / track.count);
        const rubber = 1 + Math.max(-0.05, Math.min(0.07, gap * 0.55));
        control = drive(car, track, car.driver, state.time, rubber);
      }
      const previousIndex = car.lastIndex;
      const result = stepCar(car, track, control, dt);
      updateLap(car, previousIndex);
      if (Math.abs(result.slip) > 62 && Math.hypot(car.vx, car.vy) > 120) {
        addSkid(car);
        if (car.isPlayer && Math.abs(result.slip) > 120) {
          addParticle(car.x, car.y, (random() - 0.5) * 60, (random() - 0.5) * 60, '#c9d4e6', 0.5, 2);
        }
      }
      if (result.offTrack && random() < 0.4) {
        addParticle(car.x, car.y, (random() - 0.5) * 40, (random() - 0.5) * 40, '#9aa8bd', 0.45, 2.4);
      }
      car.contact = Math.max(0, car.contact - dt * 3);
    }

    collide();

    for (let i = skids.length - 1; i >= 0; i -= 1) {
      skids[i].life -= dt * 0.045;
      if (skids[i].life <= 0) skids.splice(i, 1);
    }
    for (let i = particles.length - 1; i >= 0; i -= 1) {
      const p = particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.92;
      p.vy *= 0.92;
      p.life -= dt;
      if (p.life <= 0) particles.splice(i, 1);
    }
    state.standings = rankCars();
  }

  function steerToStop(car) {
    car.vx *= 0.98;
    car.vy *= 0.98;
  }

  /** Set the race straight to a lap and time, for the staged screenshot scenes. */
  function jumpTo(laps, index, seconds) {
    state.time = seconds;
    state.countdown = 0;
    state.started = true;
    state.finished = false;
    cars.forEach((car, order) => {
      car.laps = laps;
      car.lastIndex = wrapIndex(track, index + order * 7);
      car.lapStart = seconds;
      car.bestLap = 41.2;
      car.lastLap = 41.9;
    });
    state.standings = rankCars();
  }

  reset();

  return { state, track, reset, step, jumpTo, rankCars };
}

/** A human-readable lap time: 41.27 -> 0:41.27 */
export function formatTime(seconds) {
  if (!Number.isFinite(seconds) || seconds <= 0) return '0:00.00';
  const minutes = Math.floor(seconds / 60);
  const rest = seconds - minutes * 60;
  return `${minutes}:${rest.toFixed(2).padStart(5, '0')}`;
}

/** Where the player currently stands, 1-based. */
export function placeOf(state) {
  return state.player.place ?? RACE.rivals + 1;
}

/** Speed in the readout's kilometres per hour, from the world's pixels per second. */
export function speedOf(car) {
  return Math.round(Math.hypot(car.vx, car.vy) * 0.62);
}

/** The frame point a camera or a gauge needs. */
export function carFrame(track, car) {
  return frameAt(track, car.lastIndex);
}
