import { CFG } from './config.js';
import { clamp, circleRect } from './utils.js';
import { sweepCircleRect } from './collision.js';
export function segmentAabb(a, b, minX, maxX, minY, maxY) {
  let t0 = 0,
    t1 = 1,
    dx = b.x - a.x,
    dy = b.y - a.y;
  for (const [p, q] of [
    [-dx, a.x - minX],
    [dx, maxX - a.x],
    [-dy, a.y - minY],
    [dy, maxY - a.y]
  ]) {
    if (Math.abs(p) < 1e-9) {
      if (q < 0) return null;
      continue;
    }
    const r = q / p;
    if (p < 0) {
      if (r > t1) return null;
      if (r > t0) t0 = r;
    } else {
      if (r < t0) return null;
      if (r < t1) t1 = r;
    }
  }
  const t = clamp(t0, 0, 1);
  return { t, x: a.x + dx * t, y: a.y + dy * t };
}

export function firstBlockContact(blocks, ball) {
  let first = null;
  // A cheap broad phase. Keep tangencies for the exact face and corner test.
  const left = Math.min(ball.prevX, ball.x) - ball.r;
  const right = Math.max(ball.prevX, ball.x) + ball.r;
  const top = Math.min(ball.prevY, ball.y) - ball.r;
  const bottom = Math.max(ball.prevY, ball.y) + ball.r;
  for (const block of blocks) {
    if (block.x > right || block.x + block.w < left || block.y > bottom || block.y + block.h < top) continue;
    const hit = sweepCircleRect({ x: ball.prevX, y: ball.prevY }, ball, ball.r, block);
    // A moving block may begin overlapping a ball; resolve that contact as well.
    let overlap = null;
    if (!hit && circleRect(ball, block)) {
      const dx = ball.x - (block.x + block.w / 2),
        dy = ball.y - (block.y + block.h / 2);
      overlap =
        Math.abs(dx) / (block.w / 2) > Math.abs(dy) / (block.h / 2)
          ? {
              t: 1,
              nx: Math.sign(dx) || 1,
              ny: 0,
              x: block.x + (dx >= 0 ? block.w + ball.r : -ball.r),
              y: ball.y
            }
          : {
              t: 1,
              nx: 0,
              ny: Math.sign(dy) || 1,
              x: ball.x,
              y: block.y + (dy >= 0 ? block.h + ball.r : -ball.r)
            };
    }
    const contact = hit || overlap;
    if (contact && (!first || contact.t < first.hit.t)) first = { block, hit: contact };
  }

  return first;
}

// Preview and launch must agree on every initial value, including any echo balls.
export function serveBall(game, index = 0) {
  const echo = index > 0,
    side = index % 2 ? -1 : 1;
  const angle = clamp(game.player.angle, -0.92, 0.92) + (echo ? side * 0.18 : 0);
  const speed = (CFG.ball.startSpeed + Math.max(0, game.level) * 8) * game.mods.ballSpeed * (echo ? 0.94 : 1);
  return {
    x: game.player.x + CFG.ball.serveHoldX + Math.max(0, index - 1) * 10,
    y: game.player.y + (echo ? side * 14 : 0),
    r: CFG.ball.r,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    spin:
      clamp(game.spinIntent * CFG.spin.intentionalGain, -CFG.ball.maxSpin, CFG.ball.maxSpin) *
      (echo ? -0.65 : 1),
    lastHit: 'player'
  };
}
export function serveGuide(game) {
  if (!game.freeServe || game.bossEnemyServeBall || !game.player) return [];
  const ball = serveBall(game);
  const points = [{ x: ball.x, y: ball.y }];
  // The opening direction only: stop before a wall/block; this is not an outcome promise.
  for (let i = 0; i < 18; i++) {
    const prev = { x: ball.x, y: ball.y };
    game.applySpin(ball, 0.008);
    game.stabilize(ball);
    ball.x += ball.vx * 0.008;
    ball.y += ball.vy * 0.008;
    if (
      ball.x > game.W - 20 ||
      ball.y < game.arenaTop() + ball.r ||
      ball.y > game.arenaBottom() - ball.r ||
      game.blocks.some((block) => sweepCircleRect(prev, ball, ball.r, block))
    )
      break;
    points.push({ x: ball.x, y: ball.y });
  }
  return points;
}
