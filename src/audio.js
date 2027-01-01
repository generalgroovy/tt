import { readSetting, writeSetting } from './storage.js';

// Single, short frequency sweeps identify individual events even in mono.
// Each tuple gives start Hz, end Hz, duration in seconds and peak amplitude.
const impacts = {
  serve: [580, 220, 0.065, 0.1],
  hit: [380, 130, 0.06, 0.1],
  block: [720, 300, 0.04, 0.06],
  damage: [175, 55, 0.18, 0.12],
  point: [340, 880, 0.11, 0.1],
  target: [500, 1250, 0.12, 0.09],
  shield: [1250, 230, 0.14, 0.08],
  warning: [115, 370, 0.23, 0.12]
};
const MAX_VOICES = 6;

export function installSound(button) {
  const panel = document.getElementById('soundSettings');
  const volume = document.getElementById('soundVolume');
  const value = document.getElementById('volumeValue');
  const stereo = document.getElementById('stereoCues');
  const test = document.getElementById('testSound');
  const Context = window.AudioContext || window.webkitAudioContext;
  const saved = Number(readSetting('qp-volume'));
  let level = saved > 0 && saved <= 100 && saved % 5 === 0 ? saved : 80;
  let enabled = readSetting('qp-sound') !== 'off';
  let context, master;
  const voices = new Set();
  const recent = new Map();

  function unavailable() {
    button.hidden = true;
    if (panel) panel.hidden = true;
    voices.clear();
    recent.clear();
    if (context && context.state !== 'closed') context.close?.()?.catch(() => {});
    context = master = null;
  }

  if (!Context) {
    unavailable();
    return () => {};
  }

  function silence() {
    for (const voice of voices) voice.stop();
    voices.clear();
    recent.clear();
  }

  function paint() {
    const percent = enabled ? level : 0;
    button.setAttribute('aria-pressed', String(enabled));
    button.querySelector('use').setAttribute('href', enabled ? '#speaker' : '#quiet');
    button.title = enabled ? 'Mute sound effects' : 'Enable sound effects';
    if (volume) {
      volume.value = String(percent);
      volume.setAttribute('aria-valuetext', enabled ? percent + '%' : 'Muted');
    }
    if (value) value.textContent = percent + '%';
    if (test) test.disabled = !enabled;
    if (master) master.gain.setTargetAtTime(percent / 100, context.currentTime, 0.005);
    if (!enabled) silence();
  }

  // Nothing in the model creates or resumes an AudioContext. Some browsers
  // suspend audio again after an interruption. Let the next gesture retry.
  async function unlock(event) {
    if (!event.isTrusted || event.repeat || !enabled || button.hidden || document.hidden) return;
    if (!context || context.state === 'closed') {
      try {
        context = new Context();
        master = context.createGain();
        master.gain.value = level / 100;
        master.connect(context.destination);
        if (stereo && !context.createStereoPanner) {
          stereo.checked = false;
          stereo.disabled = true;
        }
      } catch {
        unavailable();
        return;
      }
    }
    if (context.state !== 'running') {
      try {
        await context.resume();
      } catch {
        // A browser policy may block this gesture. Never queue a stale cue.
      }
    }
  }

  function cue(name, position = 0, delay = 0) {
    if (!enabled || document.hidden || context?.state !== 'running' || !Object.hasOwn(impacts, name)) return;
    const start = context.currentTime + delay;
    // Keep headroom for damage and other decisions when many blocks break.
    if (voices.size >= (name === 'block' ? 3 : MAX_VOICES)) return;
    if (start - (recent.get(name) ?? -1) < 0.035) return;
    const [from, to, length, peak] = impacts[name];
    const end = start + length;
    try {
      const osc = context.createOscillator();
      const gain = context.createGain();
      const pan = stereo?.checked && context.createStereoPanner ? context.createStereoPanner() : null;
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(from, start);
      osc.frequency.exponentialRampToValueAtTime(to, end);
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(peak, start + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.001, end - 0.003);
      gain.gain.linearRampToValueAtTime(0, end);
      osc.connect(gain);
      if (pan) {
        const x = Number.isFinite(position) ? position : 0;
        pan.pan.value = 0.75 * Math.max(-1, Math.min(1, x));
        gain.connect(pan).connect(master);
      } else gain.connect(master);
      osc.onended = () => {
        voices.delete(osc);
        osc.disconnect();
        gain.disconnect();
        pan?.disconnect();
      };
      osc.start(start);
      osc.stop(end);
      voices.add(osc);
      recent.set(name, start);
    } catch {
      // Losing the audio device must never interrupt a rally.
      unavailable();
    }
  }

  button.addEventListener('click', async (event) => {
    enabled = !enabled;
    writeSetting('qp-sound', enabled ? 'on' : 'off');
    paint();
    if (enabled) {
      await unlock(event);
      cue('hit');
    }
  });
  volume?.addEventListener('input', () => {
    const percent = Number(volume.value);
    enabled = percent > 0;
    if (enabled) {
      level = percent;
      writeSetting('qp-volume', level);
    }
    writeSetting('qp-sound', enabled ? 'on' : 'off');
    paint();
  });
  if (stereo) {
    stereo.checked = readSetting('qp-stereo') === 'on';
    stereo.addEventListener('change', () => writeSetting('qp-stereo', stereo.checked ? 'on' : 'off'));
  }
  test?.addEventListener('click', async (event) => {
    await unlock(event);
    cue('serve', -1);
    cue('hit', 1, 0.16);
  });
  // Touch activation can arrive on release, after the initial pointerdown.
  document.addEventListener('pointerdown', unlock);
  document.addEventListener('pointerup', unlock, true);
  document.addEventListener('keydown', unlock);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) silence();
  });
  window.addEventListener?.('pagehide', (event) => {
    if (!event.persisted) unavailable();
  });
  paint();
  return cue;
}
