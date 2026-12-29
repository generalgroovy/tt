export const Colors = {
  text: '#f5f7ff',
  muted: '#a6afcf',
  cyan: '#54edff',
  pink: '#ff61ae',
  gold: '#ffd166',
  purple: '#a98cff',
  green: '#80ff9a',
  blue: '#55a7ff',
  orange: '#ff9f43',
  red: '#ff3864',
  stone: '#858da9',
  brick: '#f6c945'
};
export const CFG = {
  maxLevel: 100,
  pad: 14,
  paddle: {
    w: 12,
    h: 56,
    enemyH: 62,
    staminaDrain: 0.52,
    enemyDrain: 0.39,
    staminaRefill: 1.75,
    staminaPause: 0.46,
    maxAngle: (Math.PI * 160) / 180,
    angleFollow: 12,
    keyboardSpeed: 520
  },
  ball: {
    r: 7,
    startSpeed: 590,
    minSpeed: 610,
    speedSoftCap: 1950,
    speedCompression: 0.986,
    spinSoftCap: 1.72,
    spinCompression: 0.82,
    maxSpin: 3.1,
    magnus: 0.9,
    spinDecay: 0.925,
    contactGain: 0.42,
    paddlePush: 0.66,
    trailMin: 16,
    trailMax: 64,
    trailLifeMax: 0.72,
    trailWidthBoost: 2.2,
    maxSubsteps: 9,
    serveHoldX: 38
  },
  blocks: { w: 18, h: 18, base: 11, max: 58, respawnBase: 2.7, respawnMin: 0.42 },
  minLevel: -5,
  spin: { visibleThreshold: 0.08, intentionalGain: 1.18, releaseDecay: 0.58 },
  enemyStaminaCarry: { recoveryPerRound: 0.18, minimumAfterRound: 0.16 },
  boss: { defenseServeDelay: 0.85, defenseHpRatio: 0.34 }
};
export const Scales = [
  {
    until: 0,
    id: 'apparatus',
    name: 'Calibration Chamber',
    law: 'macro optics',
    bg: ['#101735', '#070914', '#16091c'],
    text: 'The instrument is still human-sized. Learn the bounce before the dive.'
  },
  {
    until: 12,
    id: 'dust',
    name: 'Aerosol Layer',
    law: 'Brownian drift',
    bg: ['#102238', '#071118', '#151020'],
    text: 'Particles stop sitting still. The table starts breathing.'
  },
  {
    until: 25,
    id: 'molecule',
    name: 'Molecular Lattice',
    law: 'bond resonance',
    bg: ['#09212b', '#071016', '#1b1024'],
    text: 'Every block is a molecule: elastic, resonant, and slightly alive.'
  },
  {
    until: 40,
    id: 'atom',
    name: 'Atomic Shell',
    law: 'Coulomb curvature',
    bg: ['#08182d', '#060911', '#17152d'],
    text: 'Charge fields bend the flight path. Spin becomes a field, not a trick.'
  },
  {
    until: 55,
    id: 'electron',
    name: 'Electron Cloud',
    law: 'probability density',
    bg: ['#101133', '#050814', '#0f1e2b'],
    text: 'The ball is now a packet. It can choose more than one route.'
  },
  {
    until: 70,
    id: 'nucleus',
    name: 'Nuclear Core',
    law: 'strong force wells',
    bg: ['#1b0c17', '#09060d', '#21120a'],
    text: 'Small spaces, violent forces. Momentum has consequences.'
  },
  {
    until: 85,
    id: 'quark',
    name: 'Quark Foam',
    law: 'color confinement',
    bg: ['#170826', '#050711', '#0a221a'],
    text: 'Loose particles pair up. Entanglement becomes a liability and a weapon.'
  },
  {
    until: 100,
    id: 'planck',
    name: 'Planck Boundary',
    law: 'metric noise',
    bg: ['#060611', '#02040a', '#1e1237'],
    text: 'The table is almost geometry. Every rebound edits the local rules.'
  }
];
export const BossLines = {
  0: 'First aperture. Prove you can pass a wave through a slit.',
  10: 'Brownian noise is not random when you are small enough to hear it.',
  20: 'Bonds remember every hit. Strike the lattice, not the block.',
  30: 'Charge is geometry with teeth. Curve wisely.',
  40: 'Observation is a weapon. Choose when the wave collapses.',
  50: 'The nucleus does not forgive straight lines.',
  60: 'You are no longer playing inside matter. You are negotiating with it.',
  70: 'Entangled motion cannot be dodged alone.',
  80: 'Color locks the exit. Break pairs, then score.',
  90: 'Distance is now a suggestion. Portals are scars in the metric.',
  100: 'Final scale. Paddle against the smallest possible field.'
};
export const Relics = [
  [
    'wide',
    'Molecular Racket',
    'MR',
    'A paddle that is 18% taller.',
    (m) => {
      m.paddleScale += 0.18;
    }
  ],
  [
    'boots',
    'Inertial Bearing',
    'IB',
    'Use 25% less paddle stamina.',
    (m) => {
      m.staminaSave += 0.25;
    }
  ],
  [
    'heart',
    'Reserve Battery',
    'HP',
    '+1 max HP and heal 1.',
    (m, g) => {
      m.maxHp++;
      g.player.hp = Math.min(m.maxHp, g.player.hp + 1);
    }
  ],
  [
    'phaseguard',
    'Phase Insurance',
    'PI',
    'First miss becomes a harmless phase slip.',
    (m) => {
      m.phaseShields++;
    }
  ],
  [
    'meteor',
    'Mass Doping',
    'MD',
    '+1 damage and 5% more speed on block breaks.',
    (m) => {
      m.damage++;
      m.blockKick += 0.05;
    }
  ],
  [
    'comet',
    'Photon Pump',
    'PP',
    'Up to 11% faster serves and longer trails.',
    (m) => {
      m.ballSpeed *= 1.11;
      m.trailPower *= 1.12;
    }
  ],
  [
    'echo',
    'Wavefront Echo',
    'WE',
    '+1 serve ball and +1 simultaneous ball capacity.',
    (m) => {
      m.extraBalls++;
      m.maxBalls += 1;
    }
  ],
  [
    'gyro',
    'Gyro Surface',
    'GS',
    '+32% spin strength on paddle returns.',
    (m) => {
      m.spinPower *= 1.32;
    }
  ],
  [
    'feynman',
    'Feynman Fan',
    'FF',
    '18% chance to split a high-spin paddle return.',
    (m) => {
      m.pathFork += 0.18;
    }
  ],
  [
    'noether',
    'Noether Refund',
    'NR',
    'Clean center hits refund stamina and extend combo.',
    (m) => {
      m.centerRefund = true;
    }
  ],
  [
    'casimir',
    'Casimir Brake',
    'CB',
    'Repeated wall bounces lose 12% speed, down to the minimum.',
    (m) => {
      m.wallBrake += 0.12;
    }
  ],
  [
    'pauli',
    'Pauli Repulsor',
    'PR',
    'Clipped emergency contacts push outward harder.',
    (m) => {
      m.repulsor += 0.18;
    }
  ],
  [
    'bias',
    'Measurement Bias',
    'MB',
    '+10% critical goals; observer blocks pay more.',
    (m) => {
      m.crit += 0.1;
      m.collapseBonus += 60;
    }
  ],
  [
    'coherence',
    'Coherence Chain',
    'CC',
    '+1.2 seconds to keep a combo; +8% score.',
    (m) => {
      m.comboWindow += 1.2;
      m.scoreScale *= 1.08;
    }
  ],
  [
    'phase',
    'Tunneling License',
    'TL',
    'Portals, wormholes, and spikes are safer.',
    (m) => {
      m.phaseSafe = true;
    }
  ],
  [
    'pinhole',
    'Double-Slit Array',
    'DS',
    '+20 percentage points to pinhole splitting chance.',
    (m) => {
      m.pinholeChance += 0.2;
    }
  ],
  [
    'bell',
    'Bell Pair Coil',
    'BP',
    'Entangled balls synchronize harder and collapse bigger.',
    (m) => {
      m.entanglePower *= 1.35;
      m.collapseBonus += 50;
    }
  ],
  [
    'metric',
    'Metric Key',
    'MK',
    'Portals give a fixed 16% boost with no random deflection.',
    (m) => {
      m.portalMastery = true;
    }
  ],
  [
    'field',
    'Field Lens',
    'FL',
    'Gravity blocks pull balls more strongly.',
    (m) => {
      m.gravityWell += 0.24;
    }
  ],
  [
    'renorm',
    'Renormalizer',
    'RN',
    '+1 damage versus bosses and boss cores.',
    (m) => {
      m.bossBane++;
    }
  ],
  [
    'after',
    'Photon Afterimage',
    'PA',
    'Longer trails make fast balls easier to track.',
    (m) => {
      m.trailPower *= 1.26;
    }
  ],
  [
    'shear',
    'Lattice Shear',
    'LS',
    'A spinning hit slows that block for 3 seconds.',
    (m) => {
      m.shear += 0.16;
    }
  ]
].map(([id, name, icon, desc, apply]) => ({ id, name, icon, desc, apply }));
