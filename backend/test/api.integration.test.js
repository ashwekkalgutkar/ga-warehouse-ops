import { beforeAll, beforeEach, afterAll, afterEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcrypt';
import { app } from '../src/app.js';
import { pool } from '../src/db/pool.js';
import { assertTestDatabase, resetTestDatabase } from '../src/db/testDatabase.js';

const password = 'Integration-Test-Password-12!';
const testHash = await bcrypt.hash(password, 12);
let tokens;
let productIds;
let categoryId;

const call = (method, path, token) => request(app)[method](path)
  .set('Authorization', `Bearer ${token}`);

async function addProduct({ sku, name = sku, stock = 20, reorderLevel = 2, pricePaise = 12500 }) {
  const response = await call('post', '/api/v1/products', tokens.admin)
    .send({ sku, name, categoryId, stock, reorderLevel, pricePaise });
  expect(response.status).toBe(201);
  return response.body.data;
}

beforeAll(async () => {
  assertTestDatabase();
  await resetTestDatabase();
});

beforeEach(async () => {
  await pool.query(`
    TRUNCATE notifications, stock_movements, order_items, idempotency_claims,
      orders, products, categories, users RESTART IDENTITY CASCADE
  `);
  await pool.query("ALTER SEQUENCE order_number_seq RESTART WITH 1");
  for (const [name, email, role] of [
    ['Test Admin', 'admin@test.local', 'ADMIN'],
    ['Employee One', 'one@test.local', 'EMPLOYEE'],
    ['Employee Two', 'two@test.local', 'EMPLOYEE']
  ]) {
    await pool.query(
      'INSERT INTO users (name, email, password_hash, role) VALUES ($1, $2, $3, $4)',
      [name, email, testHash, role]
    );
  }
  const category = await pool.query(
    "INSERT INTO categories (name) VALUES ('Test Components') RETURNING id"
  );
  categoryId = Number(category.rows[0].id);
  if (!tokens) {
    const adminLogin = await request(app).post('/api/v1/auth/login')
      .send({ email: 'admin@test.local', password });
    const oneLogin = await request(app).post('/api/v1/auth/login')
      .send({ email: 'one@test.local', password });
    const twoLogin = await request(app).post('/api/v1/auth/login')
      .send({ email: 'two@test.local', password });
    tokens = {
      admin: adminLogin.body.data.token,
      one: oneLogin.body.data.token,
      two: twoLogin.body.data.token
    };
  }
  productIds = {};
  const fixtures = [
    { key: 'a', sku: 'TEST-A', stock: 5, reorderLevel: 1 },
    { key: 'b', sku: 'TEST-B', stock: 3, reorderLevel: 1 },
    { key: 'c', sku: 'TEST-C', stock: 6, reorderLevel: 2 },
    { key: 'race', sku: 'TEST-RACE', stock: 10, reorderLevel: 1 },
    { key: 'lockA', sku: 'TEST-LOCK-A', stock: 100, reorderLevel: 1 },
    { key: 'lockB', sku: 'TEST-LOCK-B', stock: 100, reorderLevel: 1 }
  ];
  for (const product of fixtures) {
    const created = await addProduct({ sku: product.sku, stock: product.stock, reorderLevel: product.reorderLevel });
    productIds[product.key] = created.id;
  }
});

afterEach(async () => {
  const { rows } = await pool.query(`
    SELECT p.id, p.stock, COALESCE(sum(sm.delta), 0)::int AS moved
    FROM products p LEFT JOIN stock_movements sm ON sm.product_id = p.id
    GROUP BY p.id, p.stock
  `);
  for (const product of rows) expect(product.moved).toBe(product.stock);
});

afterAll(async () => {
  await pool.end();
});

describe('Inventory, orders, and access control', () => {
  it('rolls back every write when any order line is short (Module 4 scenario)', async () => {
    const response = await call('post', '/api/v1/orders', tokens.one).send({
      customerName: 'Module Four Test',
      items: [
        { productId: productIds.a, quantity: 1 },
        { productId: productIds.b, quantity: 1 },
        { productId: productIds.c, quantity: 10 }
      ]
    });
    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('INSUFFICIENT_STOCK');
    expect(response.body.error.details).toEqual([
      expect.objectContaining({ productId: Number(productIds.c), requested: 10, available: 6 })
    ]);
    const stock = await pool.query(
      'SELECT id, stock FROM products WHERE id = ANY($1::bigint[]) ORDER BY id',
      [[productIds.a, productIds.b, productIds.c]]
    );
    expect(stock.rows.map(({ stock: value }) => value)).toEqual([5, 3, 6]);
    expect((await pool.query('SELECT count(*)::int AS n FROM orders')).rows[0].n).toBe(0);
    expect((await pool.query('SELECT count(*)::int AS n FROM order_items')).rows[0].n).toBe(0);
  });

  it('allows only ten of twenty simultaneous orders against stock ten', async () => {
    const raceProduct = await addProduct({ sku: 'CONCURRENT-10', stock: 10, reorderLevel: 0 });
    const responses = await Promise.all(Array.from({ length: 20 }, (_, index) =>
      call('post', '/api/v1/orders', tokens.one)
        .set('Idempotency-Key', `race-${index}`)
        .send({ customerName: 'Concurrency Check', items: [{ productId: raceProduct.id, quantity: 1 }] })
    ));
    expect(responses.filter((response) => response.status === 201)).toHaveLength(10);
    expect(responses.filter((response) => response.status === 409)).toHaveLength(10);
    const final = await pool.query('SELECT stock FROM products WHERE id = $1', [raceProduct.id]);
    expect(final.rows[0].stock).toBe(0);
  });

  it('does not deadlock opposing item orders over 25 concurrent rounds', async () => {
    for (let round = 0; round < 25; round += 1) {
      const responses = await Promise.all([
        call('post', '/api/v1/orders', tokens.one)
          .set('Idempotency-Key', `forward-${round}`)
          .send({ customerName: 'Forward', items: [
            { productId: productIds.lockA, quantity: 1 },
            { productId: productIds.lockB, quantity: 1 }
          ] }),
        call('post', '/api/v1/orders', tokens.two)
          .set('Idempotency-Key', `reverse-${round}`)
          .send({ customerName: 'Reverse', items: [
            { productId: productIds.lockB, quantity: 1 },
            { productId: productIds.lockA, quantity: 1 }
          ] })
      ]);
      expect(responses.map((response) => response.status)).toEqual([201, 201]);
    }
  });

  it('restores stock exactly once on cancellation and rejects cancellation after completion', async () => {
    const created = await call('post', '/api/v1/orders', tokens.one).send({
      customerName: 'Cancellation Check',
      items: [{ productId: productIds.a, quantity: 2 }]
    });
    expect(created.status).toBe(201);
    const orderId = created.body.data.id;
    expect((await call('post', `/api/v1/orders/${orderId}/cancel`, tokens.one)).status).toBe(200);
    expect((await call('post', `/api/v1/orders/${orderId}/cancel`, tokens.one)).status).toBe(409);
    expect((await pool.query('SELECT stock FROM products WHERE id = $1', [productIds.a])).rows[0].stock).toBe(5);

    const completed = await call('post', '/api/v1/orders', tokens.one).send({
      customerName: 'Completed Check',
      items: [{ productId: productIds.b, quantity: 1 }]
    });
    const id = completed.body.data.id;
    expect((await call('patch', `/api/v1/orders/${id}/status`, tokens.admin)
      .send({ status: 'PROCESSING' })).status).toBe(200);
    expect((await call('patch', `/api/v1/orders/${id}/status`, tokens.admin)
      .send({ status: 'COMPLETED' })).status).toBe(200);
    expect((await call('post', `/api/v1/orders/${id}/cancel`, tokens.admin)).status).toBe(409);
  });

  it('replays sequential and simultaneous idempotency keys without deducting stock twice', async () => {
    const body = {
      customerName: 'Idempotency Check',
      items: [{ productId: productIds.a, quantity: 1 }]
    };
    const first = await call('post', '/api/v1/orders', tokens.one)
      .set('Idempotency-Key', 'same-key').send(body);
    const replay = await call('post', '/api/v1/orders', tokens.one)
      .set('Idempotency-Key', 'same-key').send(body);
    expect(first.status).toBe(201);
    expect(replay.status).toBe(200);
    expect(replay.headers['idempotent-replay']).toBe('true');
    expect(replay.body.data.id).toBe(first.body.data.id);

    const concurrent = await Promise.all([
      call('post', '/api/v1/orders', tokens.two)
        .set('Idempotency-Key', 'parallel-key')
        .send({ ...body, items: [{ productId: productIds.b, quantity: 1 }] }),
      call('post', '/api/v1/orders', tokens.two)
        .set('Idempotency-Key', 'parallel-key')
        .send({ ...body, items: [{ productId: productIds.b, quantity: 1 }] })
    ]);
    expect(concurrent.map((response) => response.status).sort()).toEqual([200, 201]);
    expect(concurrent[0].body.data.id).toBe(concurrent[1].body.data.id);
    expect((await pool.query(
      'SELECT stock FROM products WHERE id = $1', [productIds.b]
    )).rows[0].stock).toBe(2);
  });

  it('enforces duplicate email, password checks, registration role, and employee order privacy', async () => {
    expect((await request(app).post('/api/v1/auth/register')
      .send({ name: 'Duplicate', email: 'one@test.local', password })).status).toBe(409);
    expect((await request(app).post('/api/v1/auth/login')
      .send({ email: 'one@test.local', password: 'wrong-password' })).status).toBe(401);
    const registered = await request(app).post('/api/v1/auth/register').send({
      name: 'Role Test', email: 'role@test.local', password, role: 'ADMIN'
    });
    expect(registered.status).toBe(201);
    const stored = await pool.query('SELECT role FROM users WHERE email = $1', ['role@test.local']);
    expect(stored.rows[0].role).toBe('EMPLOYEE');

    const ownOrder = await call('post', '/api/v1/orders', tokens.one).send({
      customerName: 'Private Order',
      items: [{ productId: productIds.a, quantity: 1 }]
    });
    expect((await call('get', `/api/v1/orders/${ownOrder.body.data.id}`, tokens.two)).status).toBe(404);
    const otherOrders = await call('get', '/api/v1/orders', tokens.two);
    expect(otherOrders.body.data.some((order) => order.id === ownOrder.body.data.id)).toBe(false);
  });

  it('blocks employee product writes and handles SKU case collisions and field validation', async () => {
    const product = await call('get', `/api/v1/products/${productIds.a}`, tokens.one);
    const body = {
      sku: 'REPLACEMENT', name: 'Replacement', categoryId,
      pricePaise: 1000, reorderLevel: 1
    };
    expect((await call('post', '/api/v1/products', tokens.one).send(body)).status).toBe(403);
    expect((await call('put', `/api/v1/products/${productIds.a}`, tokens.one).send(body)).status).toBe(403);
    expect((await call('delete', `/api/v1/products/${productIds.a}`, tokens.one)).status).toBe(403);
    expect(product.status).toBe(200);

    const duplicateSku = await call('post', '/api/v1/products', tokens.admin).send({
      sku: 'test-a', name: 'Case collision', categoryId, pricePaise: 1, reorderLevel: 0
    });
    expect(duplicateSku.status).toBe(409);
    const invalid = await call('post', '/api/v1/products', tokens.admin).send({
      sku: '', name: '', categoryId, pricePaise: -1, reorderLevel: -1
    });
    expect(invalid.status).toBe(400);
    expect(invalid.body.error.details.map(({ field }) => field)).toContain('body.sku');
  });

  it('prevents the last admin demotion and emits a deduplicated low-stock notice', async () => {
    const admins = await pool.query("SELECT id FROM users WHERE role = 'ADMIN'");
    const onlyAdmin = admins.rows[0].id;
    expect((await call('patch', `/api/v1/users/${onlyAdmin}/role`, tokens.admin)
      .send({ role: 'EMPLOYEE' })).status).toBe(409);

    const adjustment = await call('post', `/api/v1/products/${productIds.a}/stock-adjustments`, tokens.admin)
      .send({ delta: -4 });
    expect(adjustment.status).toBe(200);
    expect((await call('post', `/api/v1/products/${productIds.a}/stock-adjustments`, tokens.admin)
      .send({ delta: 0 })).status).toBe(400);
    const notices = await pool.query(
      `SELECT count(*)::int AS n FROM notifications
       WHERE product_id = $1 AND type = 'LOW_STOCK' AND is_read = false`,
      [productIds.a]
    );
    expect(notices.rows[0].n).toBe(1);
  });
});
