import { app } from './app.js';
import { env } from './config/env.js';
import { logger } from './config/logger.js';
import { pool } from './db/pool.js';

const server = app.listen(env.PORT, () => {
  logger.info({ port: env.PORT }, 'General Aeronautics API is listening');
});

async function shutdown(signal) {
  logger.info({ signal }, 'Shutting down API');
  server.close(async () => {
    await pool.end();
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10000).unref();
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
