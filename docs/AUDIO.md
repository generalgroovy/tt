# Sound effects and listening checks

Sound is optional. The court, score display and status messages provide visual feedback during play. Stereo adds a left or right cue to contacts. It does not describe the ball's height, so audio alone cannot convey every shot.

## Controls

Use the speaker button to mute immediately. Unmute to restore the previous positive volume. In settings, a level of zero also mutes. Moving the slider up enables effects again. Volume defaults to 80%. Stereo defaults to off. Try the preview with both speakers or headphones. It plays a serve on the left followed by a paddle impact on the right. A mono device can still reproduce the difference between the two effects.

| Local preference | Accepted values | Default |
| --- | --- | --- |
| `qp-sound` | `on` or `off` | `on` |
| `qp-volume` | Last audible level from 5 through 100 in steps of 5 | 80 |
| `qp-stereo` | `on` or `off` | `off` |

These preferences are independent of campaign saves. If the browser blocks storage, changes still apply for the current page.

## How a contact reaches the speakers

1. [The simulation](../src/game.js) requests a named event with a horizontal position from −1 on the left to +1 on the right. [Practice](../src/practice-controls.js) requests a target effect when the ball passes through a gate.
2. [The sound adapter](../src/audio.js) uses a Web Audio context created on a user gesture. An unavailable device or blocked browser policy leaves the simulation running. A suspended context can retry on a subsequent gesture.
3. Each event selects a short frequency sweep with a fast attack and a fading tail. Serve, paddle, block, HP loss, point, target, shield and boss warning have distinct sweeps. Each voice passes through its own gain, then an optional stereo panner, then the shared volume control. Panning stops at 75% to retain some signal in both channels.
4. Contacts of the same kind within 35 ms coalesce. At most six effects play together. Block sounds stop entering the mix when three voices are already active, leaving room for scoring and damage. Six simultaneous peaks of 0.12 each give a conservative bound of 0.72 before the volume control.
5. The adapter disconnects completed voices and stops pending sounds when muted or hidden. An audio event never feeds back into the physics clock.

## Verify the change

Run `node --test tests/audio.test.cjs` to exercise gesture activation, volume restoration, mono fallback, interrupted contexts, device failure and burst limits. After the [Playwright setup](../README.md#check-the-game), run `node tests/audio-browser.cjs`. It substitutes an offline rendering destination for the speakers and drives the real settings dialog. It checks matching mono channels, half-scale peaks, left-to-right routing and exact silence after a mute.

For human review, use a comfortable system volume and leave system settings alone. Try the preview on a phone speaker and on headphones. Compare the warning with the preceding point, then compare a shield saving HP with a lost HP event. Check whether a busy rally masks either cue. Finally mute during the preview, switch tabs and return. Confirm that no old effects restart. Record the device, browser, listening setup and any confusing event pairs before changing the sweep values.

Offline samples establish signal behavior. They cannot establish perceived loudness, hardware latency, stereo orientation on a rotated phone or comfort in a long session.
