# Quantum Pong

[Play now](https://generalgroovy.web.app/play/quantum-pong/) · [Try the RING-8 duel](https://generalgroovy.web.app/play/quantum-pong/#duel=RING-8&court=wide) · [Portfolio](https://generalgroovy.web.app/apps/quantum-pong/) · [Rebuild the game](LEARNING.md)

Defend the left side, bend shots around blocks and score past the rival. Your paddle can move forward, tilt and load spin. Choose a long campaign with upgrades, a single timed boss fight or a practice court that lets you repeat one skill. This is a single-player browser game. Its quantum effects are fictional arcade rules.

![Quantum Pong title art](assets/orbit.png)

## First minute

1. Choose **Practice**. Move the cyan paddle, tilt it, load spin and serve. The prompt advances when the game sees each action. After the four steps, aim through the gold rings.
2. Select **Pause → Return drill**. Press **Start** or Space for the first shot. Move the paddle into the incoming ball. Press **Next** for each new attempt. The first three shots are straight, then the angles change. After ten, **Retry** starts a fresh set. Pause again to return to **Aim practice**.
3. For a short game, choose **Daily duel** from the main menu. For a campaign with permanent upgrades for that run, choose **Start game**. Practice and duels leave your saved campaign intact.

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
| Start again | R with the court focused starts a new campaign or retries the active duel | Pause and leave for the menu, or use Try again after a duel |
| Watch an attempt | Tab to a speed, then Enter or Space | Choose 0.5×, 1× or 1.5×. The bar shows replay progress |

**Tap and drag have separate meanings.** A tap acts on release. Once movement exceeds 8 CSS pixels, returning the finger to its starting point cannot turn that drag into a serve. A second contact cannot take over. With relative movement enabled, swiping anywhere on the court moves the target by the swipe distance horizontally and 1.5 times the distance vertically, scaled into game coordinates. Lift and start a new swipe to reach farther. Direct movement remains the default.

Opening help or leaving the tab pauses active play. Close help and resume deliberately. Turning the device during an active campaign rally or a live duel also pauses play. Fullscreen appears when the browser supports it.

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

## Daily duel and custom challenges

Open **Daily duel** to get today's UTC date as a code. The code changes at 00:00 UTC. Enter your own 1–16 characters using ASCII letters, digits and hyphens, beginning with a letter or digit. Letters are normalized to uppercase. **Today** restores the daily code and current screen format. **Copy link** shares the code and format. If the clipboard is unavailable, the game shows a selectable link.

| Rule | How it works |
| --- | --- |
| Objective | Beat both boss phases before time or HP runs out. You start at 5 HP. The rival starts at 7 HP and gets 3 HP for the second phase. No campaign upgrades apply. |
| Clock | 60 simulated seconds, or 7,200 fixed steps. Aim as long as needed before serving. Pauses consume no time. A lower game speed gives more real time to react. |
| Court | Wide is 864 × 432 game units. Tall is 360 × 520. Opening the dialog normally uses the device orientation. A shared link selects the specified court. Rotation fits the same court on screen. |
| Score | Keep regular points even on a loss or timeout. A win adds 50 points per displayed second remaining and 100 per remaining HP. A win with 12 seconds and 3 HP left adds 900 points. |
| Results | Review points, returns, blocks broken and time left. Retry the same setup, copy the link, watch the replay or return to the menu. |

Try [RING-8 wide](https://generalgroovy.web.app/play/quantum-pong/#duel=RING-8&court=wide) or [RING-8 tall](https://generalgroovy.web.app/play/quantum-pong/#duel=RING-8&court=tall). The same code, ruleset and format start from the same world. Different shots will change later events. A link opens the challenge dialog and waits for you to start. A link carries no save, score or recording.

**Compare like with like.** Personal bests are separate by ruleset, code and court. The speed setting is an assist and is not part of that key. For a friendly comparison, agree on the same speed. Local scores are editable and there is no public ranking service.

### Replays

The latest completed attempt replaces the previous recording, including when you lose. Open **Daily duel → Last replay** after reloading or **Watch replay** at the result. Slow down near a difficult contact, pause or speed through familiar shots. Watching cannot award points or replace a stored best. Leaving a duel early keeps the previous completed recording.

The game records changes in paddle position, angle, spin, stamina, recovery and angle lock at simulation ticks. It reconstructs the ball, opponent and blocks from the original seed. Replay data is checked for its version, size, court, time bounds and numeric ranges. An unreadable record is ignored. A different final tick, outcome or score produces a warning. A future ruleset change may retire older recordings.

## Accessibility and sound

- Use 60%, 80% or 100% game speed. Reduced motion follows the system preference until you choose a setting. It suppresses flashes, trails, floating labels and particles while gameplay continues.
- High contrast gives the ball a white fill, strengthens obstacle outlines and removes distracting glows. Health, shields and practice counts have text announcements. The game still requires tracking a moving ball visually.
- The speaker control mutes effects and restores the last positive level. The volume slider moves in 5% steps. Optional stereo cues position contacts horizontally. Use the preview to check left and right. The browser may require a gesture before sound starts. [Sound design and verification](docs/AUDIO.md) covers the cues, fallback and listening checks.

## Saves and privacy

All progress stays in this browser profile on this origin. There are no accounts, analytics, external asset requests or cloud saves. Clearing site data removes these records. Private browsing, blocked storage or quota limits can prevent changes surviving a reload. Gameplay remains available.

| Stored data | Retention and recovery |
| --- | --- |
| Campaign checkpoint (`qp-round-v1`) | One next-round save after an upgrade. **Continue** restores level, score, HP, shields and upgrade history. The court is generated again with fresh stamina and a held serve. Mid-rally positions, combos and pending choices are temporary. |
| Campaign best (`thats-a-paddlin-best`) | Stored separately from practice and duel scores. Starting another run leaves the previous checkpoint until a new upgrade replaces it. Finishing the run that owns the save clears it. |
| Duel bests and replay (`qp-duel-best`, `qp-last-duel`) | Up to 20 recent challenge entries and one completed attempt in this browser. Settings, campaign and practice are independent. |
| Preferences | Training skip, speed, motion, contrast, relative touch, sound level, mute and stereo are remembered separately. |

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
| [Random stream](src/random.js), [duel model](src/duel.js), [duel interface](src/duel-controls.js) | Seeded worlds, pose sampling, record validation, dialog, links and scores |
| [Upgrade model](src/upgrade-model.js) and [checkpoint](src/checkpoint.js) | Legal rewards, caps and rebuilding a run by replaying upgrade IDs |
| [Renderer](src/render.js), [styles](src/styles.css), [audio](src/audio.js) | Canvas effects, layout and gesture-activated Web Audio |

## Check the game

Run the commands from the project root. On Windows, `npm.cmd` and `npx.cmd` work when PowerShell blocks the script wrappers.

```sh
node --test tests/*.test.cjs
node tests/benchmark.cjs
node tests/balance.cjs 3
node tests/balance.cjs --opening 3
node tests/balance.cjs --campaign 1
npm install --no-save --package-lock=false @playwright/test@1.58.2
npx playwright install chromium
node tests/browser-quality.cjs
node tests/browser-smoke.cjs
node tests/browser-touch.cjs
node tests/browser-duel.cjs
node tests/audio-browser.cjs
```

The browser scripts write evidence under ignored `test-results/`. The game checks start a temporary loopback server by default. Point `ORIGIN` at a served game URL ending in a slash to test a specific build with the game flows. The smoke check plays an unmodified page. The quality, touch and duel suites use test-side instrumentation to observe state, force a final hit or advance fixed steps. The audio check renders into an offline buffer. [Continuous integration](.github/workflows/browser-quality.yml) runs the automated test suite and the five browser scripts on this branch.

## Design decisions and evidence

[The comparison](docs/COMPARISON.md) links the publishers' descriptions and explains why Quantum Pong adopted focused training, a short timed fight and replayable codes. [The balance study](docs/BALANCE.md) separates isolated fights from consecutive play. [The earlier review](docs/REVIEW.md) records the preceding release.

| Measure | Before | Current evidence |
| --- | --- | --- |
| Defensive practice | Wait for a rally | Ten repeatable incoming shots with instant grading |
| Replay after reload | Unavailable | Both court formats reproduce the tested results across rotation and speed changes |
| Level 100 median approach on a 390 × 583 court | 42 ms | 175 ms over three seeded trials |
| Portrait approaches under 100 ms | 209 of 216 | 32 of 143 |
| Long-run survival | No reliable human completion estimate | The automated controller lost at levels 44, 78 and 60 across three courts. Human balance remains open. |

## Delivery

The public game consists of `index.html`, `src/` and `assets/`. The original generated illustration, wordmark and icons ship locally. Hosting is a separate portfolio release. Stage only those runtime files under `play/quantum-pong/` from a verified commit. Preserve the vendor snapshot and unrelated live files. Confirm the full hosting manifest, verify served bytes and play the public build before synchronizing the reviewed portfolio overlay. Keep tests, workflow evidence and browser data outside the public game.
