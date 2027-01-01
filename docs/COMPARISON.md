# Quantum Pong compared with other games

How quickly can someone learn a return, try a short fight and understand a loss? The campaign already rewards precise contact and choosing upgrades. The first challenge release added a daily duel and recorded the last attempt. This pass tackles four specific gaps. Players needed a choice of short goals, a way to study a single mistake, controls that suit different reach and clearer evidence of where a long run went wrong.

This is a comparison of the publishers' documented features with a working review of Quantum Pong. The risks below are design judgments about applying each idea here. We did not run competing games through a common performance test, measure their players or rank their quality.

## Which ideas earned a place

| Reference and documented strength | Weakness or risk in Quantum Pong | Implemented decision and trade-off |
| --- | --- | --- |
| [Windjammers 2 from Dotemu](https://www.dotemu.com/games/windjammers-2/) pairs lessons with configurable training. | Our lesson taught serves. Defending a fast incoming shot still required waiting for a rally. A long menu of settings would slow the first serve. | Keep four guided actions and the gold rings. Add a fixed set of ten return shots that the player advances and retries. The same lanes are useful for self-comparison. Difficulty is adjusted through the existing speed control. |
| [Atari's Breakout Recharged](https://atari.com/products/breakout-recharged) gives players an endless mode and 50 challenge levels. | A five-round introduction followed by 101 numbered levels is a big commitment when someone has a minute. Maintaining dozens of bespoke layouts would also make tuning harder. | Offer four repeatable goals in the same chooser. Precision isolates aim and Survival isolates returns. Both take 45 simulated seconds. Their seeded variations have less authored variety than a library of bespoke levels. |
| [Shatter Remastered Deluxe](https://store.steampowered.com/app/1937230/Shatter_Remastered_Deluxe/) gives players directional influence over shots and separates Boss Rush from Time Attack. | Passive luck can dominate a short attempt if the player cannot see the opening path. Another set of powers would compete with tilt and spin. | Keep the 60-second duel. Add a three-boss fight with a shared 90-second limit. A small heal between bosses keeps the focus on sustained defence. Time and HP bonuses reward both fast play and careful returns. |
| [Dead Cells daily run notes](https://dead-cells.com/patchnotes/3) describe a common daily level, repeat attempts and best scores. | Random fields and different device sizes made comparisons difficult. Public rankings would need trustworthy scoring, a service and abuse controls. | Use a UTC code, two fixed court shapes, a separate gameplay random stream and a local recording library keyed by mode, court, ruleset and code. A link contains a challenge only. Two people can play the same setup without accounts. Local scores remain editable. |
| [Game Accessibility Guidelines](https://gameaccessibilityguidelines.com/basic/) recommend alternatives for controls, contrast and important cues conveyed through more than colour. | A thumb can cover a small paddle. Trails, dense obstacles and bursts can hide a rebound. A single sound toggle gives little control. | Offer relative movement with three sensitivities and a vertical lock. Add cue previews, optional captions and less competing audio. Contrast, reduced motion and stereo remain independent. The ball still requires visual tracking. |
| [W3C guidance for sliders](https://www.w3.org/WAI/ARIA/apg/patterns/slider/) describes keyboard interaction and flags difficulty some touch assistive technology users may encounter. | A draggable timeline alone can make it awkward to find the instant before a loss. | Pair a native timeline with a Key plays list that jumps half a second before a recorded event. Keep the court visible while paused. Include keyboard tests and leave real assistive technology checks in the playtest plan. |

## Why the changes go together

1. **Practice a specific mistake.** A new player can learn the serve at 60%, switch drills while paused, then start the next incoming shot when ready. Each shot costs zero HP. The count resets only when the player starts another set or leaves the drill.
2. **Get a consistent test.** On the same ruleset, mode, code and court, the initial layout and random sequence are repeatable. Actions can change which random values are consumed later. Opening a link asks the player to start. It cannot replace a game in progress.
3. **See what happened.** Open Last replay and jump to a lost point. At half speed, check the rebound and paddle position. Use Best replays to compare with a stronger attempt on the same court. Playback leaves the records untouched.
4. **Carry that skill into a run.** Incoming speed accounts for available travel distance. The rival commits briefly to a prediction. Full recovery is available for a new campaign with a separate best. Run review distinguishes misses, spike damage and shield saves. The optional JSON download supports supervised playtests without uploading player data.

## What the evidence supports

| Question | Test | Result and boundary |
| --- | --- | --- |
| Did the last boss leave more time to react on narrow courts? | [Seeded balance runs](BALANCE.md), three fixed seeds per court and stage | Median portrait approach rose from 42 to 175 ms. Short rebounds still happen. The desktop count under 100 ms went from 3/190 to 4/138. The change did not improve every metric. |
| Does healing help? | [24 paired controller runs](BALANCE.md) with and without full recovery | The controller won 1 standard and 13 aided runs. It got farther in 22 pairs and lost earlier in one. Healing can affect which upgrades are offered. The controller cannot estimate human completion rates. |
| Do attempts survive a change of controls or orientation? | [Simulation](../tests/duel.test.cjs) and [browser test](../tests/browser-duel.cjs) | Both courts reproduce the checked results after reload, rotation and a playback speed change. [Seek tests](../tests/challenges.test.cjs) cover all four modes. Original version 1 Duel recordings still work without event markers. Long-term equivalence across browser engines remains unproven. |
| Can a drag accidentally serve? | [Pointer tests](../tests/gesture.test.cjs) and [touch flows](../tests/browser-touch.cjs) | Crossing the drag threshold consumes the tap. Cancellation, secondary contacts and rotation are covered. Browser touch emulation cannot measure grip or physical latency. |
| Can the optional sound controls be checked objectively? | [Audio checks](AUDIO.md) | Offline samples cover silence, left/right balance and amplitude. Listening comfort and intelligibility during a busy rally need a human listener. |

### Review of text and controls

[Automated checks](../tests/browser-access.cjs) cover the menu, challenges, settings, held serve, pause and report at 1366 × 768 and 320 × 640. The twelve scans reported zero violations. They flagged colour contrast for human review, including the scoreboard and buttons. For the declared CSS colours, the pink rival label against the court header has a contrast ratio of about 7.5 to 1. The dark primary button text against the darker end of its cyan gradient is about 11.7 to 1. These samples cover specific colours. Dynamic backgrounds, font rendering and the moving ball need separate inspection. The narrower report puts its download control within reach and the tilt buttons use directional vector icons with explicit accessible names.

## What to check next

1. Compare direct and relative touch with real thumbs in portrait and landscape. Record accidental serves, missed returns after rotation and whether the score or paddle is obscured.
2. Have first-time and returning players try the first boss, then longer stretches with different upgrade choices. Log the cause of each miss, the chosen speed and time between retries. Revisit close deflections separately from long ball travel.
3. Check boss and shield sounds on a mono phone and headphones. Test contrast, zoom and keyboard focus with players who rely on those options. A passing automated scan cannot demonstrate that the ball can be tracked comfortably.
4. Compare finding the same missed return with the timeline and the Key plays list on a phone. Record time to find the shot, accidental resumes and whether the half-second lead gives enough context.
5. Measure first-try completion, near misses and voluntary retries for each of the four challenge modes on both court shapes. Use those observations to tune target size and the interval between incoming balls.

The [earlier engineering review](REVIEW.md) documents the previous baseline. Its measurements and release notes refer to that snapshot.
