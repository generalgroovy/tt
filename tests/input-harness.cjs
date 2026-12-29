const { loadGame } = require('./game-harness.cjs');

// Keep the game and its event handlers real. Only the DOM event surfaces,
// canvas geometry and browser pointer-capture bookkeeping are simulated.
function target() {
  const listeners = new Map();
  return {
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push(fn);
    },
    emit(type, fields = {}) {
      const event = {
        target: this, defaultPrevented: false,
        preventDefault() { this.defaultPrevented = true; },
        ...fields
      };
      for (const fn of listeners.get(type) ?? []) fn(event);
      return event;
    }
  };
}

exports.setupInput = async function setupInput() {
  const game = await loadGame();
  const { installInput } = await import('../src/input.js');
  const win = target(), doc = target(), info = { open: false };
  const canvas = target(), button = target();
  const rect = { left: 20, top: 50, width: game.W, height: game.H };
  const captures = new Set();
  doc.defaultView = win;
  doc.getElementById = id => id === 'infoPanel' ? info : null;
  button.closest = selector => selector.includes('button') ? button : null;
  canvas.ownerDocument = doc;
  canvas.focus = () => { doc.activeElement = canvas; };
  canvas.getBoundingClientRect = () => ({
    ...rect, right: rect.left + rect.width, bottom: rect.top + rect.height
  });
  canvas.setPointerCapture = id => captures.add(id);
  canvas.hasPointerCapture = id => captures.has(id);
  canvas.releasePointerCapture = id => {
    captures.delete(id);
    canvas.emit('lostpointercapture', { pointerId: id });
  };
  game.canvas = canvas;
  game.button = button;
  game.syncButton();
  const input = installInput(game, canvas, button);
  const key = (code, fields) => win.emit('keydown', { code, target: canvas, ...fields });
  const pointer = (kind, x, y, fields) => canvas.emit('pointer' + kind, {
    pointerType: 'touch', isPrimary: true, isTrusted: true, pointerId: 1, button: 0,
    clientX: x + rect.left, clientY: y + rect.top, ...fields
  });
  return { game, canvas, button, doc, win, info, input, rect, key, pointer };
};
