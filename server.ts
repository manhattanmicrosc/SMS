import 'dotenv/config';
import express from 'express';
import { createServer as createViteServer, type ViteDevServer } from 'vite';
import {
  app,
  pool,
  testDatabaseConnection,
  closeDatabaseConnection,
  path,
} from './server/app.ts';

import './server/routes/faculty.ts';
import './server/routes/teacher.ts';
import './server/routes/admin.ts';

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

async function startServer(): Promise<void> {
  let vite: ViteDevServer | undefined;

  try {
    const jwtSecret = process.env.JWT_SECRET || '';
    if (jwtSecret.length < 32) {
      throw new Error('JWT_SECRET must be set and contain at least 32 characters.');
    }

    await testDatabaseConnection();

    await pool.execute(
      `INSERT OR IGNORE INTO system_state
        (id, logins_blocked, db_dropped, system_destroyed,
         lock_reason_ur, lock_reason_en, updated_at)
       VALUES (1, 0, 0, 0, ?, ?, CURRENT_TIMESTAMP)`,
      [
        'سپر ایڈمن کی جانب سے عارضی طور پر لاگ ان معطل کر دیا گیا ہے',
        'Logins are temporarily suspended by the Super Administrator',
      ],
    );

    // Return a clear JSON 404 for unknown API endpoints before the SPA fallback.
    app.use('/api', (_req, res) => {
      res.status(404).json({ error: 'API endpoint not found.' });
    });

    if (isProduction) {
      const distDir = path.resolve(process.cwd(), 'dist');
      app.use(express.static(distDir));
      app.use((req, res, next) => {
        if (req.method !== 'GET' || req.path.startsWith('/api/')) {
          next();
          return;
        }
        res.sendFile(path.join(distDir, 'index.html'));
      });
    } else {
      vite = await createViteServer({
        server: { middlewareMode: true },
        appType: 'spa',
      });
      app.use(vite.middlewares);
    }

    const server = app.listen(PORT, () => {
      console.log(`Al-Qalam Academy SMS running at http://localhost:${PORT}`);
    });

    const shutdown = async (signal: string) => {
      console.log(`${signal} received. Shutting down...`);
      server.close(async () => {
        try {
          await vite?.close();
          await closeDatabaseConnection();
          process.exit(0);
        } catch (error) {
          console.error('Shutdown error:', error);
          process.exit(1);
        }
      });
    };

    process.once('SIGINT', () => void shutdown('SIGINT'));
    process.once('SIGTERM', () => void shutdown('SIGTERM'));
  } catch (error) {
    console.error('Server startup failed:', error);
    await closeDatabaseConnection().catch(() => undefined);
    process.exitCode = 1;
  }
}

void startServer();

