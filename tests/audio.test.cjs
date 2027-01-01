const { test } = require('node:test');
const assert = require('node:assert/strict');

// A controllable Web Audio clock makes overlapping bursts and interrupted
// playback reproducible without opening an output device in the Node suite.
async function setup(t, saved = {}, options = {}) {
  const { installSound } = await import('../src/audio.js');
  const storage = {
    getItem: (key) => saved[key],
    setItem: (key, value) => (saved[key] = value)
  };
  function element() {
    const listeners = {};
    return {
      addEventListener(name, fn) {
        listeners[name] = fn;
      },
      emit(name, isTrusted = true) {
        return listeners[name]?.({ isTrusted });
      },
      setAttribute(key, value) {
        this[key] = value;
      },
      querySelector() {
        return this;
      }
    };
  }
  function param() {
    return {
      setValueAtTime(value) {
        this.initial = value;
      },
      linearRampToValueAtTime(value) {
        this.peak = Math.max(this.peak || 0, value);
      },
      exponentialRampToValueAtTime(value) {
        this.final = value;
      },
      setTargetAtTime(value) {
        this.value = value;
      }
    };
  }
  const doc = element(),
    button = element(),
    panel = element(),
    volume = element(),
    value = element(),
    stereo = element(),
    focus = element(),
    choice = element(),
    status = element(),
    help = element(),
    preview = element();
  choice.value = 'pair';
  help.open = true;
  const ui = {
    soundSettings: panel,
    soundVolume: volume,
    volumeValue: value,
    stereoCues: stereo,
    focusAudio: focus,
    cueChoice: choice,
    cueStatus: status,
    infoPanel: help,
    testSound: preview
  };
  doc.getElementById = (id) => ui[id];
  const contexts = [],
    oscillators = [],
    pans = [],
    gains = [];
  function node() {
    return {
      connect(next) {
        this.next = next;
        return next;
      },
      disconnect() {
        this.next = null;
      }
    };
  }
  class Context {
    currentTime = 0;
    state = options.initial || 'running';
    destination = {};
    constructor() {
      if (options.denied) throw Error('unavailable');
      if (options.mono) this.createStereoPanner = undefined;
      contexts.push(this);
    }
    async resume() {
      if (options.block) throw Error('gesture blocked');
      if (options.resumeAfter) await options.resumeAfter;
      this.state = 'running';
    }
    async close() {
      this.state = 'closed';
    }
    createGain() {
      const gain = { ...node(), gain: param() };
      gains.push(gain);
      return gain;
    }
    createStereoPanner() {
      const pan = { ...node(), pan: param() };
      pans.push(pan);
      return pan;
    }
    createOscillator() {
      if (options.lost) throw Error('device lost');
      const voice = {
        ...node(),
        frequency: param(),
        start(time) {
          this.begin = time;
        },
        stop(time) {
          this.end = time ?? 0;
        }
      };
      oscillators.push(voice);
      return voice;
    }
  }
  for (const [key, obj] of Object.entries({
    window: { ...element(), AudioContext: options.missing ? undefined : Context },
    document: doc,
    localStorage: storage
  })) {
    const prior = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { value: obj, configurable: true });
    t.after(() => (prior ? Object.defineProperty(globalThis, key, prior) : delete globalThis[key]));
  }
  const cue = installSound(button);
  return {
    doc,
    button,
    panel,
    volume,
    value,
    stereo,
    focus,
    choice,
    status,
    help,
    preview,
    contexts,
    oscillators,
    pans,
    gains,
    cue
  };
}

test('a muted reload waits for unmute and remembers the prior level', async (t) => {
  const a = await setup(t, { 'qp-sound': 'off', 'qp-volume': '35' });
  assert.equal(a.preview.disabled, true);
  assert.match(a.status.textContent, /Muted/);
  assert.equal(a.volume.value, '0');
  await a.doc.emit('pointerdown');
  a.cue('point');
  assert.equal(a.contexts.length, 0);
  await a.button.emit('click');
  assert.equal(a.button['aria-pressed'], 'true');
  assert.equal(a.value.textContent, '35%');
  assert.doesNotMatch(a.status.textContent, /Muted/);
  assert.equal(a.gains[0].gain.value, 0.35);
  await a.doc.emit('keydown');
  assert.equal(a.contexts.length, 1);
  globalThis.window.emit('pagehide');
  assert.equal(a.contexts[0].state, 'closed');
});

test('one master gain, hard mute and restoration of the previous nonzero level', async (t) => {
  const saved = { 'qp-volume': 'invalid' };
  const a = await setup(t, saved);
  assert.equal(a.volume.value, '80');
  a.cue('hit');
  await a.doc.emit('keydown', false);
  assert.equal(a.contexts.length, 0);
  await a.doc.emit('pointerdown');
  a.volume.value = '60';
  a.volume.emit('input');
  assert.equal(a.gains[0].gain.value, 0.6);
  await a.preview.emit('click');
  assert.equal(a.oscillators.length, 2);
  assert.equal(a.pans.length, 0);
  a.volume.value = '0';
  a.volume.emit('input');
  assert.equal(saved['qp-sound'], 'off');
  assert.equal(saved['qp-volume'], '60');
  assert.equal(a.gains[0].gain.value, 0);
  assert.ok(a.oscillators.every((v) => v.end === 0));
  a.cue('point');
  assert.equal(a.oscillators.length, 2);
  await a.button.emit('click');
  assert.equal(a.volume.value, '60');
  assert.equal(saved['qp-sound'], 'on');
});

test('stereo preview uses both sides, clamps invalid positions and stops when hidden', async (t) => {
  const saved = {};
  const a = await setup(t, saved);
  a.stereo.checked = true;
  a.stereo.emit('change');
  assert.equal(saved['qp-stereo'], 'on');
  await a.preview.emit('click');
  a.cue('damage', -42);
  a.cue('warning', NaN);
  assert.deepEqual(
    a.pans.map((p) => p.pan.value),
    [-0.75, 0.75, -0.75, 0]
  );
  assert.ok(a.oscillators[1].begin > a.oscillators[0].end);
  a.doc.hidden = true;
  a.doc.emit('visibilitychange');
  a.cue('shield');
  assert.equal(a.oscillators.length, 4);
  for (const osc of a.oscillators) {
    assert.equal(osc.end, 0);
    osc.onended();
  }
  assert.ok([...a.oscillators, ...a.pans, ...a.gains.slice(1)].every((node) => !node.next));
});

test('bursts have bounded peaks and voices, with separate cues for concurrent events', async (t) => {
  const a = await setup(t);
  await a.doc.emit('keydown');
  for (let i = 0; i < 80; ++i) a.cue('block');
  a.cue('constructor');
  assert.equal(a.oscillators.length, 1);
  const names = ['serve', 'hit', 'shield', 'damage', 'warning', 'point', 'target'];
  for (const name of names) a.cue(name);
  assert.equal(a.oscillators.length, 6);
  assert.ok(a.gains.slice(1).reduce((sum, g) => sum + g.gain.peak, 0) < 1);
  for (const voice of a.oscillators) voice.onended();
  a.contexts[0].currentTime = 0.4;
  a.cue('point');
  a.cue('target');
  const sweeps = a.oscillators.map(({ frequency: { initial, final } }) => initial + '/' + final);
  assert.equal(new Set(sweeps).size, 8);
});

test('blocked Web Audio retries on a gesture, unsupported stereo falls back to mono', async (t) => {
  const opts = { initial: 'suspended', block: true, mono: true };
  const a = await setup(t, { 'qp-stereo': 'on' }, opts);
  await a.doc.emit('pointerdown');
  a.cue('serve');
  assert.equal(a.oscillators.length, 0);
  assert.equal(a.stereo.disabled, true);
  opts.block = false;
  await a.doc.emit('pointerup');
  a.cue('serve');
  assert.equal(a.oscillators.length, 1);
  assert.equal(a.pans.length, 0);
  opts.lost = true;
  a.cue('point');
  assert.equal(a.contexts[0].state, 'closed');
  assert.equal(a.panel.hidden, true);
  assert.match(a.status.textContent, /unavailable/);
});

for (const condition of ['missing', 'denied']) {
  test('gameplay continues with ' + condition + ' audio', async (t) => {
    const a = await setup(t, {}, { [condition]: true });
    await a.doc.emit('pointerdown');
    assert.equal(a.button.hidden, true);
    assert.equal(a.panel.hidden, true);
    assert.match(a.status.textContent, /unavailable/);
    a.cue('serve');
    assert.equal(a.oscillators.length, 0);
  });
}

test('Focus filters blocks and halves paddle peaks while keeping decision cues at full level', async (t) => {
  const saved = {};
  const a = await setup(t, saved);
  await a.doc.emit('keydown');
  assert.equal(a.focus.checked, false);
  a.focus.checked = true;
  a.focus.emit('change');
  assert.equal(saved['qp-audio-focus'], 'on');
  a.cue('block');
  assert.equal(a.oscillators.length, 0);
  for (const name of ['hit', 'serve', 'warning', 'damage', 'point', 'target']) a.cue(name);
  assert.deepEqual(
    a.gains.slice(1).map((g) => g.gain.peak),
    [0.05, 0.1, 0.12, 0.12, 0.1, 0.09]
  );
  a.oscillators[0].onended();
  a.cue('shield');
  assert.equal(a.gains.at(-1).gain.peak, 0.08);
  a.focus.checked = false;
  a.focus.emit('change');
  assert.equal(saved['qp-audio-focus'], 'off');
  a.cue('block');
  a.cue('hit');
  assert.deepEqual(
    a.gains.slice(-2).map((g) => g.gain.peak),
    [0.06, 0.1]
  );
});

test('selecting each cue explains it silently and lets listeners preview it even with Focus on', async (t) => {
  const a = await setup(t, { 'qp-audio-focus': 'on', 'qp-stereo': 'on' });
  assert.equal(a.focus.checked, true);
  for (const [name, hz, pan, meaning] of [
    ['warning', 115, 0.75, /boss/],
    ['shield', 1250, -0.75, /shield/],
    ['damage', 175, -0.75, /Health/],
    ['target', 500, 0, /ring/],
    ['point', 340, 0.75, /rival/],
    ['block', 720, 0, /Focus silences blocks/]
  ]) {
    const count = a.oscillators.length;
    a.choice.value = name;
    a.choice.emit('change');
    assert.equal(a.oscillators.length, count);
    assert.match(a.status.textContent, meaning);
    await a.preview.emit('click');
    assert.equal(a.oscillators.length, count + 1);
    assert.equal(a.oscillators.at(-1).frequency.initial, hz);
    assert.equal(a.pans.at(-1).pan.value, pan);
    assert.match(a.status.textContent, /Preview/);
  }
  a.choice.value = 'pair';
  a.choice.emit('change');
  await a.preview.emit('click');
  assert.equal(a.gains.at(-1).gain.peak, 0.1);
  assert.match(a.status.textContent, /Left then right/);
  a.help.emit('close');
  assert.ok(a.oscillators.every((voice) => voice.end === 0));
  a.cue('serve');
  assert.equal(a.oscillators.at(-1).frequency.initial, 580);
  assert.ok(a.oscillators.at(-1).end > 0);
});

test('a blocked preview offers retry and never reports playback until the context runs', async (t) => {
  const opts = { initial: 'suspended', block: true, mono: true };
  const a = await setup(t, {}, opts);
  await a.preview.emit('click');
  assert.match(a.status.textContent, /paused/);
  assert.match(a.status.textContent, /Mono only/);
  assert.equal(a.oscillators.length, 0);
  opts.block = false;
  await a.preview.emit('click');
  assert.doesNotMatch(a.status.textContent, /paused/);
  assert.equal(a.oscillators.length, 2);
});

test('a cue change cancels a preview still waiting on an audio permission gesture', async (t) => {
  let release;
  const resumeAfter = new Promise((resolve) => {
    release = resolve;
  });
  const a = await setup(t, {}, { initial: 'suspended', resumeAfter });
  const pending = a.preview.emit('click');
  a.choice.value = 'warning';
  a.choice.emit('change');
  release();
  await pending;
  assert.equal(a.oscillators.length, 0);
  assert.match(a.status.textContent, /boss/);
  await a.preview.emit('click');
  assert.equal(a.oscillators.length, 1);
});
