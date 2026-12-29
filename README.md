# Quantum Pong

[Play the browser game](https://generalgroovy.web.app/play/quantum-pong/) · [Portfolio](https://generalgroovy.web.app/apps/quantum-pong/) · [Learn and rebuild](LEARNING.md)

Defend the left side, aim around blocks and drain the rival's health. An angled return changes direction. A charged return curves, breaks tougher blocks and can hit harder. A run spans five training rounds followed by levels 0 through 100. Bosses at 0 and every tenth level get a second phase with their own serve.

![Quantum Pong title art](assets/orbit.png)

This is the single-player browser edition of [generalgroovy/tt on codex/quantum-pong-refinement](https://github.com/generalgroovy/tt/tree/codex/quantum-pong-refinement). The default branch contains Relay Rift. Keep the two releases separate. Quantum effects are arcade rules inspired by physics.

## Play locally

From a checkout of this branch, run `node tests/serve.cjs` with Node.js 22 or newer and open [127.0.0.1:8080](http://127.0.0.1:8080/). Pass a different port as an argument if needed. No package install or build is required to play. The game uses ES modules and needs HTTP. It also works through `python -m http.server 8080 --bind 127.0.0.1` from the project root.

Select **Practice** to learn movement, tilt, charge and serving in four actions. Then aim through a sequence of gold rings. A miss returns the ball to you. Health, best score and the saved run are safe. Choose **Start game** when ready.

| Action | Controls |
| --- | --- |
| Move in the left third | Arrow keys, mouse movement or dragging |
| Serve along the dotted guide | Tap, click, Space or Serve |
| Tilt and load spin | Hold A/D or Q/E. Shift rotates faster |
| Adjust tilt | W/S for fine adjustment, L to lock or unlock, X for automatic tilt |
| Touch controls | ↶ / ↷ tilt by 15°. Backspin and Topspin keep charging until No spin |
| Pause and resume | P, Esc or the Pause/Resume button. A paused court tap resumes only |
| Upgrade | Click or tap a card, Tab then Enter/Space, or press its number |
| Start over | R while the arena has focus |

Drag beyond 8 CSS pixels to aim without serving. The guide previews the first part of the shot and stops at walls or blocks. Move quickly for a harder hit, then rest to restore stamina. Misses cost health unless protected by shields. During normal play, the last ball leaving the court triggers a new rally. The first shot of each round is yours.

**How to play** includes slower speeds, reduced effects and skipping training on future runs. Opening it or switching away pauses the court. Close the guide, then explicitly resume. Sound controls short synthesized impact effects. Fullscreen appears when supported.

## Progress

Each upgrade saves the next round in the current browser. **Continue** restores the round, score, health, shields and upgrades. You get a newly generated field, fresh stamina and a held serve. Mid-rally positions, combos and pending upgrades are temporary. Starting a new game leaves the last checkpoint available until the next upgrade replaces it. Losing or winning a continued run clears its checkpoint.

The best score and settings are local. When storage is blocked, play still works, but progress may disappear on reload. There are no accounts, analytics, external assets or cloud saves. The artwork is an original generated illustration packaged locally. The wordmark, icons and game rendering are drawn separately.

## Check the game

Use Node.js 22 or newer. From a clean checkout run the following commands. In PowerShell, use `npm.cmd` and `npx.cmd` if script policy blocks the shell wrappers.

```sh
node --test tests/*.test.cjs
node tests/benchmark.cjs
npm install --no-save --package-lock=false @playwright/test@1.58.2
npx playwright install chromium
node tests/browser-quality.cjs
node tests/browser-smoke.cjs
```

The browser checks start a temporary loopback server and write to ignored `test-results/`. Set `BROWSER_CHANNEL` to an installed channel such as `chrome` or `msedge`. Set `ORIGIN` to a served game URL ending in a slash to use that build instead. The quality suite exposes the game only through a test-side route and forces the final hit to reach the draft. The smoke check plays an unchanged page. See [the review](docs/REVIEW.md) for what the checks establish.

## Delivery

The public runtime consists of `index.html`, `src/` and `assets/`. The GitHub workflow verifies this branch. Hosting is a separate, hash-pinned portfolio release. Stage only those runtime files under the portfolio's reviewed Quantum Pong overlay. Preserve the vendor snapshot. Verify the generated site diff, CI, live target and deployed bytes before synchronizing the overlay. Tests, private workspaces and local browser data have no place in that upload.
