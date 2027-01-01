# Campaign pacing checks

Run from the game root with Node.js 22 or newer.

```sh
node tests/balance.cjs 3
node tests/balance.cjs --opening 3
node tests/balance.cjs --campaign 8
node tests/balance.cjs --campaign 8 --aid
node --test tests/balance.test.cjs
```

Append `--json` to a diagnostic to compare revisions. The number sets the trials per scenario, from 1 to 32. The default uses three seeds, `balance-1` through `balance-3`. Long campaigns default to one seed. All modes run [Game](../src/game.js) at [120 steps per simulated second](../src/timing.js), including real serves, block collisions, the rival and both boss phases. There is no drawing or audio playback.

## What the controller can do

The [test driver](../tests/balance.cjs) serves immediately and steers with Up and Down every 100 ms. It follows the nearest incoming ball, estimates up to half a second of wall bounces and leaves the paddle still within 22 pixels of its target. It returns to center when there is no threat. It never uses manual tilt or spin. It prioritizes damage, paddle size, health, miss protection, safer hazards, boss damage and an extra serve ball, then takes the first available card.

**Isolated fights** start at full health with earlier drafts applied. Only the sampled stage is fought. Each trial ends at a clear, loss or 45 seconds. The sample covers training round one, levels 0, 10, 35, 40, 70, 83 and 100. Goals, damage, paddle contacts and block hits are event counts. Shielded misses do not add to damage.

**Continuous opening** starts with a new run. Every rally and upgrade through level 10 is played, with health and shields carried forward. The trial stops at level 11, death or 300 simulated seconds. The recovery column counts healing on a clear and excludes relics and bonus blocks.

**Long campaign** uses the same controller and keeps playing until victory, death or 1,800 simulated seconds. A timeout only means the test ran out of steps.

Use `--aid` with `--opening` or `--campaign` to restore health to its cap after each successful clear. Standard recovery adds at most 1 HP after a regular round and 2 HP after a boss. Both modes require surviving both boss phases on one health pool.

Read the diagnostic output as follows.

- `fights` counts rounds entered including training. `bosses` is the subset of those rounds with a boss. A second phase adds no new round. After a victory the model advances to level 101.
- `lossStartHp` and `lossMaxHp` describe the start of the fatal fight, after upgrades. `lossDamage` counts HP loss events during it. A healing block can make the count exceed starting HP. These three fields are empty for successful runs and timeouts.
- A long campaign can incur more total damage simply by reaching more levels. Compare matched court and seed pairs, then inspect the final fight separately.

## Paired campaign study

The two eight-trial commands above play `balance-1` through `balance-8` on each of three courts. The 24 matched pairs ran to victory or defeat, with no timeouts. The controller used the same decision rules and starting seeds for both recovery settings. All standard runs matched the original measurements from a separate eight-seed reference run at commit `bf7a8ab`.

| Court | Wins, standard → full recovery | Reached level 100, standard → full recovery | Median rounds cleared, standard → full recovery |
| --- | --- | --- | --- |
| 1366 × 600 | 0/8 → 3/8 | 0/8 → 3/8 | 55 → 90 |
| 844 × 293 | 1/8 → 5/8 | 1/8 → 6/8 | 62 → 106 |
| 390 × 583 | 0/8 → 5/8 | 0/8 → 8/8 | 70.5 → 106 |
| All courts | 1/24 → 13/24 | 1/24 → 17/24 | 65 → 106 |

Rounds cleared include five training rounds. A complete run clears 106 rounds. The median for an even sample averages the middle two counts. For these completed trials, subtract one from `fights` on losses to exclude the fatal round.

**Carry-over damage is a real obstacle for this controller.** In 22 of 23 standard defeats, the final round began below maximum HP. Seven desktop runs ended at levels 44–62. All eight portrait runs ended at levels 59–84. A player struggling with a long campaign can try full recovery without changing ball speed, contact rules or the opponent.

**Boss fights remain difficult.** Standard runs ended in defeat in 8 of 153 boss encounters and 15 of 1,355 other rounds. With full recovery the controller died in 10 of 239 boss encounters and 1 of 2,061 other rounds. Four aided runs ended at level 100. The two samples reach different mixes of levels. These pooled counts alone cannot isolate a change in boss difficulty.

**Matching the seed does not guarantee identical later fights.** Full recovery took the controller farther in 22 pairs, equally far in one and less far in one. On the 844 × 293 court, `balance-8` won the standard campaign and lost the aided one at level 70. Tracing both runs showed different upgrade offers after level 16. At 10/12 HP the controller took `phaseguard`. At 12/12 it took `boots`. The [draft logic](../src/upgrade-model.js) filters rewards by current usefulness, which can change subsequent choices and random draws.

These are repeatable observations of one steering strategy. The sample cannot demonstrate human completion rates, unavoidable misses or the ideal difficulty setting.

## Measurements from the earlier tuning pass

At level 100, a fast ball could reach a portrait player's paddle before the controller's next input. The new rules limit incoming speed using court width, give the opponent a short commitment to its last prediction and lower late boss health. Player serve upgrades no longer accelerate neutral and boss serves.

| Court in game units | Middle approach before → after | Approaches under 100 ms before → after | Clears within 45 s before → after |
| --- | --- | --- | --- |
| 1366 × 600 | 267 → 300 ms | 3/190 → 4/138 | 0/3 → 2/3 |
| 844 × 293 | 108 → 167 ms | 129/294 → 73/260 | 3/3 → 3/3 |
| 390 × 583 | 42 → 175 ms | 209/216 → 32/143 | 3/3 → 3/3 |

Each approach runs from the first observed leftward tick in the player's half until the ball reaches the paddle plane or rebounds off the paddle. A nearby spawn or block deflection can shorten that distance. The middle sample is the upper middle when the count is even. The 100 ms cutoff is one controller decision interval. It does not represent a human reaction-time target.

The comparison used the same three seeds before and after the pacing edits, after adding the seeded random stream. Changing the rules also changes subsequent collisions and random draws. These numbers measure the combined changes. The smaller desktop sample still contained several quick rebounds.

Across the 72 isolated fights the controller cleared 71, with one desktop final boss still active at the cutoff. All nine continuous openings reached level 11 in 70–160 simulated seconds, with a minimum of four HP.

**Accumulated damage matters.** Across three longer runs using `balance-1`, the same controller lost at level 44 on desktop, 78 in landscape and 60 in portrait. Immediate choices and precise tracking favor this controller while its lack of deliberate spin and horizontal movement limits it. These results do not establish human win rates, full-campaign difficulty or comfort on a physical phone.

## Human playtest protocol

1. Note the device, orientation, control method, movement sensitivity, game speed and recovery setting. Keep the setup steady within each pair of attempts. Alternate which recovery setting comes first across players.
2. Warm up with ten return shots. Record the number returned, accidental serves and any times a thumb obscures the paddle.
3. During campaign play record HP and shields at the start of each boss. Separate misses after automatic serves from misses after close deflections and damage from hazards. Record the phase of a boss loss.
4. Compare retries, voluntarily abandoned runs and the reasons players give for stopping. Ask what they could see and hear immediately before a miss. Test both orientations and include first-time players.
5. Distinguish repeated attempts by one person from results across different players. Campaign layouts vary in ordinary play, so record upgrade choices and avoid attributing one lucky run to a single setting.
