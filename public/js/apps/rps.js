import * as tracker from '../tracker.js';

export const meta = { slug: 'rps', name: 'Rock Paper Scissors' };

const CHOICES = {
  rock: { emoji: '✊', label: 'Rock', beats: 'scissors' },
  paper: { emoji: '✋', label: 'Paper', beats: 'rock' },
  scissors: { emoji: '✌️', label: 'Scissors', beats: 'paper' },
};
const ORDER = ['rock', 'paper', 'scissors'];
const TARGET = 3;

export function mount(view) {
  view.innerHTML = `
    <section class="game">
      <div class="game-head">
        <h1>Rock Paper Scissors</h1>
        <p>First to ${TARGET} wins takes the match.</p>
      </div>
      <div class="rps-score">
        <div class="score-box"><span class="score-label">You</span><span class="score-num" id="youScore">0</span></div>
        <span class="rps-vs">vs</span>
        <div class="score-box"><span class="score-label">Computer</span><span class="score-num" id="aiScore">0</span></div>
      </div>
      <div class="rps-choices" id="choices">
        ${ORDER.map(
          (c) =>
            `<button class="rps-btn" data-choice="${c}"><span class="rps-emoji">${CHOICES[c].emoji}</span><span>${CHOICES[c].label}</span></button>`,
        ).join('')}
      </div>
      <p class="game-status" id="rpsStatus">Pick your move.</p>
      <div class="result-banner" id="rpsResult" hidden></div>
      <div class="game-actions" id="rpsActions" hidden>
        <button class="btn btn-primary" id="againBtn">Play again</button>
      </div>
    </section>`;

  const youEl = view.querySelector('#youScore');
  const aiEl = view.querySelector('#aiScore');
  const status = view.querySelector('#rpsStatus');
  const resultEl = view.querySelector('#rpsResult');
  const actions = view.querySelector('#rpsActions');
  const choices = view.querySelector('#choices');

  let you = 0;
  let ai = 0;
  let finished = false;

  function reset() {
    you = 0;
    ai = 0;
    finished = false;
    youEl.textContent = '0';
    aiEl.textContent = '0';
    status.textContent = 'Pick your move.';
    resultEl.hidden = true;
    actions.hidden = true;
    choices.querySelectorAll('button').forEach((b) => (b.disabled = false));
  }

  function decide(a, b) {
    if (a === b) return 'tie';
    return CHOICES[a].beats === b ? 'you' : 'ai';
  }

  function play(playerChoice) {
    if (finished) return;
    const aiChoice = ORDER[Math.floor(Math.random() * ORDER.length)];
    const outcome = decide(playerChoice, aiChoice);
    if (outcome === 'you') you += 1;
    else if (outcome === 'ai') ai += 1;
    youEl.textContent = String(you);
    aiEl.textContent = String(ai);

    const line =
      outcome === 'tie'
        ? `Both chose ${CHOICES[playerChoice].label}. Tie round.`
        : outcome === 'you'
          ? `${CHOICES[playerChoice].label} beats ${CHOICES[aiChoice].label} — you win the round!`
          : `${CHOICES[aiChoice].label} beats ${CHOICES[playerChoice].label} — computer wins the round.`;
    status.textContent = line;

    if (you >= TARGET || ai >= TARGET) {
      finished = true;
      choices.querySelectorAll('button').forEach((b) => (b.disabled = true));
      actions.hidden = false;
      resultEl.hidden = false;
      const won = you >= TARGET;
      resultEl.className = `result-banner ${won ? 'win' : 'loss'}`;
      resultEl.textContent = won
        ? `You won the match ${you}–${ai}!`
        : `Computer won the match ${ai}–${you}.`;
      tracker.finish(won ? 'win' : 'loss', won ? you : ai);
    }
  }

  const onChoice = (e) => {
    const btn = e.target.closest('.rps-btn');
    if (btn) play(btn.dataset.choice);
  };
  const onAgain = async () => {
    await tracker.start('rps');
    reset();
  };

  choices.addEventListener('click', onChoice);
  view.querySelector('#againBtn').addEventListener('click', onAgain);
  reset();
  return () => choices.removeEventListener('click', onChoice);
}
