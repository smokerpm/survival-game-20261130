// Keyboard and mouse input. The game reads a held-direction vector every
// frame and edge-triggered actions (pressed once, not held) for gather,
// attack, eat, build and pause. Clicking the canvas also attacks toward the
// click, and the title screen starts on Space, Enter or a click.

export const ACTION_GATHER = 1 << 0;
export const ACTION_ATTACK = 1 << 1;
export const ACTION_EAT = 1 << 2;
export const ACTION_WALL = 1 << 3;
export const ACTION_TORCH = 1 << 4;
export const ACTION_FEED = 1 << 5;
export const ACTION_CONFIRM = 1 << 6;
export const ACTION_PAUSE = 1 << 7;
export const ACTION_MUTE = 1 << 8;

import { CONTROLS } from './config.js';

const KEY_TO_ACTION = new Map([
  [CONTROLS.gather, ACTION_GATHER],
  [CONTROLS.attack, ACTION_ATTACK],
  [CONTROLS.eat, ACTION_EAT],
  [CONTROLS.buildWall, ACTION_WALL],
  [CONTROLS.buildTorch, ACTION_TORCH],
  [CONTROLS.feedFire, ACTION_FEED],
  [CONTROLS.confirm, ACTION_CONFIRM],
  [CONTROLS.pause, ACTION_PAUSE],
  [CONTROLS.mute, ACTION_MUTE],
]);

export function createInput(canvas) {
  const held = new Set();
  let queued = 0;
  let mouse = null;
  let mouseDown = false;

  function onKeyDown(event) {
    if (event.repeat) return;
    held.add(event.code);
    const action = KEY_TO_ACTION.get(event.code);
    if (action !== undefined) {
      queued |= action;
      event.preventDefault();
    }
  }

  function onKeyUp(event) {
    held.delete(event.code);
  }

  function onMouseDown(event) {
    mouseDown = true;
    const rect = canvas.getBoundingClientRect();
    mouse = { x: event.clientX - rect.left, y: event.clientY - rect.top };
    queued |= ACTION_ATTACK;
  }

  function onMouseUp() {
    mouseDown = false;
  }

  function onBlur() {
    held.clear();
    mouseDown = false;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);

  /** Held movement as a unit vector (0, 0 when still). */
  function direction() {
    let x = 0;
    let y = 0;
    if (CONTROLS.left.some((code) => held.has(code))) x -= 1;
    if (CONTROLS.right.some((code) => held.has(code))) x += 1;
    if (CONTROLS.up.some((code) => held.has(code))) y -= 1;
    if (CONTROLS.down.some((code) => held.has(code))) y += 1;
    if (x !== 0 && y !== 0) {
      const len = Math.hypot(x, y);
      x /= len;
      y /= len;
    }
    return { x, y };
  }

  /** Actions pressed since the last call; each is reported once. */
  function takeActions() {
    const actions = queued;
    queued = 0;
    return actions;
  }

  /** The last click position in canvas CSS pixels, or null. */
  function takeMouse() {
    const at = mouse;
    mouse = null;
    return at;
  }

  function isMouseDown() {
    return mouseDown;
  }

  return { direction, takeActions, takeMouse, isMouseDown };
}
