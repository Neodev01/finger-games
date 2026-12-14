import { Router } from 'express';
import { pool } from '../db.js';

const router = Router();

router.get('/', async (req, res, next) => {
  try {
    const [rows] = await pool.execute(
      'SELECT slug, name, description, category, has_win, icon, color FROM apps ORDER BY id ASC',
    );
    res.json({
      apps: rows.map((r) => ({
        slug: r.slug,
        name: r.name,
        description: r.description,
        category: r.category,
        hasWin: !!r.has_win,
        icon: r.icon,
        color: r.color,
      })),
    });
  } catch (err) {
    next(err);
  }
});

export default router;
