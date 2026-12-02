// Car physics: one arcade model drives the player and every rival. A car keeps a position, a
// heading and a velocity; the engine pushes along the heading, grip pulls the sideways part of the
// velocity back in line, and the grass slows a car that leaves the road. The model is deterministic
// for a fixed step, which is what lets the screenshot scenes replay exactly.

import { CAR } from './config.js';
import { locate } from './track.js';

export function createCar(spec, slot, isPlayer) {
  return {
    x: slot.x,
    y: slot.y,
    angle: slot.angle,
    vx: 0,
    vy: 0,
    paint: spec.paint,
    trim: spec.trim,
    number: spec.number,
    type: spec.type,
    skill: spec.skill ?? 1,
    isPlayer,
    laps: 0,
    lastIndex: slot.index,
    lapStart: 0,
    bestLap: 0,
    lastLap: 0,
    finished: false,
    slip: 0,
    offTrack: false,
    contact: 0,
  };
}

/**
 * Advance one car by dt with a control {throttle, brake, steer}, where steer is -1..1. Returns the
 * slip (the sideways speed, for skid marks) and whether the car is off the road.
 */
export function stepCar(car, track, control, dt) {
  const spot = locate(track, car.x, car.y);
  car.lastIndex = spot.index;
  const offTrack = spot.distance > track.half - 2;
  car.offTrack = offTrack;

  const headingX = Math.cos(car.angle);
  const headingY = Math.sin(car.angle);
  const rightX = -headingY;
  const rightY = headingX;

  let forward = car.vx * headingX + car.vy * headingY;
  let sideways = car.vx * rightX + car.vy * rightY;

  const topSpeed = offTrack ? CAR.maxSpeedOffTrack : CAR.maxSpeed * car.skill;
  const engine = control.throttle * CAR.engine * (offTrack ? 0.55 : 1);
  const braking = control.brake * CAR.brake;
  forward += (engine - braking - forward * CAR.drag) * dt;
  if (forward > topSpeed) forward = topSpeed;
  if (forward < -CAR.revSpeed) forward = -CAR.revSpeed;

  const grip = offTrack ? CAR.gripOffTrack : CAR.grip;
  sideways *= Math.exp(-grip * dt);

  const speedNow = Math.abs(forward);
  const rate = CAR.steerFast + (CAR.steerSlow - CAR.steerFast) * (1 - Math.min(1, speedNow / CAR.maxSpeed));
  car.angle += control.steer * rate * dt * Math.min(1, speedNow / 55);
  car.vx = headingX * forward + rightX * sideways;
  car.vy = headingY * forward + rightY * sideways;
  car.x += car.vx * dt;
  car.y += car.vy * dt;

  // A soft run-off barrier keeps a car that missed a corner near the circuit instead of letting it
  // wander across the field for ever; it costs speed, so leaving the road is still a mistake.
  if (spot.distance > track.half + 26) {
    const pull = 240 * dt;
    car.x -= track.normals[spot.index][0] * Math.sign(spot.lateral) * pull;
    car.y -= track.normals[spot.index][1] * Math.sign(spot.lateral) * pull;
    car.vx *= 0.985;
    car.vy *= 0.985;
  }

  car.slip = sideways;
  return { slip: sideways, offTrack };
}

/** Steering rate falls with speed: a slow car turns tightly, a fast one sweeps wide. */
export function steerRateFor(car) {
  const speed = Math.abs(car.vx * Math.cos(car.angle) + car.vy * Math.sin(car.angle));
  const t = Math.min(1, speed / CAR.maxSpeed);
  return CAR.steerFast + (CAR.steerSlow - CAR.steerFast) * (1 - t);
}
