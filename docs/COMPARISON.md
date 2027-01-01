# Quantum Pong compared with other games

The question for this round was how quickly a player can learn a return, try an interesting fight and understand a loss. The long campaign already rewards precise contact and building a set of upgrades. Short visits, missed returns on narrow courts and learning from a previous run received less support.

This is a comparison of the publishers' documented features with a working review of Quantum Pong. The risks below are design judgments about applying each idea here. We did not run competing games through a common performance test, measure their players or rank their quality.

## Which ideas earned a place

| Reference and documented strength | Weakness or risk in Quantum Pong | Implemented decision and trade-off |
| --- | --- | --- |
| [Windjammers 2 from Dotemu](https://www.dotemu.com/games/windjammers-2/) pairs lessons with configurable training. | Our lesson taught serves. Defending a fast incoming shot still required waiting for a rally. A long menu of settings would slow the first serve. | Keep four guided actions and the gold rings. Add a fixed set of ten return shots that the player advances and retries. The same lanes are useful for self-comparison. Difficulty is adjusted through the existing speed control. |
| [Atari's Breakout Recharged](https://atari.com/products/breakout-recharged) gives players an endless mode and 50 challenge levels. | A five-round introduction followed by 101 numbered levels is a big commitment when someone has a minute. Maintaining dozens of bespoke layouts would also make tuning harder. | Keep the campaign and add one timed fight with a daily layout, custom codes and immediate retries. This creates a short goal, with less authored variety than a library of challenges. |
| [Shatter Remastered Deluxe](https://store.steampowered.com/app/1937230/Shatter_Remastered_Deluxe/) gives players directional influence over shots and separates Boss Rush from Time Attack. | Passive luck can dominate a short attempt if the player cannot see the opening path. Another set of powers would compete with tilt and spin. | Reuse the angled guide, spin, stamina and two boss phases in the same 60-second duel. A clear rewards both time and health. Aim time before the serve is free. Obstacles and close returns still matter. |
| [Dead Cells daily run notes](https://dead-cells.com/patchnotes/3) describe a common daily level, repeat attempts and best scores. | Random fields and different device sizes made comparisons difficult. Public rankings would need trustworthy scoring, a service and abuse controls. | Use a UTC code, fixed logical court per format, isolated gameplay random stream, personal bests and a locally replayable attempt. A link contains a challenge only. Two people can play the same setup without accounts. Local scores remain editable. |
| [Game Accessibility Guidelines](https://gameaccessibilityguidelines.com/basic/) recommend alternatives for controls, contrast and important cues conveyed through more than colour. | A thumb can cover a small paddle. Trails, dense obstacles and bursts can hide a rebound. A single sound toggle gives little control. | Optional relative touch movement, stronger borders and a white ball, shape cues, reduced effects, health announcements, separate sound level and stereo options. The sighted, real-time tracking requirement remains. |

## Why the changes go together

1. **Practice a specific mistake.** A new player can learn the serve at 60%, switch drills while paused, then start the next incoming shot when ready. Each shot costs zero HP. The count resets only when the player starts another set or leaves the drill.
2. **Get a consistent test.** On the same ruleset, code and court, the initial layout and random sequence are repeatable. Actions can change which random values are consumed later. Opening a link asks the player to start. It cannot replace a game in progress.
3. **See what happened.** The most recent attempt can be replayed after reload. Half speed is useful around a miss. Faster playback gets through familiar opening shots. A progress indicator gives context. Playback never awards a new personal best.
4. **Carry that skill into a run.** Incoming speed accounts for available travel distance. The rival commits briefly to a prediction. A completed round can heal damage. A score-only draft now advances automatically. Strong shots and real upgrade decisions stay valuable.

## What the evidence supports

| Question | Test | Result and boundary |
| --- | --- | --- |
| Did the last boss leave more time to react on narrow courts? | [Seeded balance runs](BALANCE.md), three fixed seeds per court and stage | Median portrait approach rose from 42 to 175 ms. Short rebounds still happen. The desktop count under 100 ms went from 3/190 to 4/138. The change did not improve every metric. |
| Is the campaign solved? | Compare isolated fights with consecutive rounds | 71 of 72 isolated fights cleared within 45 simulated seconds. The three longer runs ended in losses at levels 44, 78 and 60. The controller cannot estimate a human completion rate. |
| Do attempts survive a change of controls or orientation? | [Simulation](../tests/duel.test.cjs) and [browser test](../tests/browser-duel.cjs) | Both court formats reproduce the checked results after reload, rotation and a playback speed change. A version guard rejects old formats. Long-term equivalence across browser engines remains unproven. |
| Can a drag accidentally serve? | [Pointer tests](../tests/gesture.test.cjs) and [touch flows](../tests/browser-touch.cjs) | Crossing the drag threshold consumes the tap. Cancellation, secondary contacts and rotation are covered. Browser touch emulation cannot measure grip or physical latency. |
| Can the optional sound controls be checked objectively? | [Audio checks](AUDIO.md) | Offline samples cover silence, left/right balance and amplitude. Listening comfort and intelligibility during a busy rally need a human listener. |

## What to check next

1. Compare direct and relative touch with real thumbs in portrait and landscape. Record accidental serves, missed returns after rotation and whether the score or paddle is obscured.
2. Have first-time and returning players try the first boss, then longer stretches with different upgrade choices. Log the cause of each miss, the chosen speed and time between retries. Revisit close deflections separately from long ball travel.
3. Check boss and shield sounds on a mono phone and headphones. Test contrast, zoom and keyboard focus with players who rely on those options. A passing automated scan cannot demonstrate that the ball can be tracked comfortably.
4. Consider a saved best replay or chapter markers if players repeatedly want to compare two approaches. Storing one bounded attempt today keeps storage predictable. Any future shared rankings need independent result verification.

The [earlier engineering review](REVIEW.md) documents the previous baseline. Its measurements and release notes refer to that snapshot.
