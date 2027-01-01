import { clamp } from './utils.js';

const TAP_RADIUS = 8; // CSS pixels, independent of the canvas backing resolution
const TOUCH_VERTICAL_GAIN = 1.5;
const HELD_KEYS = new Set([
  'ArrowLeft',
  'ArrowRight',
  'ArrowUp',
  'ArrowDown',
  'KeyA',
  'KeyD',
  'KeyQ',
  'KeyE',
  'KeyW',
  'KeyS',
  'ShiftLeft',
  'ShiftRight'
]);

export function installInput(game, canvas, button) {
  const doc = canvas.ownerDocument;
  const win = doc.defaultView;
  const info = doc.getElementById('infoPanel');
  let contact = null;

  function release() {
    if (!contact) return;
    const { id } = contact;
    contact = null;
    if (canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id);
  }

  function cancel() {
    release();
    game.keys.clear();
    game.pointer.active = false;
  }

  function setPaused(paused) {
    cancel();
    if (game.mode !== 'playing' || game.paused === paused) return;
    game.paused = paused;
    game.syncButton();
  }

  function action() {
    if (info?.open || doc.hidden) return null;
    if (['title', 'gameover', 'victory'].includes(game.mode)) return 'start';
    if (game.mode !== 'playing') return null;
    if (game.paused) return 'resume';
    if (game.challenge?.replay) return null;
    return game.freeServe && !game.bossEnemyServeBall ? 'serve' : 'aim';
  }

  function activate(intent) {
    if (intent === 'resume') setPaused(false);
    if (intent === 'start') {
      cancel();
      game.newRun();
    }
    if (intent === 'serve') {
      release();
      game.launchFreeServe();
    }
  }

  button.addEventListener('click', () => {
    const intent = action();
    if (intent !== 'resume' && intent !== 'start') return;
    activate(intent);
    canvas.focus();
  });

  function aim(event, anchor = contact?.anchor) {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const sx = game.W / rect.width;
    const sy = game.H / rect.height;
    let x = (event.clientX - rect.left) * sx;
    let y = (event.clientY - rect.top) * sy;
    if (anchor) {
      // Rebase on the clamped target, even between simulation ticks. The
      // first movement away from a wall then takes effect immediately.
      const base = game.pointer.active ? game.pointer : game.player;
      x = base.x + (event.clientX - anchor.x) * sx;
      y = base.y + (event.clientY - anchor.y) * sy * TOUCH_VERTICAL_GAIN;
      anchor.x = event.clientX;
      anchor.y = event.clientY;
    }
    const { w, h } = game.player;
    const zone = game.playerZone();
    game.pointer.active = true;
    game.pointer.x = clamp(x, zone.x1 + w / 2, zone.x2 - w / 2);
    game.pointer.y = clamp(y, zone.y1 + h / 2, zone.y2 - h / 2);
  }

  function rememberMouse(event) {
    game.pointer.lastX = event.clientX;
    game.pointer.lastY = event.clientY;
  }

  canvas.addEventListener('pointerdown', (event) => {
    if (contact || !event.isPrimary || event.button !== 0) return;
    const intent = action();
    if (!intent) return;
    event.preventDefault();
    canvas.focus();
    if (event.isTrusted) canvas.setPointerCapture(event.pointerId);
    contact = { id: event.pointerId, intent, x: event.clientX, y: event.clientY };
    if (game.relativeDrag && event.pointerType === 'touch')
      contact.anchor = { x: event.clientX, y: event.clientY };
    if (event.pointerType === 'mouse') rememberMouse(event);
    if (intent === 'aim') aim(event);
  });

  // Crossing the threshold consumes a tap permanently, even if the drag
  // returns to its starting point. Check the release too for coalesced moves.
  function beyondTap(event) {
    return Math.hypot(event.clientX - contact.x, event.clientY - contact.y) > TAP_RADIUS;
  }
  function moved(event) {
    return beyondTap(event) || event.getCoalescedEvents?.().some(beyondTap);
  }

  canvas.addEventListener('pointermove', (event) => {
    if (contact && contact.id !== event.pointerId) return;
    if (!contact && game.challenge?.replay) return;
    const current = action();
    if (event.pointerType === 'mouse') {
      const { lastX, lastY } = game.pointer;
      if (!contact && lastX !== null && Math.hypot(event.clientX - lastX, event.clientY - lastY) <= 2) return;
      rememberMouse(event);
    }
    if (contact && contact.intent !== 'aim' && moved(event)) {
      if (contact.intent !== 'serve') return release();
      contact.intent = 'aim';
    }
    if (current !== 'serve' && current !== 'aim') return;
    if (!contact) {
      if (event.pointerType === 'mouse' && !event.buttons) aim(event);
      return;
    }
    if (contact.intent === 'aim') aim(event);
  });

  canvas.addEventListener('pointerup', (event) => {
    if (contact?.id !== event.pointerId) return;
    const { intent, anchor } = contact;
    const drag = moved(event);
    release();
    const rect = canvas.getBoundingClientRect();
    if (
      event.clientX < rect.left ||
      event.clientX >= rect.right ||
      event.clientY < rect.top ||
      event.clientY >= rect.bottom
    ) {
      game.pointer.active = false;
      return;
    }
    const current = action();
    if ((intent === 'aim' || (intent === 'serve' && drag)) && (current === 'serve' || current === 'aim'))
      aim(event, anchor);
    else if (!drag && intent === current) activate(intent);
  });

  function abortContact(event) {
    if (contact?.id !== event.pointerId) return;
    release();
    game.pointer.active = false;
  }
  canvas.addEventListener('pointercancel', abortContact);
  canvas.addEventListener('lostpointercapture', abortContact);
  canvas.addEventListener('blur', cancel);

  win.addEventListener('keydown', (event) => {
    const { code, target } = event;
    if (
      event.defaultPrevented ||
      event.isComposing ||
      event.ctrlKey ||
      event.metaKey ||
      event.altKey ||
      target?.isContentEditable ||
      target?.closest?.('input,textarea,select,summary,a[href]') ||
      info?.open ||
      doc.querySelector?.('dialog[open]') ||
      doc.hidden
    )
      return;
    const pauseKey = code === 'KeyP' || code === 'Escape';
    if (!pauseKey && target?.closest?.('button')) {
      // Enter can synthesize another click on every repeat. Keep the first
      // activation native, but never undo the pause while Enter stays held.
      if (event.repeat && event.key === 'Enter' && target.closest('#pauseControl')) event.preventDefault();
      return;
    }
    if (code === 'Space' || code?.startsWith('Arrow')) event.preventDefault();
    // Held keys are sampled by the simulation. OS repeats after a blur or
    // pause must never restore a cleared key or toggle an action twice.
    if (event.repeat) return;
    if (code === 'KeyR') {
      if (!game.challenge) return activate('start');
      cancel();
      return game.onRetryChallenge?.();
    }
    if (pauseKey && game.mode === 'playing') {
      setPaused(!game.paused);
      if (!game.paused) canvas.focus();
      return;
    }
    if (game.paused || game.challenge?.replay) return;
    if (code === 'Space') return activate(action());
    if (game.mode !== 'playing') return;
    if (HELD_KEYS.has(code)) game.keys.add(code);
    if (code === 'KeyL') {
      game.player.angleLocked = !game.player.angleLocked;
      game.player.manualAngle = game.player.angle;
    }
    if (code === 'KeyX') game.player.angleLocked = false;
  });
  win.addEventListener('keyup', (event) => {
    if (!game.challenge?.replay) game.keys.delete(event.code);
  });
  win.addEventListener('blur', () => setPaused(true));
  doc.addEventListener('visibilitychange', () => {
    if (doc.hidden) setPaused(true);
  });

  return { cancel, setPaused };
}
