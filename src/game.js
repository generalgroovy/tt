import { configureChallenge, crossRing, queueFeed } from './challenges.js';
import { CampaignLog } from './campaign.js';
import { Duel } from './duel.js';
import { makeRandom } from './random.js';
import { Practice } from './practice-controls.js';
import { CFG, Colors, Relics, Scales, BossLines } from './config.js';
import { readBestScore, readSetting, writeSetting } from './storage.js';
import { clamp, rand, speedOf, sign } from './utils.js';
import { capMods, draftUpgrades } from './upgrade-model.js';
import { resizeCourt, spawnRect, fitBlock, targetBlocks } from './court.js';
import { firstBlockContact, serveBall, segmentAabb } from './skill-depth.js';

const lerp = (a, b, t) => a + (b - a) * t;
function clearLevel(g, label = 'LEVEL CLEAR') {
  if (g.levelClearLock) return;
  g.levelClearLock = true;
  g.balls = [];
  g.freeServe = false;
  g.freeServeBall = null;
  g.bossEnemyServeBall = null;
  g.addScore(220 + Math.max(0, g.level) * 42, g.W / 2, g.H / 2, label);
  g.notify(label, label.includes('BOSS') ? Colors.red : Colors.gold, 1.05);
  g.mode = 'cleared';
  g.clearDelay = 0.38;
}

export class Game {
  constructor(canvas, button) {
    this.useSeed();
    this.canvas = canvas;
    this.practice = new Practice(this);
    this.button = button;
    this.W = 960;
    this.H = 600;
    this.dpr = 1;
    this.keys = new Set();
    this.pointer = { active: false, x: 70, y: 300, lastX: null, lastY: null };
    this.skipIntro = readSetting('tap-skip-intro') === '1';
    this.paused = false;
    this.mode = 'title';
    this.level = 0;
    this.score = 0;
    this.best = readBestScore();
    this.assistedBest = readBestScore('qp-aided-best');
    this.recoveryAid = readSetting('qp-recovery') === '1';
    this.clock = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.spinIntent = 0;
    this.freeServe = false;
    this.player = null;
    this.enemy = null;
    this.balls = [];
    this.blocks = [];
    this.previews = [];
    this.particles = [];
    this.floaters = [];
    this.notes = [];
    this.draft = [];
    this.relics = [];
    this.mods = this.baseMods();
    this.flash = 0;

    this.err = '';
  }

  baseMods() {
    return {
      maxHp: 5,
      paddleScale: 1,
      paddleSpeed: 1,
      ballSpeed: 1,
      damage: 1,
      shield: 0,
      crit: 0,
      spinPower: 1,
      extraBalls: 0,
      scoreScale: 1,
      comboWindow: 2.1,
      phaseSafe: false,
      phaseShields: 0,
      pinholeChance: 0.16,

      entanglePower: 1,
      collapseBonus: 80,
      portalMastery: false,
      gravityWell: 0,
      bossBane: 0,
      trailPower: 1,
      stunBonus: 0,
      staminaSave: 0,
      blockKick: 0,
      pathFork: 0,
      centerRefund: false,
      wallBrake: 0,
      repulsor: 0,

      shear: 0,
      maxBalls: 0
    };
  }
  scale(level = this.level) {
    return Scales.find((s) => level <= s.until) || Scales[Scales.length - 1];
  }
  // Block motion starts at the first boss. Progress includes training too.
  levelT() {
    return clamp(this.level / CFG.maxLevel, 0, 1);
  }
  progress() {
    return clamp((this.level - CFG.minLevel) / (CFG.maxLevel - CFG.minLevel), 0, 1);
  }
  isBossLevel(level = this.level) {
    if (this.challenge?.simple) return false;
    return level === 0 || (level > 0 && level % 10 === 0) || level === CFG.maxLevel;
  }
  startLevel() {
    return this.challenge || this.skipIntro ? 0 : CFG.minLevel;
  }
  arenaTop() {
    return CFG.pad + lerp(0, Math.min(74, this.H * 0.12), Math.max(0, this.progress() - 0.52) / 0.48);
  }
  arenaBottom() {
    return this.H - this.arenaTop();
  }
  fieldRect() {
    return {
      x: CFG.pad,
      y: this.arenaTop(),
      w: this.W - CFG.pad * 2,
      h: this.arenaBottom() - this.arenaTop()
    };
  }
  playerZone() {
    return { x1: 28, x2: this.W / 3, y1: this.arenaTop() + 10, y2: this.arenaBottom() - 10 };
  }
  enemyZone() {
    return { x1: (this.W * 2) / 3, x2: this.W - 28, y1: this.arenaTop() + 10, y2: this.arenaBottom() - 10 };
  }
  toggleSkipIntro() {
    this.skipIntro = !this.skipIntro;
    writeSetting('tap-skip-intro', this.skipIntro ? '1' : '0');
  }
  notify(text, color = Colors.text, life = 1.3) {
    this.notes.push({ text, color, life, maxLife: life });
    if (this.notes.length > 7) this.notes.shift();
  }
  fittedHeight(p) {
    return Math.min(
      p.baseH * (p === this.player ? this.mods.paddleScale : 1),
      (this.arenaBottom() - this.arenaTop()) * 0.55
    );
  }
  clampActors() {
    if (this.player) {
      this.player.h = this.fittedHeight(this.player);
      let z = this.playerZone(),
        p = this.player;
      p.x = clamp(p.x, z.x1 + p.w / 2, z.x2 - p.w / 2);
      p.y = clamp(p.y, z.y1 + p.h / 2, z.y2 - p.h / 2);
    }
    if (this.enemy) {
      this.enemy.h = this.fittedHeight(this.enemy);
      let z = this.enemyZone(),
        e = this.enemy;
      e.x = clamp(e.x, z.x1 + e.w / 2, z.x2 - e.w / 2);
      e.y = clamp(e.y, z.y1 + e.h / 2, z.y2 - e.h / 2);
    }
  }
  makePaddle(x, y, color, hp, h, speed, kind) {
    return {
      x,
      y,
      oldX: x,
      oldY: y,
      vx: 0,
      vy: 0,
      w: CFG.paddle.w,
      h,
      baseH: h,
      hp,
      maxHp: hp,
      color,
      stamina: 1,
      wait: 0,
      stun: 0,
      inv: 0,
      angle: 0,
      manualAngle: 0,
      angleLocked: false,
      speed,
      kind,
      phase: this.rand(0, 6.28)
    };
  }
  syncButton() {
    if (this.mode === 'playing' && this.paused) {
      this.button.hidden = false;
      this.button.textContent = 'Resume';
    } else if (this.mode === 'title') {
      this.button.hidden = false;
      this.button.textContent = 'Start game';
    } else if (this.mode === 'gameover' || this.mode === 'victory') {
      this.button.hidden = false;
      this.button.textContent = 'Restart';
    } else this.button.hidden = true;
  }
  saveBest() {
    if (this.challenge || this.practiceMode) return;
    const field = this.assisted ? 'assistedBest' : 'best';
    const key = this.assisted ? 'qp-aided-best' : 'thats-a-paddlin-best';
    this[field] = Math.max(this[field], readBestScore(key));
    if (this.score <= this[field]) return;
    this[field] = this.score;
    writeSetting(key, this.score);
  }
  speak(text, color = Colors.text, life = 5.2) {
    this.dialogue = { text, color, life, maxLife: life };
  }
  enemyKind() {
    if (this.isBossLevel())
      return this.pick(['boss-aperture', 'boss-brownian', 'boss-lattice', 'boss-observer', 'boss-planck']);
    const l = this.level;
    if (l > 82) return this.pick(['metric', 'confinement', 'observer', 'sniper', 'phase']);
    if (l > 52) return this.pick(['seeker', 'confinement', 'observer', 'phase', 'guardian']);
    if (l > 22) return this.pick(['seeker', 'mirror', 'phase', 'guardian']);
    return this.pick(['rookie', 'seeker', 'guardian']);
  }
  makeEnemy() {
    const kind = this.enemyKind(),
      boss = kind.startsWith('boss'),
      p = this.progress(),
      intro = this.level < 1,
      hp = boss
        ? Math.floor(5 + Math.max(0, this.level) * 0.7 + (this.level === 100 ? 10 : 0))
        : Math.floor(2 + Math.max(0, this.level) * 0.34 + p * 7),
      h = (boss ? 78 : CFG.paddle.enemyH) + Math.max(0, this.level) * (boss ? 0.38 : 0.16),
      speed = intro ? 290 : boss ? 420 + p * 450 : 365 + p * 450,
      e = this.makePaddle(this.W - 54, this.H / 2, boss ? Colors.red : Colors.pink, hp, h, speed, kind);
    if (this.level > CFG.minLevel && Number.isFinite(this.enemyStaminaCarry)) {
      e.stamina = clamp(
        Math.max(CFG.enemyStaminaCarry.minimumAfterRound, this.enemyStaminaCarry) +
          CFG.enemyStaminaCarry.recoveryPerRound,
        CFG.enemyStaminaCarry.minimumAfterRound,
        1
      );
      e.wait = clamp((this.enemyWaitCarry || 0) * 0.55, 0, 0.65);
    }
    if (boss) {
      this.notify('BOSS: ' + this.scale().law.toUpperCase(), Colors.red, 1.6);
      this.speak(BossLines[this.level] || this.scale().text, Colors.gold, 5.4);
    }
    e.h = this.fittedHeight(e);
    return e;
  }
  useSeed(seed) {
    this.random = seed == null ? () => Math.random() : makeRandom(String(seed));
  }
  rand(min, max) {
    return min + this.random() * (max - min);
  }
  pick(items) {
    return items[Math.floor(this.random() * items.length)];
  }
  newRun(practice = false, options = {}) {
    if (this.mode === 'playing' && this.campaign) this.archiveRun?.('restart');
    this.challenge = options.duel ? new Duel(options.duel) : null;
    this.campaign = practice || this.challenge ? null : new CampaignLog();
    this.assisted = !practice && !this.challenge && (options.recoveryAid ?? this.recoveryAid);
    this.useSeed(this.challenge?.seed ?? options.seed);
    // A replay seek stays on the same logical court and keeps the scrubber focused.
    if (!options.seeking) {
      if (this.challenge) this.resize(this.challenge.width, this.challenge.height);
      this.beforeRound?.();
      this.onNewRun?.();
    }
    this.practice.reset();
    this.practiceMode = practice;
    this.keys.clear();
    this.enemyStaminaCarry = this.enemyWaitCarry = undefined;
    this.levelClearLock = false;
    this.dialogue = null;
    this.bossEnemyServeBall = null;
    this.bossPhase = !practice && this.isBossLevel(this.startLevel()) ? 'offense' : null;
    Object.assign(this, {
      clock: 0,
      caption: null,
      mode: 'playing',
      paused: false,
      level: practice ? CFG.minLevel : this.startLevel(),
      score: 0,
      recovered: 0,
      combo: 0,
      comboTimer: 0,
      spinIntent: 0,
      freeServe: true,
      balls: [],
      blocks: [],
      previews: [],
      particles: [],
      floaters: [],
      notes: [],
      draft: [],
      relics: [],
      mods: this.baseMods(),
      flash: 0,

      err: ''
    });
    this.player = this.makePaddle(
      Math.min(70, this.W / 4),
      this.H / 2,
      Colors.cyan,
      5,
      CFG.paddle.h,
      1,
      'player'
    );
    this.pointer.active = false;
    this.pointer.x = this.player.x;
    this.pointer.y = this.player.y;
    this.enemy = this.makeEnemy();
    if (this.challenge) configureChallenge(this);
    this.fillBlocks();
    this.clampActors();
    this.prepareFreeServe();
    if (this.challenge?.replay) this.launchFreeServe();
    this.syncButton();
  }
  resize(width, height, dpr = 1) {
    resizeCourt(this, width, height, dpr);
  }
  createDraft() {
    if (this.mode === 'upgrade') return;
    this.draft = draftUpgrades(Relics, this, this.random);
    this.mode = 'upgrade';
    this.notify('CHOOSE ONE', Colors.gold, 1.15);
    this.syncButton();
  }
  chooseRelic(index) {
    if (this.mode !== 'upgrade' || !this.draft[index]) return;
    if (this.enemy && Number.isFinite(this.enemy.stamina)) {
      this.enemyStaminaCarry = this.enemy.stamina;
      this.enemyWaitCarry = Number.isFinite(this.enemy.wait) ? this.enemy.wait : 0;
    }
    const r = this.draft[index];
    r.apply(this.mods, this);
    capMods(this.mods, this.player);
    this.relics.push(r.id);
    this.notify(r.name.toUpperCase(), Colors.gold, 0.9);
    this.keys.clear();
    this.pointer.active = false;
    this.level++;
    if (this.level > CFG.maxLevel) {
      this.mode = 'victory';
      this.saveBest();
      this.onFinish?.();
      this.syncButton();
      return;
    }
    this.beginRound();
    this.onUpgrade?.();
  }
  beginRound() {
    this.levelClearLock = false;
    this.bossPhase = this.isBossLevel() ? 'offense' : null;
    this.balls = [];
    this.freeServeBall = null;
    this.bossEnemyServeBall = null;
    this.beforeRound?.();
    this.dialogue = null;
    this.enemy = this.makeEnemy();
    this.fillBlocks();
    this.clampActors();
    this.mode = 'playing';
    this.prepareFreeServe();
    this.syncButton();
  }
  windUp() {
    this.cue?.('warning', 1);
    this.balls = [];
    this.freeServe = true;
    this.freeServeBall = null;
    this.bossEnemyServeBall = {
      x: this.enemy.x - 38,
      y: this.enemy.y,
      r: CFG.ball.r,
      spin: 0,
      timer: CFG.boss.defenseServeDelay,
      pulse: 0
    };
  }
  hitEnemy(damage, x, y) {
    if (this.practiceMode) return this.prepareFreeServe();
    if (this.mode !== 'playing' || !this.enemy || this.levelClearLock) return;
    let n = Math.max(1, Math.floor(damage));
    this.challenge?.mark('point');
    this.cue?.('point', 1);
    this.enemy.hp -= n;
    this.enemy.stun = Math.max(this.enemy.stun || 0, 0.14);
    this.addScore(70 * n, x, y, '-' + n + ' HP');
    this.burst(x, y, this.enemy.color, 18 + n * 4);
    if (this.enemy.hp > 0) return;

    if (this.isBossLevel() && this.bossPhase !== 'defense') {
      this.bossPhase = 'defense';
      this.enemy.hp = Math.max(2, Math.ceil(this.enemy.maxHp * CFG.boss.defenseHpRatio));
      // Show the remaining phase on its own health scale.
      this.enemy.maxHp = this.enemy.hp;
      this.windUp();
      this.challenge?.mark('phase');
      this.notify('DEFEND', Colors.pink, 1.1);
      return;
    }

    if (!this.challenge) {
      // Small, predictable recovery between fights. Never heal a failed attempt.
      const recovery = this.assisted ? this.mods.maxHp : this.isBossLevel() ? 2 : 1;
      const healed = Math.min(this.mods.maxHp - this.player.hp, recovery);
      this.player.hp += healed;
      this.recovered = healed;
    }
    this.campaign?.clear(this);
    clearLevel(this, this.isBossLevel() ? 'BOSS CLEAR' : 'LEVEL CLEAR');
  }
  hurtPlayer(n, cause = 'misses') {
    if (this.practice.drill) return this.practice.grade(false);
    if (this.practiceMode) return this.prepareFreeServe();
    if (this.player.inv > 0) return;
    if ((this.mods.phaseShields || 0) > 0) {
      this.mods.phaseShields--;
      this.campaign?.count('saves');
      this.challenge?.mark('shield');
      this.cue?.('shield', -1);
      this.notify('PHASE SLIP', Colors.cyan, 0.75);
      return;
    }
    if (this.mods.shield > 0) {
      this.mods.shield--;
      this.campaign?.count('saves');
      this.challenge?.mark('shield');
      this.cue?.('shield', -1);
      this.notify('SHIELD ABSORBED', Colors.cyan, 0.75);
      this.burst(this.player.x, this.player.y, Colors.cyan, 24);
      return;
    }
    if (this.challenge) {
      this.challenge.damage += n;
      this.challenge.mark('hurt');
    }
    this.cue?.('damage', -1);
    this.campaign?.count(cause, Math.min(n, this.player.hp));
    this.player.hp -= n;
    this.player.inv = 1;
    this.combo = 0;
    this.flash = 0.22;
    this.notify('DAMAGE', Colors.pink, 0.8);
    this.burst(this.player.x, this.player.y, Colors.pink, 28);
    if (this.player.hp <= 0) {
      this.mode = 'gameover';
      if (this.challenge) return;
      this.saveBest();
      this.onFinish?.();
      this.syncButton();
    }
  }
  goalDamage(b) {
    let d = b.damage + (this.enemy.kind && this.enemy.kind.startsWith('boss') ? this.mods.bossBane : 0);
    if (Math.abs(b.spin) > 0.9) {
      d++;
      this.notify('SPIN GOAL +1', Colors.gold, 0.8);
    }
    if (this.random() < this.mods.crit) {
      d *= 2;
      this.notify('CRITICAL GOAL', Colors.gold, 1);
    }
    return d;
  }
  addScore(points, x, y, label) {
    let gain = Math.round(points * this.mods.scoreScale * (1 + Math.min(1.8, this.combo * 0.055)));
    this.score += gain;
    this.combo++;
    this.comboTimer = this.mods.comboWindow || 2.1;
    this.floatText(x, y, label || '+' + gain, Colors.gold);
  }
  prepareFreeServe() {
    this.freeServe = true;
    this.balls = [];
    this.freeServeBall = {
      x: this.player.x + CFG.ball.serveHoldX,
      y: this.player.y,
      r: CFG.ball.r,
      spin: this.spinIntent,
      pulse: 0
    };
  }
  launchFreeServe() {
    if (this.mode !== 'playing' || this.paused || !this.freeServe || this.bossEnemyServeBall) return false;
    if (this.practice.drill) return this.practice.feed();
    this.campaign?.serve(this);
    this.challenge?.serve(this);
    if (this.challenge?.kind === 'survival') {
      queueFeed(this);
      return true;
    }
    this.freeServe = false;
    for (let i = 0; i <= this.mods.extraBalls; i++) {
      const b = serveBall(this, i);
      this.makeBall(b.x, b.y, b.vx, b.vy, b.spin, 'player');
    }
    this.freeServeBall = null;
    this.practice.onServe();
    this.cue?.('serve', -1);
    this.spinIntent *= CFG.spin.releaseDecay;
    return true;
  }
  serve(n = 1, dir = 0, from = false) {
    for (let i = 0; i < n; i++) {
      let d = dir || this.pick([-1, 1]),
        v = (CFG.ball.startSpeed + this.level * 8) * (from ? this.mods.ballSpeed : 1),
        a = this.rand(-0.42, 0.42),
        x = from ? this.player.x + 35 + i * 10 : this.W / 2 + this.rand(-18, 18),
        y = from ? this.player.y + this.rand(-18, 18) : this.H / 2 + this.rand(-70, 70);
      this.makeBall(
        x,
        y,
        Math.cos(a) * v * d,
        Math.sin(a) * v,
        clamp(this.rand(-0.55, 0.55) + this.spinIntent * 0.45, -1.1, 1.1),
        'none'
      );
    }
  }
  makeBall(x, y, vx, vy, spin = 0, lastHit = 'none', entangled = null) {
    if (this.balls.length >= this.maxBalls()) return null;
    let b = {
      id: this.random().toString(36).slice(2),
      x,
      y: clamp(y, CFG.pad + CFG.ball.r, this.H - CFG.pad - CFG.ball.r),
      prevX: x,
      prevY: y,
      vx,
      vy,
      r: CFG.ball.r,
      damage: this.mods.damage,
      spin,
      lift: 0,
      contact: 0,
      paddleV: 0,
      travelDir: Math.sign(vx),
      lastHit,
      wallBounces: 0,
      wallAt: 0,
      stall: 0,
      warned: false,
      anchorX: x,
      anchorY: y,
      trail: [],
      entangled
    };
    this.balls.push(b);
    return b;
  }
  maxBalls() {
    return 4 + Math.floor(this.progress() * 6) + (this.mods?.maxBalls || 0);
  }
  blockHp(type) {
    return (
      {
        shielded: 4,
        stone: 3,
        regen: 3,
        gravity: 3,
        strong: 4,
        bosscore: 10,
        portal: 2,
        wormhole: 2,
        entangler: 2,
        observer: 2,
        tunneler: 2,
        colorlock: 3
      }[type] || 1
    );
  }
  blockColor(type) {
    return (
      {
        stone: Colors.stone,
        spike: Colors.pink,
        portal: Colors.purple,
        wormhole: Colors.blue,
        pinhole: Colors.cyan,
        entangler: Colors.green,
        mirror: Colors.text,
        moving: Colors.green,
        gravity: Colors.purple,
        regen: Colors.orange,
        shielded: Colors.cyan,
        bomb: Colors.red,
        observer: Colors.gold,
        bonus: Colors.gold,
        bosscore: Colors.red,
        strong: '#ff5b2e',
        tunneler: '#9bf6ff',
        colorlock: '#80ff9a',
        noise: '#b7a7ff'
      }[type] || Colors.brick
    );
  }
  blockWeights() {
    const l = this.level,
      p = this.progress(),
      s = this.scale().id,
      w = [
        ['brick', 1],
        ['bonus', 0.1],
        ['stone', l > -3 ? 0.13 : 0],
        ['pinhole', l >= 0 ? 0.15 : 0],
        ['spike', l >= 6 ? 0.12 : 0],
        ['portal', l >= 10 ? 0.13 : 0],
        ['moving', l >= 12 ? 0.13 : 0],
        ['wormhole', l >= 20 ? 0.12 : 0],
        ['mirror', l >= 24 ? 0.1 : 0],
        ['entangler', l >= 30 ? 0.13 : 0],
        ['gravity', l >= 35 ? 0.11 : 0],
        ['observer', l >= 40 ? 0.1 : 0],
        ['regen', l >= 50 ? 0.08 : 0],
        ['shielded', l >= 55 ? 0.08 : 0],
        ['bomb', l >= 65 ? 0.07 : 0],
        ['tunneler', l >= 70 ? 0.08 : 0],
        ['colorlock', l >= 80 ? 0.08 : 0],
        ['noise', l >= 90 ? 0.1 : 0]
      ];
    if (s === 'molecule') w.push(['strong', 0.12]);
    if (s === 'planck') w.push(['portal', 0.12], ['observer', 0.12]);
    w.forEach((x) => (x[1] *= lerp(0.92, 1.18, p)));
    return w;
  }
  randomBlockType() {
    let a = this.blockWeights(),
      r = this.random() * a.reduce((s, x) => s + x[1], 0);
    for (let x of a) {
      r -= x[1];
      if (r <= 0) return x[0];
    }
    return 'brick';
  }
  overlaps(a, b, p = 0) {
    return a.x < b.x + b.w + p && a.x + a.w + p > b.x && a.y < b.y + b.h + p && a.y + a.h + p > b.y;
  }
  makeBlock(x, y, type) {
    let hp = this.blockHp(type),
      scale = type === 'bosscore' ? 2.1 : type === 'strong' ? 1.25 : 1;
    return {
      x,
      y,
      baseX: x,
      baseY: y,
      w: CFG.blocks.w * scale,
      h: CFG.blocks.h * scale,
      type,
      hp,
      maxHp: hp,
      phase: this.rand(0, 6.28),
      cool: 0,
      regen: 0,
      link: null
    };
  }
  fillBlocks() {
    this.blocks = [];
    this.previews = [];
    if (this.isBossLevel()) {
      let r = this.spawnRect('bosscore');
      this.blocks.push(this.makeBlock(r.x, r.y, 'bosscore'));
    }
    while (this.blocks.length < this.targetBlocks()) {
      let type = this.randomBlockType(),
        r = this.spawnRect(type);
      this.blocks.push(this.makeBlock(r.x, r.y, type));
    }
    this.linkPortals();
  }
  linkPortals() {
    let p = this.blocks.filter((b) => b.type === 'portal' || b.type === 'wormhole');
    p.forEach((h, i) => (h.link = p[(i + 1) % p.length] || null));
  }
  scheduleBlock() {
    let type = this.randomBlockType(),
      r = this.spawnRect(type),
      time = clamp(
        CFG.blocks.respawnBase - this.level * 0.038,
        CFG.blocks.respawnMin,
        CFG.blocks.respawnBase
      );
    this.previews.push({ ...r, type, time, total: time });
  }
  updatePreviews(dt) {
    while (this.blocks.length + this.previews.length < this.targetBlocks()) this.scheduleBlock();
    for (let i = this.previews.length - 1; i >= 0; i--) {
      let p = this.previews[i];
      p.time -= dt;
      if (p.time <= 0) {
        let b = this.makeBlock(p.x, p.y, p.type);
        this.blocks.push(b);
        if (['portal', 'wormhole'].includes(b.type)) this.linkPortals();
        this.burst(p.x + p.w / 2, p.y + p.h / 2, this.blockColor(p.type), 14);
        this.notify('BLOCK: ' + p.type.toUpperCase(), this.blockColor(p.type), 0.7);
        this.previews.splice(i, 1);
      }
    }
  }
  targetBlocks() {
    return this.practiceMode || this.challenge?.simple ? 0 : targetBlocks(this);
  }
  spawnRect(type) {
    return spawnRect(this, type);
  }
  updateBlocks(dt) {
    for (let b of this.blocks) {
      b.motionClock = (b.motionClock ?? this.clock) + dt * (b.slow > 0 ? 0.35 : 1);
      b.slow = Math.max(0, (b.slow || 0) - dt);
      let now = b.motionClock;
      b.cool = Math.max(0, b.cool - dt);
      if (this.level >= 14 || b.type === 'moving' || b.type === 'bosscore') {
        let sc = b.type === 'moving' ? 1 : this.level >= 30 ? 0.55 : 0.25;
        b.x = b.baseX + Math.sin(now * (1.2 + this.levelT() * 2.6) + b.phase) * (12 + this.level * 0.8) * sc;
        b.y = b.baseY + Math.cos(now * (0.9 + this.levelT() * 1.5) + b.phase) * (7 + this.level * 0.5) * sc;
      }
      fitBlock(this, b);
      if (b.type === 'regen' && b.hp < b.maxHp) {
        b.regen += dt;
        if (b.regen > Math.max(0.7, 2.5 - this.levelT() * 1.4)) {
          b.hp++;
          b.regen = 0;
          this.floatText(b.x + b.w / 2, b.y, 'REGEN', Colors.orange);
        }
      }
      if ((b.type === 'portal' || b.type === 'wormhole') && this.random() < dt * 0.12 * this.levelT())
        this.teleportBlock(b);
    }
  }
  teleportBlock(b) {
    let r = this.spawnRect(b.type);
    b.baseX = b.x = r.x;
    b.baseY = b.y = r.y;
    this.burst(b.x + b.w / 2, b.y + b.h / 2, this.blockColor(b.type), 12);
    this.notify('WORMHOLE SHIFT', Colors.purple, 0.8);
  }

  // One bounded simulation step. Only a clear can advance outside active play.
  update(dt) {
    if (this.paused) return;
    dt = Number.isFinite(dt) ? clamp(dt, 0, 0.024) : 0;
    if (this.mode === 'cleared') {
      this.clearDelay = Math.max(0, (this.clearDelay || 0) - dt);
      if (!this.clearDelay) {
        this.levelClearLock = false;
        this.createDraft();
        // Keep the award, history and checkpoint, skip a meaningless choice.
        if (this.draft.length === 1 && this.draft[0].id === 'bonus') {
          this.chooseRelic(0);
          this.notify('Research grant +500', Colors.gold, 1.4);
        }
      }
      return;
    }
    if (this.mode !== 'playing') return;
    if (!dt) return;
    // Repair invalid numbers before they can poison the next sweep or draw.
    if (!Number.isFinite(this.clock)) this.clock = 0;
    for (const p of [this.player, this.enemy]) {
      if (!Number.isFinite(p.x + p.y + p.angle + p.manualAngle + p.stamina + p.wait)) {
        const zone = p === this.player ? this.playerZone() : this.enemyZone();
        p.x = (zone.x1 + zone.x2) / 2;
        p.y = this.H / 2;
        p.angle = p.manualAngle = p.wait = 0;
        p.stamina = 1;
      }
    }
    for (const b of this.balls) {
      if (!Number.isFinite(b.x + b.y + b.vx + b.vy + b.spin) || (b.vx === 0 && b.vy === 0)) {
        b.x = b.prevX = b.anchorX = this.W / 2;
        b.y = b.prevY = b.anchorY = this.H / 2;
        b.vx = (b.travelDir || 1) * CFG.ball.minSpeed;
        b.vy = b.spin = 0;
        b.trail = [];
      }
    }
    // Aim for as long as needed. The seeded court and opponent wait for the serve.
    if (this.challenge && !this.challenge.started) {
      this.updatePlayer(dt);
      this.freeServeBall.x = this.player.x + CFG.ball.serveHoldX;
      this.freeServeBall.y = this.player.y;
      this.freeServeBall.spin = this.spinIntent;
      return;
    }
    this.clock += dt;
    if (!this.freeServe || this.bossEnemyServeBall) this.campaign?.step(this, dt);
    if (this.bossEnemyServeBall && this.enemy) {
      const held = this.bossEnemyServeBall;
      held.x = this.enemy.x - 38;
      held.y = this.enemy.y;
      held.pulse += dt;
      held.timer -= dt;
      this.freeServe = true;
      if (held.timer <= 0) {
        const v = held.speed ?? (CFG.ball.startSpeed + Math.max(0, this.level) * 8) * 1.03;
        const aim = held.aim ?? clamp((this.player.y - this.enemy.y) / Math.max(160, this.H), -0.46, 0.46);
        this.bossEnemyServeBall = null;
        this.freeServe = false;
        this.makeBall(
          this.enemy.x - 38,
          this.enemy.y,
          -Math.cos(aim) * v,
          Math.sin(aim) * v,
          clamp(aim * 1.7, -1.1, 1.1),
          'enemy'
        );
        if (this.challenge?.kind === 'survival') this.cue?.('serve', 1);
        else this.notify('BOSS SERVE', Colors.pink, 0.8);
      }
    }

    this.comboTimer = Math.max(0, this.comboTimer - dt);
    if (!this.comboTimer) this.combo = 0;
    this.flash = Math.max(0, this.flash - dt * 1.8);

    this.player.inv = Math.max(0, this.player.inv - dt);
    this.enemy.stun = Math.max(0, this.enemy.stun - dt);
    this.updatePreviews(dt);
    this.updateBlocks(dt);
    if (this.challenge) this.challenge.playerStep(this, dt);
    else this.updatePlayer(dt);
    if (!this.challenge?.simple) this.updateEnemy(dt);
    this.updateBalls(dt);
    this.updateQuantum(dt);
    this.updateEffects(dt);
    if (this.practiceMode) this.practice.update();
    this.challenge?.afterStep(this);
    if (this.mode === 'playing' && !this.balls.length && !this.freeServe) this.serve(1);
    if (this.freeServeBall && this.freeServe) {
      Object.assign(this.freeServeBall, {
        x: this.player.x + CFG.ball.serveHoldX,
        y: this.player.y,
        spin: this.spinIntent
      });
      this.freeServeBall.pulse += dt;
    }
    if (this.bossEnemyServeBall) {
      this.bossEnemyServeBall.x = this.enemy.x - 38;
      this.bossEnemyServeBall.y = this.enemy.y;
    }

    for (const ball of this.balls) if (ball.wallCue && (ball.wallCue.life -= dt) <= 0) ball.wallCue = null;
  }
  stamina(p, moving, dt, drain) {
    if (p === this.player) drain *= 1 - clamp(this.mods.staminaSave || 0, 0, 0.8);
    p.wait = Math.max(0, p.wait - dt);
    if (p.wait > 0) {
      p.stamina = clamp(p.stamina + CFG.paddle.staminaRefill * dt, 0, 1);
      return 0;
    }
    if (moving && p.stamina > 0) {
      p.stamina = Math.max(0, p.stamina - drain * dt);
      if (!p.stamina) p.wait = CFG.paddle.staminaPause;
      return 1;
    }
    p.stamina = clamp(p.stamina + CFG.paddle.staminaRefill * dt, 0, 1);
    return moving ? 0 : 1;
  }
  updatePlayer(dt) {
    const p = this.player,
      z = this.playerZone();
    p.h = this.fittedHeight(p);
    p.oldX = p.x;
    p.oldY = p.y;
    const dx = Number(this.keys.has('ArrowRight')) - Number(this.keys.has('ArrowLeft'));
    const dy = Number(this.keys.has('ArrowDown')) - Number(this.keys.has('ArrowUp'));
    const keyboard = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].some((key) => this.keys.has(key));
    if (keyboard) {
      // A keyboard move takes ownership until the pointer moves again. Releasing
      // the keys must not snap the paddle to its last mouse position.
      this.pointer.active = false;
      const distance =
        (CFG.paddle.keyboardSpeed * this.mods.paddleSpeed * dt) / Math.max(1, Math.hypot(dx, dy));
      p.x += dx * distance;
      p.y += dy * distance;
    } else if (this.pointer.active) {
      p.x = this.pointer.x;
      p.y = this.pointer.y;
    }
    p.x = clamp(p.x, z.x1 + p.w / 2, z.x2 - p.w / 2);
    p.y = clamp(p.y, z.y1 + p.h / 2, z.y2 - p.h / 2);
    this.stamina(p, Math.hypot(p.x - p.oldX, p.y - p.oldY) > 1.5, dt, CFG.paddle.staminaDrain);
    p.vx = (p.x - p.oldX) / Math.max(dt, 0.001);
    p.vy = (p.y - p.oldY) / Math.max(dt, 0.001);
    this.updatePlayerAngle(p, dt);
  }
  updatePlayerAngle(p, dt) {
    const rotate =
      (this.keys.has('KeyD') || this.keys.has('KeyE') ? 1 : 0) -
      (this.keys.has('KeyA') || this.keys.has('KeyQ') ? 1 : 0);
    this.updateSpinIntent(rotate, dt);
    if (rotate) {
      p.angleLocked = true;
      p.manualAngle = clamp(
        p.manualAngle +
          rotate * 1.72 * (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') ? 1.7 : 1) * dt,
        -CFG.paddle.maxAngle,
        CFG.paddle.maxAngle
      );
    }
    const fine = (this.keys.has('KeyW') ? -0.22 : 0) + (this.keys.has('KeyS') ? 0.22 : 0),
      target = p.angleLocked
        ? p.manualAngle + fine
        : Math.atan2(p.vy * 0.95 - p.vx * 0.34, 400) * 1.85 + fine;
    p.angle +=
      (clamp(target, -CFG.paddle.maxAngle, CFG.paddle.maxAngle) - p.angle) *
      clamp(dt * CFG.paddle.angleFollow, 0, 1);
  }
  updateSpinIntent(dir, dt) {
    dir ||= this.practice.spin;
    if (dir) {
      const old = Math.abs(this.spinIntent);
      this.spinIntent = clamp(this.spinIntent + dir * 3.35 * dt, -1.18, 1.18);
      if (old < 0.75 && Math.abs(this.spinIntent) >= 0.75)
        this.notify('SPIN CHARGED', this.spinIntent > 0 ? Colors.gold : Colors.purple, 0.7);
      return;
    }
    const d = 4 * dt;
    this.spinIntent = Math.abs(this.spinIntent) <= d ? 0 : this.spinIntent - Math.sign(this.spinIntent) * d;
  }
  updateEnemy(dt) {
    const e = this.enemy,
      z = this.enemyZone(),
      p = this.progress();
    e.oldX = e.x;
    e.oldY = e.y;
    if (e.stun > 0) {
      this.stamina(e, false, dt, CFG.paddle.enemyDrain);
      return;
    }
    // The rival commits to a read for a short interval. A late deflection
    // or a second ball can beat its prediction, including at the final boss.
    e.readIn = (e.readIn || 0) - dt;
    if (e.readIn <= 0 || !this.balls.length) {
      let target;
      for (const ball of this.balls) {
        if (ball.vx > 0 && (!target || ball.x > target.x)) target = ball;
      }
      target ||= this.balls[0];
      let tx = z.x2 - e.w / 2,
        ty = this.H / 2;
      if (target) {
        const travel = target.vx > 0 ? Math.max(0, (e.x - target.x) / Math.max(target.vx, 1)) : 0.16,
          pred = this.predictY(target, travel * (0.2 + p * 0.76)),
          mistake = this.rand(-1, 1) * (this.level < 1 ? 64 : 42 * (1 - p) ** 1.45),
          lead = clamp((target.x - this.W * 0.5) / (this.W * 0.5), 0, 1);
        ty =
          pred +
          mistake +
          Math.sin(this.clock * (2 + p * 2.2) + e.phase) * (this.level < 1 ? 28 : 30 * (1 - p));
        tx = z.x2 - e.w / 2 - lead * (z.x2 - z.x1) * (e.kind === 'guardian' ? 0.36 : 0.6);
        if (e.kind === 'mirror') ty = this.H - pred + mistake * 0.35;
        if (e.kind === 'sniper') tx = z.x1 + e.w / 2 + (z.x2 - z.x1) * 0.2;
      }
      e.aimX = tx;
      e.aimY = ty;
      e.readIn = target ? 0.14 - p * 0.08 : 0;
    }
    const tx = e.aimX,
      ty = e.aimY;
    const scale = this.stamina(e, Math.hypot(tx - e.x, ty - e.y) > 1.5, dt, CFG.paddle.enemyDrain),
      step = e.speed * scale * dt;
    e.x += clamp(tx - e.x, -step, step);
    e.y += clamp(ty - e.y, -step, step);
    e.x = clamp(e.x, z.x1 + e.w / 2, z.x2 - e.w / 2);
    e.y = clamp(e.y, z.y1 + e.h / 2, z.y2 - e.h / 2);
    e.vx = (e.x - e.oldX) / Math.max(dt, 0.001);
    e.vy = (e.y - e.oldY) / Math.max(dt, 0.001);
  }
  predictY(b, sec) {
    let y = b.y + b.vy * sec,
      top = this.arenaTop() + b.r,
      bot = this.arenaBottom() - b.r,
      span = bot - top;
    if (span <= 0) return b.y;
    y = (y - top) % (span * 2);
    if (y < 0) y += span * 2;
    if (y > span) y = span * 2 - y;
    return top + y;
  }
  updateBalls(dt) {
    // A score, death or practice miss can replace the whole ball array.
    for (const b of [...this.balls].reverse()) {
      if (this.mode !== 'playing' || this.freeServe) break;
      if (!this.balls.includes(b)) continue;
      b.paddleCooldown = Math.max(0, (b.paddleCooldown || 0) - dt);
      this.pushTrail(b, dt);
      const steps = clamp(Math.ceil((speedOf(b) * dt) / Math.max(3, b.r * 0.65)), 1, CFG.ball.maxSubsteps),
        sub = dt / steps;
      for (let s = 0; s < steps; s++) {
        this.applyForces(b, sub);
        this.applySpin(b, sub);
        this.stabilize(b);
        b.prevX = b.x;
        b.prevY = b.y;
        b.x += b.vx * sub;
        b.y += b.vy * sub;
        if (b.y < this.arenaTop() + b.r) this.wallBounce(b, true);
        if (b.y > this.arenaBottom() - b.r) this.wallBounce(b, false);
        if (this.practiceMode) this.practice.checkTarget(b);
        if (this.challenge?.kind === 'precision' && crossRing(this, b)) break;
        const playerHit = this.paddleHit(b, this.player, true);
        if (playerHit && this.challenge?.kind === 'survival') {
          this.balls.length = 0;
          this.addScore(120, this.player.x, this.player.y, 'RETURN');
          break;
        }
        if (playerHit && this.practice.drill) {
          this.practice.grade(true);
          break;
        }
        const enemyHit = !this.challenge?.simple && !playerHit && this.paddleHit(b, this.enemy, false);
        // Start a fresh sweep after a rebound; never hit objects behind the paddle.
        if (playerHit || enemyHit) {
          b.prevX = b.x;
          b.prevY = b.y;
        }
        this.blockHit(b);
        this.stabilize(b);
        if (this.mode !== 'playing' || !this.balls.includes(b)) break;
      }
      if (this.mode !== 'playing' || !this.balls.includes(b)) continue;
      this.updateStall(b, dt);
      if (b.x < -48) {
        this.balls.splice(this.balls.indexOf(b), 1);
        this.hurtPlayer(1);
      } else if (b.x > this.W + 48) {
        this.balls.splice(this.balls.indexOf(b), 1);
        this.hitEnemy(this.goalDamage(b), this.W - 74, b.y);
      }
    }
  }
  applyForces(b, dt) {
    const p = this.progress(),
      wells = this.blocks.filter((x) => x.type === 'gravity'),
      power = (this.mods.gravityWell || 0) + wells.length * 0.18 + (this.scale().id === 'atom' ? 0.1 : 0);
    for (const g of wells) {
      const cx = g.x + g.w / 2,
        cy = g.y + g.h / 2,
        dx = cx - b.x,
        dy = cy - b.y,
        d2 = dx * dx + dy * dy;
      if (d2 > 1 && d2 < 90000) {
        const f = (power * 9800) / d2;
        b.vx += dx * f * dt;
        b.vy += dy * f * dt;
      }
    }
    if (this.scale().id === 'dust') {
      b.vx += Math.sin(this.clock * 9 + b.y * 0.03) * 16 * dt;
      b.vy += Math.cos(this.clock * 8 + b.x * 0.02) * 28 * dt;
    }
    if (this.scale().id === 'planck') {
      b.vx += this.rand(-1, 1) * 34 * p * dt;
      b.vy += this.rand(-1, 1) * 34 * p * dt;
    }
  }
  trailRatio(b) {
    return clamp(speedOf(b) / CFG.ball.speedSoftCap, 0, 2.4);
  }
  trailLimit(b) {
    return Math.round(
      clamp(
        CFG.ball.trailMin + this.trailRatio(b) * (CFG.ball.trailMax - CFG.ball.trailMin),
        CFG.ball.trailMin,
        CFG.ball.trailMax
      )
    );
  }
  pushTrail(b, dt) {
    if (this.reducedMotion) {
      b.trail.length = 0;
      return;
    }
    let r = this.trailRatio(b),
      life = (0.22 + Math.min(2, r) * (CFG.ball.trailLifeMax - 0.22)) * this.mods.trailPower,
      rad = b.r * (0.75 + Math.min(2.2, r) * CFG.ball.trailWidthBoost);
    b.trail.push({ x: b.x, y: b.y, life, max: life, r: rad, speed: speedOf(b), full: r >= 1 });
    while (b.trail.length > this.trailLimit(b)) b.trail.shift();
    b.trail.forEach((t) => (t.life -= dt));
    b.trail = b.trail.filter((t) => t.life > 0);
    if (!this.reducedMotion && r >= 1 && Math.random() < dt * 14) {
      let a = rand(0, Math.PI * 2);
      this.particles.push({
        x: b.x,
        y: b.y,
        vx: Math.cos(a) * rand(30, 160),
        vy: Math.sin(a) * rand(30, 160),
        r: rand(1, 3),
        color: Math.random() < 0.5 ? Colors.cyan : Colors.gold,
        life: rand(0.22, 0.55)
      });
    }
  }
  soft(v, c, k) {
    return !Number.isFinite(v) ? c : v <= c ? v : c + (v - c) * k;
  }
  softSigned(v, c, k) {
    return Math.sign(v || 1) * this.soft(Math.abs(v), c, k);
  }
  applySpin(b, dt) {
    b.lift = 0;
    if (Math.abs(b.spin) < 0.01) return;
    let v = speedOf(b);
    if (v < 1) return;
    let lift = this.softSigned(b.spin, CFG.ball.spinSoftCap, CFG.ball.spinCompression) * CFG.ball.magnus * v;
    b.vx += (-b.vy / v) * lift * dt;
    b.vy += (b.vx / v) * lift * dt;
    b.spin = this.softSigned(
      b.spin * Math.pow(CFG.ball.spinDecay, dt),
      CFG.ball.spinSoftCap * 1.18,
      CFG.ball.spinCompression
    );
    b.lift = Math.abs(lift);
    if (b.lift / v > 1.35) {
      b.spin *= 0.7;
      if (Math.abs(b.vx) < v * 0.38) b.vx = sign(b.vx) * v * 0.38;
    }
    this.preventBacktrack(b);
  }
  stabilize(b, force = false) {
    if (!Number.isFinite(b.vx) || !Number.isFinite(b.vy)) {
      b.vx = sign(this.random() - 0.5) * CFG.ball.minSpeed;
      b.vy = this.rand(-120, 120);
      b.spin = 0;
      return;
    }
    let v = speedOf(b);
    if (v < CFG.ball.minSpeed) {
      let q = CFG.ball.minSpeed / Math.max(v, 1);
      b.vx *= q;
      b.vy *= q;
    }
    if (force) this.escapeBall(b);
    v = speedOf(b);
    if (v > CFG.ball.speedSoftCap) {
      let lim = this.soft(v, CFG.ball.speedSoftCap, CFG.ball.speedCompression);
      b.vx *= lim / v;
      b.vy *= lim / v;
    }
    b.spin = this.softSigned(b.spin, CFG.ball.spinSoftCap, CFG.ball.spinCompression);
    this.preventBacktrack(b);
    const speed = speedOf(b);
    // Bound a return by the time from midfield to the starting paddle.
    // Forward shots can still accelerate. A nearby rebound has less runway.
    const distance = this.W / 2 - Math.min(70, this.W / 4);
    const tempo =
      this.challenge?.kind === 'survival' ? this.challenge.ticks / this.challenge.limit : this.levelT();
    const cap =
      b.vx < 0
        ? Math.min(3000, distance / (0.32 - 0.1 * tempo))
        : Math.min(4200, Math.max(610, this.W * 2.45));
    if (speed > cap) {
      b.vx *= cap / speed;
      b.vy *= cap / speed;
    }
  }
  preventBacktrack(b) {
    if (b.lastHit !== 'player' && b.lastHit !== 'enemy') return;
    let v = speedOf(b),
      dir = b.travelDir || (b.lastHit === 'player' ? 1 : -1),
      min = v * 0.42;
    if (b.vx * dir < min) {
      b.vx = dir * min;
      b.vy = clamp(b.vy, -v * 0.86, v * 0.86);
      b.spin *= 0.55;
    }
  }
  escapeBall(b) {
    let v = Math.max(speedOf(b), CFG.ball.minSpeed),
      dir = b.travelDir || (b.lastHit === 'player' ? 1 : b.lastHit === 'enemy' ? -1 : sign(b.vx)),
      a = this.rand(0.22, 0.46);
    b.vx = dir * Math.cos(a) * v;
    b.vy = sign(b.vy || this.rand(-1, 1)) * Math.sin(a) * v;
    b.spin *= 0.72;
    b.wallBounces = 0;
    b.stall = 0;
    b.anchorX = b.x;
    b.anchorY = b.y;
    this.notify('BALL ESCAPED STALL', Colors.cyan, 0.8);
  }
  updateStall(b, dt) {
    let center = b.x > this.W * 0.31 && b.x < this.W * 0.69,
      m = Math.hypot(b.x - b.anchorX, b.y - b.anchorY);
    if (!center || m > 90) {
      b.stall = 0;
      b.warned = false;
      b.anchorX = b.x;
      b.anchorY = b.y;
      return;
    }
    b.stall += dt;
    if (!b.warned && b.stall > 1.35) {
      b.warned = true;
      this.notify('TUNNEL SOON', Colors.purple, 0.7);
    }
    if (b.stall > 2.35) this.escapeBall(b);
  }
  wallBounce(b, top) {
    let now = this.clock * 1000;
    if (!b.wallAt || now - b.wallAt > 1200) b.wallBounces = 0;
    b.wallAt = now;
    b.wallBounces++;
    if (top) {
      b.y = (this.arenaTop?.() ?? CFG.pad) + b.r;
      b.vy = Math.abs(b.vy);
    } else {
      b.y = (this.arenaBottom?.() ?? this.H - CFG.pad) - b.r;
      b.vy = -Math.abs(b.vy);
    }
    this.wallSpin(b, top);
    this.stabilize(b, b.wallBounces >= 3);
    this.burst(b.x, b.y, Colors.cyan, b.wallBounces >= 2 ? 16 : 7);
  }
  wallSpin(ball, top) {
    const before = { vx: ball.vx, vy: ball.vy, spin: ball.spin };
    let n = top ? 1 : -1,
      slip = ball.vx - ball.spin * ball.r * n;
    ball.vx += -slip * 0.035;
    ball.spin += slip * 0.0014 * n;
    ball.spin = this.softSigned(ball.spin * 0.72, CFG.ball.spinSoftCap * 0.82, CFG.ball.spinCompression);
    if (Math.abs(ball.spin) > 0.06) {
      ball.vx += sign(ball.vx || 1) * Math.abs(ball.spin) * 8;
      ball.vy += sign(ball.vy || n) * Math.abs(ball.spin) * 12;
    }
    this.preventBacktrack(ball);
    if (Math.abs(ball.spin) > 0.42) {
      ball.wallCue = { x: ball.x, y: ball.y, life: 0.28, spin: ball.spin, vx: ball.vx, vy: ball.vy };
      ball.vx += Math.sign(ball.vx || 1) * Math.abs(ball.spin) * 9;
    }
    const maxVy = Math.max(240, Math.abs(ball.vx) * 1.45);
    ball.vy = clamp(ball.vy, -maxVy, maxVy);
    if (Math.sign(before.vx || ball.vx) !== Math.sign(ball.vx || before.vx)) ball.spin *= 0.72;

    if (ball.wallBounces > 1 && this.mods.wallBrake) {
      const speed = speedOf(ball),
        next = Math.max(CFG.ball.minSpeed, speed * (1 - this.mods.wallBrake));
      if (speed > next) {
        ball.vx *= next / speed;
        ball.vy *= next / speed;
      }
    }
  }
  local(p, x, y) {
    let dx = x - p.x,
      dy = y - p.y,
      ca = Math.cos(-p.angle),
      sa = Math.sin(-p.angle);
    return { x: dx * ca - dy * sa, y: dx * sa + dy * ca };
  }
  world(p, x, y) {
    const ca = Math.cos(p.angle),
      sa = Math.sin(p.angle);
    return { x: p.x + x * ca - y * sa, y: p.y + x * sa + y * ca };
  }
  sweptPaddleHit(p, b) {
    const prev = this.local(p, b.prevX, b.prevY),
      cur = this.local(p, b.x, b.y),
      hw = p.w / 2 + b.r,
      hh = p.h / 2 + b.r;
    let hit = segmentAabb(prev, cur, -hw, hw, -hh, hh);
    const inside = cur.x >= -hw && cur.x <= hw && cur.y >= -hh && cur.y <= hh;
    if (!hit && inside) hit = { t: 0.98, x: cur.x, y: cur.y };
    if (!hit) return null;
    const rel = clamp(hit.y / (p.h / 2), -1, 1),
      world = this.world(p, clamp(hit.x, -p.w / 2, p.w / 2), clamp(hit.y, -p.h / 2, p.h / 2)),
      penetration = inside ? Math.max(0, hw - Math.abs(cur.x), hh - Math.abs(cur.y)) : 0;
    return { rel, t: hit.t, x: world.x, y: world.y, penetration };
  }
  paddleHit(b, p, side) {
    if (!p || ((b.paddleCooldown || 0) > 0 && b.lastPaddle === p.kind)) return;
    const hit = this.sweptPaddleHit(p, b);
    if (!hit) return;
    if (side ? b.vx >= 0 : b.vx <= 0) return;
    const outgoing = side ? 1 : -1,
      rel = hit.rel,
      inc = Math.max(CFG.ball.minSpeed, speedOf(b)),
      late = 1 + (1 - hit.t) * 0.1 + hit.penetration * 0.006 + (this.mods.repulsor || 0);
    if (side) {
      this.campaign?.count('returns');
      if (this.challenge) {
        this.challenge.returns++;
        this.challenge.mark('hit');
      }
      const n = { x: Math.cos(p.angle), y: Math.sin(p.angle) },
        tan = { x: -Math.sin(p.angle), y: Math.cos(p.angle) },
        bn = -(b.vx * n.x + b.vy * n.y),
        pn = p.vx * n.x + p.vy * n.y,
        pt = p.vx * tan.x + p.vy * tan.y,
        centerClean = Math.abs(rel) < 0.18 && Math.abs(this.spinIntent) < 0.25;
      let out =
        Math.max(
          CFG.ball.minSpeed,
          inc * 0.965 + Math.max(0, bn + pn) * CFG.ball.contactGain + Math.max(0, pn) * CFG.ball.paddlePush
        ) *
        late *
        (0.82 + 0.18 * p.stamina);
      const launch = p.angle + rel * 0.58,
        spin = clamp(
          pt / 610 + pn / 1050 + p.angle * 0.22 + rel * 0.42 + this.spinIntent * 1.08,
          -2.45,
          2.45
        );
      b.spin = clamp(b.spin * 0.24 + spin * this.mods.spinPower, -CFG.ball.maxSpin, CFG.ball.maxSpin);
      b.vx = Math.cos(launch) * out + tan.x * pt * 0.09;
      b.vy = Math.sin(launch) * out + tan.y * pt * 0.09 + this.rand(-4, 4);
      b.contact = Math.max(0, bn + pn);
      b.paddleV = Math.hypot(p.vx, p.vy);
      b.x = hit.x + Math.cos(p.angle) * (b.r + p.w / 2 + 1);
      b.y = hit.y + Math.sin(p.angle) * (b.r + p.w / 2 + 1);
      if (centerClean && this.mods.centerRefund) {
        p.stamina = clamp(p.stamina + 0.18, 0, 1);
        this.comboTimer += 0.35;
        this.floatText(b.x, b.y, 'REFUND', Colors.green);
      }
      if (Math.abs(this.spinIntent) > 0.35)
        this.notify('SPIN RELEASE', this.spinIntent > 0 ? Colors.gold : Colors.purple, 0.65);
      if ((this.mods.pathFork || 0) > 0 && Math.abs(b.spin) > 0.9 && this.random() < this.mods.pathFork)
        this.forkPath(b);
      this.spinIntent = 0;
    } else {
      const a = rel * 0.86,
        boss = p.kind && p.kind.startsWith('boss'),
        out = Math.max(CFG.ball.minSpeed, inc * (boss ? 1.1 : 1.065)) * late,
        tg = clamp(p.vy / 620 + rel * 0.46, -1.7, 1.7);
      b.spin = clamp(b.spin * 0.25 + tg * 0.72, -CFG.ball.maxSpin, CFG.ball.maxSpin);
      b.vx = -Math.cos(a) * out;
      b.vy = Math.sin(a) * out + p.vy * 0.15 + this.rand(-6, 6);
      b.contact = inc;
      b.paddleV = Math.abs(p.vy);
      b.x = p.x - p.w / 2 - b.r - 1;
    }
    b.vx = Math.abs(b.vx) * outgoing;
    b.travelDir = outgoing;
    b.lastHit = side ? 'player' : 'enemy';
    this.cue?.('hit', (2 * p.x) / this.W - 1);
    b.lastPaddle = p.kind;
    b.paddleCooldown = 0.055;
    b.wallBounces = 0;
    b.stall = 0;
    b.anchorX = b.x;
    b.anchorY = b.y;
    this.stabilize(b);
    this.burst(b.x, b.y, side ? Colors.cyan : p.color, Math.abs(b.spin) > 0.65 ? 18 : 9);
    if (Math.abs(b.spin) > 0.72)
      this.notify(b.spin > 0 ? 'TOPSPIN' : 'BACKSPIN', b.spin > 0 ? Colors.gold : Colors.purple, 0.5);
    return true;
  }
  forkPath(b) {
    const v = speedOf(b) * 0.82,
      a = Math.atan2(b.vy, Math.abs(b.vx)) + this.rand(-0.34, 0.34),
      ghost = this.makeBall(
        b.x,
        b.y,
        Math.abs(Math.cos(a)) * v,
        Math.sin(a) * v,
        b.spin * -0.45,
        'player',
        b.entangled
      );
    if (ghost) {
      ghost.r *= 0.78;
      this.notify('FEYNMAN PATH', Colors.cyan, 0.65);
    }
  }
  blockHit(ball) {
    const first = firstBlockContact(this.blocks, ball);
    if (!first) return false;
    const { block, hit } = first,
      dot = ball.vx * hit.nx + ball.vy * hit.ny;
    if (dot < 0) {
      ball.vx -= 2 * dot * hit.nx;
      ball.vy -= 2 * dot * hit.ny;
    }
    ball.x = hit.x + hit.nx * 0.8;
    ball.y = hit.y + hit.ny * 0.8;
    ball.spin *= 0.95;
    ball.travelDir = Math.sign(ball.vx) || 1;
    this.cue?.('block', (2 * ball.x) / this.W - 1);
    this.handleBlock(block, ball, this.blocks.indexOf(block), block.x + block.w / 2, block.y + block.h / 2);
    ball.travelDir = Math.sign(ball.vx) || 1;
    return true;
  }
  handleBlock(o, b, i, x, y) {
    if (this.mods.shear && Math.abs(b.spin) > 0.65) o.slow = 3;
    if (o.cool > 0 && (o.type === 'portal' || o.type === 'wormhole')) return;
    let shield = o.type === 'shielded' && o.hp === o.maxHp,
      spinBreak = Math.abs(b.spin) >= CFG.ball.spinSoftCap * 0.8,
      damage = b.damage + (spinBreak && !shield ? 1 : 0) + (o.type === 'bosscore' ? this.mods.bossBane : 0);
    o.hp -= shield ? 0 : damage;
    if (shield) {
      o.type = 'stone';
      o.hp = Math.max(2, o.hp - 1);
      this.notify('SHIELD BREAK', Colors.cyan, 0.8);
    }
    this.addScore((o.type === 'bosscore' ? 60 : 22) * damage, x, y);
    this.burst(x, y, this.blockColor(o.type), spinBreak ? 22 : 12);
    if (o.type === 'portal' || o.type === 'wormhole') this.teleportBall(b, o);
    if (o.type === 'pinhole' && this.random() < this.mods.pinholeChance) this.pinholeSplit(b, x, y);
    if (o.type === 'splitter') this.pinholeSplit(b, x, y, true);
    if (o.type === 'entangler') this.entangleBall(b, x, y);
    if (o.type === 'mirror') {
      b.vx *= -1;
      b.lastHit = b.lastHit === 'player' ? 'enemy' : 'player';
      this.notify('MIRROR REFLECT', Colors.text, 0.65);
    }
    if (o.type === 'observer') this.collapseWave(b, x, y);
    if (o.type === 'bonus') this.bonusEffect(b, x, y);
    if (o.hp <= 0) {
      if (this.challenge) this.challenge.breaks++;
      b.vx *= 1 + this.mods.blockKick;
      b.vy *= 1 + this.mods.blockKick;
      this.blocks.splice(i, 1);
      if (o.type === 'portal' || o.type === 'wormhole') this.linkPortals();
      if (this.blocks.length + this.previews.length < this.targetBlocks()) this.scheduleBlock();
      this.breakEffect(o, b, x, y);
      this.addScore(this.blockScore(o), x, y, o.type.toUpperCase());
    }
    // A fatal spike must save the destruction bonus as part of this score.
    if (o.type === 'spike' && b.lastHit !== 'player' && !this.mods.phaseSafe) this.hurtPlayer(1, 'spikes');
  }
  teleportBall(b, o) {
    let holes = this.blocks.filter((x) => (x.type === 'portal' || x.type === 'wormhole') && x !== o),
      target = o.link && o.link !== o ? o.link : this.pick(holes);
    if (!target) return;
    o.cool = target.cool = 0.7;
    b.x = target.x + target.w / 2 + this.rand(-8, 8);
    b.y = target.y + target.h / 2 + this.rand(-8, 8);
    let boost = this.mods.portalMastery ? 1.16 : 1.04;
    b.vx *= boost;
    b.vy = b.vy * boost + this.rand(-70, 70) * (this.mods.portalMastery ? 0 : this.mods.phaseSafe ? 0.35 : 1);
    this.notify(o.type === 'wormhole' ? 'WORMHOLE' : 'PORTAL', Colors.purple, 0.8);
    this.burst(b.x, b.y, Colors.purple, 24);
  }
  pinholeSplit(src, x, y, forced = false) {
    if (!forced && this.balls.length >= this.maxBalls()) return;
    let v = Math.max(CFG.ball.minSpeed, speedOf(src) * 0.92),
      dir = sign(src.vx || 1),
      group = this.random().toString(36).slice(2),
      a = 0.34 + this.random() * 0.18;
    this.makeBall(x, y, dir * Math.cos(a) * v, Math.sin(a) * v, src.spin * 0.72, src.lastHit, group);
    this.makeBall(x, y, dir * Math.cos(-a) * v, Math.sin(-a) * v, -src.spin * 0.72, src.lastHit, group);
    this.notify('DOUBLE-SLIT SPLIT', Colors.cyan, 1);
  }
  entangleBall(src, x, y) {
    if (this.balls.length < 2) this.pinholeSplit(src, x, y, true);
    let g = src.entangled || this.random().toString(36).slice(2);
    src.entangled = g;
    for (let b of this.balls) if (Math.hypot(b.x - src.x, b.y - src.y) < 180) b.entangled = g;
    this.notify('ENTANGLED', Colors.green, 0.9);
  }
  collapseWave(b, x, y) {
    let group = b.entangled,
      n = 1;
    if (group)
      for (let o of this.balls)
        if (o !== b && o.entangled === group) {
          o.vx = b.vx * this.rand(0.84, 1.16);
          o.travelDir = Math.sign(o.vx);
          o.vy = -b.vy * this.rand(0.84, 1.16);
          o.spin = -b.spin;
          n++;
        }
    this.addScore(this.mods.collapseBonus + n * 65, x, y, 'WAVE COLLAPSE');
    this.notify('WAVE COLLAPSE', Colors.gold, 1);
    this.burst(x, y, Colors.gold, 28);
  }
  updateQuantum(dt) {
    let groups = new Map();
    for (let b of this.balls)
      if (b.entangled) {
        if (!groups.has(b.entangled)) groups.set(b.entangled, []);
        groups.get(b.entangled).push(b);
      }
    for (let balls of groups.values()) {
      if (balls.length < 2) continue;
      let avgSpin = balls.reduce((s, b) => s + b.spin, 0) / balls.length,
        avgSpeed = balls.reduce((s, b) => s + speedOf(b), 0) / balls.length;
      for (let b of balls) {
        b.spin += (avgSpin - b.spin) * dt * 1.4 * this.mods.entanglePower;
        let v = speedOf(b);
        if (v > 1) {
          let target = v + (avgSpeed - v) * dt * 0.9 * this.mods.entanglePower;
          b.vx *= target / v;
          b.vy *= target / v;
        }
        if (this.random() < (dt * 0.025) / this.mods.entanglePower) b.entangled = null;
      }
    }
  }
  bonusEffect(b, x, y) {
    let e = this.pick(['heal', 'score', 'shield', 'stun', 'speed', 'curve', 'pinhole']);
    if (e === 'heal') {
      this.player.hp = Math.min(this.mods.maxHp, this.player.hp + 1);
      this.notify('HEAL', Colors.green, 0.8);
    }
    if (e === 'score') this.addScore(260 + this.level * 12, x, y, 'BONUS');
    if (e === 'shield') {
      this.mods.shield = Math.min(6, this.mods.shield + 1);
      this.notify('AEGIS +1', Colors.cyan, 0.8);
    }
    if (e === 'stun') {
      this.enemy.stun = Math.max(this.enemy.stun, 0.5 + this.mods.stunBonus);
      this.notify('ENEMY SNARED', Colors.purple, 0.8);
    }
    if (e === 'speed') {
      b.vx *= 1.16;
      b.vy *= 1.16;
      this.notify('BOOST', Colors.gold, 0.8);
    }
    if (e === 'curve') {
      b.spin = clamp(b.spin + this.rand(-1.3, 1.3), -CFG.ball.maxSpin, CFG.ball.maxSpin);
      this.notify('CURVE SHIFT', Colors.orange, 0.8);
    }
    if (e === 'pinhole') this.pinholeSplit(b, x, y, true);
  }
  breakEffect(o, b, x, y) {
    if (o.type === 'bomb') {
      for (let i = this.blocks.length - 1; i >= 0; i--) {
        let z = this.blocks[i];
        if (Math.hypot(z.x + z.w / 2 - x, z.y + z.h / 2 - y) < 92) {
          this.blocks.splice(i, 1);
          this.addScore(44, z.x + z.w / 2, z.y + z.h / 2, 'CHAIN');
          this.burst(z.x + z.w / 2, z.y + z.h / 2, this.blockColor(z.type), 14);
        }
      }
      b.vx *= 1.12;
      b.vy *= 1.12;
      this.linkPortals();
      this.notify('BOMB CHAIN', Colors.red, 0.9);
    }
    if (o.type === 'bosscore') {
      this.enemy.stun = Math.max(this.enemy.stun, 1 + this.mods.stunBonus);
      this.mods.shield = Math.min(6, this.mods.shield + 1);
      this.notify('BOSS CORE BROKEN', Colors.red, 1.2);
    }
  }
  blockScore(o) {
    return (
      {
        spike: 80,
        portal: 95,
        wormhole: 115,
        pinhole: 105,
        entangler: 125,
        mirror: 120,
        splitter: 110,
        moving: 125,
        gravity: 135,
        regen: 140,
        shielded: 155,
        bomb: 180,
        observer: 190,
        bosscore: 520,
        bonus: 180
      }[o.type] || 50
    );
  }
  floatText(x, y, text, color) {
    if (!this.reducedMotion) this.floaters.push({ x, y, text, color, life: 0.82, vy: -38 });
  }
  burst(x, y, color, n) {
    if (this.reducedMotion) return;
    for (let i = 0; i < n; i++) {
      let a = rand(0, Math.PI * 2),
        v = rand(35, 240);
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        r: rand(1.2, 3.4),
        color,
        life: rand(0.25, 0.85)
      });
    }
  }
  updateEffects(dt) {
    for (let p of this.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= Math.pow(0.06, dt);
      p.vy *= Math.pow(0.06, dt);
      p.life -= dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
    for (let f of this.floaters) {
      f.y += f.vy * dt;
      f.life -= dt;
    }
    this.floaters = this.floaters.filter((f) => f.life > 0);
    for (let n of this.notes) n.life -= dt;
    this.notes = this.notes.filter((n) => n.life > 0);
    if (this.dialogue && (this.dialogue.life -= dt) <= 0) this.dialogue = null;
  }
}
