# Touch controls and phone checks

## Set up your grip

Start in Practice. Direct mode follows a finger dragged over the court. If your thumb covers the paddle, open **How to play** and turn on **Move by dragging anywhere on touchscreens**. Swipe from the open side of the court. Lift and start a fresh swipe to reposition your thumb.

| Setting | Effect of a 20 px vertical swipe on a court displayed at its logical size |
| --- | --- |
| 1× | 20 game units, useful for small corrections |
| 1.5× | 30 game units, the default |
| 2× | 40 game units, useful with limited reach |

With **Move vertically only** enabled, a relative finger swipe leaves the paddle at its current horizontal position. A sideways swipe still counts as a drag. Mouse, pen and keyboard movement retain both axes. Disabling relative movement hides its options and preserves the values for next time.

When the ball is held, a tap serves on release. Moving farther than 8 CSS pixels consumes the tap, even if the finger ends where it started. In a rally, movement responds immediately. Another finger cannot take over an active gesture. Pausing discards the old gesture. A fresh tap on the paused court resumes play and leaves a held ball in place.

## How movement is calculated

[The input handler](../src/input.js) uses the displayed canvas rectangle to map a swipe into game coordinates. For a vertical finger displacement `dy`, the target moves by `dy × game.H / displayedHeight × gain`. Gain applies to displacement only. It never changes the threshold for tapping. The next movement starts at the last clamped target, which lets the paddle reverse direction immediately after reaching a boundary.

The handler records the court rectangle on first contact. A change to the rectangle invalidates the old gesture, even when a challenge keeps the same logical dimensions. Changing any of the three settings clears held input before accepting the next press.

| Browser preference | Valid values | Default |
| --- | --- | --- |
| `qp-relative` | `0` or `1` | `0` |
| `qp-touch-gain` | `1`, `1.5` or `2` | `1.5` |
| `qp-touch-lock` | `0` or `1` | `0` |

Browser storage is optional. Settings still work in the current page if saving fails. Replays use recorded paddle poses, so changing touch preferences cannot move the replay paddle.

## Verify on a phone

1. In Practice, try direct movement, then relative movement at each gain. Note whether your thumb covers incoming shots. Compare the smallest correction you can make comfortably.
2. With the ball held, drag horizontally and back. Verify the ball stays held. Make a separate tap and confirm there is one serve.
3. Pause Practice and choose **Return drill**. Compare ten returns with horizontal movement enabled and ten with vertical movement only. Keep speed and orientation consistent. Record returns, accidental serves and any need to change your grip.
4. Repeat in the other orientation. During a held serve, rotate while pressing, lift and verify the ball remains held. During a live duel, rotate and check that play pauses. Resume once.
5. Reload and verify the preferences. Try a short swipe near the court boundary and reverse it. Compare comfort and response on the actual device.

Run `node --test tests/gesture*.test.cjs tests/mobile-input.test.cjs` and, after [the browser setup](../README.md#check-the-game), `node tests/browser-touch.cjs`. The latter drives touch events at 390 × 844, 844 × 420 and 320 × 640 CSS pixels. Browser emulation checks coordinates, persistence, gesture ownership and resizing. Physical comfort, thumb occlusion and touch latency require a separate hands-on check.
