# Sound effects and listening checks

Sound is optional. The court, score display and status messages provide visual feedback during play. Stereo adds a left or right cue to contacts. It does not describe the ball's height, so audio alone cannot convey every shot.

## Controls

Open **How to play → Sound effects**. Use the speaker button to mute immediately. Unmute to restore the previous positive volume. A level of zero also mutes. Moving the volume slider above zero enables effects again. Volume defaults to 80%. Stereo and Focus default to off.

**Position sounds across the court** adds stereo movement. **Focus on important sounds** silences block contacts and halves the peak amplitude of ordinary paddle impacts. In a crowded rally these frequent sounds can compete with a boss warning or a shield absorbing a miss. Serves, health changes, shields, warnings, points and practice targets keep their normal levels. The effect on perceived loudness depends on the listener and playback device.

## Learn the sounds

Select an event and read the text beneath the preview button to learn its meaning. Choosing an item is silent. Press **Preview sound** to hear it at the selected volume. A preview uses the original effect even when Focus filters that sound in play. The text explains this difference. Selecting another item, closing the guide, switching tabs or muting cancels any pending preview.

| Preview | Meaning in play | Stereo example |
| --- | --- | --- |
| Serve and return | Your launch followed by paddle contact, with 160 ms between their starts | Left, then right |
| Boss warning | The boss is preparing to serve | Right |
| Shield | A shield prevented damage | Left |
| Health lost | A lost health point or a miss in the return drill or Precision. Neither drill misses nor missed rings cost health. | Left |
| Target | The ball crossed a gold ring in Practice or Precision | Center |
| Point | The rival lost health | Right |
| Block hit | The ball hit an obstacle | Center |

During play, paddle and block sounds follow the actual horizontal contact position. Both the return drill and Survival launch from the right. A mono setup preserves each effect's pitch and duration. If the browser lacks a stereo panner, the setting is disabled and the preview text identifies mono output.

## Preferences

| Local preference | Accepted values | Default |
| --- | --- | --- |
| `qp-sound` | `on` or `off` | `on` |
| `qp-volume` | Last audible level from 5 through 100 in steps of 5 | 80 |
| `qp-stereo` | `on` or `off` | `off` |
| `qp-audio-focus` | `on` or `off` | `off` |

These preferences are independent of campaign saves. If the browser blocks storage, changes still apply for the current page. The preview selector resets to the serve and return pair after a reload.

## How a contact reaches the speakers

1. [The simulation](../src/game.js) requests a named event with a horizontal position from −1 on the left to +1 on the right. [Practice](../src/practice-controls.js) requests a target effect when the ball passes through a gate.
2. [The sound adapter](../src/audio.js) uses a Web Audio context created on a user gesture. A suspended context can retry on a subsequent gesture. Each preview has a request number. If permission arrives after cancellation, the old request cannot schedule an effect. If audio is unavailable, the guide hides the controls, explains the failure and lets the game continue silently.
3. Each event selects a short frequency sweep with a fast attack and a fading tail. Serve, paddle, block, HP loss, point, target, shield and boss warning have distinct sweeps. Each voice passes through its own gain, then an optional stereo panner, then the shared volume control. Panning stops at 75% to retain some signal in both channels.
4. Contacts of the same kind within 35 ms coalesce. At most six effects play together. Block sounds stop entering the mix when three voices are already active, leaving room for scoring and damage. Six simultaneous peaks of 0.12 each give a conservative bound of 0.72 before the volume control.
5. The adapter disconnects completed voices and stops pending sounds when muted or hidden. An audio event never feeds back into the physics clock.

## Verify the change

Run `node --test tests/audio.test.cjs` to exercise gesture activation, volume restoration, mono fallback, interrupted contexts, device failure, burst limits, Focus, event selection and cancellation while waiting for permission.

After the [Playwright setup](../README.md#check-the-game), run `node tests/audio-browser.cjs`. It substitutes an offline rendering destination for the speakers and drives the real settings dialog. It checks matching mono channels, half-scale peaks, left-to-right routing and exact silence after a mute. It also checks the Focus preference after reload, the right-side warning, the centered block preview and the ability to start Practice without audio support. Use `ORIGIN` for a served game URL ending in a slash and `BROWSER_CHANNEL` for an installed Chromium channel.

## Listening checklist

1. Start with a low in-game volume. Leave system settings alone. Try the pair on a phone speaker and headphones, if available.
2. Compare the boss warning with the point sound, then the shield with the health loss cue. Repeat on mono. Note which pairs are hard to distinguish.
3. Replay a recorded duel twice, once with Focus off and once with it on, using the same speed and volume. Check whether block contacts mask the warning and whether the quieter paddle impact remains useful.
4. Mute during the paired preview, switch tabs and return. Check that no old effect resumes. Restore your preferred volume and check that mute and unmute preserve it.
5. Record the device, browser, listening setup, orientation and any confusing events before changing the sound design.

Offline samples establish signal behavior. They cannot establish perceived loudness, hardware latency, stereo orientation on a rotated phone or comfort in a long session.
