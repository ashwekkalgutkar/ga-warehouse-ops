process.env.NODE_ENV = 'test';

const [{ app }, { pool }, { resetTestDatabase }, { default: request }, { default: bcrypt }] =
  await Promise.all([
    import('../src/app.js'),
    import('../src/db/pool.js'),
    import('../src/db/testDatabase.js'),
    import('supertest'),
    import('bcrypt')
  ]);

const password = 'Concurrency-Test-Password-12!';

try {
  await resetTestDatabase();
  const hash = await bcrypt.hash(password, 12);
  const admin = await pool.query(
    `INSERT INTO users (name, email, password_hash, role)
     VALUES ('Concurrency Admin', 'concurrency@test.local', $1, 'ADMIN') RETURNING id`,
    [hash]
  );
  const category = await pool.query(
    "INSERT INTO categories (name) VALUES ('Concurrency Parts') RETURNING id"
  );
  const product = await pool.query(
    `INSERT INTO products
       (sku, name, category_id, price_paise, stock, reorder_level)
     VALUES ('CONCURRENCY-10', 'Concurrency Test Part', $1, 12000, 10, 0)
     RETURNING id`,
    [category.rows[0].id]
  );
  await pool.query(
    `INSERT INTO stock_movements (product_id, delta, reason, created_by)
     VALUES ($1, 10, 'INITIAL', $2)`,
    [product.rows[0].id, admin.rows[0].id]
  );

  const login = await request(app).post('/api/v1/auth/login')
    .send({ email: 'concurrency@test.local', password });
  if (login.status !== 200) throw new Error(`Could not log in: HTTP ${login.status}`);
  const token = login.body.data.token;
  const responses = await Promise.all(Array.from({ length: 20 }, (_, index) =>
    request(app).post('/api/v1/orders')
      .set('Authorization', `Bearer ${token}`)
      .set('Idempotency-Key', `concurrency-run-${index}`)
      .send({
        customerName: 'Concurrency Script',
        items: [{ productId: Number(product.rows[0].id), quantity: 1 }]
      })
  ));
  const created = responses.filter((response) => response.status === 201).length;
  const rejected = responses.filter((response) => response.status === 409).length;
  const finalStock = Number((await pool.query(
    'SELECT stock FROM products WHERE id = $1', [product.rows[0].id]
  )).rows[0].stock);
  const invariant = await pool.query(
    `SELECT p.stock = COALESCE(sum(sm.delta), 0)::int AS holds
     FROM products p LEFT JOIN stock_movements sm ON sm.product_id = p.id
     WHERE p.id = $1 GROUP BY p.id`,
    [product.rows[0].id]
  );
  if (created !== 10 || rejected !== 10 || finalStock !== 0 || !invariant.rows[0].holds) {
    throw new Error(`Unexpected result: ${created} created, ${rejected} rejected, stock ${finalStock}`);
  }
  process.stdout.write(`20 requests -> ${created} created, ${rejected} rejected, final stock ${finalStock}\n`);
} catch (error) {
  process.exitCode = 1;
  process.stderr.write(`${error.message}\n`);
} finally {
  await pool.end();
}
