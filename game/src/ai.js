// Rival drivers and the screenshot autopilot. A driver aims at a point some distance along the
// centreline, offset into its own lane and drifting a little, and picks its speed from the sharpest
// curvature ahead, so it brakes before a corner instead of after it. The same routine drives the
// player's car in the staged screenshots.

import { CAR } from './config.js';
import { frameAt, locate } from './track.js';

function normalizeAngle(angle) {
  let a = angle;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export function createDriver(spec, random) {
  return {
    skill: spec.skill ?? 1,
    line: spec.line ?? 0,
    phase: random() * Math.PI * 2,
    wobble: 3 + random() * 6,
  };
}

/**
 * One driving decision. `time` moves the small lane wobble; `rubber` scales the target speed so
 * the field stays together on screen.
 */
export function drive(car, track, driver, time, rubber = 1) {
  const spot = locate(track, car.x, car.y);
  const speed = Math.hypot(car.vx, car.vy);
  const samplesPerPixel = track.count / track.total;
  const lookSamples = Math.round((30 + speed * 0.24) * samplesPerPixel);
  const aim = frameAt(track, spot.index + lookSamples);
  const offset = driver.line + Math.sin(time * 0.6 + driver.phase) * driver.wobble;
  const targetX = aim.x + aim.nx * offset;
  const targetY = aim.y + aim.ny * offset;
  const wanted = Math.atan2(targetY - car.y, targetX - car.x);
  const steer = Math.max(-1, Math.min(1, normalizeAngle(wanted - car.angle) * 2.1));

  let sharpest = 0;
  for (let step = 10; step < 110; step += 8) {
    sharpest = Math.max(sharpest, track.curvature[(spot.index + step) % track.count]);
  }
  const cornerSpeed = Math.sqrt(2600 / Math.max(sharpest, 1e-5));
  const target = Math.max(190, Math.min(CAR.maxSpeed, cornerSpeed)) * driver.skill * rubber;

  return {
    throttle: speed < target ? 1 : 0,
    brake: speed > target + 30 ? 1 : 0,
    steer,
  };
}

/** The staged scenes drive the player's car with a calm, quick line: no wobble, full commitment. */
export function createAutopilot(track) {
  const driver = { skill: 0.995, line: 0, phase: 0, wobble: 0 };
  return {
    control(car, time) {
      return drive(car, track, driver, time, 1);
    },
  };
}
