import { STEP } from './timing.js';
import { MARKS } from './duel.js';

const $ = (id) => document.getElementById(id);
const clock = (tick) => {
  const secs = Math.floor(tick * STEP);
  return Math.floor(secs / 60) + ':' + String(secs % 60).padStart(2, '0');
};

// Reconstruct from the original seed on a backward seek. Forward seeks can
// continue from the current state. A seek never edits the saved recording.
function silent(g, fn) {
  const cue = g.cue;
  g.cue = null;
  try {
    fn();
  } finally {
    g.cue = cue;
  }
}
export function seekReplay(g, tick) {
  const d = g.challenge;
  if (!d?.replay || !Number.isFinite(tick) || g.mode !== 'playing') return;
  const target = Math.max(0, Math.min(d.replay.ticks - 1, Math.round(tick)));
  if (target < d.ticks) {
    silent(g, () =>
      g.newRun(false, { seeking: true, duel: { code: d.code, court: d.court, replay: d.replay } })
    );
    g.challenge.rate = d.rate;
  }
  g.paused = true;
  g.challenge.seekTo = target;
}
export function advanceSeek(g, now = () => performance.now()) {
  const d = g.challenge;
  if (!d?.replay || d.seekTo == null || g.mode !== 'playing') return false;
  if (!g.paused) {
    d.seekTo = null;
    return false;
  }
  const end = now() + 6;
  // Yield between batches to keep slow phones responsive on a long replay.
  silent(g, () => {
    g.paused = false;
    while (g.mode === 'playing' && d.ticks < d.seekTo) {
      g.update(STEP);
      if (d.ticks % 32 === 0 && now() >= end) break;
    }
  });
  if (d.ticks >= d.seekTo || g.mode !== 'playing') d.seekTo = null;
  g.paused = g.mode === 'playing';
  return true;
}

export function installReplay(game, input) {
  const range = $('timeline'),
    menu = $('moments'),
    rates = document.querySelectorAll('[data-rate]');
  let tape = null,
    dragging = false,
    previousRate,
    previousTick;
  const showTime = (tick) => {
    const time = clock(tick) + ' / ' + clock(tape.ticks);
    $('watchClock').textContent = time;
    range.setAttribute('aria-valuetext', time);
  };
  function jump(tick) {
    if (!game.challenge?.replay) return;
    input.cancel();
    seekReplay(game, tick);
    game.redraw();
  }
  range.addEventListener('input', () => {
    if (!game.challenge?.replay) return;
    dragging = true;
    input.setPaused(true);
    showTime(Number(range.value));
  });
  range.addEventListener('change', () => {
    dragging = false;
    jump(Number(range.value));
  });
  range.addEventListener('blur', () => {
    dragging = false;
  });
  menu.addEventListener('change', () => {
    if (menu.value !== '') jump(Number(menu.value) - Math.round(0.5 / STEP));
    menu.selectedIndex = 0;
  });
  for (const button of rates)
    button.addEventListener('click', () => {
      if (game.challenge?.replay) game.challenge.rate = Number(button.dataset.rate);
    });
  return () => {
    const d = game.challenge;
    if (!d?.replay) {
      tape = null;
      return;
    }
    if (tape !== d.replay) {
      tape = d.replay;
      previousRate = previousTick = undefined;
      dragging = false;
      range.max = String(tape.ticks - 1);
      const events = tape.marks || [];
      menu.replaceChildren(new Option('Key plays', ''));
      for (const [t, label] of events) menu.add(new Option(clock(t) + ' · ' + MARKS[label], String(t)));
      menu.disabled = !events.length;
    }
    if (!dragging && d.ticks !== previousTick) {
      range.value = String(d.ticks);
      showTime(d.ticks);
      previousTick = d.ticks;
    }
    if (d.rate !== previousRate) {
      for (const button of rates)
        button.setAttribute('aria-pressed', String(Number(button.dataset.rate) === d.rate));
      previousRate = d.rate;
    }
  };
}
