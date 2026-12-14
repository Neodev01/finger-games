import { Router } from 'express';
import { pool } from '../db.js';
import { requireAuth } from '../auth.js';
import { finalizeStale } from '../finalize.js';

const router = Router();
router.use(requireAuth);

router.get('/summary', async (req, res, next) => {
  try {
    const userId = req.user.id;
    await finalizeStale(userId);

    const [[totals]] = await pool.execute(
      `SELECT
          COALESCE(SUM(duration_seconds), 0) AS total_seconds,
          COUNT(*) AS sessions,
          COALESCE(MAX(duration_seconds), 0) AS longest
        FROM sessions
        WHERE user_id = ? AND ended_at IS NOT NULL`,
      [userId],
    );

    const [[today]] = await pool.execute(
      `SELECT COALESCE(SUM(duration_seconds), 0) AS today_seconds,
              COUNT(*) AS today_sessions
         FROM sessions
         WHERE user_id = ? AND ended_at IS NOT NULL AND DATE(started_at) = CURDATE()`,
      [userId],
    );

    const [resultRows] = await pool.execute(
      `SELECT result, COUNT(*) AS c
         FROM sessions
         WHERE user_id = ? AND ended_at IS NOT NULL
         GROUP BY result`,
      [userId],
    );
    const results = { win: 0, loss: 0, draw: 0, opened: 0 };
    for (const r of resultRows) {
      if (r.result in results) results[r.result] = Number(r.c);
    }

    const [perAppRows] = await pool.execute(
      `SELECT s.app_slug AS slug, a.name, a.color,
              COALESCE(SUM(s.duration_seconds), 0) AS total_seconds,
              COUNT(*) AS sessions,
              SUM(s.result = 'win') AS wins,
              SUM(s.result = 'loss') AS losses,
              SUM(s.result = 'draw') AS draws
         FROM sessions s
         JOIN apps a ON a.slug = s.app_slug
         WHERE s.user_id = ? AND s.ended_at IS NOT NULL
         GROUP BY s.app_slug, a.name, a.color
         ORDER BY total_seconds DESC`,
      [userId],
    );

    const perApp = perAppRows.map((r) => {
      const wins = Number(r.wins);
      const losses = Number(r.losses);
      const decided = wins + losses;
      return {
        slug: r.slug,
        name: r.name,
        color: r.color,
        totalSeconds: Number(r.total_seconds),
        sessions: Number(r.sessions),
        wins,
        losses,
        draws: Number(r.draws),
        winRate: decided ? Math.round((wins / decided) * 100) : 0,
      };
    });

    const decidedTotal = results.win + results.loss;
    res.json({
      totals: {
        totalSeconds: Number(totals.total_seconds),
        todaySeconds: Number(today.today_seconds),
        totalSessions: Number(totals.sessions),
        todaySessions: Number(today.today_sessions),
        longestSession: Number(totals.longest),
      },
      results,
      winRate: decidedTotal ? Math.round((results.win / decidedTotal) * 100) : 0,
      favorite: perApp[0] || null,
      perApp,
    });
  } catch (err) {
    next(err);
  }
});

router.get('/history', async (req, res, next) => {
  try {
    const userId = req.user.id;
    await finalizeStale(userId);

    let page = Number.parseInt(req.query.page, 10);
    if (!Number.isFinite(page) || page < 1) page = 1;
    let limit = Number.parseInt(req.query.limit, 10);
    if (!Number.isFinite(limit) || limit < 1) limit = 10;
    limit = Math.min(limit, 50);
    const offset = (page - 1) * limit;

    const app = typeof req.query.app === 'string' ? req.query.app.trim() : '';
    const where = ['s.user_id = ?', 's.ended_at IS NOT NULL'];
    const params = [userId];
    if (app) {
      where.push('s.app_slug = ?');
      params.push(app);
    }
    const whereSql = where.join(' AND ');

    const [[{ total }]] = await pool.execute(
      `SELECT COUNT(*) AS total FROM sessions s WHERE ${whereSql}`,
      params,
    );

    const [rows] = await pool.execute(
      `SELECT s.id, s.app_slug AS slug, a.name, a.color,
              s.started_at, s.ended_at, s.duration_seconds, s.result, s.score
         FROM sessions s
         JOIN apps a ON a.slug = s.app_slug
         WHERE ${whereSql}
         ORDER BY s.started_at DESC, s.id DESC
         LIMIT ? OFFSET ?`,
      [...params, limit, offset],
    );

    const totalNum = Number(total);
    res.json({
      page,
      limit,
      total: totalNum,
      totalPages: Math.max(1, Math.ceil(totalNum / limit)),
      history: rows.map((r) => ({
        id: r.id,
        slug: r.slug,
        name: r.name,
        color: r.color,
        startedAt: r.started_at,
        endedAt: r.ended_at,
        durationSeconds: Number(r.duration_seconds),
        result: r.result,
        score: r.score === null ? null : Number(r.score),
      })),
    });
  } catch (err) {
    next(err);
  }
});

router.get('/charts', async (req, res, next) => {
  try {
    const userId = req.user.id;
    await finalizeStale(userId);

    const [dayRows] = await pool.execute(
      `SELECT DATE(started_at) AS day,
              COALESCE(SUM(duration_seconds), 0) AS seconds,
              COUNT(*) AS sessions
         FROM sessions
         WHERE user_id = ?
           AND ended_at IS NOT NULL
           AND started_at >= DATE_SUB(CURDATE(), INTERVAL 6 DAY)
         GROUP BY DATE(started_at)`,
      [userId],
    );
    const byDay = new Map(dayRows.map((r) => [String(r.day), r]));

    const last7Days = [];
    for (let i = 6; i >= 0; i -= 1) {
      const d = new Date();
      d.setHours(0, 0, 0, 0);
      d.setDate(d.getDate() - i);
      const key =
        `${d.getFullYear()}-` +
        `${String(d.getMonth() + 1).padStart(2, '0')}-` +
        `${String(d.getDate()).padStart(2, '0')}`;
      const found = byDay.get(key);
      last7Days.push({
        date: key,
        seconds: found ? Number(found.seconds) : 0,
        sessions: found ? Number(found.sessions) : 0,
      });
    }

    const [resultRows] = await pool.execute(
      `SELECT result, COUNT(*) AS c
         FROM sessions
         WHERE user_id = ? AND ended_at IS NOT NULL
         GROUP BY result`,
      [userId],
    );
    const results = { win: 0, loss: 0, draw: 0, opened: 0 };
    for (const r of resultRows) {
      if (r.result in results) results[r.result] = Number(r.c);
    }

    res.json({ last7Days, results });
  } catch (err) {
    next(err);
  }
});

export default router;
