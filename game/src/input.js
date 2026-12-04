// Keyboard and mouse. Held keys become flight controls each step; presses become one-shot
// actions (open the chart, pause, buy an upgrade); clicks arrive in logical screen coordinates
// so the menus and the chart can hit-test them.

const HELD = {
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
  thrust: ['KeyW', 'ArrowUp'],
  retro: ['KeyS', 'ArrowDown'],
  scan: ['Space'],
  scoop: ['KeyF'],
  tow: ['KeyR'],
};

const PRESS = {
  confirm: ['Enter', 'Space', 'NumpadEnter'],
  chart: ['KeyM', 'Tab'],
  pause: ['KeyP', 'Escape'],
  launch: ['KeyL', 'Enter'],
  mute: ['KeyN'],
  digit1: ['Digit1', 'Numpad1'],
  digit2: ['Digit2', 'Numpad2'],
  digit3: ['Digit3', 'Numpad3'],
  digit4: ['Digit4', 'Numpad4'],
  digit5: ['Digit5', 'Numpad5'],
  digit6: ['Digit6', 'Numpad6'],
};

/** Listens on `target` (the canvas) and the window; `toLogical(clientX, clientY)` maps clicks. */
export function createInput(target, toLogical) {
  const down = new Set();
  let pressed = new Set();
  let clicks = [];
  let pointer = { x: -1, y: -1 };
  const captured = new Set(Object.values(HELD).flat().concat(Object.values(PRESS).flat()));

  window.addEventListener('keydown', (event) => {
    if (captured.has(event.code)) event.preventDefault();
    if (!event.repeat) pressed.add(event.code);
    down.add(event.code);
  });
  window.addEventListener('keyup', (event) => down.delete(event.code));
  window.addEventListener('blur', () => down.clear());
  target.addEventListener('pointerdown', (event) => {
    const p = toLogical(event.clientX, event.clientY);
    clicks.push({ x: p.x, y: p.y, button: event.button });
  });
  target.addEventListener('pointermove', (event) => {
    pointer = toLogical(event.clientX, event.clientY);
  });
  target.addEventListener('contextmenu', (event) => event.preventDefault());

  const isDown = (name) => HELD[name].some((code) => down.has(code));

  return {
    /** Flight controls from the keys held now. */
    controls() {
      return {
        turn: (isDown('right') ? 1 : 0) - (isDown('left') ? 1 : 0),
        thrust: isDown('thrust'),
        retro: isDown('retro'),
        scan: isDown('scan'),
        scoop: isDown('scoop'),
        dock: isDown('scoop'),
        tow: isDown('tow'),
      };
    },
    /** The one-shot actions pressed since the last call, as a Set of names, and the clicks. */
    take() {
      const actions = new Set();
      for (const [name, codes] of Object.entries(PRESS)) if (codes.some((code) => pressed.has(code))) actions.add(name);
      const taken = { actions, clicks };
      pressed = new Set();
      clicks = [];
      return taken;
    },
    pointer: () => pointer,
    anyDown: () => down.size > 0,
  };
}
