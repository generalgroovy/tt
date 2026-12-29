// One catalogue for unlocks, useful-choice filtering and the visible build changes.
export const UPGRADE_RULES = {
  wide: [0, 'Control'],
  boots: [0, 'Control'],
  heart: [0, 'Survival'],
  phaseguard: [0, 'Survival'],
  meteor: [0, 'Power'],
  comet: [0, 'Power'],
  echo: [5, 'Power'],
  gyro: [5, 'Control'],
  noether: [5, 'Control'],
  casimir: [5, 'Control'],
  pauli: [5, 'Survival'],
  coherence: [5, 'Power'],
  after: [5, 'Control'],
  shear: [5, 'Control'],
  feynman: [18, 'Power'],
  bias: [18, 'Power'],
  phase: [18, 'Survival'],
  pinhole: [18, 'Power'],
  bell: [18, 'Control'],
  metric: [18, 'Control'],
  field: [18, 'Control'],
  renorm: [18, 'Power'],
  bonus: [0, 'Bonus']
};
const REPEAT = new Set(['heart', 'phaseguard', 'meteor', 'comet']);
// Secondary effects must not keep an otherwise exhausted power upgrade in the pool.
const PRIMARY_STAT = { meteor: 'damage', comet: 'ballSpeed' };
// Five damage upgrades add 25% block speed. Eight serve upgrades plus Afterimage
// multiply trail lifetime by 1.12^8 * 1.26, just under 3.12.
const CAPS = {
  paddleScale: 1.95,
  ballSpeed: 2.15,
  spinPower: 2.6,
  damage: 6,
  shield: 6,
  extraBalls: 4,
  maxBalls: 5,
  scoreScale: 2.35,
  crit: 0.48,
  pinholeChance: 0.62,
  entanglePower: 2.25,
  gravityWell: 1.25,
  phaseShields: 6,
  maxHp: 12,
  blockKick: 0.25,
  trailPower: 3.12
};
const BONUS_POINTS = 500;
const BONUS = {
  id: 'bonus',
  name: 'Research Grant',
  icon: '+',
  desc: `No upgrades available. Collect ${BONUS_POINTS} points.`,
  // A fixed award, independent of the last rally's combo and score multiplier.
  apply(_mods, game) {
    game.score += BONUS_POINTS;
  }
};
const NAMES = {
  paddleScale: 'Paddle size',
  ballSpeed: 'Serve speed',
  spinPower: 'Spin strength',
  damage: 'Damage',
  extraBalls: 'Extra serve balls',
  maxBalls: 'Extra ball capacity',
  maxHp: 'Maximum health',
  phaseShields: 'Miss protection',
  staminaSave: 'Stamina saved',
  blockKick: 'Block boost',
  trailPower: 'Trail lifetime',
  pathFork: 'Split chance',
  centerRefund: 'Clean-hit refund',
  wallBrake: 'Wall braking',
  repulsor: 'Contact boost',
  comboWindow: 'Combo window',
  scoreScale: 'Score multiplier',
  crit: 'Critical chance',
  collapseBonus: 'Collapse score',
  phaseSafe: 'Safer hazards',
  pinholeChance: 'Pinhole split chance',
  entanglePower: 'Entanglement strength',
  portalMastery: 'Steady portals',
  gravityWell: 'Gravity strength',
  bossBane: 'Boss damage',
  shear: 'Block slowing'
};
const PERCENT = new Set([
  'paddleScale',
  'ballSpeed',
  'spinPower',
  'staminaSave',
  'blockKick',
  'trailPower',
  'pathFork',
  'wallBrake',
  'repulsor',
  'scoreScale',
  'crit',
  'pinholeChance',
  'entanglePower'
]);

export function capMods(mods, player) {
  for (const [key, limit] of Object.entries(CAPS)) {
    if (Number.isFinite(mods[key])) mods[key] = Math.min(limit, mods[key]);
  }
  if (player) {
    player.maxHp = mods.maxHp;
    player.hp = Math.min(player.hp, player.maxHp);
  }
  return mods;
}

function formatStat(key, value) {
  if (key === 'shear') return value ? '3s' : 'off';
  if (typeof value === 'boolean') return value ? 'on' : 'off';
  if (PERCENT.has(key)) return Math.round(value * 100) + '%';
  return Number(value.toFixed(2)) + (key === 'comboWindow' ? 's' : '');
}

export function previewUpgrade(relic, game) {
  const mods = { ...game.mods };
  const preview = { player: { ...game.player }, score: game.score };
  relic.apply(mods, preview);
  capMods(mods, preview.player);

  const changes = [];
  for (const [key, value] of Object.entries(mods)) {
    if (value === game.mods[key] || !NAMES[key]) continue;
    changes.push(`${NAMES[key]} ${formatStat(key, game.mods[key])} → ${formatStat(key, value)}`);
  }
  if (preview.player.hp !== game.player.hp) changes.push(`Health ${game.player.hp} → ${preview.player.hp}`);
  if (preview.score !== game.score) changes.push(`Score ${game.score} → ${preview.score}`);
  return { mods, ...preview, changes };
}

function canOffer(relic, game) {
  const rule = UPGRADE_RULES[relic.id];
  if (!rule || Math.max(0, game.level) < rule[0]) return false;
  if (!REPEAT.has(relic.id) && game.relics.includes(relic.id)) return false;
  const primary = PRIMARY_STAT[relic.id];
  if (primary && game.mods[primary] >= CAPS[primary]) return false;
  return previewUpgrade(relic, game).changes.length > 0;
}

export function draftUpgrades(relics, game, random = Math.random) {
  const pool = relics.filter((relic) => canOffer(relic, game));
  if (!pool.length) return [BONUS];

  // Include at least one choice from each available family before filling slots.
  const result = [];
  const take = (candidates) => {
    if (!candidates.length) return;
    const chosen = candidates[Math.min(candidates.length - 1, Math.floor(random() * candidates.length))];
    pool.splice(pool.indexOf(chosen), 1);
    if (chosen.id === 'heart' && game.mods.maxHp >= CAPS.maxHp) {
      result.push({ ...chosen, desc: 'Restore 1 HP. Maximum health is capped.' });
    } else {
      result.push(chosen);
    }
  };
  for (const family of ['Control', 'Power', 'Survival']) {
    take(pool.filter((relic) => UPGRADE_RULES[relic.id][1] === family));
  }
  while (result.length < 3 && pool.length) take(pool);
  return result;
}
