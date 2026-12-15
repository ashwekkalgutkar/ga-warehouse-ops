import { pool } from '../db/pool.js';

const productFields = `
  p.id, p.sku, p.name, p.description, p.category_id AS "categoryId",
  c.name AS "categoryName", p.price_paise AS "pricePaise", p.stock,
  p.reorder_level AS "reorderLevel", p.created_at AS "createdAt",
  p.updated_at AS "updatedAt"
`;

export async function listProducts(filters, executor = pool) {
  const values = [];
  const where = ['p.deleted_at IS NULL'];
  const bind = (value) => {
    values.push(value);
    return `$${values.length}`;
  };
  if (filters.q) {
    const parameter = bind(`%${filters.q}%`);
    where.push(`(p.name ILIKE ${parameter} OR p.sku ILIKE ${parameter})`);
  }
  if (filters.categoryId) where.push(`p.category_id = ${bind(filters.categoryId)}`);
  if (filters.lowStock) where.push('p.stock <= p.reorder_level');
  const orderBy = {
    name: 'p.name ASC, p.id ASC',
    '-name': 'p.name DESC, p.id DESC',
    price: 'p.price_paise ASC, p.id ASC',
    '-price': 'p.price_paise DESC, p.id DESC',
    stock: 'p.stock ASC, p.id ASC',
    '-stock': 'p.stock DESC, p.id DESC',
    newest: 'p.created_at DESC, p.id DESC'
  }[filters.sort] ?? 'p.name ASC, p.id ASC';
  const predicate = where.join(' AND ');

  const count = await executor.query(
    `SELECT count(*)::int AS total FROM products p WHERE ${predicate}`,
    values
  );
  const offset = (filters.page - 1) * filters.limit;
  const rows = await executor.query(
    `SELECT ${productFields}
     FROM products p JOIN categories c ON c.id = p.category_id
     WHERE ${predicate}
     ORDER BY ${orderBy}
     LIMIT ${bind(filters.limit)} OFFSET ${bind(offset)}`,
    values
  );
  return { data: rows.rows, total: count.rows[0].total };
}

export async function findProductById(id, executor = pool) {
  const { rows } = await executor.query(
    `SELECT ${productFields} FROM products p
     JOIN categories c ON c.id = p.category_id
     WHERE p.id = $1 AND p.deleted_at IS NULL`,
    [id]
  );
  return rows[0] ?? null;
}

export async function insertProduct(product, executor = pool) {
  const { rows } = await executor.query(
    `INSERT INTO products
       (sku, name, description, category_id, price_paise, stock, reorder_level)
     VALUES ($1, $2, $3, $4, $5, 0, $6)
     RETURNING id, sku, name, description, category_id AS "categoryId",
       price_paise AS "pricePaise", stock, reorder_level AS "reorderLevel",
       created_at AS "createdAt", updated_at AS "updatedAt"`,
    [product.sku, product.name, product.description ?? '', product.categoryId,
      product.pricePaise, product.reorderLevel]
  );
  return rows[0];
}

export async function updateProduct(id, product, executor = pool) {
  const { rows } = await executor.query(
    `UPDATE products SET sku = $2, name = $3, description = $4, category_id = $5,
       price_paise = $6, reorder_level = $7, updated_at = now()
     WHERE id = $1 AND deleted_at IS NULL
     RETURNING id, sku, name, description, category_id AS "categoryId",
       price_paise AS "pricePaise", stock, reorder_level AS "reorderLevel",
       created_at AS "createdAt", updated_at AS "updatedAt"`,
    [id, product.sku, product.name, product.description ?? '', product.categoryId,
      product.pricePaise, product.reorderLevel]
  );
  return rows[0] ?? null;
}

export async function softDeleteProduct(id, executor = pool) {
  const { rows } = await executor.query(
    `UPDATE products SET deleted_at = now(), updated_at = now()
     WHERE id = $1 AND deleted_at IS NULL RETURNING id`,
    [id]
  );
  return rows[0] ?? null;
}

export async function lockProductsByIds(ids, executor, includeDeleted = false) {
  const { rows } = await executor.query(
    `SELECT id, sku, name, price_paise AS "pricePaise", stock,
       reorder_level AS "reorderLevel"
     FROM products WHERE id = ANY($1::bigint[]) ${includeDeleted ? '' : 'AND deleted_at IS NULL'}
     ORDER BY id FOR UPDATE`,
    [ids]
  );
  return rows;
}

export async function adjustProductStock(id, delta, executor) {
  const { rows } = await executor.query(
    `UPDATE products SET stock = stock + $2, updated_at = now()
     WHERE id = $1 AND deleted_at IS NULL AND stock + $2 >= 0
     RETURNING id, stock, reorder_level AS "reorderLevel"`,
    [id, delta]
  );
  return rows[0] ?? null;
}

export async function decrementProductStock(id, quantity, executor) {
  return executor.query(
    `UPDATE products SET stock = stock - $2, updated_at = now()
     WHERE id = $1 AND deleted_at IS NULL AND stock >= $2`,
    [id, quantity]
  );
}

export async function incrementProductStock(id, quantity, executor) {
  return executor.query(
    `UPDATE products SET stock = stock + $2, updated_at = now()
     WHERE id = $1 AND deleted_at IS NULL`,
    [id, quantity]
  );
}

export async function insertStockMovement({ productId, delta, reason, orderId, createdBy }, executor) {
  await executor.query(
    `INSERT INTO stock_movements (product_id, delta, reason, order_id, created_by)
     VALUES ($1, $2, $3, $4, $5)`,
    [productId, delta, reason, orderId ?? null, createdBy]
  );
}

export async function insertLowStockNotification(product, executor) {
  await executor.query(
    `INSERT INTO notifications (type, product_id, message)
     VALUES ('LOW_STOCK', $1, $2)
     ON CONFLICT (product_id)
       WHERE type = 'LOW_STOCK' AND is_read = false DO NOTHING`,
    [product.id, `${product.name} is low on stock (${product.stock} available; reorder level ${product.reorderLevel}).`]
  );
}
