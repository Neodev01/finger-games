import 'dotenv/config';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import bcrypt from 'bcryptjs';
import { ensureDatabase, pool, dbName } from './db.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const appsPath = path.join(__dirname, '..', 'shared', 'apps.json');

function fmt(date) {
  const p = (n) => String(n).padStart(2, '0');
  return (
    `${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())} ` +
    `${p(date.getHours())}:${p(date.getMinutes())}:${p(date.getSeconds())}`
  );
}

async function createSchema() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      id INT AUTO_INCREMENT PRIMARY KEY,
      username VARCHAR(40) NOT NULL UNIQUE,
      password_hash VARCHAR(100) NOT NULL,
      display_name VARCHAR(60) NOT NULL,
      created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS apps (
      id INT AUTO_INCREMENT PRIMARY KEY,
      slug VARCHAR(40) NOT NULL UNIQUE,
      name VARCHAR(80) NOT NULL,
      description VARCHAR(255) NOT NULL,
      category VARCHAR(40) NOT NULL,
      has_win TINYINT(1) NOT NULL DEFAULT 1,
      icon VARCHAR(20) NOT NULL DEFAULT 'dot',
      color VARCHAR(16) NOT NULL DEFAULT '#4f9dff'
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS sessions (
      id INT AUTO_INCREMENT PRIMARY KEY,
      user_id INT NOT NULL,
      app_slug VARCHAR(40) NOT NULL,
      started_at DATETIME NOT NULL,
      last_heartbeat_at DATETIME NOT NULL,
      ended_at DATETIME NULL,
      duration_seconds INT NOT NULL DEFAULT 0,
      result ENUM('in_progress','win','loss','draw','opened') NOT NULL DEFAULT 'in_progress',
      score INT NULL,
      meta JSON NULL,
      CONSTRAINT fk_sessions_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      INDEX idx_sessions_user (user_id),
      INDEX idx_sessions_app (app_slug),
      INDEX idx_sessions_started (started_at)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);
}

async function seedApps() {
  const raw = await readFile(appsPath, 'utf8');
  const apps = JSON.parse(raw);
  for (const a of apps) {
    await pool.execute(
      `INSERT INTO apps (slug, name, description, category, has_win, icon, color)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         name=VALUES(name), description=VALUES(description),
         category=VALUES(category), has_win=VALUES(has_win),
         icon=VALUES(icon), color=VALUES(color)`,
      [a.slug, a.name, a.description, a.category, a.hasWin ? 1 : 0, a.icon, a.color],
    );
  }
  return apps;
}

async function seedDemoUser(apps) {
  const username = 'demo';
  const [rows] = await pool.execute('SELECT id FROM users WHERE username = ?', [username]);
  let userId;
  if (rows.length) {
    userId = rows[0].id;
  } else {
    const hash = await bcrypt.hash('demo123', 10);
    const [res] = await pool.execute(
      'INSERT INTO users (username, password_hash, display_name) VALUES (?, ?, ?)',
      [username, hash, 'Demo Player'],
    );
    userId = res.insertId;
    console.log('Seeded demo user  ->  username: demo  password: demo123');
  }

  const [[{ c }]] = await pool.execute(
    'SELECT COUNT(*) AS c FROM sessions WHERE user_id = ?',
    [userId],
  );
  if (c > 0) return userId;

  const playable = apps.filter((a) => a.slug !== 'lightbulb');
  const now = Date.now();
  const inserts = [];

  for (let day = 0; day < 7; day += 1) {
    const sessionsToday = day === 0 ? 3 : 2 + (day % 2);
    for (let i = 0; i < sessionsToday; i += 1) {
      const app = playable[Math.floor(Math.random() * playable.length)];
      const started = new Date(now - day * 86400000 - Math.floor(Math.random() * 8) * 3600000);
      const duration = 30 + Math.floor(Math.random() * 240);
      const ended = new Date(started.getTime() + duration * 1000);
      const roll = Math.random();
      let result;
      if (app.slug === 'tictactoe' || app.slug === 'rps') {
        result = roll < 0.5 ? 'win' : roll < 0.8 ? 'loss' : 'draw';
      } else {
        result = roll < 0.55 ? 'win' : 'loss';
      }
      const score =
        app.slug === 'reaction'
          ? 180 + Math.floor(Math.random() * 260)
          : app.slug === 'simon'
            ? 3 + Math.floor(Math.random() * 9)
            : Math.floor(Math.random() * 100);
      inserts.push([
        userId,
        app.slug,
        fmt(started),
        fmt(ended),
        fmt(ended),
        duration,
        result,
        score,
      ]);
    }
  }

  const bulbSessions = 2;
  for (let i = 0; i < bulbSessions; i += 1) {
    const started = new Date(now - i * 86400000 - 3600000);
    const ended = new Date(started.getTime() + (40 + i * 20) * 1000);
    inserts.push([
      userId,
      'lightbulb',
      fmt(started),
      fmt(ended),
      fmt(ended),
      Math.round((ended - started) / 1000),
      'opened',
      null,
    ]);
  }

  for (const row of inserts) {
    await pool.execute(
      `INSERT INTO sessions
         (user_id, app_slug, started_at, last_heartbeat_at, ended_at, duration_seconds, result, score)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      row,
    );
  }
  console.log(`Seeded ${inserts.length} demo play sessions.`);
  return userId;
}

async function main() {
  console.log(`Preparing database "${dbName}" ...`);
  await ensureDatabase();
  await createSchema();
  const apps = await seedApps();
  await seedDemoUser(apps);
  console.log('Database ready.');
  await pool.end();
}

main().catch(async (err) => {
  console.error('Database init failed:', err.message);
  try {
    await pool.end();
  } catch {}
  process.exit(1);
});
