# Browser edition review · 29 December 2026

[Starting revision](https://github.com/generalgroovy/tt/tree/57a5c321c7e09a9b2171c3d5a22e55f2422e6e76) on `codex/quantum-pong-refinement`. The existing campaign, keyboard movement, spin, quantum blocks, optional practice, local high score and skip-training preference were the preservation targets. No change to Relay Rift.

## Design decisions

[Windjammers 2](https://www.dotemu.com/games/windjammers-2/) offers dedicated lessons and configurable practice. In this game the last lesson leads straight to a precision drill in the regular simulation. The gold gate checks actual outgoing paths. Existing split, entanglement and collapse mechanics already reward planning. Adding another random outcome at the goal would make it harder to learn from a miss.

[Game Accessibility Guidelines](https://gameaccessibilityguidelines.com/basic/) informed adjustable speed, optional effects and the persistent control deck. The [Pointer Events guide](https://developer.mozilla.org/en-US/docs/Web/API/Pointer_events) and [Page Visibility API](https://developer.mozilla.org/en-US/docs/Web/API/Page_Visibility_API) informed capture, cancellation and interruption handling. The bounded accumulator follows the approach in Glenn Fiedler's [Fix Your Timestep](https://gafferongames.com/post/fix_your_timestep/). Rendering and simulation can operate at different rates.

## Validation

| Goal | Baseline | Candidate evidence |
| --- | --- | --- |
| Keep taps, drags and resume distinct | A touch test omitted the held-serve flag. Another pointer could replace a pending tap | Real input module, cancellation tests and repeated Chromium touch sequences |
| Give the ball a clear court | Health, notices, introductory text and serve captions were painted over the field | DOM scoreboard and status outside the canvas. At 844 × 420 the court grows from 196 to 293 CSS pixels high |
| Preserve input on a short screen | A level-100 boss could cover every legal height on a centered 196-pixel-high court | The short-court regression requires a passable lane above the boss and checks restoration at full height |
| Keep progression bounded | Repeated power awards could continue increasing secondary effects after the main benefit capped | Damage caps at 6, break boost at 25%, serve speed at 215% and trail multiplier at 3.12. All 106 draft transitions reach victory in the harness |
| Avoid lost progress | Only best score and training preference survived reload | Browser tests restore a held round. Model tests cover invalid saves and an older tab ending a run |
| Avoid needless contact work | Every block received a detailed sweep per segment | A bounding box skips disjoint candidates. A seeded test compares 2,000 paths with the exact reference |

The starting suite passed 30 tests. New coverage replaces brittle checks that executed slices of source text. Run [the documented commands](../README.md#check-the-game) to reproduce the current suite. The workflow retains browser screenshots and layout results per commit. Its final-hit fixture shortens setup for checking card transitions. The separate smoke test uses an unmodified page, keyboard practice and a real boss serve.

On this Windows host with Node 24.18.0, two runs of `node tests/benchmark.cjs` measured median times of 18.02–26.51 ms for the full-scan reference and 0.037–0.060 ms for the filtered implementation per sparse batch of 81 paths and 58 blocks. System load varied. This compares two algorithms on the same input and excludes drawing, input and game logic. It is not a frame-rate measurement or an estimate for dense collisions.

## Further checks in priority order

1. Play long sessions on physical phones, including rotations mid-rally. Measure missed inputs, thumb reach and reaction time across court widths.
2. Collect human difficulty and upgrade-choice feedback at the first boss, the first linked-ball levels and later stages. Automated draft progression bypasses combat.
3. Check keyboard, screen reader and effects comfort with players. Native buttons and status announcements improve access, while tracking the moving ball remains visual. Browser checks do not establish perceptual audio quality or cross-engine parity.
