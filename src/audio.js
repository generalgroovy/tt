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
// The pair demonstrates direction. Single cues demonstrate the event itself.
const previews = {
  pair: { text: 'Serve, then paddle contact.', focus: 'Focus softens paddle contacts in play.' },
  warning: { text: 'The boss is about to serve.', side: 1 },
  shield: { text: 'A shield absorbed a miss.', side: -1 },
  damage: { text: 'Health lost or a miss in Practice or Precision.', side: -1 },
  target: { text: 'The ball passed through a gold ring.', side: 0 },
  point: { text: 'The rival lost health.', side: 1 },
  block: { text: 'The ball hit a block.', side: 0, focus: 'Focus silences blocks in play.' }
};

export function installSound(button) {
  const panel = document.getElementById('soundSettings');
  const volume = document.getElementById('soundVolume');
  const value = document.getElementById('volumeValue');
  const stereo = document.getElementById('stereoCues');
  const focus = document.getElementById('focusAudio');
  const choice = document.getElementById('cueChoice');
  const status = document.getElementById('cueStatus');
  const help = document.getElementById('infoPanel');
  const test = document.getElementById('testSound');
  const Context = window.AudioContext || window.webkitAudioContext;
  const saved = Number(readSetting('qp-volume'));
  let level = saved > 0 && saved <= 100 && saved % 5 === 0 ? saved : 80;
  let enabled = readSetting('qp-sound') !== 'off';
  let context, master;
  let previewRequest = 0;
  const voices = new Set();
  const recent = new Map();
  const selected = () => (Object.hasOwn(previews, choice?.value) ? choice.value : 'pair');

  function describe(action = '') {
    if (!status || button.hidden) return;
    const name = selected();
    const sample = previews[name];
    const direction = name === 'pair' ? 'Left then right.' : ['Left.', 'Center.', 'Right.'][sample.side + 1];
    const channel = stereo?.disabled ? 'Mono only.' : stereo?.checked ? direction : '';
    const note = focus?.checked && sample.focus;
    const message = enabled ? action : 'Muted. Raise the volume to preview.';
    const text = [message, sample.text, channel, note].filter(Boolean).join(' ');
    if (status.textContent !== text) status.textContent = text;
  }

  function unavailable() {
    button.hidden = true;
    if (panel) panel.hidden = true;
    if (status) status.textContent = 'Sound is unavailable in this browser. You can keep playing silently.';
    previewRequest++;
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
    previewRequest++;
    for (const voice of voices) {
      try {
        voice.stop();
      } catch {
        // The output may already have closed.
      }
    }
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
    describe();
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
          describe();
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

  function cue(name, position = 0, delay = 0, preview = false) {
    if (!enabled || document.hidden || context?.state !== 'running' || !Object.hasOwn(impacts, name)) return;
    // Keep alerts clear in a dense rally. Explicit previews use the original
    // effects so players can identify a sound before deciding to filter it.
    const filtered = focus?.checked && !preview;
    if (filtered && name === 'block') return;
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
      gain.gain.linearRampToValueAtTime(filtered && name === 'hit' ? peak / 2 : peak, start + 0.004);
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
    stereo.addEventListener('change', () => {
      writeSetting('qp-stereo', stereo.checked ? 'on' : 'off');
      resetPreview();
    });
  }
  if (focus) {
    focus.checked = readSetting('qp-audio-focus') === 'on';
    focus.addEventListener('change', () => {
      writeSetting('qp-audio-focus', focus.checked ? 'on' : 'off');
      resetPreview();
    });
  }
  function resetPreview() {
    silence();
    describe();
  }
  choice?.addEventListener('change', resetPreview);
  help?.addEventListener('close', resetPreview);
  test?.addEventListener('click', async (event) => {
    if (!enabled || document.hidden || !event.isTrusted) return;
    silence();
    const request = previewRequest;
    const name = selected();
    if (context?.state !== 'running') describe('Starting audio…');
    await unlock(event);
    if (request !== previewRequest || document.hidden || (help && !help.open)) return;
    if (context?.state !== 'running') {
      describe('Audio is paused. Try Preview sound again.');
      return;
    }
    if (name === 'pair') {
      cue('serve', -1, 0, true);
      cue('hit', 1, 0.16, true);
    } else cue(name, previews[name].side, 0, true);
    describe('Preview.');
  });
  // Touch activation can arrive on release, after the initial pointerdown.
  document.addEventListener('pointerdown', unlock);
  document.addEventListener('pointerup', unlock, true);
  document.addEventListener('keydown', unlock);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) resetPreview();
  });
  window.addEventListener?.('pagehide', (event) => {
    if (!event.persisted) unavailable();
  });
  paint();
  return cue;
}
