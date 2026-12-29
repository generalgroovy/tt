const { test } = require('node:test');
const assert = require('node:assert/strict');
const { loadGame } = require('./game-harness.cjs');

test('every live relic has a valid unlock and actual effect, early drafts offer distinct strategies', async () => {
  const game = await loadGame();
  const { Relics } = await import('../src/config.js');
  const { UPGRADE_RULES, previewUpgrade, draftUpgrades } = await import('../src/upgrade-model.js');
  assert.deepEqual(Object.keys(UPGRADE_RULES).sort(), [...Relics.map((r) => r.id), 'bonus'].sort());
  const before = JSON.stringify(game);
  for (const relic of Relics) {
    assert.ok(previewUpgrade(relic, game).changes.length, relic.id);
  }
  assert.equal(JSON.stringify(game), before);
  const draft = draftUpgrades(Relics, game, () => 0);
  assert.deepEqual(
    draft.map((r) => UPGRADE_RULES[r.id][1]),
    ['Control', 'Power', 'Survival']
  );
  assert.equal(new Set(draft).size, 3);
});

test('damage and serve speed stop their secondary effects from sustaining a spent draft', async () => {
  const game = await loadGame();
  const { Relics } = await import('../src/config.js');
  const { capMods, draftUpgrades } = await import('../src/upgrade-model.js');
  const powers = Relics.filter((r) => ['meteor', 'comet'].includes(r.id));
  // Even an unused secondary effect cannot justify promising another damage or speed increase.
  game.mods.damage = 6;
  game.mods.ballSpeed = 2.15;
  assert.deepEqual(
    draftUpgrades(powers, game).map((r) => r.id),
    ['bonus']
  );
  Object.assign(game.mods, { blockKick: 5.3, trailPower: 164858 });
  capMods(game.mods);
  assert.equal(game.mods.blockKick, 0.25);
  assert.equal(game.mods.trailPower, 3.12);
});

test('a capped Reserve Battery only heals missing HP and spent protection can be restored', async () => {
  const game = await loadGame();
  const { Relics } = await import('../src/config.js');
  const { previewUpgrade, draftUpgrades } = await import('../src/upgrade-model.js');
  const survival = Relics.filter((r) => ['heart', 'phaseguard'].includes(r.id));
  game.mods.maxHp = game.player.maxHp = 12;
  game.player.hp = 11;
  game.mods.phaseShields = 6;
  game.relics.push('heart', 'phaseguard');
  game.mode = 'upgrade';
  game.draft = draftUpgrades(survival, game);
  assert.deepEqual(
    game.draft.map((r) => r.id),
    ['heart']
  );
  assert.match(game.draft[0].desc, /Restore 1 HP/);
  assert.deepEqual(previewUpgrade(game.draft[0], game).changes, ['Health 11 → 12']);
  game.chooseRelic(0);
  assert.equal(game.player.hp, 12);
  assert.equal(game.player.maxHp, 12);
  assert.equal(game.mods.maxHp, 12);
  assert.deepEqual(
    draftUpgrades(survival, game).map((r) => r.id),
    ['bonus']
  );
  game.hurtPlayer(1);
  assert.deepEqual(
    draftUpgrades(survival, game).map((r) => r.id),
    ['phaseguard']
  );
});

test('exhausted drafts offer one repeatable, fixed score award without affecting the combo', async () => {
  const game = await loadGame();
  const { previewUpgrade, draftUpgrades, UPGRADE_RULES } = await import('../src/upgrade-model.js');
  game.score = 125;
  game.combo = 20;
  game.mods.scoreScale = 1.08;
  for (const expected of [625, 1125]) {
    game.mode = 'upgrade';
    game.draft = draftUpgrades([], game);
    assert.equal(game.draft.length, 1);
    const [reward] = game.draft;
    assert.equal(UPGRADE_RULES[reward.id][1], 'Bonus');
    const before = JSON.stringify(game);
    assert.deepEqual(previewUpgrade(reward, game).changes, [`Score ${game.score} → ${expected}`]);
    assert.equal(JSON.stringify(game), before);
    game.chooseRelic(0);
    assert.equal(game.score, expected);
    assert.equal(game.combo, 20);
  }
});

test('all 106 drafts advance through victory, stay bounded and match their displayed effects', async () => {
  const game = await loadGame();
  const { CFG } = await import('../src/config.js');
  const { previewUpgrade } = await import('../src/upgrade-model.js');
  const counts = {};
  // Skip combat. Retain every real upgrade transition, including the final score save.
  for (let level = CFG.minLevel; level <= CFG.maxLevel; level++) {
    assert.equal(game.level, level);
    game.createDraft();
    assert.ok(game.draft.length >= 1 && game.draft.length <= 3);
    assert.equal(new Set(game.draft.map((r) => r.id)).size, game.draft.length);
    const [reward] = game.draft;
    counts[reward.id] = (counts[reward.id] ?? 0) + 1;
    const preview = previewUpgrade(reward, game);
    assert.ok(preview.changes.length, reward.id);
    game.chooseRelic(0);
    assert.deepEqual(game.mods, preview.mods);
    assert.equal(game.player.maxHp, preview.player.maxHp);
    assert.equal(game.player.hp, preview.player.hp);
    assert.equal(game.score, preview.score);
    assert.ok(game.mods.blockKick <= 0.25 && game.mods.trailPower <= 3.12);
  }
  assert.equal(game.mode, 'victory');
  assert.equal(game.relics.length, 106);
  assert.equal(counts.meteor, 5);
  assert.equal(counts.comet, 8);
  assert.equal(counts.heart, 7);
  assert.equal(counts.phaseguard, 6);
  assert.equal(counts.bonus, 62);
  assert.equal(game.score, counts.bonus * 500);
  assert.equal(game.best, game.score);
});

test('stale upgrade action cannot apply after a choice, restart or practice transition', async () => {
  const g = await loadGame();
  g.createDraft();
  const level = g.level;
  g.chooseRelic(0);
  g.chooseRelic(1);
  assert.equal(g.level, level + 1);
  assert.equal(g.relics.length, 1);
  assert.equal(g.freeServe, true);
  g.createDraft();
  g.newRun();
  g.chooseRelic(0);
  assert.equal(g.relics.length, 0);
  assert.equal(g.level, -5);
  const { installPractice } = await import('../src/practice-controls.js');
  const practice = installPractice(g);
  g.createDraft();
  practice.start();
  g.chooseRelic(0);
  assert.equal(g.relics.length, 0);
  assert.equal(practice.active, true);
});
