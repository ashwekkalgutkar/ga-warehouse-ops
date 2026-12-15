import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { env } from '../config/env.js';
import { pool } from './pool.js';

const backendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

export function assertTestDatabase() {
  if (!env.TEST_DATABASE_URL) {
    throw new Error('Set TEST_DATABASE_URL to a dedicated PostgreSQL test database');
  }
  const testUrl = new URL(env.TEST_DATABASE_URL);
  const applicationUrl = new URL(env.DATABASE_URL);
  const databaseIdentity = (url) => [
    url.hostname.toLowerCase(),
    url.port || '5432',
    decodeURIComponent(url.pathname.replace(/^\//, ''))
  ].join('/');
  if (databaseIdentity(testUrl) === databaseIdentity(applicationUrl)) {
    throw new Error('Refusing to reset TEST_DATABASE_URL because it points to DATABASE_URL');
  }
}

export async function resetTestDatabase() {
  assertTestDatabase();
  await pool.query('DROP SCHEMA public CASCADE');
  await pool.query('CREATE SCHEMA public');
  await pool.query(`
    CREATE TABLE schema_migrations (
      filename TEXT PRIMARY KEY,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `);
  const migrationDirectory = path.join(backendRoot, 'migrations');
  const files = (await readdir(migrationDirectory))
    .filter((name) => /^\d+_.+\.sql$/.test(name))
    .sort();
  for (const filename of files) {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query(await readFile(path.join(migrationDirectory, filename), 'utf8'));
      await client.query('INSERT INTO schema_migrations (filename) VALUES ($1)', [filename]);
      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }
}
