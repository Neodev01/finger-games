import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { pool } from '../db.js';
import { signToken, setAuthCookie, clearAuthCookie, requireAuth } from '../auth.js';

const router = Router();

const USERNAME_RE = /^[a-zA-Z0-9_]{3,20}$/;

function publicUser(row) {
  return {
    id: row.id,
    username: row.username,
    displayName: row.display_name,
    createdAt: row.created_at,
  };
}

router.post('/signup', async (req, res, next) => {
  try {
    const username = String(req.body.username || '').trim();
    const password = String(req.body.password || '');
    const displayName = String(req.body.displayName || '').trim() || username;

    if (!USERNAME_RE.test(username)) {
      return res
        .status(400)
        .json({ error: 'Username must be 3-20 characters (letters, numbers, underscore).' });
    }
    if (password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters.' });
    }
    if (displayName.length > 60) {
      return res.status(400).json({ error: 'Display name is too long.' });
    }

    const hash = await bcrypt.hash(password, 10);
    let result;
    try {
      const [r] = await pool.execute(
        'INSERT INTO users (username, password_hash, display_name) VALUES (?, ?, ?)',
        [username, hash, displayName],
      );
      result = r;
    } catch (err) {
      if (err.code === 'ER_DUP_ENTRY') {
        return res.status(409).json({ error: 'That username is already taken.' });
      }
      throw err;
    }

    const user = { id: result.insertId, username };
    setAuthCookie(res, signToken(user));
    res.status(201).json({
      user: { id: result.insertId, username, displayName },
    });
  } catch (err) {
    next(err);
  }
});

router.post('/login', async (req, res, next) => {
  try {
    const username = String(req.body.username || '').trim();
    const password = String(req.body.password || '');
    if (!username || !password) {
      return res.status(400).json({ error: 'Username and password are required.' });
    }

    const [rows] = await pool.execute('SELECT * FROM users WHERE username = ?', [username]);
    if (!rows.length) {
      return res.status(401).json({ error: 'Invalid username or password.' });
    }
    const row = rows[0];
    const ok = await bcrypt.compare(password, row.password_hash);
    if (!ok) {
      return res.status(401).json({ error: 'Invalid username or password.' });
    }

    setAuthCookie(res, signToken(row));
    res.json({ user: publicUser(row) });
  } catch (err) {
    next(err);
  }
});

router.post('/logout', (req, res) => {
  clearAuthCookie(res);
  res.json({ ok: true });
});

router.get('/me', requireAuth, async (req, res, next) => {
  try {
    const [rows] = await pool.execute('SELECT * FROM users WHERE id = ?', [req.user.id]);
    if (!rows.length) {
      clearAuthCookie(res);
      return res.status(401).json({ error: 'Not authenticated' });
    }
    res.json({ user: publicUser(rows[0]) });
  } catch (err) {
    next(err);
  }
});

export default router;
