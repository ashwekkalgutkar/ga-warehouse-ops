import { pool } from '../db/pool.js';

const publicUser = `
  id, name, email, role, created_at AS "createdAt"
`;

export async function insertUser({ name, email, passwordHash }, executor = pool) {
  const { rows } = await executor.query(
    `INSERT INTO users (name, email, password_hash)
     VALUES ($1, lower($2), $3) RETURNING ${publicUser}`,
    [name, email, passwordHash]
  );
  return rows[0];
}

export async function findUserByEmail(email, executor = pool) {
  const { rows } = await executor.query(
    `SELECT ${publicUser}, password_hash AS "passwordHash"
     FROM users WHERE lower(email) = lower($1)`,
    [email]
  );
  return rows[0] ?? null;
}

export async function findUserById(id, executor = pool) {
  const { rows } = await executor.query(
    `SELECT ${publicUser} FROM users WHERE id = $1`,
    [id]
  );
  return rows[0] ?? null;
}

export async function lockAdministrators(executor) {
  return executor.query("SELECT id FROM users WHERE role = 'ADMIN' FOR UPDATE");
}

export async function updateUserRole(id, role, executor) {
  const { rows } = await executor.query(
    `UPDATE users SET role = $2 WHERE id = $1 RETURNING ${publicUser}`,
    [id, role]
  );
  return rows[0] ?? null;
}
