import { pool } from './db.js';

const STALE = Number(process.env.STALE_AFTER_SECONDS || 60);

export async function finalizeStale(userId) {
  await pool.execute(
    `UPDATE sessions
        SET ended_at = last_heartbeat_at,
            duration_seconds = GREATEST(
              duration_seconds,
              GREATEST(TIMESTAMPDIFF(SECOND, started_at, last_heartbeat_at), 0)
            ),
            result = CASE WHEN result = 'in_progress' THEN 'opened' ELSE result END
      WHERE user_id = ?
        AND ended_at IS NULL
        AND last_heartbeat_at < DATE_SUB(NOW(), INTERVAL ? SECOND)`,
    [userId, STALE],
  );
}
