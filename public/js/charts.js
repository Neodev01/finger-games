import { fmtDuration } from './util.js';

export function barChart(data) {
  const W = 360;
  const H = 190;
  const padL = 10;
  const padR = 10;
  const padT = 24;
  const padB = 30;
  const innerW = W - padL - padR;
  const baseY = H - padB;
  const maxH = baseY - padT;
  const n = Math.max(1, data.length);
  const gap = 12;
  const bw = (innerW - gap * (n - 1)) / n;
  const max = Math.max(1, ...data.map((d) => d.value));

  const bars = data
    .map((d, i) => {
      const x = padL + i * (bw + gap);
      const h = Math.max(d.value > 0 ? 4 : 0, (d.value / max) * maxH);
      const y = baseY - h;
      const label = d.value > 0 ? `<text x="${x + bw / 2}" y="${y - 6}" class="chart-value" text-anchor="middle">${fmtDuration(d.value)}</text>` : '';
      return `
        <g>
          <rect x="${x}" y="${y}" width="${bw}" height="${h}" rx="6" class="chart-bar"></rect>
          ${label}
          <text x="${x + bw / 2}" y="${H - 10}" class="chart-axis" text-anchor="middle">${d.label}</text>
        </g>`;
    })
    .join('');

  return `<svg class="chart chart-bar-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Time played over the last 7 days">
      <line x1="${padL}" y1="${baseY}" x2="${W - padR}" y2="${baseY}" class="chart-baseline"></line>
      ${bars}
    </svg>`;
}

const DONUT_COLORS = {
  win: '#25c26e',
  loss: '#ff5d6c',
  draw: '#a56bff',
  opened: '#4f9dff',
};

export function donutChart(results) {
  const entries = [
    ['win', 'Win'],
    ['loss', 'Loss'],
    ['draw', 'Draw'],
    ['opened', 'Played'],
  ].map(([key, label]) => ({ key, label, value: results[key] || 0, color: DONUT_COLORS[key] }));

  const total = entries.reduce((sum, e) => sum + e.value, 0);
  const R = 52;
  const CIRC = 2 * Math.PI * R;
  let offset = 0;

  const segments = entries
    .filter((e) => e.value > 0)
    .map((e) => {
      const frac = e.value / total;
      const len = frac * CIRC;
      const seg = `<circle cx="70" cy="70" r="${R}" fill="none" stroke="${e.color}"
          stroke-width="18" stroke-linecap="butt"
          stroke-dasharray="${len} ${CIRC - len}"
          stroke-dashoffset="${-offset}"
          transform="rotate(-90 70 70)"></circle>`;
      offset += len;
      return seg;
    })
    .join('');

  const empty = total === 0;
  const ring = empty
    ? `<circle cx="70" cy="70" r="${R}" fill="none" stroke="#2a3350" stroke-width="18"></circle>`
    : segments;

  const legend = entries
    .map(
      (e) => `<li><span class="dot" style="background:${e.color}"></span>
        <span class="legend-label">${e.label}</span>
        <span class="legend-value">${e.value}</span></li>`,
    )
    .join('');

  return `<div class="donut-wrap">
      <svg class="chart donut-svg" viewBox="0 0 140 140" role="img" aria-label="Results distribution">
        ${ring}
        <text x="70" y="66" class="donut-total" text-anchor="middle">${total}</text>
        <text x="70" y="84" class="donut-caption" text-anchor="middle">games</text>
      </svg>
      <ul class="donut-legend">${legend}</ul>
    </div>`;
}
