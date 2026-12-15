import bcrypt from 'bcrypt';
import { env } from '../src/config/env.js';
import { pool, withTransaction } from '../src/db/pool.js';
import { logger } from '../src/config/logger.js';

const categoryNames = [
  'Propulsion', 'Power Systems', 'Flight Control & Navigation',
  'Spray Systems', 'Airframes & Assembly'
];

const catalog = [
  ['GA-PRP-2480', 'Carbon propeller 24×8', 'Matched carbon-fibre propeller pair for heavy-lift frames.', 0, 248000, 18, 8],
  ['GA-PRP-2210', 'Carbon propeller 22×10', 'Balanced propeller set for the GA-8 platform.', 0, 219000, 12, 6],
  ['GA-PRP-1880', 'Reinforced propeller 18×8', 'Glass-filled nylon propeller for field replacement.', 0, 46500, 4, 6],
  ['GA-PRP-1555', 'Propeller 15×5.5', 'Low-noise composite propeller pair.', 0, 32500, 31, 10],
  ['GA-MTR-2814', 'BLDC motor 2814 700KV', 'Weather-sealed brushless motor, matched for spray rigs.', 0, 875000, 22, 8],
  ['GA-MTR-3520', 'BLDC motor 3520 520KV', 'High-torque motor for the GA-12 lift arm.', 0, 1195000, 10, 5],
  ['GA-MTR-2212', 'BLDC motor 2212 920KV', 'Efficient motor for inspection aircraft.', 0, 312000, 28, 8],
  ['GA-MTR-4010', 'BLDC motor 4010 380KV', 'Heavy-lift motor with quick-service connectors.', 0, 1480000, 3, 5],
  ['GA-ESC-060A', 'ESC 60A with telemetry', 'Conformal-coated controller with current telemetry.', 0, 589000, 16, 6],
  ['GA-ESC-080A', 'ESC 80A high voltage', 'High-voltage controller for 12S power trains.', 0, 795000, 8, 4],
  ['GA-ESC-040A', 'ESC 40A compact', 'Compact controller for the Scout airframe.', 0, 329000, 36, 10],
  ['GA-ESC-100A', 'ESC 100A dual input', 'Redundant input controller for heavy-lift systems.', 0, 1099000, 2, 4],
  ['GA-BAT-6S-16000', 'LiPo battery 6S 16000mAh', 'High-discharge pack with cell-level monitoring lead.', 1, 1425000, 12, 5],
  ['GA-BAT-12S-22000', 'LiPo battery 12S 22000mAh', 'Flight-rated heavy-lift pack in fire-resistant sleeve.', 1, 3280000, 7, 4],
  ['GA-BAT-6S-10000', 'LiPo battery 6S 10000mAh', 'Service pack for mapping and inspection aircraft.', 1, 895000, 3, 5],
  ['GA-BAT-4S-5000', 'LiPo battery 4S 5000mAh', 'Compact pack for bench testing and field tools.', 1, 425000, 26, 8],
  ['GA-CHG-1200W', 'Smart charger 1200W', 'Dual-channel balance charger with power-supply mode.', 1, 1795000, 6, 3],
  ['GA-CHG-FIELD', 'Field charging station', 'Rugged charging station with protected DC outputs.', 1, 3490000, 2, 3],
  ['GA-PWR-PDB12', '12S power distribution board', 'Fused distribution board with voltage sensing.', 1, 278000, 21, 7],
  ['GA-PWR-BEC10', '10A isolated BEC', 'Regulated avionics supply with galvanic isolation.', 1, 119000, 30, 8],
  ['GA-FC-PX4', 'Flight controller PX4 class', 'Vibration-isolated controller with dual IMU.', 2, 2650000, 9, 4],
  ['GA-FC-MINI', 'Flight controller compact', 'Small-form flight controller for utility aircraft.', 2, 1380000, 18, 6],
  ['GA-GPS-RTK2', 'Dual-band RTK GNSS module', 'Survey-grade GNSS receiver and antenna set.', 2, 5250000, 4, 3],
  ['GA-GPS-M8N', 'GNSS module M8N', 'Multi-constellation navigation module.', 2, 465000, 24, 8],
  ['GA-TEL-915', 'Telemetry radio 915MHz', 'Long-range data link with matched antennas.', 2, 689000, 15, 5],
  ['GA-COMPASS-DUO', 'External compass module', 'Redundant compass with shielded cable.', 2, 225000, 5, 5],
  ['GA-NOZ-110', 'Ceramic spray nozzle 110°', 'Wear-resistant ceramic nozzle, pack of four.', 3, 68000, 42, 12],
  ['GA-NOZ-8002', 'Flat fan nozzle 8002', 'Fine droplet nozzle for low-flow application.', 3, 48500, 7, 8],
  ['GA-PUMP-DC12', 'Diaphragm pump kit 12L/min', 'Field-serviceable pump with filter and fittings.', 3, 1895000, 11, 4],
  ['GA-PUMP-DC08', 'Diaphragm pump kit 8L/min', 'Compact chemical-resistant pump assembly.', 3, 1420000, 3, 4],
  ['GA-FLOW-METER', 'Inline flow meter', 'Digital flow sensor with sealed connector.', 3, 385000, 10, 4],
  ['GA-FILTER-SET', 'Spray filter service set', 'Replacement mesh filters and O-ring set.', 3, 125000, 2, 6],
  ['GA-FRM-CF12', 'Carbon frame arm 12-inch', 'Replacement arm with bonded motor plate.', 4, 685000, 16, 6],
  ['GA-FRM-CF8', 'Carbon frame arm 8-inch', 'Stiffened arm for inspection airframes.', 4, 425000, 29, 8],
  ['GA-FRM-LAND', 'Landing gear assembly', 'Wide stance landing gear with tank clearance.', 4, 795000, 5, 4],
  ['GA-FAST-M3', 'Aviation fastener kit M3', 'Corrosion-resistant locknut and screw assortment.', 4, 92000, 48, 15],
  ['GA-CASE-FIELD', 'Field service case', 'Water-resistant case with configurable tool insert.', 4, 1150000, 8, 3],
  ['GA-PPE-RESP', 'Chemical spray respirator', 'Reusable respirator with replaceable filter pair.', 4, 525000, 1, 4],
  ['GA-PACK-DRONE', 'Flight-ready shipping carton', 'Double-wall carton with corner protection, pack of five.', 4, 185000, 34, 10],
  ['GA-CABLE-SET', 'Avionics cable harness set', 'Labeled, crimped harness set for GA-8 assembly.', 4, 295000, 14, 5]
];

const historicalOrders = [
  {
    number: 'GA-2026-900001', customer: 'Kaveri Crop Services',
    status: 'COMPLETED', email: 'employee1@general-aeronautics.local',
    items: [['GA-NOZ-110', 2], ['GA-FILTER-SET', 1]]
  },
  {
    number: 'GA-2026-900002', customer: 'Deccan Field Unit',
    status: 'PROCESSING', email: 'employee2@general-aeronautics.local',
    items: [['GA-MTR-2814', 2], ['GA-ESC-060A', 1]]
  },
  {
    number: 'GA-2026-900003', customer: 'Greenline Agri Drones',
    status: 'PENDING', email: 'employee1@general-aeronautics.local',
    items: [['GA-BAT-6S-16000', 1], ['GA-PUMP-DC12', 1]]
  }
];

const passwordHash = await bcrypt.hash(env.SEED_PASSWORD, 12);

try {
  await withTransaction(async (client) => {
    const userIds = new Map();
    for (const [email, name, role] of [
      ['admin@general-aeronautics.local', 'Warehouse Administrator', 'ADMIN'],
      ['employee1@general-aeronautics.local', 'Asha Menon', 'EMPLOYEE'],
      ['employee2@general-aeronautics.local', 'Ravi Iyer', 'EMPLOYEE']
    ]) {
      await client.query(
        `INSERT INTO users (name, email, password_hash, role)
         VALUES ($1, $2, $3, $4) ON CONFLICT (lower(email)) DO NOTHING`,
        [name, email, passwordHash, role]
      );
      const { rows } = await client.query('SELECT id FROM users WHERE lower(email) = $1', [email]);
      userIds.set(email, rows[0].id);
    }

    const categoryIds = [];
    for (const name of categoryNames) {
      const { rows } = await client.query(
        `INSERT INTO categories (name) VALUES ($1)
         ON CONFLICT (name) DO UPDATE SET name = EXCLUDED.name RETURNING id`,
        [name]
      );
      categoryIds.push(rows[0].id);
    }

    const productIds = new Map();
    for (const [sku, name, description, categoryIndex, pricePaise, stock, reorderLevel] of catalog) {
      const { rows } = await client.query(
        `INSERT INTO products
           (sku, name, description, category_id, price_paise, stock, reorder_level)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         ON CONFLICT (lower(sku)) DO NOTHING
         RETURNING id, stock, reorder_level AS "reorderLevel"`,
        [sku, name, description, categoryIds[categoryIndex], pricePaise, stock, reorderLevel]
      );
      let product = rows[0];
      if (product) {
        productIds.set(sku, product.id);
        if (stock > 0) {
          await client.query(
            `INSERT INTO stock_movements (product_id, delta, reason, created_by)
             VALUES ($1, $2, 'INITIAL', $3)`,
            [product.id, stock, userIds.get('admin@general-aeronautics.local')]
          );
        }
        if (stock <= reorderLevel) {
          await client.query(
            `INSERT INTO notifications (type, product_id, message)
             VALUES ('LOW_STOCK', $1, $2)
             ON CONFLICT (product_id)
               WHERE type = 'LOW_STOCK' AND is_read = false DO NOTHING`,
            [product.id, `${name} is low on stock (${stock} available; reorder level ${reorderLevel}).`]
          );
        }
      } else {
        const existing = await client.query(
          'SELECT id FROM products WHERE lower(sku) = lower($1)',
          [sku]
        );
        productIds.set(sku, existing.rows[0].id);
      }
    }

    for (const historical of historicalOrders) {
      const exists = await client.query('SELECT 1 FROM orders WHERE order_number = $1', [historical.number]);
      if (exists.rowCount) continue;

      const items = historical.items.map(([sku, quantity]) => ({ id: productIds.get(sku), sku, quantity }));
      const itemPrices = await Promise.all(items.map(async (item) => {
        const { rows } = await client.query('SELECT price_paise FROM products WHERE id = $1', [item.id]);
        return { ...item, pricePaise: Number(rows[0].price_paise) };
      }));
      const totalPaise = itemPrices.reduce((sum, item) => sum + item.pricePaise * item.quantity, 0);
      const { rows } = await client.query(
        `INSERT INTO orders
           (order_number, customer_name, status, total_paise, created_by)
         VALUES ($1, $2, $3, $4, $5) RETURNING id`,
        [historical.number, historical.customer, historical.status, totalPaise,
          userIds.get(historical.email)]
      );
      const orderId = rows[0].id;
      for (const item of itemPrices) {
        await client.query(
          `INSERT INTO order_items (order_id, product_id, quantity, unit_price_paise, line_total_paise)
           VALUES ($1, $2, $3, $4, $5)`,
          [orderId, item.id, item.quantity, item.pricePaise, item.pricePaise * item.quantity]
        );
        const updated = await client.query(
          `UPDATE products SET stock = stock - $2, updated_at = now()
           WHERE id = $1 AND stock >= $2 RETURNING stock, reorder_level AS "reorderLevel"`,
          [item.id, item.quantity]
        );
        if (!updated.rowCount) throw new Error(`Not enough seed inventory for ${item.sku}`);
        await client.query(
          `INSERT INTO stock_movements (product_id, delta, reason, order_id, created_by)
           VALUES ($1, $2, 'ORDER', $3, $4)`,
          [item.id, -item.quantity, orderId, userIds.get(historical.email)]
        );
        if (updated.rows[0].stock <= updated.rows[0].reorderLevel) {
          await client.query(
            `INSERT INTO notifications (type, product_id, message)
             VALUES ('LOW_STOCK', $1, $2)
             ON CONFLICT (product_id)
               WHERE type = 'LOW_STOCK' AND is_read = false DO NOTHING`,
            [item.id, `${item.sku} is low on stock.`]
          );
        }
      }
    }
  });
  logger.info({ productCount: catalog.length, categoryCount: categoryNames.length }, 'Seed data is ready');
} catch (error) {
  logger.error({ err: error }, 'Seed failed');
  process.exitCode = 1;
} finally {
  await pool.end();
}
