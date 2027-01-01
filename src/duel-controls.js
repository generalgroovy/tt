import { cleanCode, dayCode, readLink } from './duel.js';
import { FORMATS, results } from './challenges.js';
import { ReplayLibrary, scoreKey } from './replay-library.js';
export { loadBests } from './replay-library.js';

const $ = (id) => document.getElementById(id);
const courtName = (court) => (court === 'tall' ? 'Tall court' : 'Wide court');
const localCourt = () => (matchMedia('(orientation: portrait)').matches ? 'tall' : 'wide');
const number = (n) => n.toLocaleString('en');
const title = {
  duel: 'Beat the clock',
  rush: 'Defeat the trio',
  precision: 'Find the centre',
  survival: 'Hold the line'
};

export function installDuels(game, input, returnHome) {
  const panel = $('duelPanel'),
    codeBox = $('duelCode'),
    play = $('duelStart'),
    watch = $('watchReplay');
  const kinds = document.querySelectorAll('[data-kind]');
  const say = (message) => ($('duelNotice').textContent = message);
  let kind = 'duel',
    court,
    result = false;
  const library = new ReplayLibrary(refreshLibrary);

  function refreshLibrary() {
    const rows = $('libraryRows');
    rows.replaceChildren();
    $('library').hidden = !library.rows.length && !library.last;
    $('libraryCount').textContent = library.rows.length + ' / 12';
    $('storageWarning').hidden = !library.temporary;
    for (const { tape } of library.rows) {
      const button = document.createElement('button');
      button.type = 'button';
      const label = document.createElement('span');
      label.textContent = FORMATS[tape.kind].name + ' · ' + tape.code;
      const detail = document.createElement('small');
      detail.textContent = courtName(tape.court) + ' · ' + number(tape.score) + ' pts';
      button.append(label, detail);
      button.setAttribute('aria-label', 'Play ' + label.textContent + ' · ' + detail.textContent);
      button.addEventListener('click', () => watchTape(tape));
      rows.append(button);
    }
  }
  function duelReplay() {
    return result && game.challenge?.replay;
  }
  function refresh() {
    const code = cleanCode(codeBox.value);
    const best = library.bests.get(scoreKey(code, court, kind));
    $('courtName').textContent = courtName(court) + (result ? ' · ' + code : '');
    $('duelBest').textContent = best == null ? 'No best yet' : 'Best ' + number(best);
    codeBox.setCustomValidity(
      code ? '' : 'Use 1–16 letters, numbers or hyphens. Start with a letter or number.'
    );
    $('linkText').hidden = true;
    for (const b of kinds) b.setAttribute('aria-pressed', String(kind === b.dataset.kind));
    if (!result) {
      $('duelTitle').textContent = title[kind];
      $('duelBrief').textContent = FORMATS[kind].brief;
      play.textContent = kind === 'duel' ? 'Start duel' : 'Start ' + FORMATS[kind].name.toLowerCase();
    }
    const last = library.last;
    watch.hidden = !last && !duelReplay();
    if (result) watch.textContent = 'Watch replay';
    else if (last) watch.textContent = 'Last replay · ' + FORMATS[last.kind].short + ' · ' + last.code;
  }
  function show(duel, fromLink) {
    result = !!duel;
    kind = duel?.kind ?? fromLink?.kind ?? 'duel';
    court = duel?.court ?? fromLink?.court ?? localCourt();
    $('formatCourt').value = court;
    codeBox.value = duel?.code ?? fromLink?.code ?? dayCode();
    $('courtLabel').hidden = result;
    $('courtName').hidden = !result;
    $('seedFields').hidden = $('formats').hidden = result;
    $('library').open = false;
    $('duelStats').hidden = !result;
    $('duelKicker').textContent = duel?.replay
      ? 'Replay complete'
      : duel
        ? FORMATS[kind].name
        : 'Daily challenges';
    say('');
    if (duel) {
      $('duelTitle').textContent =
        duel.outcome === 'win' ? duel.rules.win : duel.outcome === 'loss' ? 'Out of health' : 'Time’s up';
      $('duelBrief').textContent =
        number(game.score) +
        ' points' +
        (duel.bonus ? ' · Includes ' + number(duel.bonus) + ' bonus points' : '');
      const stats = $('duelStats');
      stats.replaceChildren();
      for (const [label, value] of results(duel)) {
        const cell = document.createElement('span'),
          count = document.createElement('strong');
        count.textContent = value;
        cell.append(count, label);
        stats.append(cell);
      }
      play.textContent = 'Try again';
      if (!duel.replay) {
        const { persisted, improved } = library.save(duel.recording(game.score));
        if (!persisted) say('Storage is unavailable or full. Some results may only last until reload.');
        else if (improved) say('New personal best on this court.');
      } else if (!duel.matched)
        say('Playback differs from the original. Your best score was left untouched.');
    }
    refresh();
    panel.showModal();
    panel.scrollTop = 0;
    (result || panel.scrollHeight <= panel.clientHeight + 1 ? play : $('duelClose')).focus({
      preventScroll: true
    });
  }
  function start(code, format, mode, replay = null) {
    if (!code) return;
    if (panel.open) panel.close();
    input.cancel();
    game.newRun(false, { duel: { code, court: format, kind: mode, replay } });
    game.canvas.focus();
  }
  function watchTape(tape) {
    if (tape) start(tape.code, tape.court, tape.kind, tape);
  }
  function dismiss() {
    panel.close();
    if (result) returnHome();
    $('duelButton').focus();
  }
  $('duelButton').addEventListener('click', () => show(null));
  $('duelBack').addEventListener('click', dismiss);
  $('duelClose').addEventListener('click', dismiss);
  panel.addEventListener('cancel', (e) => {
    e.preventDefault();
    dismiss();
  });
  $('duelForm').addEventListener('submit', (e) => {
    e.preventDefault();
    start(cleanCode(codeBox.value), court, kind);
  });
  function changed() {
    say('');
    refresh();
  }
  for (const b of kinds)
    b.addEventListener('click', () => {
      kind = b.dataset.kind;
      changed();
    });
  $('formatCourt').addEventListener('change', () => {
    court = $('formatCourt').value;
    changed();
  });
  $('today').addEventListener('click', () => {
    codeBox.value = dayCode();
    $('formatCourt').value = court = localCourt();
    changed();
  });
  codeBox.addEventListener('input', changed);
  codeBox.addEventListener('change', () => {
    codeBox.value = cleanCode(codeBox.value) || codeBox.value;
    refresh();
  });
  $('copyDuel').addEventListener('click', async () => {
    const code = cleanCode(codeBox.value);
    if (!code) return codeBox.reportValidity();
    const url = new URL(location.pathname, location.origin);
    const params = new URLSearchParams({ duel: code, court });
    if (kind !== 'duel') params.set('mode', kind);
    url.hash = params.toString();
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
  $('removeTapes').addEventListener('click', async () => {
    if (
      !window.confirm(
        'Remove the last replay and all best replays on this device? Scores and campaign saves will stay.'
      )
    )
      return;
    const clear = $('removeTapes');
    clear.disabled = true;
    const removed = await library.clear();
    clear.disabled = false;
    refresh();
    say(
      removed
        ? 'Saved replays removed. Scores kept.'
        : 'Replays removed from this tab. Permanent removal could not be verified.'
    );
    play.focus();
  });
  watch.addEventListener('click', () => watchTape(duelReplay() || library.last));
  game.onRetryChallenge = () => {
    const d = game.challenge;
    if (d && game.mode === 'playing') start(d.code, d.court, d.kind);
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
