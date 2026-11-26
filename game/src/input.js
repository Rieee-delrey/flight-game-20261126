// Keyboard and mouse. Held keys steer, pitch and work the throttle;
// one-shot presses (start, pause, mission pick) are queued as bit flags
// and taken once by the loop, so a press between frames is never lost
// and never counted twice. The mouse steers toward the pointer, its
// wheel sets the throttle, and Space is the airbrake.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MISSION_1 = 4;
export const ACTION_MISSION_2 = 8;
export const ACTION_MISSION_3 = 16;
export const ACTION_MUTE = 32;

const STEER_LEFT = new Set(['ArrowLeft', 'KeyA']);
const STEER_RIGHT = new Set(['ArrowRight', 'KeyD']);
const PITCH_UP = new Set(['ArrowUp']);
const PITCH_DOWN = new Set(['ArrowDown']);
const THROTTLE_UP = new Set(['KeyW']);
const THROTTLE_DOWN = new Set(['KeyS']);
const CONFIRM = new Set(['Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const MISSION_KEYS = { Digit1: ACTION_MISSION_1, Digit2: ACTION_MISSION_2, Digit3: ACTION_MISSION_3 };

export function createInput(canvas) {
  let left = false;
  let right = false;
  let pitchUp = false;
  let pitchDown = false;
  let throttleUp = false;
  let throttleDown = false;
  let brakeHeld = false;
  let actions = 0;
  let wheelThrottle = null;
  let mouseX = 0.5;
  let mouseY = 0.5;
  let mouseActive = false;
  let mouseTimer = 0;

  window.addEventListener('keydown', (event) => {
    if (STEER_LEFT.has(event.code)) left = true;
    else if (STEER_RIGHT.has(event.code)) right = true;
    else if (PITCH_UP.has(event.code)) pitchUp = true;
    else if (PITCH_DOWN.has(event.code)) pitchDown = true;
    else if (THROTTLE_UP.has(event.code)) throttleUp = true;
    else if (THROTTLE_DOWN.has(event.code)) throttleDown = true;
    else if (event.code === 'Space') {
      brakeHeld = true;
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (MISSION_KEYS[event.code]) {
      if (!event.repeat) actions |= MISSION_KEYS[event.code];
    } else if (event.code === 'KeyM') {
      if (!event.repeat) actions |= ACTION_MUTE;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (STEER_LEFT.has(event.code)) left = false;
    else if (STEER_RIGHT.has(event.code)) right = false;
    else if (PITCH_UP.has(event.code)) pitchUp = false;
    else if (PITCH_DOWN.has(event.code)) pitchDown = false;
    else if (THROTTLE_UP.has(event.code)) throttleUp = false;
    else if (THROTTLE_DOWN.has(event.code)) throttleDown = false;
    else if (event.code === 'Space') brakeHeld = false;
  });
  window.addEventListener('blur', () => {
    left = right = pitchUp = pitchDown = throttleUp = throttleDown = brakeHeld = false;
    mouseActive = false;
  });

  canvas.addEventListener('pointermove', (event) => {
    const rect = canvas.getBoundingClientRect();
    mouseX = (event.clientX - rect.left) / Math.max(rect.width, 1);
    mouseY = (event.clientY - rect.top) / Math.max(rect.height, 1);
    mouseActive = true;
    mouseTimer = 5;
  });
  canvas.addEventListener('pointerdown', () => {
    actions |= ACTION_CONFIRM;
  });
  canvas.addEventListener('wheel', (event) => {
    event.preventDefault();
    wheelThrottle = Math.max(0, Math.min(1, (wheelThrottle ?? 0.7) - Math.sign(event.deltaY) * 0.06));
  }, { passive: false });

  return {
    /** -1 left to 1 right: keys first, then the pointer's offset. */
    steer() {
      if (left || right) return (right ? 1 : 0) - (left ? 1 : 0);
      if (mouseActive) return Math.max(-1, Math.min(1, (mouseX - 0.5) * 2.4));
      return 0;
    },
    /** 1 climbs, -1 descends: keys first, then the pointer's offset. */
    pitch() {
      if (pitchUp || pitchDown) return (pitchUp ? 1 : 0) - (pitchDown ? 1 : 0);
      if (mouseActive) return Math.max(-1, Math.min(1, (0.5 - mouseY) * 2.2));
      return 0;
    },
    /** -1, 0 or 1: W spools the engine up, S pulls it back. */
    throttleHeld() {
      return (throttleUp ? 1 : 0) - (throttleDown ? 1 : 0);
    },
    /** The wheel's throttle, or null when the wheel has not been touched. */
    throttleSet() {
      return wheelThrottle;
    },
    /** Space is the airbrake. */
    brake() {
      return brakeHeld;
    },
    /** One-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      if (mouseTimer > 0) {
        mouseTimer -= 1;
        if (mouseTimer === 0) mouseActive = false;
      }
      return taken;
    },
  };
}
