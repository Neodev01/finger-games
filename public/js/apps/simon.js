import * as tracker from '../tracker.js';

export const meta = { slug: 'simon', name: 'Simon Says' };

const PADS = [
  { cls: 'green', freq: 329.63 },
  { cls: 'red', freq: 261.63 },
  { cls: 'yellow', freq: 392.0 },
  { cls: 'blue', freq: 523.25 },
];
const WIN_LEVEL = 8;

export function mount(view) {
  view.innerHTML = `
    <section class="game">
      <div class="game-head">
        <h1>Simon Says</h1>
        <p>Watch the sequence, then repeat it. Reach level ${WIN_LEVEL} to win.</p>
      </div>
      <p class="game-status" id="simonStatus">Press start to begin.</p>
      <div class="simon-board" id="simonBoard">
        ${PADS.map(
          (p, i) =>
            `<button class="simon-pad ${p.cls}" data-pad="${i}" aria-label="Pad ${i + 1}"></button>`,
        ).join('')}
        <div class="simon-center" id="simonCenter"><span>Level</span><strong id="simonLevel">0</strong></div>
      </div>
      <div class="game-actions" id="simonActions">
        <button class="btn btn-primary" id="startBtn">Start</button>
      </div>
      <div class="result-banner" id="simonResult" hidden></div>
    </section>`;

  const boardEl = view.querySelector('#simonBoard');
  const pads = [...view.querySelectorAll('.simon-pad')];
  const status = view.querySelector('#simonStatus');
  const levelEl = view.querySelector('#simonLevel');
  const startBtn = view.querySelector('#startBtn');
  const actions = view.querySelector('#simonActions');
  const resultEl = view.querySelector('#simonResult');

  let sequence = [];
  let level = 0;
  let inputIndex = 0;
  let accepting = false;
  let finished = false;
  let timers = [];
  let audio = null;

  function clearTimers() {
    timers.forEach((t) => clearTimeout(t));
    timers = [];
  }

  function beep(freq) {
    if (!audio) return;
    try {
      const osc = audio.createOscillator();
      const gain = audio.createGain();
      osc.frequency.value = freq;
      osc.type = 'sine';
      gain.gain.value = 0.08;
      osc.connect(gain);
      gain.connect(audio.destination);
      osc.start();
      osc.stop(audio.currentTime + 0.18);
    } catch {
      /* ignore audio errors */
    }
  }

  function flash(i, duration = 320) {
    const pad = pads[i];
    pad.classList.add('lit');
    beep(PADS[i].freq);
    const t = setTimeout(() => pad.classList.remove('lit'), duration);
    timers.push(t);
  }

  function showSequence() {
    accepting = false;
    status.textContent = 'Watch the sequence…';
    sequence.forEach((padIndex, idx) => {
      const t = setTimeout(() => flash(padIndex), 520 * idx + 300);
      timers.push(t);
    });
    const done = setTimeout(
      () => {
        inputIndex = 0;
        accepting = true;
        status.textContent = 'Your turn — repeat it!';
      },
      520 * sequence.length + 300,
    );
    timers.push(done);
  }

  function nextLevel() {
    level += 1;
    levelEl.textContent = String(level);
    sequence.push(Math.floor(Math.random() * 4));
    showSequence();
  }

  async function startGame() {
    if (!audio) {
      try {
        audio = new (window.AudioContext || window.webkitAudioContext)();
      } catch {
        audio = null;
      }
    }
    clearTimers();
    finished = false;
    sequence = [];
    level = 0;
    inputIndex = 0;
    accepting = false;
    levelEl.textContent = '0';
    resultEl.hidden = true;
    startBtn.textContent = 'Restart';
    await tracker.start('simon');
    nextLevel();
  }

  function finish(result, message) {
    finished = true;
    accepting = false;
    clearTimers();
    actions.hidden = false;
    resultEl.hidden = false;
    resultEl.className = `result-banner ${result}`;
    resultEl.textContent = message;
    tracker.finish(result, level);
  }

  const onPad = (e) => {
    const pad = e.target.closest('.simon-pad');
    if (!pad) return;
    const i = Number(pad.dataset.pad);
    if (!accepting || finished) {
      flash(i, 200);
      return;
    }
    flash(i, 200);
    if (sequence[inputIndex] !== i) {
      finish('loss', `Wrong pad! You reached level ${level}.`);
      return;
    }
    inputIndex += 1;
    if (inputIndex === sequence.length) {
      accepting = false;
      if (level >= WIN_LEVEL) {
        finish('win', `You reached level ${level} — you win! 🎉`);
        return;
      }
      status.textContent = 'Nice! Next round coming…';
      const t = setTimeout(nextLevel, 900);
      timers.push(t);
    }
  };

  boardEl.addEventListener('click', onPad);
  startBtn.addEventListener('click', startGame);

  return () => {
    boardEl.removeEventListener('click', onPad);
    clearTimers();
    if (audio && typeof audio.close === 'function') {
      try {
        audio.close();
      } catch {
        /* ignore */
      }
    }
  };
}
