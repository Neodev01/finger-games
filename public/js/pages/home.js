import { api } from '../api.js';
import { auth } from '../auth.js';
import { escapeHtml } from '../util.js';

const ICONS = {
  bulb: '💡',
  target: '🎯',
  grid: '🧩',
  bolt: '⚡',
  cards: '🃏',
  hash: '⭕',
  hand: '✊',
  dots: '🔴',
};

export async function renderHome(view) {
  const name = auth.user?.displayName || auth.user?.username || 'player';

  let apps = [];
  try {
    const data = await api.get('/api/apps');
    apps = data.apps || [];
  } catch (err) {
    view.innerHTML = `<div class="empty-state"><p>Could not load apps: ${escapeHtml(
      err.message,
    )}</p></div>`;
    return;
  }

  const cards = apps
    .map(
      (app) => `
      <button class="app-card" data-slug="${escapeHtml(app.slug)}" style="--accent: ${escapeHtml(
        app.color,
      )}">
        <span class="app-icon">${ICONS[app.icon] || '🎮'}</span>
        <span class="app-category">${escapeHtml(app.category)}</span>
        <span class="app-name">${escapeHtml(app.name)}</span>
        <span class="app-desc">${escapeHtml(app.description)}</span>
        <span class="app-cta">Play <span class="arrow">&rarr;</span></span>
      </button>`,
    )
    .join('');

  view.innerHTML = `
    <section class="page">
      <div class="page-head">
        <p class="eyebrow">Welcome back, ${escapeHtml(name)}</p>
        <h1>Pick a mini-app to play</h1>
        <p class="subtitle">Everything you play is tracked. Check your Play Stat anytime.</p>
      </div>
      <div class="card-grid">${cards}</div>
    </section>`;

  view.querySelectorAll('.app-card').forEach((card) => {
    card.addEventListener('click', () => {
      if (card.classList.contains('is-activating')) return;
      card.classList.add('is-activating');
      setTimeout(() => {
        window.location.hash = `#/play/${card.dataset.slug}`;
      }, 280);
    });
  });
}
