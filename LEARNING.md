# Rebuild Quantum Pong

The core design problem is making a fast rally predictable while the player switches between pointing, dragging, held keys, native controls and several balls in flight. Start with one serve. Everything else builds on the same rules.

## Follow one shot

1. In Practice, press a finger on the court while the ball is held. [input.js](src/input.js) records a pointer ID, start position and intended action. No ball moves yet.
2. Drag 12 CSS pixels. The contact becomes an aim gesture for the rest of that press. The pointer target is mapped from the canvas rectangle to game coordinates and clamped to the left third. A second finger cannot take ownership.
3. [main.js](src/main.js) advances a single clock. [Game.updatePlayer](src/game.js) moves the paddle, computes its velocity and updates tilt and spin. The renderer draws a short prediction made by [serveGuide](src/skill-depth.js) on a disposable ball.
4. Release. A drag remains a drag. A fresh tap can call `launchFreeServe()`. It consumes the held serve and uses the same `serveBall()` calculation as the guide. A paused tap takes the resume branch and finishes there.
5. On each simulation step the ball advances in substeps. A block contact selects the earliest time along the swept segment. The game reflects velocity, applies damage, awards points and may schedule a replacement. DOM controls observe the new state. They never calculate a bounce.

To debug, set breakpoints in `activate`, `launchFreeServe` and `firstBlockContact`. Inspect the pointer intent, `freeServe`, ball velocity and `hit.t`. Pause before a tap and verify that the launch breakpoint is skipped. Release a drag after it returns to the starting position and verify the same result.

## Source map and reading order

| Order | Files | Responsibility |
| --- | --- | --- |
| 1 | [index.html](index.html), [main.js](src/main.js), [timing.js](src/timing.js) | One module entry, object construction, mode changes, resizing and frame scheduling |
| 2 | [game.js](src/game.js), [config.js](src/config.js), [utils.js](src/utils.js) | Run state, levels, rules, AI, interactions, effects, constants and small math helpers |
| 3 | [input.js](src/input.js), [practice-controls.js](src/practice-controls.js) | Input ownership, focus, cancellation, practice stages, tilt and latched spin |
| 4 | [court.js](src/court.js), [skill-depth.js](src/skill-depth.js), [collision.js](src/collision.js) | Available space, obstacle density, path preview and contact geometry |
| 5 | [render.js](src/render.js), [interface.js](src/interface.js), [styles.css](src/styles.css), [audio.js](src/audio.js) | Canvas drawing, scoreboard, dialog, responsive layout and Web Audio impacts |
| 6 | [upgrade-model.js](src/upgrade-model.js), [upgrade-controls.js](src/upgrade-controls.js) | Legal rewards, previews, caps and native keyboard-accessible choices |
| 7 | [storage.js](src/storage.js), [checkpoint.js](src/checkpoint.js) | Fallible storage access, validating data and replaying reward IDs |
| 8 | [random.js](src/random.js), [duel.js](src/duel.js), [duel-controls.js](src/duel-controls.js) | Game random stream, fixed court, time limit, recording, validation, links and personal records |
| 9 | [challenges.js](src/challenges.js), [replay-controls.js](src/replay-controls.js), [replay-library.js](src/replay-library.js) | Mode-specific rules, replay navigation and bounded history |
| 10 | [campaign.js](src/campaign.js) | Read-only observations of fights, per-round statistics and an optional report |
| 11 | [tests](tests), [CI](.github/workflows/browser-quality.yml), [assets](assets), [docs](docs) | Test doubles, browser flows, deployment inputs and historical reviews |

`app.js` and `bootstrap.js` are older entry URLs that import the same main module. The previous overhaul, polish and hotfix URLs are retained for existing imports. Rules are defined on the Game class. The old installation order no longer chooses which function wins.

### Why the menu waits for startup

A browser can paint the title before the last module arrives. The HTML disables the six visible menu and utility buttons and shows **Loading…**. The head starts fetching the module graph early and preloads two modules on the path to collision detection. After installing listeners and synchronizing the menu, [main.js](src/main.js) enables those six controls. This avoids treating a tap during startup as a lost start command. The first [smoke check](tests/browser-smoke.cjs) holds back the collision module, inspects the disabled menu, releases the request and taps Start and Serve once each. It exercises the real code even on a fast local server.

## State and execution

```text
title ── Daily challenges ──► playing ──► duel-result ──► retry, replay or title
title ── Start, Practice or Continue ──► playing
                                          ├─ Pause ⇄ Resume
                                          ├─ player health depleted ──► gameover
                                          └─ rival defeated ──► cleared ──► upgrade
                                                                                ├─► playing
                                                                                └─► victory
```

The boss gets a defense phase before the clear. Practice intercepts scoring and misses to prepare another serve. Pausing is a flag so a held ball, a rally and the boss windup can all freeze without copying state.

The mutable Game owns a key Set, a pointer target, paddle records, ball and block arrays, modifiers and a sequence of chosen reward IDs. The Practice instance owns the lesson and latched spin. Browser adapters install callbacks for audio, geometry and persistence. Canvas is useful for many rapidly moving primitives. The DOM handles text, buttons, focus, scrolling and modal behavior.

A frame may contain zero or more simulation steps. The clock caps backlog at six steps and takes fixed 1/120-second slices. A stall therefore drops elapsed time instead of replaying seconds of invisible action. The 60% setting scales elapsed time before stepping. No interpolation is needed for correctness, though displays above 120 Hz may repeat a frame.

```text
accumulator += min(6 × step, min(elapsed, 6 × step) × speed)
while accumulator >= step
    game.update(step)
    accumulator -= step
sync controls and draw the latest state
```

## Algorithms to understand

- **Spin.** A perpendicular acceleration bends velocity. Charge, paddle motion, hit offset and tilt affect the return. The sign of travel is tracked independently of the last hitter. A split can inherit ownership while traveling in a different direction. The guide deliberately omits later rebounds, field noise and future obstacle movement.
- **Collision.** Divide motion into up to nine substeps. For each block, reject a disjoint swept bounding box, then test rectangle faces and circular corners. Choose the smallest contact fraction in [0, 1]. For incoming velocity `v` and unit normal `n`, use `v − 2(v·n)n`. A tiny separation prevents immediate repetition. Paddle tests use a segment in paddle-local coordinates against an expanded box. Rapid rotation remains an approximation.
- **Collections.** Scoring can replace the entire ball array, so iteration uses a snapshot and verifies membership. New split balls wait for their own update. Portals can link blocks cyclically.
- **Progress.** Preview a reward on copies of modifiers and player state, apply the same caps as the real choice, and omit exhausted options. A lone score grant advances automatically through the same save path as a manual choice. A checkpoint stores level, score, HP, shields, upgrade IDs and an optional full recovery flag. Replaying a validated list rebuilds the modifiers. This avoids serializing the object graph or storing executable behavior.
- **Court geometry.** CSS reserves the scoreboard and control deck. ResizeObserver measures the remaining rectangle. Game units follow CSS pixels where possible, and device density changes only backing resolution. On short courts the paddle is limited to 55% of playable height. Shrinking a court can temporarily leave excess obstacles until they break.

## Reproduce a duel

Read [random.js](src/random.js), [duel.js](src/duel.js) and [duel-controls.js](src/duel-controls.js) alongside [the replay tests](tests/duel.test.cjs). Start with a link ending in `#duel=RING-8&court=wide`.

1. The dialog validates the code and court. Pressing Start creates a Duel and an 864 × 432 game world. [main.js](src/main.js) fits that world inside the canvas area. Rotating the display resizes its presentation. The model coordinates stay the same.
2. `duel-1-wide-RING-8` initializes a small per-game Mulberry32 stream. Blocks, rival decisions and gameplay events read that stream. Particles use separate randomness so hiding them cannot change the next shot. The opponent and field wait while the player aims.
3. Serving samples the starting pose at tick zero. Each subsequent 1/120 s tick runs player movement, records a pose if it changed, then lets the rival and balls act. A pose is `[tick, x, y, angle, spin, stamina, wait, lock]`. It captures the result of all input methods in game coordinates. A velocity is reconstructed as `(x − oldX) / STEP`, so moving 3 units in a tick gives 360 units per second.
4. Playback restores the same layout, launches from pose zero and replaces only the player movement step. Unchanged poses carry forward. Increasing playback speed changes the number of fixed steps per real second. Nothing changes the length of a physics step.
5. The first terminal outcome closes the fight. At most 7,200 steps fit in 60 simulated seconds. The browser validates the record, then compares final tick, outcome and score after playback. A mismatch is reported and cannot overwrite a personal best.

This design trades more local storage than a stream of key presses for independence from pointer sampling, screen sizes and key mappings. Up to 7,201 pose rows fit in a 60-second Duel. Replays are bounded, versioned and local. The comparison detects mismatches in the checked fields, without guaranteeing that every intermediate frame or every browser engine agrees. Change `RULESET` when altering replay semantics and update validation of versioned best keys in the same patch.

## Add a challenge without breaking an old recording

Read [challenges.js](src/challenges.js) with [challenges.test.cjs](tests/challenges.test.cjs). `FORMATS` holds the label and duration. `limitFor` converts seconds to fixed ticks. A new code uses the mode, ruleset, court and code as the seed. The original Duel keeps its old seed, URL and score key. An absent mode defaults to `duel`. An unrecognised value makes the link invalid.

- **Boss rush** uses the boss rules, then intercepts a clear. `nextBoss` moves to the next encounter on the same clock, restores 1 HP up to the cap, builds a new field and starts a warning. A normal campaign upgrade or checkpoint must never run here.
- **Precision** has a target and no blocks. `crossRing` finds the height where the moving ball crossed the ring's x coordinate. Interpolate between the old and new positions to catch a shot that traverses the whole gate in a single substep. The inner third earns the centre award. Every crossing ends that shot. A held follow-up ball still uses time, so record each later release as `[tick, spin]` and reapply it after the corresponding step.
- **Survival** uses `queueFeed` to select successive launch and aim positions. It borrows the rival's windup state. A return scores once and consumes the ball. A miss takes one life. Expiration wins only if the player survived that step.

At 120 Hz, Precision and Survival permit 5,400 ticks, Duel 7,200 and Boss rush 10,800. The maximum possible pose count is the mode's tick limit plus one for the starting pose. Validate bounds against the selected mode. A recording accepts at most 512 markers and at most 512 later serves. Markers retain one event per recorded tick. If a point triggers a phase change on the same tick, the later event can replace the point.

### Trace a backward seek

1. Open a recording and choose a Key play from before the current position. [replay-controls.js](src/replay-controls.js) targets 60 ticks before that event, clamped to the first and last playable ticks. The result screen is one step beyond the end of the slider.
2. `seekReplay` pauses. A forward jump continues from the current state. A backward jump recreates the challenge from the same seed and restores the playback rate. It keeps focus on the controls.
3. `advanceSeek` suppresses cues while simulating. It checks a 6 ms budget every 32 ticks and yields to the next animation frame as necessary. This is a soft budget. A single batch can run longer on slower hardware. Once the target is reached the court remains visible and paused.
4. Resume and compare the terminal tick, score and outcome. Check `qp-duel-best` and `qp-last-duel` before and after. Neither should change. [The browser test](tests/browser-arcade.cjs) does this across a reload and verifies removal of recordings separately.

[replay-library.js](src/replay-library.js) keeps the 20 score entries and last recording in local storage. A separate [IndexedDB](https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API/Using_IndexedDB) transaction reads, validates, updates and trims the best recordings to 12. Separating the stores lets you keep the small score history when deleting replays. Simulate a database failure and verify the current tab still has a recording.

## Trace a campaign report

[CampaignLog](src/campaign.js) observes the first serve of each round, elapsed simulation steps, returns, shields, actual damage and recovery. `hurtPlayer` checks immunity and shields before recording HP loss. `clear` captures the result after healing. The report can therefore distinguish a round that lost and recovered 1 HP from a perfect round, even when both end at full health.

The new-run preference is copied into `game.assisted` at the boundary. [checkpoint.js](src/checkpoint.js) restores that choice explicitly. A missing flag means standard recovery. Continue starts a new log with the resumed flag and the existing score. The log stays out of the random stream, upgrade decisions and playback. Compare [the campaign tests](tests/campaign.test.cjs) with [the matched simulations](docs/BALANCE.md) to see why standard runs should remain reproducible while aided runs may get different draft offers.

### Follow a cue without speakers

`installCues` in [interface.js](src/interface.js) sends one event to the audio system and to the optional caption. A point cannot displace an urgent caption during its short lifetime. Muting changes the audio path only. Compare the model test for a silent warning with [the offline audio test](tests/audio-browser.cjs) and [the visual audit](tests/browser-access.cjs). They measure different parts of the experience.

## Tune a return

At level 100 on a 390-unit court, the usual paddle centre is 70 and the midline is 195. The incoming cap is `(195 − 70) / 0.22 ≈ 568` units per second. A ball traveling horizontally from midfield takes about 220 ms to reach that centre. A block next to the paddle, a moving paddle and the ball radius all change actual contact time. The [balance harness](tests/balance.cjs) therefore measures approaches from observed positions. Read [the results](docs/BALANCE.md) before tuning constants.

A return drill uses the real paddle collision handler. `Practice.feed` spawns the next incoming ball. Either a paddle contact or a miss calls `grade`, which records exactly one result and prepares another held serve. That early exit keeps practice out of the damage, score and save paths.

## Run, inspect and change

Use the [README commands](README.md#check-the-game). There is no bundler. Use the browser's Network tab to check that modules load from the same origin. The [game harness](tests/game-harness.cjs) creates the real model with minimal canvas and button stand-ins. It removes obstacles for isolated tests. For full levels instantiate Game directly. In the browser suite, `testGame` exists only in the instrumented page.

To add a relic, define its effect in config, register its unlock and family in the upgrade model, label and cap new stats, then check preview, actual choice and checkpoint restoration together. To change the pace, start with the clock speed choices. Changing physical constants alters trajectories and can invalidate predictions. To add an obstacle, cover its spawn weight, color, cue, collision effect, score and cleanup when nearby bombs remove it.

Campaigns vary by default. Local records are editable. A public competition would need independent verification and clear rules for assist settings. For a substantially larger game, split the model by stable rule boundaries such as ball interactions and level generation. Keep the frame loop and state ownership singular.

## Build it again

| Milestone | Independent acceptance check |
| --- | --- |
| 1. Draw two paddles on a resizable canvas | At 320 and 1366 px, the court lies between the scoreboard and controls |
| 2. Add held input and one free serve | A drag, cancel, second touch or resume cannot release the serve |
| 3. Add a fixed clock, walls and opponent | Simulate one second at 30, 60 and 144 Hz. All produce 120 model steps |
| 4. Add swept collisions and spin | A shot crossing two blocks hits the nearest even after reversing the array |
| 5. Add practice, bosses and drafts | Practice never saves. Pause freezes the boss. A choice advances exactly one round |
| 6. Restore progress and add effects | Reload after a choice and compare score, HP, relics and the held serve. Block storage and repeat play |
| 7. Record and replay a duel | Rotate, disable effects, watch at 0.5× and 1.5×, then check ticks, result and score |
| 8. Separate presentation from gameplay | Render offline with stereo on, then mute and verify zero output without changing the model |
| 9. Add new formats and seek | Run all eight mode and court combinations. Seek backward and forward, resume and compare the final tick, score and result |
| 10. Separate recovery options and record damage | Continue an older save after enabling recovery. It uses standard rules. Compare a shield save, a miss and a healed spike in the report |

**Exercises.** Add a 70% time setting and prove one real second advances 84 fixed steps. Add a sixth practice target position and prove an inbound crossing leaves the count unchanged. Finally, add a reward that restores two HP up to the cap and prove a full-health player cannot be offered it. Keep each experiment in its own branch and use the smallest failing test first.
