import { api } from '../api.js';
import { barChart, donutChart } from '../charts.js';
import {
  escapeHtml,
  fmtDateTime,
  fmtDuration,
  resultMeta,
} from '../util.js';

let page = 1;
let filter = '';

function statCard(label, value, icon) {
  return `
    <div class="stat-card">
      <span class="stat-icon">${icon}</span>
      <span class="stat-value">${escapeHtml(value)}</span>
      <span class="stat-label">${escapeHtml(label)}</span>
    </div>`;
}

export async function renderStats(view) {
  page = 1;
  filter = '';

  view.innerHTML = `<div class="page loading-page"><div class="spinner"></div><p>Loading your stats…</p></div>`;

  let summary;
  let charts;
  try {
    [summary, charts] = await Promise.all([
      api.get('/api/stats/summary'),
      api.get('/api/stats/charts'),
    ]);
  } catch (err) {
    view.innerHTML = `<div class="empty-state"><p>Could not load stats: ${escapeHtml(
      err.message,
    )}</p></div>`;
    return;
  }

  const { totals, results, winRate, perApp } = summary;
  const maxAppSeconds = Math.max(1, ...perApp.map((a) => a.totalSeconds));

  const dayData = charts.last7Days.map((d) => ({
    label: new Date(`${d.date}T00:00:00`).toLocaleDateString(undefined, {
      weekday: 'short',
    }),
    value: d.seconds,
  }));

  const perAppRows = perApp.length
    ? perApp
        .map(
          (a) => `
        <tr>
          <td>
            <span class="app-dot" style="background:${escapeHtml(a.color)}"></span>
            <span class="app-cell-name">${escapeHtml(a.name)}</span>
          </td>
          <td>
            <div class="mini-bar"><span style="width:${Math.max(
              4,
              Math.round((a.totalSeconds / maxAppSeconds) * 100),
            )}%;background:${escapeHtml(a.color)}"></span></div>
            <span class="cell-sub">${fmtDuration(a.totalSeconds)}</span>
          </td>
          <td>${a.sessions}</td>
          <td>
            <span class="wl win">${a.wins}W</span>
            <span class="wl loss">${a.losses}L</span>
            <span class="wl draw">${a.draws}D</span>
          </td>
          <td>${a.winRate}%</td>
        </tr>`,
        )
        .join('')
    : `<tr><td colspan="5" class="table-empty">No games played yet.</td></tr>`;

  const filterOptions =
    `<option value="">All apps</option>` +
    perApp
      .map((a) => `<option value="${escapeHtml(a.slug)}">${escapeHtml(a.name)}</option>`)
      .join('');

  view.innerHTML = `
    <section class="page">
      <div class="page-head">
        <h1>Play Stat</h1>
        <p class="subtitle">Your time, history and results across every mini-app.</p>
      </div>

      <div class="stat-grid">
        ${statCard('Total time played', fmtDuration(totals.totalSeconds), '⏱️')}
        ${statCard('Today', fmtDuration(totals.todaySeconds), '📅')}
        ${statCard('Sessions', String(totals.totalSessions), '🎮')}
        ${statCard('Win rate', `${winRate}%`, '🏆')}
        ${statCard('Longest session', fmtDuration(totals.longestSession), '🔥')}
      </div>

      <div class="charts-grid">
        <div class="panel">
          <h2>Last 7 days</h2>
          <p class="panel-sub">Time played each day</p>
          ${barChart(dayData)}
        </div>
        <div class="panel">
          <h2>Results</h2>
          <p class="panel-sub">All finished sessions</p>
          ${donutChart(results)}
        </div>
      </div>

      <div class="panel">
        <h2>Per-app breakdown</h2>
        <p class="panel-sub">Where your time went and how you did</p>
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr><th>App</th><th>Time</th><th>Sessions</th><th>Results</th><th>Win rate</th></tr>
            </thead>
            <tbody>${perAppRows}</tbody>
          </table>
        </div>
      </div>

      <div class="panel">
        <div class="panel-head-row">
          <div>
            <h2>Session history</h2>
            <p class="panel-sub">Every app you opened, newest first</p>
          </div>
          <select id="historyFilter" class="select">${filterOptions}</select>
        </div>
        <div id="historyBox"></div>
      </div>
    </section>`;

  view.querySelector('#historyFilter').addEventListener('change', (e) => {
    filter = e.target.value;
    page = 1;
    loadHistory(view);
  });

  view.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-page]');
    if (!btn || btn.disabled) return;
    const target = btn.getAttribute('data-page');
    if (target === 'prev') page = Math.max(1, page - 1);
    else page += 1;
    loadHistory(view);
  });

  await loadHistory(view);
}

function historyMarkup(data) {
  const rows = data.history.length
    ? data.history
        .map((h) => {
          const rm = resultMeta(h.result);
          return `
        <tr>
          <td>
            <span class="app-dot" style="background:${escapeHtml(h.color)}"></span>
            <span class="app-cell-name">${escapeHtml(h.name)}</span>
          </td>
          <td class="muted">${fmtDateTime(h.startedAt)}</td>
          <td>${fmtDuration(h.durationSeconds)}</td>
          <td><span class="badge ${rm.cls}">${rm.label}</span></td>
          <td>${h.score === null ? '—' : escapeHtml(String(h.score))}</td>
        </tr>`;
        })
        .join('')
    : `<tr><td colspan="5" class="table-empty">No sessions recorded yet.</td></tr>`;

  return `
    <div class="table-wrap">
      <table class="data-table">
        <thead>
          <tr><th>App</th><th>When</th><th>Duration</th><th>Result</th><th>Score</th></tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
    </div>
    <div class="pager">
      <button class="btn btn-ghost" data-page="prev" ${data.page <= 1 ? 'disabled' : ''}>&larr; Prev</button>
      <span class="pager-info">Page ${data.page} of ${data.totalPages} &middot; ${data.total} sessions</span>
      <button class="btn btn-ghost" data-page="next" ${
        data.page >= data.totalPages ? 'disabled' : ''
      }>Next &rarr;</button>
    </div>`;
}

async function loadHistory(view) {
  const box = view.querySelector('#historyBox');
  if (!box) return;
  box.innerHTML = `<div class="loading-inline">Loading history…</div>`;
  try {
    const q = new URLSearchParams({ page: String(page), limit: '8' });
    if (filter) q.set('app', filter);
    const data = await api.get(`/api/stats/history?${q.toString()}`);
    if (page > data.totalPages) {
      page = data.totalPages;
      return loadHistory(view);
    }
    box.innerHTML = historyMarkup(data);
  } catch (err) {
    box.innerHTML = `<div class="table-empty">Could not load history: ${escapeHtml(
      err.message,
    )}</div>`;
  }
}
