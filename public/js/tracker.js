import { api } from './api.js';

let current = null;

export async function start(slug) {
  await abandon();
  try {
    const { id } = await api.post('/api/sessions/start', { appSlug: slug });
    const session = { id, slug, timer: null };
    session.timer = setInterval(() => {
      if (current && current.id === id) {
        api.post(`/api/sessions/${id}/heartbeat`).catch(() => {});
      }
    }, 15000);
    current = session;
    return id;
  } catch (err) {
    console.warn('Could not start play session:', err.message);
    return null;
  }
}

export async function finish(result, score = null, meta = null) {
  if (!current) return;
  const session = current;
  current = null;
  clearInterval(session.timer);
  try {
    await api.post(`/api/sessions/${session.id}/end`, { result, score, meta });
  } catch (err) {
    console.warn('Could not end play session:', err.message);
  }
}

export function abandon() {
  return finish('opened');
}

export function activeSlug() {
  return current ? current.slug : null;
}

window.addEventListener('pagehide', () => {
  if (!current) return;
  const id = current.id;
  clearInterval(current.timer);
  current = null;
  try {
    const blob = new Blob([JSON.stringify({ result: 'opened' })], {
      type: 'application/json',
    });
    navigator.sendBeacon(`/api/sessions/${id}/end`, blob);
  } catch {
    /* ignore */
  }
});
