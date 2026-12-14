import * as tracker from '../tracker.js';

export const meta = { slug: 'guessing', name: 'Number Guessing' };

const MAX_TRIES = 7;

export function mount(view) {
  view.innerHTML = `
    <section class="game">
      <div class="game-head">
        <h1>Number Guessing</h1>
        <p>I'm thinking of a number between 1 and 100. You have ${MAX_TRIES} tries.</p>
      </div>
      <div class="guess-form">
        <input type="number" id="guessInput" class="input" min="1" max="100" placeholder="Enter a number…" />
        <button class="btn btn-primary" id="guessBtn">Guess</button>
      </div>
      <p class="game-status" id="guessStatus">Tries left: ${MAX_TRIES}</p>
      <div class="guess-history" id="guessHistory"></div>
      <div class="game-actions" id="guessActions" hidden>
        <button class="btn btn-primary" id="againBtn">Play again</button>
      </div>
      <div class="result-banner" id="guessResult" hidden></div>
    </section>`;

  const input = view.querySelector('#guessInput');
  const btn = view.querySelector('#guessBtn');
  const status = view.querySelector('#guessStatus');
  const historyEl = view.querySelector('#guessHistory');
  const actions = view.querySelector('#guessActions');
  const resultEl = view.querySelector('#guessResult');

  let secret;
  let tries;
  let finished;

  function reset() {
    secret = Math.floor(Math.random() * 100) + 1;
    tries = MAX_TRIES;
    finished = false;
    input.value = '';
    input.disabled = false;
    btn.disabled = false;
    input.focus();
    status.textContent = `Tries left: ${tries}`;
    historyEl.innerHTML = '';
    actions.hidden = true;
    resultEl.hidden = true;
    resultEl.className = 'result-banner';
  }

  function end(result, score, message) {
    finished = true;
    input.disabled = true;
    btn.disabled = true;
    tracker.finish(result, score);
    resultEl.hidden = false;
    resultEl.classList.add(result);
    resultEl.textContent = message;
    actions.hidden = false;
  }

  function guess() {
    if (finished) return;
    const value = Number(input.value);
    if (!Number.isInteger(value) || value < 1 || value > 100) {
      status.textContent = 'Enter a whole number from 1 to 100.';
      return;
    }
    tries -= 1;
    const chip = document.createElement('span');
    if (value === secret) {
      chip.className = 'chip win';
      chip.textContent = `${value}`;
      historyEl.appendChild(chip);
      end('win', tries + 1, `Correct! The number was ${secret}. You got it in ${MAX_TRIES - tries} guesses.`);
      return;
    }
    chip.className = 'chip';
    chip.textContent = `${value} ${value < secret ? '↑' : '↓'}`;
    historyEl.appendChild(chip);

    if (tries <= 0) {
      status.textContent = 'Out of tries.';
      end('loss', 0, `Out of tries! The number was ${secret}.`);
      return;
    }
    status.textContent = `Tries left: ${tries} — go ${value < secret ? 'higher' : 'lower'}.`;
    input.value = '';
    input.focus();
  }

  const onBtn = () => guess();
  const onKey = (e) => {
    if (e.key === 'Enter') guess();
  };
  const onAgain = async () => {
    await tracker.start('guessing');
    reset();
  };

  btn.addEventListener('click', onBtn);
  input.addEventListener('keydown', onKey);
  view.querySelector('#againBtn').addEventListener('click', onAgain);

  reset();
  return () => {
    btn.removeEventListener('click', onBtn);
    input.removeEventListener('keydown', onKey);
  };
}
