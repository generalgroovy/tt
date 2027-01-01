# Campaign pacing checks

Run from the game root with Node.js 22 or newer.

```sh
node tests/balance.cjs 3
node tests/balance.cjs --opening 3
node tests/balance.cjs --campaign 1
node --test tests/balance.test.cjs
```

Append `--json` to a diagnostic to compare revisions. The number sets the trials per scenario, from 1 to 32. The default uses three seeds, `balance-1` through `balance-3`. Long campaigns default to one seed. All modes run [Game](../src/game.js) at [120 steps per simulated second](../src/timing.js), including real serves, block collisions, the rival and both boss phases. There is no drawing or audio playback.

## What the controller can do

The [test driver](../tests/balance.cjs) serves immediately and steers with Up and Down every 100 ms. It follows the nearest incoming ball, estimates up to half a second of wall bounces and leaves the paddle still within 22 pixels of its target. It returns to center when there is no threat. It never uses manual tilt or spin. It prioritizes damage, paddle size, health, miss protection, safer hazards, boss damage and an extra serve ball, then takes the first available card.

**Isolated fights** start at full health with earlier drafts applied. Only the sampled stage is fought. Each trial ends at a clear, loss or 45 seconds. The sample covers training round one, levels 0, 10, 35, 40, 70, 83 and 100. Goals, damage, paddle contacts and block hits are event counts. Shielded misses do not add to damage.

**Continuous opening** starts with a new run. Every rally and upgrade through level 10 is played, with health and shields carried forward. The trial stops at level 11, death or 300 simulated seconds. The recovery column counts healing on a clear and excludes relics and bonus blocks.

**Long campaign** uses the same controller and keeps playing until victory, death or 1,800 simulated seconds. A timeout only means the test ran out of steps.

## Measurements from the tuning pass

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

For a human playtest, record misses after an automatic serve separately from misses after a close block deflection. Check the first boss, linked-ball fights and the final boss in both orientations. Compare actual attempts and abandoned rounds alongside controller timings before adjusting the caps again.
