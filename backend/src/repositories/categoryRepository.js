import { pool } from '../db/pool.js';

export async function listCategories(executor = pool) {
  const { rows } = await executor.query('SELECT id, name FROM categories ORDER BY name');
  return rows;
}

export async function insertCategory(name, executor = pool) {
  const { rows } = await executor.query(
    'INSERT INTO categories (name) VALUES ($1) RETURNING id, name',
    [name]
  );
  return rows[0];
}

export async function categoryExists(id, executor = pool) {
  const { rowCount } = await executor.query('SELECT 1 FROM categories WHERE id = $1', [id]);
  return rowCount > 0;
}
