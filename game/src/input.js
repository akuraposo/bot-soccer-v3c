// Keyboard and pointer input. Held keys steer the controlled player; one-shot presses
// (confirm, pause, pass, shoot, sprint is held, second wind) are queued as bit flags and
// taken once by the loop, so a press between two frames is never lost or counted twice.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_PASS = 4;
export const ACTION_SHOOT = 8;
export const ACTION_WIND = 16; // Second Wind — the once-per-match mid-match upgrade
export const ACTION_UPGRADE_1 = 32;
export const ACTION_UPGRADE_2 = 64;
export const ACTION_UPGRADE_3 = 128;

const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const PASS = new Set(['KeyX', 'KeyK']);
const SHOOT = new Set(['KeyC', 'KeyL', 'KeyJ']);
const WIND = new Set(['KeyE']);
const UPGRADE = new Map([['Digit1', ACTION_UPGRADE_1], ['Digit2', ACTION_UPGRADE_2], ['Digit3', ACTION_UPGRADE_3], ['Numpad1', ACTION_UPGRADE_1], ['Numpad2', ACTION_UPGRADE_2], ['Numpad3', ACTION_UPGRADE_3]]);

export function createInput(target) {
  let up = false, down = false, left = false, right = false, sprint = false;
  let actions = 0;
  let pointer = null; // last pointer position in CSS pixels, for click-to-pass/shoot

  function mark(code) {
    if (UP.has(code)) up = true;
    else if (DOWN.has(code)) down = true;
    else if (LEFT.has(code)) left = true;
    else if (RIGHT.has(code)) right = true;
    else if (code === 'ShiftLeft' || code === 'ShiftRight') sprint = true;
    else if (CONFIRM.has(code)) { if (!eventRepeatGuard(code)) actions |= ACTION_CONFIRM; }
    else if (PAUSE.has(code)) actions |= ACTION_PAUSE;
    else if (PASS.has(code)) actions |= ACTION_PASS;
    else if (SHOOT.has(code)) actions |= ACTION_SHOOT;
    else if (WIND.has(code)) actions |= ACTION_WIND;
    else if (UPGRADE.has(code)) actions |= UPGRADE.get(code);
    else return false;
    return true;
  }
  // Track repeats ourselves: keydown.repeat is unreliable across browsers for held keys.
  const seen = new Set();
  function eventRepeatGuard(code) {
    if (seen.has(code)) return true;
    seen.add(code);
    return false;
  }

  window.addEventListener('keydown', (event) => {
    if (mark(event.code)) event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (UP.has(event.code)) { up = false; seen.delete(event.code); }
    else if (DOWN.has(event.code)) { down = false; seen.delete(event.code); }
    else if (LEFT.has(event.code)) { left = false; seen.delete(event.code); }
    else if (RIGHT.has(event.code)) { right = false; seen.delete(event.code); }
    else if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') sprint = false;
    else if (CONFIRM.has(event.code) || PAUSE.has(event.code) || PASS.has(event.code) || SHOOT.has(event.code) || WIND.has(event.code)) seen.delete(event.code);
  });
  window.addEventListener('blur', () => { up = down = left = right = sprint = false; seen.clear(); });
  target.addEventListener('pointerdown', (event) => {
    pointer = { x: event.clientX, y: event.clientY };
    actions |= ACTION_CONFIRM;
  });

  return {
    /** Steering vector, normalised: { x, y } each in -1..1. */
    steer() {
      const x = (right ? 1 : 0) - (left ? 1 : 0);
      const y = (down ? 1 : 0) - (up ? 1 : 0);
      const len = Math.hypot(x, y);
      return len > 0 ? { x: x / len, y: y / len } : { x: 0, y: 0 };
    },
    sprinting() { return sprint; },
    takePointer() { const p = pointer; pointer = null; return p; },
    takeActions() { const taken = actions; actions = 0; return taken; },
  };
}
