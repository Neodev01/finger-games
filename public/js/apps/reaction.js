import * as tracker from '../tracker.js';

export const meta = { slug: 'reaction', name: 'Reaction Timer' };

const WIN_MS = 300;

export function mount(view) {
  view.innerHTML = `
    <section class="game">
      <div class="game-head">
        <h1>Reaction Timer</h1>
        <p>Wait for green, then click as fast as you can. Under ${WIN_MS}ms wins.</p>
      </div>
      <button class="reaction-pad idle" id="pad">
        <span class="reaction-title">Click to start</span>
        <span class="reaction-sub">Wait for green…</span>
      </button>
      <div class="result-banner" id="reactionResult" hidden></div>
      <div class="game-actions" id="reactionActions" hidden>
        <button class="btn btn-primary" id="againBtn">Try again</button>
      </div>
    </section>`;

  const pad = view.querySelector('#pad');
  const title = pad.querySelector('.reaction-title');
  const sub = pad.querySelector('.reaction-sub');
  const resultEl = view.querySelector('#reactionResult');
  const actions = view.querySelector('#reactionActions');

  let state = 'idle';
  let timer = null;
  let readyAt = 0;
  let finished = false;

  function setPad(cls, t, s) {
    pad.className = `reaction-pad ${cls}`;
    title.textContent = t;
    sub.textContent = s;
  }

  function clearTimer() {
    if (timer) {
      clearTimeout(timer);
      timer = null;
    }
  }

  function showResult(result, ms, message) {
    finished = true;
    resultEl.hidden = false;
    resultEl.className = `result-banner ${result}`;
    resultEl.textContent = message;
    actions.hidden = false;
    tracker.finish(result, ms);
  }

  function startRound() {
    if (finished) return;
    clearTimer();
    resultEl.hidden = true;
    actions.hidden = true;
    state = 'waiting';
    setPad('waiting', 'Wait…', 'Do not click yet');
    const delay = 1500 + Math.random() * 2500;
    timer = setTimeout(() => {
      state = 'ready';
      readyAt = performance.now();
      setPad('ready', 'CLICK!', 'Now!');
    }, delay);
  }

  async function replay() {
    finished = false;
    state = 'idle';
    resultEl.hidden = true;
    actions.hidden = true;
    setPad('idle', 'Click to start', 'Wait for green…');
    await tracker.start('reaction');
  }

  const onPad = () => {
    if (finished) return;
    if (state === 'idle') {
      startRound();
      return;
    }
    if (state === 'waiting') {
      clearTimer();
      setPad('too-soon', 'Too soon!', 'You clicked before green');
      showResult('loss', null, 'False start — you clicked before it turned green.');
      return;
    }
    if (state === 'ready') {
      const ms = Math.round(performance.now() - readyAt);
      const win = ms < WIN_MS;
      setPad(win ? 'ready' : 'too-soon', `${ms}ms`, win ? 'Fast! 🎉' : 'A little slow');
      showResult(
        win ? 'win' : 'loss',
        ms,
        win
          ? `Lightning fast! ${ms}ms — under ${WIN_MS}ms.`
          : `${ms}ms — needs to be under ${WIN_MS}ms. Try again!`,
      );
    }
  };

  pad.addEventListener('click', onPad);
  view.querySelector('#againBtn').addEventListener('click', replay);
  setPad('idle', 'Click to start', 'Wait for green…');
  return () => {
    clearTimer();
    pad.removeEventListener('click', onPad);
  };
}
