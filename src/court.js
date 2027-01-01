import { CFG } from './config.js';
import { clamp } from './utils.js';

// The canvas owns the free space between the scoreboard and input deck.
// Scale on rotation instead of clipping the old court and scoring a free goal.
export function resizeCourt(g, width, height, density) {
  const w = Math.max(280, Math.round(width));
  const h = Math.max(180, Math.round(height));
  const dpr = clamp(density, 1, 2);
  if (g.W === w && g.H === h && g.dpr === dpr && g.canvas.width === Math.floor(w * dpr)) return;
  const sx = w / g.W,
    sy = h / g.H;
  g.W = w;
  g.H = h;
  g.dpr = dpr;
  g.canvas.width = Math.floor(w * dpr);
  g.canvas.height = Math.floor(h * dpr);
  if (sx === 1 && sy === 1) return;
  const scale = (p) => {
    p.x *= sx;
    p.y *= sy;
  };
  for (const paddle of [g.player, g.enemy]) {
    if (!paddle) continue;
    scale(paddle);
    paddle.vx = paddle.vy = 0;
    if (paddle === g.enemy) paddle.readIn = 0;
  }
  g.clampActors();
  g.pointer.active = false;
  if (g.practice.step === 0) {
    g.practice.x = g.player.x;
    g.practice.y = g.player.y;
  }
  for (const b of g.balls) {
    scale(b);
    b.y = clamp(b.y, g.arenaTop() + b.r, g.arenaBottom() - b.r);
    b.prevX = b.anchorX = b.x;
    b.prevY = b.anchorY = b.y;
    b.trail = [];
    b.wallCue = null;
  }
  for (const block of [...g.blocks, ...g.previews]) {
    scale(block);
    fitBlock(g, block);
    if ('baseX' in block) {
      block.baseX = clamp(block.baseX * sx, CFG.pad, g.W - CFG.pad - block.w);
      block.baseY = clamp(block.baseY * sy, g.arenaTop(), g.arenaBottom() - block.h);
    }
  }
  if (g.freeServeBall) Object.assign(g.freeServeBall, { x: g.player.x + CFG.ball.serveHoldX, y: g.player.y });
  if (g.bossEnemyServeBall) Object.assign(g.bossEnemyServeBall, { x: g.enemy.x - 38, y: g.enemy.y });
  g.particles = [];
  g.floaters = [];
}

export function fitBlock(g, b) {
  b.x = clamp(b.x, CFG.pad, g.W - CFG.pad - b.w);
  b.y = clamp(b.y, g.arenaTop(), g.arenaBottom() - b.h);
}

function field(g) {
  const margin = Math.min(g.W * 0.32, Math.max(120, g.W * 0.22));
  return { x: margin, y: g.arenaTop() + 10, w: g.W - margin * 2, h: g.arenaBottom() - g.arenaTop() - 20 };
}

export function targetBlocks(g) {
  const { w, h } = field(g);
  const capacity = Math.max(1, Math.floor(w / 32) * Math.floor(h / 32));
  const count = g.isBossLevel()
    ? 18 + Math.floor(g.progress() * 28)
    : Math.min(CFG.blocks.max, CFG.blocks.base + Math.floor((g.level - CFG.minLevel) * 0.55));
  return Math.min(capacity, count);
}

export function spawnRect(g, type = 'brick') {
  const scale = type === 'bosscore' ? 2.1 : type === 'strong' ? 1.25 : 1;
  const w = CFG.blocks.w * scale,
    h = CFG.blocks.h * scale;
  const area = field(g),
    others = g.blocks.concat(g.previews);
  // Relax spacing before giving up on a crowded phone court. Keep attempts bounded.
  let rect;
  for (let i = 0; i < 90; i++) {
    rect = { x: g.rand(area.x, area.x + area.w - w), y: g.rand(area.y, area.y + area.h - h), w, h };
    const gap = i < 45 ? 14 : i < 75 ? 5 : 0;
    if (!others.some((other) => g.overlaps(rect, other, gap))) break;
  }
  return rect;
}
