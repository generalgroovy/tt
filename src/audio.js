import { readSetting, writeSetting } from './storage.js';

// Very short, non-musical impact sounds. No downloads or autoplay on entry.
const impacts = {
  serve: [580, 220, 0.065],
  hit: [380, 130, 0.06],
  block: [720, 300, 0.04],
  damage: [155, 45, 0.18],
  point: [340, 880, 0.11],
  target: [500, 1250, 0.12]
};
export function installSound(button) {
  let enabled = readSetting('qp-sound') !== 'off';
  let context,
    last = -1;
  button.hidden = !window.AudioContext;
  function paint() {
    button.setAttribute('aria-pressed', String(enabled));
    button.querySelector('use').setAttribute('href', enabled ? '#speaker' : '#quiet');
    button.title = enabled ? 'Mute sound effects' : 'Enable sound effects';
  }
  function unlock() {
    if (!enabled || button.hidden) return;
    try {
      context ??= new AudioContext();
      if (context.state === 'suspended') context.resume().catch(() => {});
    } catch {
      button.hidden = true;
    }
  }
  function cue(name) {
    if (!enabled || context?.state !== 'running') return;
    const start = context.currentTime;
    if (start - last < 0.035 && name === 'block') return;
    last = start;
    const [high, low, length] = impacts[name];
    const osc = context.createOscillator(),
      gain = context.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(high, start);
    osc.frequency.exponentialRampToValueAtTime(low, start + length);
    gain.gain.setValueAtTime(0.001, start);
    gain.gain.linearRampToValueAtTime(0.08, start + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.001, start + length);
    osc.connect(gain).connect(context.destination);
    osc.start(start);
    osc.stop(start + length);
  }
  button.addEventListener('click', () => {
    enabled = !enabled;
    writeSetting('qp-sound', enabled ? 'on' : 'off');
    paint();
    unlock();
    cue('hit');
  });
  document.addEventListener('pointerdown', unlock);
  document.addEventListener('keydown', unlock);
  paint();
  return cue;
}
