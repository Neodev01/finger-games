import { api } from './api.js';

export const auth = { user: null };

export async function loadUser() {
  try {
    const { user } = await api.get('/api/auth/me');
    auth.user = user;
  } catch {
    auth.user = null;
  }
  return auth.user;
}

export async function login(username, password) {
  const { user } = await api.post('/api/auth/login', { username, password });
  auth.user = user;
  return user;
}

export async function signup(username, password, displayName) {
  const { user } = await api.post('/api/auth/signup', {
    username,
    password,
    displayName,
  });
  auth.user = user;
  return user;
}

export async function logout() {
  try {
    await api.post('/api/auth/logout');
  } catch {
    /* ignore */
  }
  auth.user = null;
}
