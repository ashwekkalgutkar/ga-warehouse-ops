# Design Decisions

## Raw SQL with `pg`

The domain depends on row locks, `RETURNING`, `FOR UPDATE`, typed enum constraints, and PostgreSQL
indexes. Raw parameterized SQL makes transaction boundaries and generated plans explicit. An ORM
would add abstraction and generated SQL risk without providing a meaningful benefit at this scale.

## Integer paise

All prices and totals are signed 64-bit integer paise. JavaScript number conversion occurs only after
reading database values for display; arithmetic in order services uses integers. This avoids floating
point drift and makes snapshots and revenue exact.

## Soft deletion

Products set `deleted_at` instead of being physically removed. Existing order items retain the
`product_id` foreign key and point at a recoverable product record. SKU uniqueness remains global,
including deleted SKUs, preventing historical ambiguity.

## Pessimist locking

Order creation locks products in ascending ID order before checking availability. PostgreSQL
transactions then serialize competing purchases and cancellation restores. Optimistic versioning
would require more retries and still needs a write guard. Pessimistic locks fit a small warehouse
catalog and strong data consistency.

## State machine

The status transitions are enforced in the service, not only in the UI:
`PENDING -> PROCESSING -> COMPLETED` and `PENDING/PROCESSING -> CANCELLED`. Terminal states cannot
advance or cancel.

## Idempotency

The `(created_by, idempotency_key)` unique constraint acts as an atomic claim. It makes sequential
replays and concurrent first requests converge on one order. The original order is refetched after
a unique violation or replay, rather than deducing stock or total in application memory.

## Notifications

Low-stock notifications are written while product stock is changing. A partial unique index allows
exactly one unread `LOW_STOCK` row per product. Marking it read permits a later stock change to create
a new notification. This couples inventory truth and operator visibility transactionally.

## Migration format

Numbered plain SQL migration files are auditable, portable, and easy to run. A small runner records
completed filenames in `schema_migrations`; it deliberately avoids a framework, which would be more
machinery than this assignment needs.

## Authentication and authorization

Passwords use bcrypt cost 12 and tokens carry identity and role. Middleware authenticates every
protected route and services enforce ownership and role. Public registration strips any role supplied
by the client and always creates `EMPLOYEE`.

## Scale next steps

At larger scale, introduce partitioned audit/history tables, read replicas for reporting, Redis only
for non-authoritative caches or distributed coordination, and an outbox plus durable worker for
external notifications. The database remains the system of record. Batch reporting queries and
materialized revenue views can replace repeated aggregate work if volume warrants it.
