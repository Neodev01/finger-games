import { auth, logout } from '../auth.js';
import { escapeHtml, initials, parseDbDate } from '../util.js';

export function renderProfile(view) {
  const user = auth.user || {};
  const displayName = user.displayName || user.username || 'Player';
  const joined = parseDbDate(user.createdAt);

  view.innerHTML = `
    <section class="page">
      <div class="page-head">
        <h1>Profile</h1>
        <p class="subtitle">Your account details.</p>
      </div>
      <div class="panel profile-panel">
        <div class="profile-hero">
          <div class="avatar avatar-lg">${escapeHtml(initials(displayName))}</div>
          <div>
            <h2 class="profile-name-lg">${escapeHtml(displayName)}</h2>
            <p class="muted">@${escapeHtml(user.username || '')}</p>
          </div>
        </div>
        <dl class="profile-list">
          <div><dt>Username</dt><dd>${escapeHtml(user.username || '—')}</dd></div>
          <div><dt>Display name</dt><dd>${escapeHtml(displayName)}</dd></div>
          <div><dt>Member since</dt><dd>${
            joined ? joined.toLocaleDateString(undefined, { dateStyle: 'medium' }) : '—'
          }</dd></div>
        </dl>
        <button class="btn btn-danger" id="logoutBtn">Log out</button>
      </div>
    </section>`;

  view.querySelector('#logoutBtn').addEventListener('click', async () => {
    await logout();
    window.location.hash = '#/login';
  });
}
