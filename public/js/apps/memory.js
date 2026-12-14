import * as tracker from '../tracker.js';

export const meta = { slug: 'memory', name: 'Memory Match' };

const SYMBOLS = ['🍎', '🚀', '🎧', '🐳', '🌵', '⚽', '🎲', '💎'];
const LIMIT = 90;

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function mount(view) {
  view.innerHTML = `
    <section class="game">
      <div class="game-head">
        <h1>Memory Match</h1>
        <p>Match all 8 pairs before the timer runs out.</p>
      </div>
      <div class="memory-meta">
        <span>Pairs: <strong id="memPairs">0 / 8</strong></span>
        <span>Time: <strong id="memTime">0s</strong></span>
      </div>
      <div class="memory-board" id="memBoard"></div>
      <div class="result-banner" id="memResult" hidden></div>
      <div class="game-actions" id="memActions" hidden>
        <button class="btn btn-primary" id="againBtn">Play again</button>
      </div>
    </section>`;

  const boardEl = view.querySelector('#memBoard');
  const pairsEl = view.querySelector('#memPairs');
  const timeEl = view.querySelector('#memTime');
  const resultEl = view.querySelector('#memResult');
  const actions = view.querySelector('#memActions');

  let deck = [];
  let flipped = new Set();
  let matched = new Set();
  let locked = false;
  let finished = false;
  let started = false;
  let elapsed = 0;
  let tick = null;
  let flipTimer = null;

  function buildBoard() {
    boardEl.innerHTML = deck
      .map(
        (s, i) =>
          `<button class="mem-card" data-i="${i}"><span class="mem-face">?</span></button>`,
      )
      .join('');
  }

  function render() {
    [...boardEl.children].forEach((card, i) => {
      const open = flipped.has(i) || matched.has(i);
      card.classList.toggle('open', open);
      card.classList.toggle('matched', matched.has(i));
      card.querySelector('.mem-face').textContent = open ? deck[i] : '?';
    });
    pairsEl.textContent = `${matched.size / 2} / 8`;
  }

  function stopTimers() {
    if (tick) clearInterval(tick);
    if (flipTimer) clearTimeout(flipTimer);
    tick = null;
    flipTimer = null;
  }

  function end(result, message) {
    finished = true;
    stopTimers();
    resultEl.hidden = false;
    resultEl.className = `result-banner ${result}`;
    resultEl.textContent = message;
    actions.hidden = false;
    tracker.finish(result, elapsed);
  }

  function startTimer() {
    started = true;
    tick = setInterval(() => {
      if (finished) return;
      elapsed += 1;
      timeEl.textContent = `${elapsed}s`;
      if (elapsed >= LIMIT) {
        end('loss', `Time's up! You matched ${matched.size / 2} of 8 pairs.`);
      }
    }, 1000);
  }

  function flip(i) {
    if (finished || locked || matched.has(i) || flipped.has(i)) return;
    if (!started) startTimer();
    flipped.add(i);
    render();

    if (flipped.size !== 2) return;

    const [a, b] = [...flipped];
    if (deck[a] === deck[b]) {
      matched.add(a);
      matched.add(b);
      flipped.clear();
      render();
      if (matched.size === deck.length) {
        end('win', `All pairs matched in ${elapsed}s! 🎉`);
      }
    } else {
      locked = true;
      flipTimer = setTimeout(() => {
        flipped.clear();
        locked = false;
        render();
      }, 750);
    }
  }

  const onCard = (e) => {
    const card = e.target.closest('.mem-card');
    if (card) flip(Number(card.dataset.i));
  };

  async function replay() {
    await tracker.start('memory');
    deck = shuffle([...SYMBOLS, ...SYMBOLS]);
    flipped = new Set();
    matched = new Set();
    locked = false;
    finished = false;
    started = false;
    elapsed = 0;
    timeEl.textContent = '0s';
    resultEl.hidden = true;
    actions.hidden = true;
    stopTimers();
    buildBoard();
    render();
  }

  boardEl.addEventListener('click', onCard);
  view.querySelector('#againBtn').addEventListener('click', replay);

  deck = shuffle([...SYMBOLS, ...SYMBOLS]);
  buildBoard();
  render();

  return () => {
    boardEl.removeEventListener('click', onCard);
    stopTimers();
  };
}
