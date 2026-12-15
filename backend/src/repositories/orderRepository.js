import { pool } from '../db/pool.js';

const orderFields = `
  o.id, o.order_number AS "orderNumber", o.customer_name AS "customerName",
  o.customer_phone AS "customerPhone", o.status, o.total_paise AS "totalPaise",
  o.created_by AS "createdBy", o.created_at AS "createdAt",
  o.updated_at AS "updatedAt", u.name AS "createdByName"
`;

export async function insertIdempotencyClaim(userId, key, executor) {
  await executor.query(
    `INSERT INTO idempotency_claims (created_by, idempotency_key)
     VALUES ($1, $2)`,
    [userId, key]
  );
}

export async function attachOrderToIdempotencyClaim(userId, key, orderId, executor) {
  await executor.query(
    `UPDATE idempotency_claims SET order_id = $3
     WHERE created_by = $1 AND idempotency_key = $2`,
    [userId, key, orderId]
  );
}

export async function findOrderByIdempotencyKey(userId, key, executor = pool) {
  const { rows } = await executor.query(
    `SELECT order_id AS id FROM idempotency_claims
     WHERE created_by = $1 AND idempotency_key = $2`,
    [userId, key]
  );
  return rows[0]?.id ?? null;
}

export async function insertOrder(order, executor) {
  const { rows } = await executor.query(
    `INSERT INTO orders
       (order_number, customer_name, customer_phone, total_paise, created_by, idempotency_key)
     VALUES (
       'GA-' || to_char(current_date, 'YYYY') || '-' ||
       lpad(nextval('order_number_seq')::text, 6, '0'),
       $1, $2, $3, $4, $5
     )
     RETURNING id, order_number AS "orderNumber", customer_name AS "customerName",
       customer_phone AS "customerPhone", status, total_paise AS "totalPaise",
       created_by AS "createdBy", created_at AS "createdAt",
       updated_at AS "updatedAt"`,
    [order.customerName, order.customerPhone ?? null, order.totalPaise,
      order.createdBy, order.idempotencyKey ?? null]
  );
  return rows[0];
}

export async function insertOrderItem({ orderId, productId, quantity, unitPricePaise, lineTotalPaise }, executor) {
  await executor.query(
    `INSERT INTO order_items (order_id, product_id, quantity, unit_price_paise, line_total_paise)
     VALUES ($1, $2, $3, $4, $5)`,
    [orderId, productId, quantity, unitPricePaise, lineTotalPaise]
  );
}

export async function findOrderById(id, executor = pool) {
  const { rows } = await executor.query(
    `SELECT ${orderFields} FROM orders o
     JOIN users u ON u.id = o.created_by WHERE o.id = $1`,
    [id]
  );
  if (!rows[0]) return null;
  const itemRows = await executor.query(
    `SELECT oi.product_id AS "productId", p.sku, p.name, oi.quantity,
       oi.unit_price_paise AS "unitPricePaise", oi.line_total_paise AS "lineTotalPaise"
     FROM order_items oi JOIN products p ON p.id = oi.product_id
     WHERE oi.order_id = $1 ORDER BY oi.id`,
    [id]
  );
  return { ...rows[0], items: itemRows.rows };
}

export async function lockOrder(id, executor) {
  const { rows } = await executor.query(
    `SELECT id, status, created_by AS "createdBy"
     FROM orders WHERE id = $1 FOR UPDATE`,
    [id]
  );
  return rows[0] ?? null;
}

export async function listOrderItems(orderId, executor) {
  const { rows } = await executor.query(
    `SELECT product_id AS "productId", quantity
     FROM order_items WHERE order_id = $1 ORDER BY product_id`,
    [orderId]
  );
  return rows;
}

export async function updateOrderStatus(id, status, executor) {
  const { rows } = await executor.query(
    `UPDATE orders SET status = $2, updated_at = now()
     WHERE id = $1
     RETURNING id, order_number AS "orderNumber", customer_name AS "customerName",
       customer_phone AS "customerPhone", status, total_paise AS "totalPaise",
       created_by AS "createdBy", created_at AS "createdAt",
       updated_at AS "updatedAt"`,
    [id, status]
  );
  return rows[0] ?? null;
}

export async function listOrders(filters, executor = pool) {
  const values = [];
  const where = [];
  const bind = (value) => {
    values.push(value);
    return `$${values.length}`;
  };
  if (filters.status) where.push(`o.status = ${bind(filters.status)}`);
  if (filters.createdBy) where.push(`o.created_by = ${bind(filters.createdBy)}`);
  const predicate = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const count = await executor.query(
    `SELECT count(*)::int AS total FROM orders o ${predicate}`,
    values
  );
  const limit = bind(filters.limit);
  const offset = bind((filters.page - 1) * filters.limit);
  const { rows } = await executor.query(
    `SELECT ${orderFields} FROM orders o JOIN users u ON u.id = o.created_by
     ${predicate} ORDER BY o.created_at DESC, o.id DESC LIMIT ${limit} OFFSET ${offset}`,
    values
  );
  return { data: rows, total: count.rows[0].total };
}
