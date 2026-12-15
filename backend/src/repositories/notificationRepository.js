import { pool } from '../db/pool.js';

export async function listNotifications(executor = pool) {
  const { rows } = await executor.query(
    `SELECT n.id, n.type, n.product_id AS "productId", p.name AS "productName",
       n.message, n.is_read AS "isRead", n.created_at AS "createdAt"
     FROM notifications n JOIN products p ON p.id = n.product_id
     ORDER BY n.created_at DESC, n.id DESC LIMIT 100`
  );
  return rows;
}

export async function markNotificationRead(id, executor = pool) {
  const { rows } = await executor.query(
    `UPDATE notifications SET is_read = true
     WHERE id = $1 RETURNING id, type, product_id AS "productId",
       message, is_read AS "isRead", created_at AS "createdAt"`,
    [id]
  );
  return rows[0] ?? null;
}
