import * as tracker from '../tracker.js';

export const meta = { slug: 'game2048', name: '2048 Lite' };

const SIZE = 4;
const WIN_TILE = 2048;

function emptyBoard() {
  return Array.from({ length: SIZE }, () => Array(SIZE).fill(0));
}
function clone(b) {
  return b.map((r) => [...r]);
}
function transpose(b) {
  return b[0].map((_, c) => b.map((r) => r[c]));
}
function reverseRows(b) {
  return b.map((r) => [...r].reverse());
}
function slideLine(line) {
  const vals = line.filter((v) => v);
  const out = [];
  let gain = 0;
  for (let i = 0; i < vals.length; i += 1) {
    if (vals[i] === vals[i + 1]) {
      const v = vals[i] * 2;
      out.push(v);
      gain += v;
      i += 1;
    } else {
      out.push(vals[i]);
    }
  }
  while (out.length < SIZE) out.push(0);
  return { row: out, gain };
}
function applyLeft(b) {
  let gain = 0;
  const nb = b.map((row) => {
    const r = slideLine(row);
    gain += r.gain;
    return r.row;
  });
  return { board: nb, gain };
}
function canMove(b) {
  for (let r = 0; r < SIZE; r += 1) {
    for (let c = 0; c < SIZE; c += 1) {
      if (b[r][c] === 0) return true;
      if (c + 1 < SIZE && b[r][c] === b[r][c + 1]) return true;
      if (r + 1 < SIZE && b[r][c] === b[r + 1][c]) return true;
    }
  }
  return false;
}

export function mount(view) {
  view.innerHTML = `
    <section class="game">
      <div class="game-head">
        <h1>2048 Lite</h1>
        <p>Merge tiles to reach <strong>2048</strong>. Use arrow keys or the pad below.</p>
      </div>
      <div class="g2048-meta">
        <span>Score: <strong id="g2048Score">0</strong></span>
      </div>
      <div class="g2048-board" id="g2048Board"></div>
      <div class="g2048-controls">
        <button class="btn btn-ghost" data-dir="up">↑</button>
        <div>
          <button class="btn btn-ghost" data-dir="left">←</button>
          <button class="btn btn-ghost" data-dir="down">↓</button>
          <button class="btn btn-ghost" data-dir="right">→</button>
        </div>
      </div>
      <div class="result-banner" id="g2048Result" hidden></div>
      <div class="game-actions" id="g2048Actions" hidden>
        <button class="btn btn-primary" id="againBtn">Play again</button>
      </div>
    </section>`;

  const boardEl = view.querySelector('#g2048Board');
  const scoreEl = view.querySelector('#g2048Score');
  const resultEl = view.querySelector('#g2048Result');
  const actions = view.querySelector('#g2048Actions');

  let board;
  let score;
  let finished;

  boardEl.innerHTML = Array.from(
    { length: SIZE * SIZE },
    () => `<div class="g2048-tile"></div>`,
  ).join('');
  const tiles = [...boardEl.children];

  function render() {
    let i = 0;
    for (let r = 0; r < SIZE; r += 1) {
      for (let c = 0; c < SIZE; c += 1) {
        const v = board[r][c];
        const tile = tiles[i];
        tile.textContent = v ? String(v) : '';
        tile.className = `g2048-tile${v ? ` v-${v > 2048 ? 'super' : v}` : ''}`;
        i += 1;
      }
    }
    scoreEl.textContent = String(score);
  }

  function spawn() {
    const empties = [];
    for (let r = 0; r < SIZE; r += 1) {
      for (let c = 0; c < SIZE; c += 1) {
        if (board[r][c] === 0) empties.push([r, c]);
      }
    }
    if (!empties.length) return;
    const [r, c] = empties[Math.floor(Math.random() * empties.length)];
    board[r][c] = Math.random() < 0.9 ? 2 : 4;
  }

  function finish(result, message) {
    finished = true;
    resultEl.hidden = false;
    resultEl.className = `result-banner ${result}`;
    resultEl.textContent = message;
    actions.hidden = false;
    tracker.finish(result, score);
  }

  function checkState() {
    let highest = 0;
    for (const row of board) for (const v of row) highest = Math.max(highest, v);
    if (highest >= WIN_TILE) {
      finish('win', `You reached ${WIN_TILE}! Final score ${score}. 🎉`);
      return true;
    }
    if (!canMove(board)) {
      finish('loss', `No moves left. Final score ${score}.`);
      return true;
    }
    return false;
  }

  function move(dir) {
    if (finished) return;
    const before = clone(board);
    let work = clone(board);
    let gain = 0;

    if (dir === 'left') {
      const res = applyLeft(work);
      work = res.board;
      gain += res.gain;
    } else if (dir === 'right') {
      const res = applyLeft(reverseRows(work));
      work = reverseRows(res.board);
      gain += res.gain;
    } else if (dir === 'up') {
      const res = applyLeft(transpose(work));
      work = transpose(res.board);
      gain += res.gain;
    } else if (dir === 'down') {
      const res = applyLeft(reverseRows(transpose(work)));
      work = transpose(reverseRows(res.board));
      gain += res.gain;
    }

    const changed = JSON.stringify(work) !== JSON.stringify(before);
    if (!changed) return;
    board = work;
    score += gain;
    spawn();
    render();
    checkState();
  }

  async function replay() {
    await tracker.start('game2048');
    board = emptyBoard();
    score = 0;
    finished = false;
    resultEl.hidden = true;
    actions.hidden = true;
    spawn();
    spawn();
    render();
  }

  const onKey = (e) => {
    const map = {
      ArrowLeft: 'left',
      ArrowRight: 'right',
      ArrowUp: 'up',
      ArrowDown: 'down',
      a: 'left',
      d: 'right',
      w: 'up',
      s: 'down',
    };
    const dir = map[e.key];
    if (dir) {
      e.preventDefault();
      move(dir);
    }
  };

  const onPad = (e) => {
    const btn = e.target.closest('[data-dir]');
    if (btn) move(btn.dataset.dir);
  };

  window.addEventListener('keydown', onKey);
  view.querySelector('.g2048-controls').addEventListener('click', onPad);
  view.querySelector('#againBtn').addEventListener('click', replay);

  board = emptyBoard();
  score = 0;
  finished = false;
  spawn();
  spawn();
  render();
  resultEl.hidden = true;

  return () => {
    window.removeEventListener('keydown', onKey);
  };
}
