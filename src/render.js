import { Colors, CFG } from './config.js';
import { clamp, roundPath, speedOf } from './utils.js';
import { serveGuide } from './skill-depth.js';
export class Renderer {
  constructor(game, ctx) {
    this.game = game;
    this.ctx = ctx;
  }
  draw() {
    const g = this.game,
      ctx = this.ctx;
    ctx.setTransform(g.dpr, 0, 0, g.dpr, 0, 0);
    ctx.clearRect(0, 0, g.W, g.H);
    this.background();
    this.arena();
    this.zones();
    this.previews();
    const target = g.challenge?.ring ?? g.practice.target();
    if (target) {
      ctx.save();
      ctx.strokeStyle = Colors.gold;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(target.x, target.y, target.r, 0, Math.PI * 2);
      ctx.stroke();
      if (g.challenge?.ring) {
        ctx.fillStyle = 'rgba(255,215,100,.10)';
        ctx.fill();
        ctx.beginPath();
        ctx.arc(target.x, target.y, target.r / 3, 0, Math.PI * 2);
        ctx.strokeStyle = '#fff6c2';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.font = 'bold 14px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = Colors.gold;
        ctx.fillText(g.challenge.targets + 1 + ' / 8', target.x, target.y + target.r + 20);
      }
      ctx.fillStyle = Colors.gold;
      ctx.fillRect(target.x - 2, target.y - 2, 4, 4);
      ctx.restore();
    }
    this.blocks();
    this.paddle(g.player, g.player.inv > 0 ? 0.55 : 1, true);
    if (!g.challenge?.ring) this.paddle(g.enemy, g.enemy.stun > 0 ? 0.55 : 1, false);
    this.stamina(g.player, true);
    if (!g.challenge?.simple) this.stamina(g.enemy, false);
    this.balls();
    this.effects();
    if (g.flash > 0 && !g.reducedMotion) {
      ctx.fillStyle = 'rgba(255,95,126,' + g.flash + ')';
      ctx.fillRect(0, 0, g.W, g.H);
    }
  }
  background() {
    if (this.game.contrast) {
      this.ctx.fillStyle = '#010313';
      this.ctx.fillRect(0, 0, this.game.W, this.game.H);
      return;
    }
    const g = this.game,
      ctx = this.ctx,
      s = g.scale(),
      bg = s.bg,
      grad = ctx.createLinearGradient(0, 0, g.W, g.H);
    grad.addColorStop(0, bg[0]);
    grad.addColorStop(0.55, bg[1]);
    grad.addColorStop(1, bg[2]);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, g.W, g.H);
    ctx.save();
    // Deterministic dust. Repainting never consumes the simulation's randomness.
    ctx.fillStyle = '#bdd5ff';
    for (let i = 1; i < Math.floor((g.W * g.H) / 3600); i++) {
      ctx.globalAlpha = 0.12 + (i % 6) * 0.06;
      ctx.fillRect((i * 179.53) % g.W, (i * i * 31.7) % g.H, 1 + (i % 7 === 0), 1 + (i % 7 === 0));
    }
    ctx.restore();
  }
  arena() {
    const g = this.game,
      ctx = this.ctx,
      r = g.fieldRect(),
      p = g.progress();
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,.18)';
    ctx.lineWidth = 2;
    roundPath(ctx, r.x, r.y, r.w, r.h, 22);
    ctx.stroke();
    ctx.globalAlpha = 0.26;
    ctx.strokeStyle = g.scale().id === 'planck' ? Colors.gold : Colors.cyan;
    ctx.setLineDash([8, 14]);
    ctx.beginPath();
    ctx.moveTo(g.W / 2, r.y + 16);
    ctx.lineTo(g.W / 2, r.y + r.h - 16);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 0.08 + p * 0.16;
    ctx.fillStyle = Colors.cyan;
    ctx.fillRect(r.x, r.y, r.w, 1);
    ctx.fillRect(r.x, r.y + r.h - 1, r.w, 1);
    ctx.restore();
  }
  zones() {
    for (const [z, col] of [
      [this.game.playerZone(), Colors.cyan],
      [this.game.enemyZone(), Colors.pink]
    ]) {
      this.ctx.save();
      this.ctx.globalAlpha = 0.05;
      this.ctx.fillStyle = col;
      roundPath(this.ctx, z.x1, z.y1, z.x2 - z.x1, z.y2 - z.y1, 18);
      this.ctx.fill();
      this.ctx.globalAlpha = 0.17;
      this.ctx.strokeStyle = col;
      this.ctx.setLineDash([8, 10]);
      this.ctx.stroke();
      this.ctx.restore();
    }
  }
  previews() {
    const ctx = this.ctx;
    for (const p of this.game.previews) {
      const r = clamp(1 - p.time / p.total, 0, 1),
        col = this.game.blockColor(p.type);
      ctx.save();
      ctx.globalAlpha = 0.45 + r * 0.45;
      ctx.strokeStyle = col;
      ctx.fillStyle = col;
      ctx.setLineDash([7, 7]);
      roundPath(ctx, p.x, p.y, p.w, p.h, 7);
      ctx.stroke();
      ctx.globalAlpha = 0.1 + r * 0.18;
      ctx.fill();
      ctx.setLineDash([]);
      if (p.type === 'brick') {
        ctx.restore();
        continue;
      }
      ctx.globalAlpha = this.game.contrast ? 1 : 0.76;
      ctx.fillStyle = Colors.text;
      ctx.font = '800 10px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(p.type, p.x + p.w / 2, p.y - 7);
      ctx.restore();
    }
  }
  blocks() {
    const ctx = this.ctx;
    for (const b of this.game.blocks) {
      const col = this.game.blockColor(b.type);
      ctx.save();
      ctx.shadowColor = col;
      ctx.shadowBlur = this.game.contrast ? 0 : b.type === 'portal' || b.type === 'wormhole' ? 18 : 7;
      ctx.fillStyle = col;
      ctx.globalAlpha = this.game.contrast ? 1 : 0.92;
      roundPath(ctx, b.x, b.y, b.w, b.h, 7);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.shadowBlur = 0;
      ctx.strokeStyle = this.game.contrast ? '#fff' : 'rgba(255,255,255,.32)';
      ctx.stroke();
      if (b.maxHp > 1) {
        ctx.fillStyle = 'rgba(0,0,0,.38)';
        ctx.fillRect(b.x + 4, b.y + b.h - 4, b.w - 8, 2);
        ctx.fillStyle = Colors.text;
        ctx.fillRect(b.x + 4, b.y + b.h - 4, ((b.w - 8) * b.hp) / b.maxHp, 2);
      }
      ctx.fillStyle = '#04071c';
      ctx.textAlign = 'center';
      ctx.font = '900 13px sans-serif';
      ctx.fillText(
        {
          bonus: '+',
          pinhole: '||',
          entangler: '8',
          mirror: '<>',
          gravity: '@',
          observer: 'O',
          bomb: '✳',
          moving: '↔',
          tunneler: 'T',
          colorlock: 'C',
          noise: '~',
          stone: '◆',
          strong: 'S',
          splitter: '<',
          regen: 'R',
          shielded: 'D',
          wormhole: 'W',
          portal: 'P',
          bosscore: 'B',
          spike: '^'
        }[b.type] || '',
        b.x + b.w / 2,
        b.y + b.h / 2 + (b.maxHp > 1 ? 2 : 4)
      );
      ctx.restore();
    }
  }
  stamina(p, player) {
    const ctx = this.ctx,
      w = 46,
      h = 5,
      x = p.x - w / 2,
      y = p.y + p.h / 2 + 12;
    ctx.save();
    ctx.globalAlpha = 0.88;
    ctx.fillStyle = 'rgba(0,0,0,.44)';
    roundPath(ctx, x, y, w, h, 3);
    ctx.fill();
    ctx.fillStyle = p.wait > 0 ? Colors.pink : player ? Colors.cyan : p.color;
    roundPath(ctx, x, y, w * clamp(p.stamina, 0, 1), h, 3);
    ctx.fill();
    ctx.restore();
  }
  paddle(p, a = 1, angled = true) {
    const ctx = this.ctx,
      g = this.game;
    ctx.save();
    ctx.translate(p.x, p.y);
    if (angled) ctx.rotate(p.angle);
    ctx.globalAlpha = a;
    ctx.shadowColor = p.color;
    ctx.shadowBlur = 18;
    const grad = ctx.createLinearGradient(-p.w / 2, -p.h / 2, p.w / 2, p.h / 2);
    grad.addColorStop(0, p.color);
    grad.addColorStop(1, '#fff');
    ctx.fillStyle = grad;
    roundPath(ctx, -p.w / 2, -p.h / 2, p.w, p.h, 8);
    ctx.fill();
    if (angled && p.angleLocked) {
      ctx.shadowBlur = 0;
      ctx.strokeStyle = Colors.gold;
      ctx.lineWidth = 2;
      roundPath(ctx, -p.w / 2 - 3, -p.h / 2 - 3, p.w + 6, p.h + 6, 10);
      ctx.stroke();
    }
    if (angled && p === g.player && Math.abs(g.spinIntent) > 0.04) {
      const q = Math.sign(g.spinIntent),
        l = Math.abs(g.spinIntent);
      ctx.shadowBlur = 0;
      ctx.globalAlpha = 0.32 + l * 0.5;
      ctx.strokeStyle = q > 0 ? Colors.gold : Colors.purple;
      ctx.lineWidth = 2 + l * 2;
      ctx.beginPath();
      ctx.moveTo(-p.w / 2 - 8, -p.h / 2 + 4);
      ctx.quadraticCurveTo(-p.w / 2 - 10 - l * 18 * q, 0, -p.w / 2 - 8, p.h / 2 - 4);
      ctx.stroke();
    }
    ctx.restore();
  }
  spinViz(x, y, radius, spin, speed = 0, alpha = 1) {
    const ctx = this.ctx;
    const abs = Math.abs(spin);
    if (abs < CFG.spin.visibleThreshold) return;
    const dir = Math.sign(spin);
    const rings = clamp(Math.ceil(abs * 2.2), 1, 6);
    ctx.save();
    ctx.globalAlpha = alpha * clamp(0.32 + abs * 0.22, 0.32, 0.92);
    ctx.strokeStyle = dir > 0 ? Colors.gold : Colors.purple;
    ctx.fillStyle = ctx.strokeStyle;
    ctx.lineWidth = 1.5 + Math.min(3, abs);
    for (let i = 0; i < rings; i++) {
      const r = radius + 7 + i * 4 + Math.min(10, speed / 220);
      ctx.beginPath();
      ctx.arc(x, y, r, dir > 0 ? -0.65 : Math.PI + 0.65, dir > 0 ? 1.85 * Math.PI : -0.85 * Math.PI, dir < 0);
      ctx.stroke();
      const ax = x + Math.cos(dir > 0 ? 1.85 * Math.PI : -0.85 * Math.PI) * r;
      const ay = y + Math.sin(dir > 0 ? 1.85 * Math.PI : -0.85 * Math.PI) * r;
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(ax - dir * 7, ay - 4);
      ctx.lineTo(ax - dir * 3, ay + 6);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }
  drawTrails() {
    const ctx = this.ctx,
      g = this.game;
    for (const b of g.balls) {
      for (let i = 0; !g.reducedMotion && !g.contrast && i < b.trail.length; i++) {
        const q = b.trail[i],
          seq = (i + 1) / Math.max(1, b.trail.length),
          life = clamp(q.life / (q.max || 0.22), 0, 1),
          sr = clamp((q.speed || 0) / CFG.ball.speedSoftCap, 0, 2.5);
        ctx.save();
        ctx.globalAlpha = life * seq * (0.13 + Math.min(0.45, sr * 0.24));
        ctx.fillStyle = q.full
          ? i % 2
            ? Colors.gold
            : Colors.cyan
          : Math.abs(b.spin) > 0.7
            ? Colors.gold
            : Colors.cyan;
        ctx.beginPath();
        ctx.arc(q.x, q.y, (q.r || b.r) * seq * life, 0, Math.PI * 2);
        ctx.fill();
        if (q.full) {
          ctx.strokeStyle = Colors.text;
          ctx.globalAlpha *= 0.55;
          ctx.beginPath();
          ctx.arc(q.x, q.y, (q.r || b.r) * seq * life * 1.35, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      }
      ctx.save();
      ctx.shadowColor =
        g.trailRatio(b) >= 1 ? Colors.gold : Math.abs(b.spin) > 0.7 ? Colors.gold : Colors.cyan;
      ctx.shadowBlur = g.contrast ? 0 : g.trailRatio(b) >= 1 ? 32 : 22;
      const gr = ctx.createRadialGradient(b.x - 3, b.y - 3, 1, b.x, b.y, b.r + 5);
      gr.addColorStop(0, '#fff');
      gr.addColorStop(0.5, Colors.cyan);
      gr.addColorStop(1, 'rgba(255,255,255,.16)');
      ctx.fillStyle = g.contrast ? '#fff' : gr;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fill();
      if (b.entangled) {
        ctx.strokeStyle = Colors.green;
        ctx.globalAlpha = 0.7;
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r + 9, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }
  }
  balls() {
    const g = this.game;
    if (g.practice.drill && g.freeServe) {
      const ctx = this.ctx;
      ctx.save();
      ctx.fillStyle = Colors.gold;
      ctx.textAlign = 'center';
      ctx.font = 'bold 16px sans-serif';
      ctx.fillText('←  Return drill', g.W / 2, g.H / 2);
      ctx.restore();
      return;
    }
    const points = this.game.challenge?.kind === 'survival' ? [] : serveGuide(this.game),
      ctx = this.ctx;
    if (points.length > 1) {
      ctx.save();
      ctx.strokeStyle = Colors.cyan;
      ctx.globalAlpha = 0.65;
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 6]);
      ctx.beginPath();
      points.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
      ctx.stroke();
      ctx.restore();
    }

    this.drawTrails();
    for (const ball of this.game.balls) this.spinViz(ball.x, ball.y, ball.r, ball.spin, speedOf(ball), 1);
    const held = this.game.freeServeBall;
    if (held && this.game.challenge?.kind !== 'survival') {
      const ctx = this.ctx;
      const pulse = 0.75 + Math.sin(this.game.reducedMotion ? 0 : held.pulse * 7) * 0.18;
      ctx.save();
      ctx.globalAlpha = 0.9;
      ctx.shadowColor = Colors.cyan;
      ctx.shadowBlur = 18;
      ctx.fillStyle = Colors.cyan;
      ctx.beginPath();
      ctx.arc(held.x, held.y, held.r * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      this.spinViz(held.x, held.y, held.r, held.spin, 0, 1);
    }

    for (const b of this.game.balls) {
      if (!b.wallCue) continue;
      if (b.wallCue.life <= 0) {
        continue;
      }
      const a = clamp(b.wallCue.life / 0.28, 0, 1);
      ctx.save();
      ctx.globalAlpha = a * 0.72;
      ctx.strokeStyle = b.wallCue.spin > 0 ? Colors.gold : Colors.purple;
      ctx.setLineDash([5, 6]);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(b.wallCue.x, b.wallCue.y);
      ctx.quadraticCurveTo(
        b.wallCue.x + Math.sign(b.wallCue.vx || 1) * 38,
        b.wallCue.y + b.wallCue.spin * 32,
        b.wallCue.x + Math.sign(b.wallCue.vx || 1) * 88,
        b.wallCue.y + b.wallCue.spin * 54
      );
      ctx.stroke();
      ctx.restore();
    }
    const boss = this.game.bossEnemyServeBall;
    if (boss) {
      ctx.save();
      ctx.globalAlpha = 0.92;
      ctx.shadowColor = Colors.pink;
      ctx.shadowBlur = 18;
      ctx.fillStyle = Colors.pink;
      ctx.beginPath();
      ctx.arc(
        boss.x,
        boss.y,
        boss.r * (0.8 + Math.sin(this.game.reducedMotion ? 0 : boss.pulse * 8) * 0.15),
        0,
        Math.PI * 2
      );
      ctx.fill();
      ctx.restore();
    }
  }
  effects() {
    if (this.game.reducedMotion || this.game.contrast) return;
    const ctx = this.ctx;
    for (const p of this.game.particles) {
      ctx.save();
      ctx.globalAlpha = clamp(p.life, 0, 1);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    for (const f of this.game.floaters) {
      ctx.save();
      ctx.globalAlpha = clamp(f.life * 1.25, 0, 1);
      ctx.fillStyle = f.color;
      ctx.font = '800 16px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(f.text, f.x, f.y);
      ctx.restore();
    }
  }
}
