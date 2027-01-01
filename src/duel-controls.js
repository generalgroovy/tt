import { cleanCode, dayCode, decodeReplay, readLink, RULESET } from './duel.js';
import { readSetting, writeSetting } from './storage.js';

const $ = (id) => document.getElementById(id);
const LAST = 'qp-last-duel';
const BEST = 'qp-duel-best';
const key = (code, court) => [RULESET, code, court].join('/');
const courtName = (court) => (court === 'tall' ? 'Tall court' : 'Wide court');
const localCourt = () => (matchMedia('(orientation: portrait)').matches ? 'tall' : 'wide');

export function loadBests(raw) {
  if (!raw || raw.length > 2400) return [];
  try {
    const rows = JSON.parse(raw);
    if (!Array.isArray(rows) || rows.length > 20) return [];
    return rows.filter(
      (row) =>
        Array.isArray(row) &&
        row.length === 2 &&
        typeof row[0] === 'string' &&
        /^1\/[A-Z0-9-]{1,16}\/(tall|wide)$/.test(row[0]) &&
        Number.isSafeInteger(row[1]) &&
        row[1] >= 0
    );
  } catch {
    return [];
  }
}

export function installDuels(game, input, returnHome) {
  const panel = $('duelPanel');
  const codeBox = $('duelCode');
  const watch = $('watchReplay');
  const play = $('duelStart');
  const say = (message) => ($('duelNotice').textContent = message);
  let court,
    result = false;
  let recording = decodeReplay(readSetting(LAST));
  let bests = new Map(loadBests(readSetting(BEST)));
  function refresh() {
    const code = cleanCode(codeBox.value);
    const best = bests.get(key(code, court));
    $('courtName').textContent = courtName(court) + (result ? ' · ' + code : '');
    $('duelBest').textContent = best == null ? 'No best yet' : 'Best ' + best.toLocaleString('en');
    codeBox.setCustomValidity(
      code ? '' : 'Use 1–16 letters, numbers or hyphens. Start with a letter or number.'
    );
    $('linkText').hidden = true;
    watch.hidden = !recording;
    if (recording) watch.textContent = result ? 'Watch replay' : 'Last replay · ' + recording.code;
  }
  function show(duel, fromLink) {
    result = !!duel;
    court = duel?.court || fromLink?.court || localCourt();
    codeBox.value = duel?.code || fromLink?.code || dayCode();
    $('seedFields').hidden = result;
    $('duelStats').hidden = !result;
    $('duelKicker').textContent = duel?.replay ? 'Replay complete' : 'Daily duel';
    $('duelTitle').textContent = !result
      ? 'Beat the clock'
      : duel.outcome === 'win'
        ? 'Boss defeated'
        : duel.outcome === 'loss'
          ? 'Duel lost'
          : 'Time’s up';
    play.textContent = result ? 'Try again' : 'Start duel';
    say('');
    if (duel) {
      $('duelBrief').textContent =
        game.score.toLocaleString('en') +
        ' points' +
        (duel.bonus ? ' · Includes ' + duel.bonus.toLocaleString('en') + ' time and health bonus' : '');
      const stats = $('duelStats');
      stats.replaceChildren();
      for (const [label, value] of [
        ['Returns', duel.returns],
        ['Blocks', duel.breaks],
        ['Time left', duel.seconds + 's']
      ]) {
        const cell = document.createElement('span');
        const number = document.createElement('strong');
        number.textContent = value;
        cell.append(number, label);
        stats.append(cell);
      }
      if (!duel.replay) {
        recording = duel.recording(game.score);
        const id = key(duel.code, court);
        // Merge a newer personal best if another tab just finished.
        for (const [k, v] of loadBests(readSetting(BEST))) bests.set(k, Math.max(v, bests.get(k) ?? 0));
        const previous = bests.get(id) ?? -1;
        bests.delete(id);
        bests.set(id, Math.max(previous, game.score));
        while (bests.size > 20) bests.delete(bests.keys().next().value);
        const saved = writeSetting(BEST, JSON.stringify([...bests]));
        const recorded = writeSetting(LAST, JSON.stringify(recording));
        if (!saved || !recorded)
          say('Browser storage is unavailable or full. Some results may only last until reload.');
        else if (game.score > previous) say('New personal best on this court.');
      } else if (!duel.matched) {
        say('Playback differs from the original. Your best score was left untouched.');
      }
    } else {
      $('duelBrief').textContent =
        'Beat both boss phases in 60 seconds. The clock starts on your serve. Save time and health for bonus points.';
    }
    refresh();
    panel.showModal();
    panel.scrollTop = 0;
    play.focus({ preventScroll: true });
  }
  function start(code, format, replay = null) {
    if (!code) return;
    if (panel.open) panel.close();
    input.cancel();
    game.newRun(false, { duel: { code, court: format, replay } });
    setRate(1);
    game.canvas.focus();
  }
  const rates = document.querySelectorAll('[data-rate]');
  function setRate(rate) {
    if (!game.challenge?.replay) return;
    game.challenge.rate = rate;
    for (const button of rates)
      button.setAttribute('aria-pressed', String(Number(button.dataset.rate) === rate));
  }
  for (const button of rates) button.addEventListener('click', () => setRate(Number(button.dataset.rate)));
  function dismiss() {
    panel.close();
    if (result) returnHome();
    $('duelButton').focus();
  }
  $('duelButton').addEventListener('click', () => show(null));
  $('duelBack').addEventListener('click', dismiss);
  $('duelClose').addEventListener('click', dismiss);
  panel.addEventListener('cancel', (event) => {
    event.preventDefault();
    dismiss();
  });
  $('duelForm').addEventListener('submit', (event) => {
    event.preventDefault();
    start(cleanCode(codeBox.value), court);
  });
  $('today').addEventListener('click', () => {
    codeBox.value = dayCode();
    court = localCourt();
    say('');
    refresh();
  });
  codeBox.addEventListener('input', () => {
    say('');
    refresh();
  });
  codeBox.addEventListener('change', () => {
    codeBox.value = cleanCode(codeBox.value) || codeBox.value;
    refresh();
  });
  $('copyDuel').addEventListener('click', async () => {
    const code = cleanCode(codeBox.value);
    if (!code) return codeBox.reportValidity();
    const url = new URL(location.pathname, location.origin);
    url.hash = new URLSearchParams({ duel: code, court }).toString();
    try {
      await navigator.clipboard.writeText(url.href);
      say('Challenge link copied.');
    } catch {
      const field = $('linkText');
      field.hidden = false;
      field.value = url.href;
      field.select();
      say('Select and copy the link above.');
    }
  });
  watch.addEventListener('click', () => {
    if (recording) start(recording.code, recording.court, recording);
  });
  game.onRetryChallenge = () => {
    if (game.challenge && game.mode === 'playing') start(game.challenge.code, game.challenge.court);
  };
  function openLink() {
    const link = readLink(location.hash);
    if (!link || game.mode !== 'title' || document.querySelector('dialog[open]')) return;
    show(null, link);
  }
  window.addEventListener('hashchange', openLink);
  openLink();
  return () => show(game.challenge);
}
