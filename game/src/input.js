// input: keyboard state -> the { x, y, pressed } shape world.step consumes.
// WASD/arrows move; E interact/mount; F feed; R rest; B refit shop; M map;
// Enter confirm; digits pick choice-card options and refits.

const MOVE_KEYS = {
  ArrowLeft: [-1, 0], KeyA: [-1, 0],
  ArrowRight: [1, 0], KeyD: [1, 0],
  ArrowUp: [0, -1], KeyW: [0, -1],
  ArrowDown: [0, 1], KeyS: [0, 1],
};

const ACTION_KEYS = {
  KeyE: 'interact',
  KeyF: 'feed',
  KeyR: 'rest',
  KeyB: 'shop',
  KeyM: 'map',
  Enter: 'confirm',
  Space: 'confirm',
  Digit1: 'digit1', Digit2: 'digit2', Digit3: 'digit3',
  Digit4: 'digit4', Digit5: 'digit5', Digit6: 'digit6',
};

export function createInput(target = window) {
  const held = new Set();
  let pressedQueue = new Set();
  target.addEventListener('keydown', (event) => {
    if (MOVE_KEYS[event.code] || ACTION_KEYS[event.code]) event.preventDefault();
    if (event.repeat) return;
    held.add(event.code);
    const action = ACTION_KEYS[event.code];
    if (action) pressedQueue.add(action);
  });
  target.addEventListener('keyup', (event) => held.delete(event.code));
  target.addEventListener('blur', () => held.clear());

  return {
    /** Snapshot for one step; digit presses map to choice/refit by screen in main. */
    read() {
      let x = 0, y = 0;
      for (const code of held) {
        const move = MOVE_KEYS[code];
        if (move) { x += move[0]; y += move[1]; }
      }
      const pressed = pressedQueue;
      pressedQueue = new Set();
      return { x, y, pressed };
    },
  };
}

/** Translate digit1..6 into choice1..3 or refit1..6 depending on the screen. */
export function mapDigits(input, screen) {
  const pressed = new Set(input.pressed);
  for (let i = 1; i <= 6; i++) {
    if (pressed.has(`digit${i}`)) {
      pressed.delete(`digit${i}`);
      if (screen === 'choice' && i <= 3) pressed.add(`choice${i}`);
      else if (screen === 'settlement' || screen === 'shop') pressed.add(`refit${i}`);
    }
  }
  return { ...input, pressed };
}
