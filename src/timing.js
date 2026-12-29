// Simulate at the same cadence on a 60 Hz display, a 144 Hz display or a
// slower browser. Drop excessive backlog after a stall instead of chasing it.
export const STEP = 1 / 120;
export const MAX_STEPS = 6;
export function createClock(game) {
  let previous,
    accumulator = 0;
  return function advance(now, speed = 1) {
    const elapsed = (now - previous) / 1000;
    previous = now;
    if (
      !Number.isFinite(elapsed) ||
      elapsed <= 0 ||
      game.paused ||
      (game.mode !== 'playing' && game.mode !== 'cleared')
    ) {
      accumulator = 0;
      return 0;
    }
    accumulator += Math.min(elapsed, STEP * MAX_STEPS) * speed;
    const steps = Math.min(MAX_STEPS, Math.floor((accumulator + 1e-10) / STEP));
    accumulator = Math.max(0, accumulator - steps * STEP);
    for (let i = 0; i < steps; i++) game.update(STEP);
    return steps;
  };
}
