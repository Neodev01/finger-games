import * as tracker from '../tracker.js';

export const meta = { slug: 'tictactoe', name: 'Tic-Tac-Toe' };

const LINES = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];

export function mount(view) {
  view.innerHTML = `
    <section class="game">
      <div class="game-head">
        <h1>Tic-Tac-Toe</h1>
        <p>You are <strong>X</strong>. Get three in a row to win.</p>
      </div>
      <div class="ttt-board" id="board">
        ${Array.from({ length: 9 }, (_, i) => `<button class="ttt-cell" data-i="${i}"></button>`).join('')}
      </div>
      <p class="game-status" id="tttStatus">Your move.</p>
      <div class="result-banner" id="tttResult" hidden></div>
      <div class="game-actions" id="tttActions" hidden>
        <button class="btn btn-primary" id="againBtn">Play again</button>
      </div>
    </section>`;

  const cells = [...view.querySelectorAll('.ttt-cell')];
  const status = view.querySelector('#tttStatus');
  const resultEl = view.querySelector('#tttResult');
  const actions = view.querySelector('#tttActions');

  let board;
  let busy;
  let finished;
  let aiTimer = null;

  function winner(b) {
    for (const [a, c, d] of LINES) {
      if (b[a] && b[a] === b[c] && b[a] === b[d]) return { mark: b[a], line: [a, c, d] };
    }
    return b.includes(null) ? null : { mark: 'draw', line: [] };
  }

  function paint() {
    cells.forEach((cell, i) => {
      const v = board[i];
      cell.textContent = v || '';
      cell.classList.toggle('x', v === 'X');
      cell.classList.toggle('o', v === 'O');
      cell.disabled = Boolean(v) || busy || finished;
    });
  }

  function finishRound(w) {
    finished = true;
    paint();
    actions.hidden = false;
    resultEl.hidden = false;
    if (w.mark === 'X') {
      resultEl.className = 'result-banner win';
      resultEl.textContent = 'You win! 🎉';
      tracker.finish('win');
    } else if (w.mark === 'O') {
      resultEl.className = 'result-banner loss';
      resultEl.textContent = 'Computer wins. Try again!';
      tracker.finish('loss');
    } else {
      resultEl.className = 'result-banner draw';
      resultEl.textContent = "It's a draw.";
      tracker.finish('draw');
    }
  }

  function checkEnd() {
    const w = winner(board);
    if (w) {
      finishRound(w);
      return true;
    }
    return false;
  }

  function bestMove() {
    const empties = board.map((v, i) => (v ? null : i)).filter((i) => i !== null);
    for (const line of LINES) {
      const marks = line.map((i) => board[i]);
      if (marks.filter((m) => m === 'O').length === 2 && marks.includes(null)) {
        return line[marks.indexOf(null)];
      }
    }
    for (const line of LINES) {
      const marks = line.map((i) => board[i]);
      if (marks.filter((m) => m === 'X').length === 2 && marks.includes(null)) {
        return line[marks.indexOf(null)];
      }
    }
    if (board[4] === null) return 4;
    const corners = [0, 2, 6, 8].filter((i) => board[i] === null);
    if (corners.length) return corners[Math.floor(Math.random() * corners.length)];
    return empties[Math.floor(Math.random() * empties.length)];
  }

  function aiMove() {
    const move = bestMove();
    if (move === undefined) return;
    board[move] = 'O';
    busy = false;
    paint();
    if (checkEnd()) return;
    status.textContent = 'Your move.';
  }

  const onCell = (e) => {
    const cell = e.target.closest('.ttt-cell');
    if (!cell) return;
    const i = Number(cell.dataset.i);
    if (finished || busy || board[i]) return;
    board[i] = 'X';
    paint();
    if (checkEnd()) return;
    busy = true;
    status.textContent = 'Computer is thinking…';
    paint();
    aiTimer = setTimeout(aiMove, 380);
  };

  async function replay() {
    await tracker.start('tictactoe');
    board = Array(9).fill(null);
    busy = false;
    finished = false;
    status.textContent = 'Your move.';
    resultEl.hidden = true;
    actions.hidden = true;
    paint();
  }

  const boardEl = view.querySelector('#board');
  boardEl.addEventListener('click', onCell);
  view.querySelector('#againBtn').addEventListener('click', replay);

  board = Array(9).fill(null);
  busy = false;
  finished = false;
  paint();

  return () => {
    boardEl.removeEventListener('click', onCell);
    if (aiTimer) clearTimeout(aiTimer);
  };
}
