# Quantum Pong

[Play now](https://generalgroovy.web.app/play/quantum-pong/) · [Try Precision](https://generalgroovy.web.app/play/quantum-pong/#duel=RING-8&court=tall&mode=precision) · [Compare challenges](#daily-challenges-and-share-links) · [Portfolio](https://generalgroovy.web.app/apps/quantum-pong/) · [Rebuild the game](LEARNING.md)

Defend the left side, bend shots around blocks and score past the rival. Your paddle can move forward, tilt and load spin. Choose a campaign with upgrades, four timed challenges or a practice court that lets you repeat one skill. This is a single-player browser game. Its quantum effects are fictional arcade rules.

![Quantum Pong title art](assets/orbit.png)

## First minute

Wait for **Loading…** to change to **Start game**. The menu becomes interactive as soon as the game is ready, including inside the portfolio preview. A challenge link opens its own setup dialog. If loading stalls, check your connection, allow JavaScript and reload. For a downloaded copy, [serve the folder over HTTP](#play-locally).

1. Choose **Practice**. Move the cyan paddle, tilt it, load spin and serve. The prompt advances when the game sees each action. After the four steps, aim through the gold rings.
2. Select **Pause → Return drill**. Press **Start** or Space for the first shot. Move the paddle into the incoming ball. Press **Next** for each new attempt. The first three shots are straight, then the angles change. After ten, **Retry** starts a fresh set. Pause again to return to **Aim practice**.
3. Choose **Daily challenges → Precision** to test your aim or **Survival** to test your returns. Pick **Duel** for a single boss or **Boss rush** for three. Choose **Start game** for a full campaign. Practice and challenges leave your campaign checkpoint intact.

If the ball feels too fast, open **How to play and settings** with the question mark and start at 60% speed. On a phone, turn on **Move by dragging anywhere on touchscreens** to keep your finger away from the paddle.

## Controls

| Goal | Keyboard | Mouse or touch |
| --- | --- | --- |
| Move in the left third | Arrow keys | Move the mouse or drag within the court |
| Serve or start the next drill shot | Space with the court focused | Tap, click or use the serve control |
| Tilt and load spin | Hold A/D or Q/E. Hold Shift to rotate faster | ↶ and ↷ tilt by 15° per tap. Backspin and Topspin keep charging until No spin |
| Fine-tune the angle | W/S adjusts, L locks or unlocks, X restores automatic tilt | Use the angle controls and Auto |
| Pause or resume | P or Esc | Pause or Resume. A tap on a paused court only resumes |
| Choose an upgrade | 1–3, or Tab then Enter or Space | Select the card |
| Start again | R with the court focused starts a new campaign or retries the active challenge | Pause and leave for the menu, or use Try again after a challenge |
| Watch an attempt | Tab to the timeline, then arrows, Home or End | Drag to seek, choose Key plays or change playback speed |

### Set up touch movement

Direct movement follows your finger and is the default. If your thumb covers the paddle, open **How to play and settings** and enable **Move by dragging anywhere on touchscreens**. Start in open space on the right, swipe to aim, then lift and start a fresh swipe to reach farther.

| Relative touch option | When to use it |
| --- | --- |
| 1× | Make small corrections. A 20 px vertical swipe moves the target 20 units when the court is shown at its logical size. |
| 1.5× (default) | Cover more ground with the same swipe, 30 units in that example. |
| 2× | Reach both ends with shorter swipes, 40 units in that example. |
| Move vertically only | Keep the current horizontal position for returns. This affects relative finger movement only. Mouse, pen and keyboard retain both axes. |

**Tap and drag have separate meanings.** A tap acts on release. Once movement exceeds 8 CSS pixels, returning the finger to its starting point cannot turn that drag into a serve. A second contact cannot take over. Changing the court rectangle or the movement options cancels the gesture. Try ten shots in the return drill at two sensitivities and compare accuracy and accidental serves. [The touch guide](docs/TOUCH.md) explains the coordinate math and phone test.

Opening help or leaving the tab pauses active play. Close help and resume deliberately. Turning the device during an active campaign rally or a live challenge also pauses play. Fullscreen appears when the browser supports it.

## Campaign

You start with five health points. Five training rounds lead into levels 0 through 100. **Skip five training rounds** applies to future starts. Bosses appear at 0 and every tenth level through 100. Each boss switches from your opening attack to a second phase with its own serve. Watch for the warning and move into position before it releases the ball.

- **Aim.** A held ball follows your paddle. The dotted path previews the opening segment until a wall or block. Spin curves the shot. Later wall bounces, moving blocks and splits can change its destination.
- **Return.** Position and tilt the paddle before impact. Where the ball lands on its face and how quickly you move both affect the rebound. Rest between hard returns to recover stamina.
- **Survive.** A miss can cost HP. A shield can absorb it. When the last ball leaves during an ordinary rally, play restarts automatically. Clearing a regular round restores up to 1 HP. Clearing a boss restores up to 2 HP. Recovery stops at maximum health.
- **Read the field.** Blocks can split balls, link their motion, redirect a shot through a portal or repair themselves. Breaking a boss core stuns the boss and grants a shield. Different symbols distinguish hazards. The help panel explains special effects.
- **Build.** Upgrade cards preview their effects on the current build. Choose more control, power or protection. Capped upgrades drop out of the selection. If only a 500-point Research Grant remains, it is applied automatically and the next checkpoint is saved.

### Scoring and pacing

Block contacts, damage to the opponent and clearing levels award points. Scoring events build a combo. Its multiplier starts at 1 and adds 0.055 per prior combo event up to 2.8. The game multiplies the event value by this multiplier and the build's score scale, then rounds. The starting combo window is 2.1 seconds. Losing the combo removes the extra multiplier.

Incoming ball speed is limited using the distance from midfield to the usual paddle position. This gives narrow screens more time for long returns. Close deflections can still arrive quickly. Serve-speed upgrades affect your serve. The rival periodically updates its prediction, so moving or curving a shot after that read can change the outcome. The [balance report](docs/BALANCE.md) explains the formula's effect, sample sizes and remaining difficulty.

### Choose recovery for a new campaign

Standard recovery rewards surviving several rounds with health to spare. If small losses accumulate faster than you can heal, turn on **Full recovery after each campaign round** in settings before starting. Clearing the round restores your current maximum HP. You still have to survive the whole round, including both phases of a boss. The option leaves speed, controls and boss attacks unchanged. Health can influence which upgrades are offered.

The choice stays with that run. **Continue** restores the saved rule, even if you changed the preference later. A checkpoint marked **Aid** uses full recovery. Earlier saves use standard recovery. The title shows the best for the selected setting. Each setting has its own record, and both share a single checkpoint slot.

### Find out where a run became difficult

After your first campaign serve, choose **Pause → Run review**. The report shows points, rounds cleared, time in play, returns, shield saves and HP restored on clears. Scroll the table for earlier rounds. It opens at the latest round and highlights the one where you lost the most HP.

- **HP** shows start and finish, including recovery. **Hits** counts paddle returns. **Miss** and **Spike** show HP actually lost to those causes. A shield save or temporary immunity can prevent damage. Healing can hide a loss if you only compare the two HP values.
- **Time** measures simulated play, excluding pauses and initial aiming before a round. A run resumed from a checkpoint starts a fresh set of rows. The score still includes points earned before Continue.
- **How to play → View last run** reopens the most recent report after you leave through the game menu, restart, win or lose. Closing the tab mid-run can discard the current report.
- **Download run data** saves `quantum-pong-run.json`. Optionally select Too fast, Comfortable or Too slow. The rating is added only to that download. The file includes the result, recovery setting, whether you continued, total score and round records in play order. Each records level, HP, returns, damage, shields, clear, recovery, seconds, speed and court. Training levels use −5 to −1. A speed of `0` or court of `mixed` means that setting changed during the round. No report is sent anywhere.

To compare runs, try the same controls and speed with each recovery setting. Look at damage entering a boss and the proportion of losses caused by spikes. Use [the playtest protocol](docs/BALANCE.md#human-playtest-protocol) to separate individual results from general balance claims.

## Daily challenges and share links

Choose **Daily challenges**, pick a mode and select **Tall** (360 × 520 game units) or **Wide** (864 × 432). Choose the court that fills your screen for solo play. Use the same court as your opponent when comparing scores. Each link in the table opens an example with code `RING-8`.

| Mode | Clock | How to win | Scoring and tactics |
| --- | --- | --- | --- |
| [Duel](https://generalgroovy.web.app/play/quantum-pong/#duel=RING-8&court=wide) | 60 s | Beat one boss with 7 HP in the first phase and 3 HP in the second. You have 5 HP. | Aim before starting. Watch for the rival's serve when the phase changes. Save time and health for the bonus. |
| [Boss rush](https://generalgroovy.web.app/play/quantum-pong/#duel=RING-8&court=wide&mode=rush) | 90 s | Defeat three two-phase bosses on one clock. The phases have 3 + 2, 5 + 2 and 7 + 3 HP. | Start with 5 HP and recover up to 1 after each of the first two bosses. Get back into position immediately. The next boss serves first. |
| [Precision](https://generalgroovy.web.app/play/quantum-pong/#duel=RING-8&court=tall&mode=precision) | 45 s | Serve through eight rings. They alternate between high and low positions and shrink as you progress. | Aim for the inner third for 400 base points. A normal hit is worth 250. A miss resets the combo and costs time. Serve again after every shot. There are no blocks or health penalties. |
| [Survival](https://generalgroovy.web.app/play/quantum-pong/#duel=RING-8&court=tall&mode=survival) | 45 s | Stay alive with three lives. The right paddle feeds a sequence of increasingly fast shots. | Watch the pink windup. The delay falls from 0.72 s toward 0.28 s. Each return earns 120 base points. Get back toward the middle before the next feed. |

**The first serve starts the clock.** In Survival the start action queues the rival's first shot. Pauses freeze the clock. Later Precision aiming and waits between Survival shots consume time. A lower speed gives more real time to react. Rotation keeps the chosen court and pauses an active challenge. The campaign build and recovery option have no effect here.

**Bonuses apply on a win.** Duel and Boss rush award 50 points per displayed second left plus 100 per remaining HP. For instance, 12 seconds and 3 HP add 900 points. Precision uses the time bonus alone. Survival awards 1,000 plus 100 per remaining life. Regular points count even on a loss or timeout. The results show the most relevant numbers for that mode, such as centres and shots in Precision. Use **Try again** for the same setup.

### Play the same challenge as a friend

- The default code is today's UTC date in `YYYYMMDD` order. **Today** restores that code and the court for the current orientation, keeping the selected mode. A custom code accepts 1–16 ASCII letters, digits or hyphens, beginning with a letter or digit. Letters become uppercase.
- **Copy link** shares the code, court and mode. If clipboard access fails, select and copy the displayed link. A URL like `#duel=RING-8&court=wide&mode=rush` opens the setup dialog. Original links without `mode` still select Duel. A link contains no saved game, score or recording.
- The same ruleset, code, court and mode give the same starting conditions. Different shots can change which random values are used later. Agree on a speed first. Speed is independent of the record key. Scores are editable local records and there is no public leaderboard.

## Watch and analyse a replay

1. Choose **Watch replay** at the result. Later, open **Daily challenges → Last replay** for the most recent completed attempt, including a loss. Leaving early preserves the previous recording.
2. Expand **Best replays** to watch a personal best by mode, code, court and points. Matching or beating your saved score updates that recording. A worse attempt stays available as Last replay until you finish another attempt.
3. Drag the timeline and release, or focus it and use the arrow keys, Home or End. The court pauses at the selected point. End stops just before the result. Select **Key plays** to jump half a second before a return, point, shield, lost HP, boss serve, boss clear, ring hit or missed ring. Near the start, playback stops at tick zero. Older recordings without markers still support the timeline.
4. Choose **0.5×**, **1×** or **1.5×** and resume. To study a miss, compare where you were standing before the incoming shot with the point of contact. Try the movement in the return drill, then retry the code.

Playback and seeking cannot change your best, last recording or campaign. Replays store changed paddle poses and the original seed. Precision also records later serve times and spin. The simulation rebuilds the ball, obstacles and opponent. Seeking backward rebuilds from the start in short, silent batches. A longer jump may take a moment on slower devices. The game checks each record's version, size, court, time bounds and numeric ranges. It ignores unreadable data and warns if playback ends on a different tick, score or outcome. A future ruleset change may retire older recordings.

**Remove saved replays** inside Best replays asks for confirmation, then removes the last recording and the best recordings together. Scores and campaign saves remain. A warning tells you if the browser cannot confirm removal.

## Accessibility and sound

Open **How to play and settings** with the question mark. The game pauses while you make changes.

- **Speed and movement** — Choose 60%, 80% or 100% speed. Reduced motion follows the system preference until you choose a setting. It suppresses flashes, trails, floating labels and particles while gameplay continues. High contrast gives the ball a white fill, strengthens obstacle outlines and removes distracting glows.
- **Captions** — Turn on **Show captions for important sounds** to see a short message for a boss serve, shield use, lost health, miss, target hit or point. It lasts 0.9 seconds of game time, even while muted. A routine point cannot immediately replace an urgent warning. Health, shields and practice counts also have text announcements. Play still requires visually tracking a moving ball.
- **Sound** — The speaker button mutes effects and restores the last positive level. The slider moves in 5% steps. **Position sounds across the court** enables stereo where supported. **Focus on important sounds** silences block hits during play and halves paddle contact amplitude while preserving warnings and feedback.
- **Listen before playing** — Choose a preview and press **Preview sound**. Start with Serve and return, then compare Boss warning, Shield, Health lost, Target, Point and Block hit. If audio is unavailable or muted, the panel explains why. See [the audio guide](docs/AUDIO.md) for channel tests and a listening checklist.

## Saves and privacy

All progress stays in this browser profile on this origin. There are no accounts, analytics, external asset requests or cloud saves. Clearing site data removes these records. Private browsing, blocked storage or quota limits can prevent changes surviving a reload. Gameplay remains available.

| Stored data | Retention and recovery |
| --- | --- |
| Campaign checkpoint (`qp-round-v1`) | One next-round save after an upgrade. **Continue** restores level, score, HP, shields, recovery rule and upgrade history. The court is generated again with fresh stamina and a held serve. Mid-rally positions, combos and pending choices are temporary. |
| Campaign records (`thats-a-paddlin-best`, `qp-aided-best`) | Standard and full recovery bests are separate. Starting another run leaves the previous checkpoint until a new upgrade replaces it. Finishing the run that owns the save clears it. |
| Run review (`qp-run-review`) | One report from your most recent campaign segment. Downloads remain wherever you saved them. |
| Challenge bests (`qp-duel-best`) | Up to 20 recent combinations of ruleset, code, court and mode. Original Duel keys stay valid. |
| Last replay (`qp-last-duel`) | One completed attempt. Finishing a new challenge replaces it. |
| Best replays (IndexedDB `qp-recordings`, store `best`) | Up to 12 recent personal-best recordings across modes. Older recordings can expire while their scores remain. If the database is unavailable the library can work for this tab only. |
| Preferences | Training skip, speed, motion, contrast, captions (`qp-captions`), recovery for new runs (`qp-recovery`), [touch options](docs/TOUCH.md) and [sound levels and cues](docs/AUDIO.md) are stored separately. |

Opening the hosted game and running a local copy use different storage. A share link recreates the challenge on another device. It cannot transfer progress. If a browser blocks saved data, check whether you are in private browsing and look for the storage message on the result.

## Play locally

Use Node.js 22 or newer. From this checkout run `node tests/serve.cjs` and open [127.0.0.1:8080](http://127.0.0.1:8080/). Use `node tests/serve.cjs 8090` for a different port. The game needs HTTP for ES modules. No installation or build is needed for play. A Python alternative is `python -m http.server 8080 --bind 127.0.0.1`.

This is the [browser edition on codex/quantum-pong-refinement](https://github.com/generalgroovy/tt/tree/codex/quantum-pong-refinement). The default branch hosts a separate project, Relay Rift. To fetch this game into a new directory, run the following command.

```sh
git clone --branch codex/quantum-pong-refinement --single-branch https://github.com/generalgroovy/tt.git QuantumPong
```

## Understand and change the game

The [rebuild guide](LEARNING.md) follows one shot and one replay through the code, explains the fixed-step simulation and gives exercises with acceptance checks.

| Start here | What to trace |
| --- | --- |
| [Entry](src/main.js) and [clock](src/timing.js) | One animation loop, responsive court sizing, 120 simulation steps per second and bounded catch-up |
| [Game rules](src/game.js), [court](src/court.js), [geometry](src/skill-depth.js) | Serve, spin, swept contacts, rival decisions, blocks, health and boss transitions |
| [Input](src/input.js), [practice](src/practice-controls.js), [interface](src/interface.js) | Gesture ownership, pause, drills, settings and announcements |
| [Random stream](src/random.js), [duel model](src/duel.js), [challenge rules](src/challenges.js) | Seeded worlds, time limits, scoring, feeds, targets and pose sampling |
| [Challenge interface](src/duel-controls.js), [replay controls](src/replay-controls.js), [replay library](src/replay-library.js) | Codes and URLs, validation, seeking, storage and personal records |
| [Campaign](src/campaign.js) and [storage](src/storage.js) | Round statistics, saved reports, downloads and storage fallback |
| [Upgrade model](src/upgrade-model.js) and [checkpoint](src/checkpoint.js) | Legal rewards, caps and rebuilding a run by replaying upgrade IDs |
| [Renderer](src/render.js), [styles](src/styles.css), [audio](src/audio.js) | Canvas effects, layout and gesture-activated Web Audio |

## Check the game

Run the commands from the project root. On Windows, `npm.cmd` and `npx.cmd` work when PowerShell blocks the script wrappers.

```sh
node --test tests/*.test.cjs
node tests/benchmark.cjs
node tests/balance.cjs 3
node tests/balance.cjs --opening 3
node tests/balance.cjs --campaign 8 --json
node tests/balance.cjs --campaign 8 --aid --json
npm install --no-save --package-lock=false @playwright/test@1.58.2 axe-core@4.14.1
npx playwright install chromium
node tests/browser-quality.cjs
node tests/browser-smoke.cjs
node tests/browser-touch.cjs
node tests/browser-duel.cjs
node tests/browser-arcade.cjs
node tests/browser-access.cjs
node tests/audio-browser.cjs
```

The browser scripts write evidence under ignored `test-results/`. By default they serve the local files on a temporary loopback port. To test a deployed build set `ORIGIN` to the game URL ending in a slash. In PowerShell use `$env:ORIGIN = 'https://generalgroovy.web.app/play/quantum-pong/'`. Remove the variable before returning to local work. [Continuous integration](.github/workflows/browser-quality.yml) runs the unit suite and all seven browser scripts on this branch.

| Check | What a passing result establishes |
| --- | --- |
| [Smoke](tests/browser-smoke.cjs) | A delayed module keeps the menu disabled until the first tap can start a game. The unmodified page accepts settings, keyboard practice and a boss rally. |
| [Quality](tests/browser-quality.cjs) and [touch](tests/browser-touch.cjs) | Controls, practice, pause, upgrades, focus, saves, touch scaling and rotation work at the tested sizes. |
| [Duel](tests/browser-duel.cjs) and [arcade](tests/browser-arcade.cjs) | Check challenge outcomes, reload, replay seeking, recording deletion, run review and JSON export. These tests use page instrumentation to advance steps or arrange specific states. |
| [Accessibility](tests/browser-access.cjs) | axe-core checks six screens at two sizes. Review the screenshots and `manualReview` entries separately, including text contrast over gradients. |
| [Audio](tests/audio-browser.cjs) | An offline audio buffer checks output levels, stereo direction, mute and fallback. Physical speakers and listener comfort require separate checks. |

The benchmark compares collision candidate filtering on the current machine. It cannot predict frame rate on a phone. The balance commands run a scripted controller on real game logic. The campaign commands take longer and print JSON for comparing runs. See [the balance study](docs/BALANCE.md) for seeds, inputs, timings and limits.

## Design decisions and evidence

[The comparison](docs/COMPARISON.md) connects published features of other arcade games to choices in Quantum Pong. [The earlier review](docs/REVIEW.md) describes the historical baseline. The table below compares this iteration with `bf7a8ab`.

| Area | Previous version | What changed and how it was checked |
| --- | --- | --- |
| Short play | One timed duel | Four modes across two court shapes. The replay tests cover all eight combinations. |
| Learning from a loss | One linear recording | Last attempt plus up to 12 best recordings, timeline and event jumps. All 16 sampled recordings from the previous release reproduced their final score, outcome and tick. |
| Touch | One relative sensitivity | Three gains, optional vertical movement and resize cancellation. In emulated touch at 1:1 scale, a 20 px swipe moved the target 20, 30 and 40 units. Real grip and latency remain unmeasured. |
| Campaign | Standard recovery only | Across 24 paired simulations the controller won 1 standard run and 13 full-recovery runs. Median rounds cleared rose from 65 to 106. Standard runs matched the earlier build. This measures a controller. Player difficulty needs hands-on trials. |
| Clarity | Stereo and volume | Individual cue previews, reduced competing sounds and captions. Twelve automated screen scans returned zero violations. The scans leave human review of contrast, tracking, keyboard comfort and listening. |
| First tap on a slow connection | Six buttons could appear ready before the game loaded | The browser test holds back a dependency, checks that all six are disabled, releases it and starts and serves with the first two taps. |
| Regression coverage | 73 unit tests and five browser scripts | 99 unit tests and seven browser scripts, including storage failures, legacy records and the new game flows. |

## Delivery

The public game consists of `index.html`, `src/` and `assets/`. The original generated illustration, wordmark and icons ship locally. Hosting is a separate portfolio release. Stage only those runtime files under `play/quantum-pong/` from a verified commit. Preserve the vendor snapshot and unrelated live files. Confirm the full hosting manifest, verify served bytes and play the public build before synchronizing the reviewed portfolio overlay. Keep tests, workflow evidence and browser data outside the public game.
