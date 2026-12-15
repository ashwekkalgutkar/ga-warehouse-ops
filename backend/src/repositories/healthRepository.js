import { pool } from '../db/pool.js';

export async function checkDatabase() {
  await pool.query('SELECT 1');
}
