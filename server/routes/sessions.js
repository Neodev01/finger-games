import { Router } from 'express';
import { pool } from '../db.js';
import { requireAuth } from '../auth.js';

const router = Router();
router.use(requireAuth);

const FINAL_RESULTS = new Set(['win', 'loss', 'draw', 'opened']);

router.post('/start', async (req, res, next) => {
  try {
    const appSlug = String(req.body.appSlug || '').trim();
    if (!appSlug) return res.status(400).json({ error: 'appSlug is required.' });

    const [apps] = await pool.execute('SELECT slug FROM apps WHERE slug = ?', [appSlug]);
    if (!apps.length) return res.status(404).json({ error: 'Unknown app.' });

    const [result] = await pool.execute(
      `INSERT INTO sessions (user_id, app_slug, started_at, last_heartbeat_at)
       VALUES (?, ?, NOW(), NOW())`,
      [req.user.id, appSlug],
    );

    const [rows] = await pool.execute('SELECT started_at FROM sessions WHERE id = ?', [
      result.insertId,
    ]);
    res.status(201).json({ id: result.insertId, startedAt: rows[0].started_at });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/heartbeat', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return res.status(400).json({ error: 'Invalid session id.' });

    const [owned] = await pool.execute(
      'SELECT id, ended_at FROM sessions WHERE id = ? AND user_id = ?',
      [id, req.user.id],
    );
    if (!owned.length) return res.status(404).json({ error: 'Session not found.' });
    if (owned[0].ended_at) return res.json({ ok: true, ended: true });

    await pool.execute(
      `UPDATE sessions
          SET last_heartbeat_at = NOW(),
              duration_seconds = GREATEST(TIMESTAMPDIFF(SECOND, started_at, NOW()), 0)
        WHERE id = ? AND user_id = ? AND ended_at IS NULL`,
      [id, req.user.id],
    );

    const [rows] = await pool.execute(
      'SELECT duration_seconds FROM sessions WHERE id = ?',
      [id],
    );
    res.json({ ok: true, durationSeconds: Number(rows[0].duration_seconds) });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/end', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return res.status(400).json({ error: 'Invalid session id.' });

    const [owned] = await pool.execute(
      'SELECT id, ended_at FROM sessions WHERE id = ? AND user_id = ?',
      [id, req.user.id],
    );
    if (!owned.length) return res.status(404).json({ error: 'Session not found.' });
    if (owned[0].ended_at) return res.json({ ok: true, alreadyEnded: true });

    const result = String(req.body.result || '').trim();
    if (!FINAL_RESULTS.has(result)) {
      return res.status(400).json({ error: 'Invalid result value.' });
    }

    let score = req.body.score;
    score = score === undefined || score === null || score === '' ? null : Math.round(Number(score));
    if (score !== null && !Number.isFinite(score)) score = null;

    const meta =
      req.body.meta && typeof req.body.meta === 'object' ? JSON.stringify(req.body.meta) : null;

    await pool.execute(
      `UPDATE sessions
          SET ended_at = NOW(),
              duration_seconds = GREATEST(TIMESTAMPDIFF(SECOND, started_at, NOW()), 0),
              result = ?,
              score = ?,
              meta = ?
        WHERE id = ? AND user_id = ? AND ended_at IS NULL`,
      [result, score, meta, id, req.user.id],
    );

    const [rows] = await pool.execute(
      `SELECT id, app_slug, started_at, ended_at, duration_seconds, result, score
         FROM sessions WHERE id = ?`,
      [id],
    );
    res.json({ ok: true, session: rows[0] });
  } catch (err) {
    next(err);
  }
});

export default router;
