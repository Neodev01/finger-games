import * as tracker from '../tracker.js';

export const meta = { slug: 'lightbulb', name: 'Light Bulb' };

export function mount(view) {
  view.innerHTML = `
    <section class="game lightbulb-game" id="lightbulbGame">
      <div class="game-head">
        <h1>Light Bulb</h1>
        <p>Click the bulb to switch it on and off.</p>
      </div>
      <button class="bulb" id="bulb" aria-pressed="false" aria-label="Toggle light bulb">
        <span class="bulb-glow"></span>
        <span class="bulb-glass"></span>
        <span class="bulb-filament"></span>
        <span class="bulb-base"></span>
      </button>
      <p class="game-hint" id="bulbCount">Switched 0 times</p>
      <p class="game-hint subtle">Time spent here is tracked automatically.</p>
    </section>`;

  const game = view.querySelector('#lightbulbGame');
  const bulb = view.querySelector('#bulb');
  const countEl = view.querySelector('#bulbCount');
  let count = 0;
  let on = false;

  const onClick = () => {
    on = !on;
    count += 1;
    bulb.classList.toggle('on', on);
    game.classList.toggle('lit', on);
    bulb.setAttribute('aria-pressed', String(on));
    countEl.textContent = `Switched ${count} time${count === 1 ? '' : 's'}`;
  };

  bulb.addEventListener('click', onClick);
  return () => bulb.removeEventListener('click', onClick);
}
