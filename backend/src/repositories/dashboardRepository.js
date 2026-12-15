import { pool } from '../db/pool.js';

export async function getDashboardSummary(executor = pool) {
  const { rows } = await executor.query(`
    SELECT
      (SELECT count(*)::int FROM products WHERE deleted_at IS NULL) AS "totalProducts",
      (SELECT count(*)::int FROM orders) AS "totalOrders",
      (SELECT count(*)::int FROM orders WHERE status = 'PENDING') AS "pendingOrders",
      (SELECT count(*)::int FROM orders WHERE status = 'COMPLETED') AS "completedOrders",
      (SELECT COALESCE(sum(total_paise), 0)::bigint FROM orders WHERE status <> 'CANCELLED')
        AS "totalRevenuePaise",
      COALESCE((
        SELECT jsonb_agg(jsonb_build_object(
          'id', id, 'sku', sku, 'name', name, 'stock', stock,
          'reorderLevel', reorder_level
        ) ORDER BY stock ASC, name ASC)
        FROM products WHERE deleted_at IS NULL AND stock <= reorder_level
      ), '[]'::jsonb) AS "lowStockProducts"
  `);
  const summary = rows[0];
  const revenue = BigInt(summary.totalRevenuePaise);
  summary.totalRevenuePaise = revenue <= BigInt(Number.MAX_SAFE_INTEGER)
    ? Number(revenue)
    : revenue.toString();
  return summary;
}
