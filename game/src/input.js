// Keyboard and pointer input. Held keys drive; one-shot presses (start, pause, restart) are queued
// as bit flags and taken once by the loop, so a press between two frames is never lost. Holding
// the mouse button steers toward the pointer with the throttle open, for a one-handed race.

export const ACTION_START = 1;
export const ACTION_PAUSE = 2;
export const ACTION_RESTART = 4;

const THROTTLE = new Set(['KeyW', 'ArrowUp']);
const BRAKE = new Set(['KeyS', 'ArrowDown']);
const LEFT = new Set(['KeyA', 'ArrowLeft']);
const RIGHT = new Set(['KeyD', 'ArrowRight']);
const START = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const RESTART = new Set(['KeyR']);

export function createInput(canvas) {
  const held = { throttle: false, brake: false, left: false, right: false };
  let actions = 0;
  let pointer = null;

  window.addEventListener('keydown', (event) => {
    if (THROTTLE.has(event.code)) held.throttle = true;
    else if (BRAKE.has(event.code)) held.brake = true;
    else if (LEFT.has(event.code)) held.left = true;
    else if (RIGHT.has(event.code)) held.right = true;
    else if (START.has(event.code)) {
      if (!event.repeat) actions |= ACTION_START;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (RESTART.has(event.code)) {
      if (!event.repeat) actions |= ACTION_RESTART;
    } else return;
    event.preventDefault();
  });

  window.addEventListener('keyup', (event) => {
    if (THROTTLE.has(event.code)) held.throttle = false;
    else if (BRAKE.has(event.code)) held.brake = false;
    else if (LEFT.has(event.code)) held.left = false;
    else if (RIGHT.has(event.code)) held.right = false;
  });

  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    held.throttle = false;
    held.brake = false;
    held.left = false;
    held.right = false;
    pointer = null;
  });

  canvas.addEventListener('pointerdown', (event) => {
    actions |= ACTION_START;
    const rect = canvas.getBoundingClientRect();
    pointer = { x: ((event.clientX - rect.left) / rect.width) * 1280, y: ((event.clientY - rect.top) / rect.height) * 720 };
    canvas.setPointerCapture?.(event.pointerId);
  });
  canvas.addEventListener('pointermove', (event) => {
    if (pointer === null) return;
    const rect = canvas.getBoundingClientRect();
    pointer.x = ((event.clientX - rect.left) / rect.width) * 1280;
    pointer.y = ((event.clientY - rect.top) / rect.height) * 720;
  });
  const release = () => {
    pointer = null;
  };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);

  return {
    /** The driving control for this frame: keys, or the pointer when its button is held. */
    control(car) {
      if (pointer !== null) {
        const wanted = Math.atan2(pointer.y - car.y, pointer.x - car.x);
        let diff = wanted - car.angle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        return {
          throttle: 1,
          brake: 0,
          steer: Math.max(-1, Math.min(1, diff * 2.4)),
        };
      }
      return {
        throttle: held.throttle ? 1 : 0,
        brake: held.brake ? 1 : 0,
        steer: (held.right ? 1 : 0) - (held.left ? 1 : 0),
      };
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
