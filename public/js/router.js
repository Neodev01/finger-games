import { auth, loadUser, login, signup } from './auth.js';
import * as tracker from './tracker.js';
import { registry } from './apps/index.js';
import { renderHome } from './pages/home.js';
import { renderStats } from './pages/stats.js';
import { renderProfile } from './pages/profile.js';
import { escapeHtml, initials } from './util.js';

const app = document.getElementById('app');
let cleanup = null;

function setTitle(text) {
  const el = document.getElementById('topbarTitle');
  if (el) el.textContent = text;
  document.title = `${text} · PlayHub`;
}

function updateNav(routeName) {
  document.querySelectorAll('.nav-link').forEach((link) => {
    link.classList.toggle('active', link.dataset.route === routeName);
  });
}

function ensureLayout() {
  if (document.getElementById('view')) return;

  const user = auth.user || {};
  const name = user.displayName || user.username || 'Player';

  app.innerHTML = `
    <div class="layout">
      <aside class="sidebar" id="sidebar">
        <div class="brand">
          <span class="brand-mark">◈</span>
          <span class="brand-name">PlayHub</span>
        </div>
        <nav class="nav">
          <a class="nav-link" href="#/" data-route="home"><span class="nav-ico">🏠</span> Home</a>
          <a class="nav-link" href="#/stats" data-route="stats"><span class="nav-ico">📊</span> Play Stat</a>
        </nav>
        <div class="sidebar-footer">
          Pick a card to play. Your time and results are saved automatically.
        </div>
      </aside>
      <div class="sidebar-backdrop" id="backdrop"></div>
      <div class="main">
        <header class="topbar">
          <button class="icon-btn menu-toggle" id="menuToggle" aria-label="Toggle menu">☰</button>
          <h1 class="topbar-title" id="topbarTitle">Home</h1>
          <a class="profile-btn" href="#/profile" aria-label="Open profile">
            <span class="avatar">${escapeHtml(initials(name))}</span>
            <span class="profile-name">${escapeHtml(name)}</span>
          </a>
        </header>
        <main class="view" id="view"></main>
      </div>
    </div>`;

  const sidebar = document.getElementById('sidebar');
  const backdrop = document.getElementById('backdrop');
  const closeMenu = () => {
    sidebar.classList.remove('open');
    backdrop.classList.remove('show');
  };

  document.getElementById('menuToggle').addEventListener('click', () => {
    sidebar.classList.toggle('open');
    backdrop.classList.toggle('show');
  });
  backdrop.addEventListener('click', closeMenu);
  sidebar.querySelectorAll('.nav-link').forEach((a) => a.addEventListener('click', closeMenu));
}

function renderAuth(mode) {
  const isLogin = mode === 'login';
  app.innerHTML = `
    <div class="auth-wrap">
      <div class="auth-card">
        <div class="auth-brand"><span class="brand-mark">◈</span> PlayHub</div>
        <p class="auth-tagline">Play mini games. Track everything.</p>
        <div class="auth-tabs">
          <a class="auth-tab ${isLogin ? 'active' : ''}" href="#/login">Log in</a>
          <a class="auth-tab ${!isLogin ? 'active' : ''}" href="#/signup">Sign up</a>
        </div>
        <form class="auth-form" id="authForm" autocomplete="on">
          <label class="field">
            <span>Username</span>
            <input class="input" name="username" autocomplete="username" required minlength="3" maxlength="20" />
          </label>
          ${
            isLogin
              ? ''
              : `<label class="field"><span>Display name</span>
                   <input class="input" name="displayName" maxlength="60" placeholder="Optional" /></label>`
          }
          <label class="field">
            <span>Password</span>
            <input class="input" name="password" type="password" autocomplete="${
              isLogin ? 'current-password' : 'new-password'
            }" required minlength="6" />
          </label>
          <div class="auth-error" id="authError" hidden></div>
          <button class="btn btn-primary btn-block" type="submit">${isLogin ? 'Log in' : 'Create account'}</button>
        </form>
        ${
          isLogin
            ? `<button class="btn btn-ghost btn-block demo-btn" id="demoBtn">Use demo account (demo / demo123)</button>`
            : ''
        }
      </div>
    </div>`;

  const form = document.getElementById('authForm');
  const errorEl = document.getElementById('authError');

  function showError(msg) {
    errorEl.textContent = msg;
    errorEl.hidden = false;
  }

  async function submit(username, password, displayName) {
    errorEl.hidden = true;
    try {
      if (isLogin) await login(username, password);
      else await signup(username, password, displayName || username);
      window.location.hash = '#/';
    } catch (err) {
      showError(err.message);
    }
  }

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const data = new FormData(form);
    submit(
      String(data.get('username') || '').trim(),
      String(data.get('password') || ''),
      String(data.get('displayName') || '').trim(),
    );
  });

  const demoBtn = document.getElementById('demoBtn');
  if (demoBtn) {
    demoBtn.addEventListener('click', () => submit('demo', 'demo123'));
  }
}

function notFound() {
  return `<div class="empty-state"><h2>Page not found</h2><p><a class="link" href="#/">Back home</a></p></div>`;
}

async function handle() {
  const raw = window.location.hash.replace(/^#/, '');
  const parts = raw.split('/').filter(Boolean);
  const name = parts[0] || '';
  const isAuth = name === 'login' || name === 'signup';

  if (!auth.user && !isAuth) {
    window.location.hash = '#/login';
    return;
  }
  if (auth.user && isAuth) {
    window.location.hash = '#/';
    return;
  }

  if (cleanup) {
    try {
      cleanup();
    } catch {
      /* ignore */
    }
    cleanup = null;
  }
  await tracker.abandon();

  if (isAuth) {
    renderAuth(name);
    return;
  }

  ensureLayout();
  const view = document.getElementById('view');
  view.innerHTML = '';

  if (name === '') {
    setTitle('Home');
    updateNav('home');
    await renderHome(view);
    return;
  }

  if (name === 'stats') {
    setTitle('Play Stat');
    updateNav('stats');
    await renderStats(view);
    return;
  }

  if (name === 'profile') {
    setTitle('Profile');
    updateNav('');
    renderProfile(view);
    return;
  }

  if (name === 'play' && parts[1]) {
    const slug = parts[1];
    const mod = registry[slug];
    if (!mod) {
      setTitle('Not found');
      view.innerHTML = notFound();
      return;
    }
    setTitle(mod.meta.name);
    updateNav('');
    await tracker.start(slug);
    cleanup = mod.mount(view) || null;
    return;
  }

  setTitle('Not found');
  view.innerHTML = notFound();
}

export async function init() {
  await loadUser();
  window.addEventListener('hashchange', handle);
  await handle();
}
