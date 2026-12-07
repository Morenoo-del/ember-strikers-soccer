// Keyboard + mouse input for Ember Strikers.
// Arrow keys / WASD move, Space (or J) shoots, K / X passes, Shift sprints.
// Clicking the pitch passes toward the pointer; clicking a HUD button uses it.

export function createInput(canvas) {
  const keys = new Set();
  const state = {
    moveX: 0,
    moveY: 0,
    sprint: false,
    shootPressed: false,
    passPressed: false,
    pointer: { x: 0, y: 0, inside: false },
    clickPass: null, // {x, y} set once per click, consumed by the game
    clickButton: null, // label of a HUD button clicked, consumed by the game
  };

  const KEYMAP = {
    ArrowUp: 'up', KeyW: 'up',
    ArrowDown: 'down', KeyS: 'down',
    ArrowLeft: 'left', KeyA: 'left',
    ArrowRight: 'right', KeyD: 'right',
  };

  function recompute() {
    const x = (keys.has('right') ? 1 : 0) - (keys.has('left') ? 1 : 0);
    const y = (keys.has('down') ? 1 : 0) - (keys.has('up') ? 1 : 0);
    const len = Math.hypot(x, y) || 1;
    state.moveX = x / len;
    state.moveY = y / len;
    state.sprint = keys.has('ShiftLeft') || keys.has('ShiftRight');
  }

  window.addEventListener('keydown', (e) => {
    const action = KEYMAP[e.code];
    if (action) {
      keys.add(action);
      recompute();
      e.preventDefault();
      return;
    }
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
      keys.add(e.code);
      recompute();
      return;
    }
    if ((e.code === 'Space' || e.code === 'KeyJ') && !e.repeat) {
      state.shootPressed = true;
      e.preventDefault();
    }
    if ((e.code === 'KeyK' || e.code === 'KeyX') && !e.repeat) {
      state.passPressed = true;
    }
    if (e.code === 'KeyR' && !e.repeat) state.restartPressed = true;
    if (e.code === 'Enter' && !e.repeat) state.confirmPressed = true;
  });

  window.addEventListener('keyup', (e) => {
    const action = KEYMAP[e.code];
    if (action) {
      keys.delete(action);
      recompute();
    }
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
      keys.delete(e.code);
      recompute();
    }
  });

  window.addEventListener('blur', () => {
    keys.clear();
    recompute();
  });

  function canvasPoint(e) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (e.clientX - rect.left) * (canvas.width / rect.width),
      y: (e.clientY - rect.top) * (canvas.height / rect.height),
    };
  }

  canvas.addEventListener('pointermove', (e) => {
    const p = canvasPoint(e);
    state.pointer.x = p.x;
    state.pointer.y = p.y;
    state.pointer.inside = true;
  });

  canvas.addEventListener('pointerleave', () => {
    state.pointer.inside = false;
  });

  canvas.addEventListener('pointerdown', (e) => {
    const p = canvasPoint(e);
    state.clickPass = { x: p.x, y: p.y };
  });

  // The game reads clickButton itself when the pointer lands on a HUD button.
  canvas.addEventListener('pointerup', () => {});

  return state;
}

// Called once per frame after the game has read the edge-triggered flags.
export function consumeEdges(input) {
  input.shootPressed = false;
  input.passPressed = false;
  input.clickPass = null;
  input.clickButton = null;
  input.restartPressed = false;
  input.confirmPressed = false;
}
