import { withTransaction, pool } from '../db/pool.js';
import {
  ConflictError, InsufficientStockError, NotFoundError, ValidationError
} from '../errors/AppError.js';
import * as orders from '../repositories/orderRepository.js';
import * as products from '../repositories/productRepository.js';

const MAX_SAFE_BIGINT = BigInt(Number.MAX_SAFE_INTEGER);

function asSafeNumber(value, field) {
  const integer = BigInt(value);
  if (integer > MAX_SAFE_BIGINT || integer < -MAX_SAFE_BIGINT) {
    throw new ValidationError([{ field, message: 'Value exceeds the supported integer range' }]);
  }
  return Number(integer);
}

function serializeOrder(order) {
  if (!order) return order;
  return {
    ...order,
    totalPaise: Number(order.totalPaise),
    items: order.items?.map((item) => ({
      ...item,
      unitPricePaise: Number(item.unitPricePaise),
      lineTotalPaise: Number(item.lineTotalPaise)
    }))
  };
}

function normalizeItems(items) {
  const quantities = new Map();
  for (const { productId, quantity } of items) {
    const key = String(productId);
    quantities.set(key, (quantities.get(key) ?? 0) + quantity);
  }
  return [...quantities.entries()]
    .map(([productId, quantity]) => ({ productId, quantity }))
    .sort((left, right) => BigInt(left.productId) < BigInt(right.productId) ? -1 : 1);
}

async function orderFromClaim(userId, key, executor) {
  const id = await orders.findOrderByIdempotencyKey(userId, key, executor);
  if (!id) return null;
  const order = await orders.findOrderById(id, executor);
  if (!order) throw new ConflictError('The idempotency claim has no completed order');
  return serializeOrder(order);
}

/**
 * Places an order atomically. Product locks are acquired in ascending ID order so
 * orders containing the same products in opposite request order cannot deadlock.
 * @param {{ customerName: string, customerPhone?: string, items: Array<{productId: number, quantity: number}> }} input
 * @param {{ id: number|string, role: string }} actor
 * @param {string|undefined} idempotencyKey
 * @returns {Promise<{ order: object, replay: boolean }>}
 */
export async function create(input, actor, idempotencyKey) {
  const items = normalizeItems(input.items);
  try {
    return await withTransaction(async (client) => {
      if (idempotencyKey) {
        await orders.insertIdempotencyClaim(actor.id, idempotencyKey, client);
      }

      const requestedIds = items.map(({ productId }) => productId);
      // Row locks serialize competing stock deductions; ordering the locks prevents circular waits.
      const lockedProducts = await products.lockProductsByIds(requestedIds, client);
      const byId = new Map(lockedProducts.map((product) => [String(product.id), product]));
      const missing = requestedIds.filter((id) => !byId.has(String(id)));
      if (missing.length) {
        throw new NotFoundError('One or more products were not found', missing.map((productId) => ({
          productId: Number(productId)
        })));
      }

      const shortages = items.flatMap(({ productId, quantity }) => {
        const product = byId.get(String(productId));
        return product.stock < quantity ? [{
          productId: Number(product.id), sku: product.sku, name: product.name,
          requested: quantity, available: product.stock
        }] : [];
      });
      if (shortages.length) throw new InsufficientStockError(shortages);

      const computedItems = items.map(({ productId, quantity }) => {
        const product = byId.get(String(productId));
        const unitPricePaise = BigInt(product.pricePaise);
        const lineTotalPaise = unitPricePaise * BigInt(quantity);
        return {
          product, quantity,
          unitPricePaise: asSafeNumber(unitPricePaise, 'unitPricePaise'),
          lineTotalPaise: asSafeNumber(lineTotalPaise, 'lineTotalPaise')
        };
      });
      const totalPaise = asSafeNumber(
        computedItems.reduce((sum, item) => sum + BigInt(item.lineTotalPaise), 0n),
        'totalPaise'
      );
      const order = await orders.insertOrder({
        ...input, totalPaise, createdBy: actor.id, idempotencyKey
      }, client);

      for (const item of computedItems) {
        await orders.insertOrderItem({
          orderId: order.id,
          productId: item.product.id,
          quantity: item.quantity,
          unitPricePaise: item.unitPricePaise,
          lineTotalPaise: item.lineTotalPaise
        }, client);

        const result = await products.decrementProductStock(
          item.product.id, item.quantity, client
        );
        if (result.rowCount !== 1) {
          throw new ConflictError('Product stock changed during order placement');
        }
        const newStock = item.product.stock - item.quantity;
        await products.insertStockMovement({
          productId: item.product.id,
          delta: -item.quantity,
          reason: 'ORDER',
          orderId: order.id,
          createdBy: actor.id
        }, client);
        if (newStock <= item.product.reorderLevel) {
          await products.insertLowStockNotification({
            ...item.product, stock: newStock
          }, client);
        }
      }
      if (idempotencyKey) {
        await orders.attachOrderToIdempotencyClaim(actor.id, idempotencyKey, order.id, client);
      }
      return {
        order: serializeOrder(await orders.findOrderById(order.id, client)),
        replay: false
      };
    });
  } catch (error) {
    if (error?.code === '23505' && idempotencyKey) {
      const existing = await orderFromClaim(actor.id, idempotencyKey, pool);
      if (existing) return { order: existing, replay: true };
    }
    throw error;
  }
}

export async function list(filters, actor) {
  const result = await orders.listOrders({
    ...filters,
    createdBy: actor.role === 'ADMIN' ? undefined : actor.id
  });
  result.data = result.data.map((order) => ({ ...order, totalPaise: Number(order.totalPaise) }));
  return result;
}

export async function get(id, actor) {
  const order = await orders.findOrderById(id);
  if (!order) throw new NotFoundError('Order not found');
  if (actor.role !== 'ADMIN' && String(order.createdBy) !== String(actor.id)) {
    throw new NotFoundError('Order not found');
  }
  return serializeOrder(order);
}

export async function cancel(id, actor) {
  return withTransaction(async (client) => {
    const order = await orders.lockOrder(id, client);
    if (!order) throw new NotFoundError('Order not found');
    if (actor.role !== 'ADMIN' && String(order.createdBy) !== String(actor.id)) {
      throw new NotFoundError('Order not found');
    }
    if (!['PENDING', 'PROCESSING'].includes(order.status)) {
      throw new ConflictError(`An order in ${order.status} status cannot be cancelled`);
    }
    const orderItems = await orders.listOrderItems(id, client);
    const productIds = orderItems.map(({ productId }) => productId);
    // Lock deleted products too: soft deletion must not prevent restoring committed stock.
    const lockedProducts = await products.lockProductsByIds(productIds, client, true);
    if (lockedProducts.length !== orderItems.length) {
      throw new ConflictError('Order inventory is incomplete; stock was not restored');
    }
    const productsById = new Map(lockedProducts.map((product) => [String(product.id), product]));
    for (const item of orderItems) {
      const restored = await products.incrementProductStock(
        item.productId, item.quantity, client
      );
      if (restored.rowCount !== 1) {
        throw new ConflictError('Product stock could not be restored');
      }
      await products.insertStockMovement({
        productId: item.productId,
        delta: item.quantity,
        reason: 'CANCEL',
        orderId: id,
        createdBy: actor.id
      }, client);
      const product = productsById.get(String(item.productId));
      const newStock = Number(product.stock) + item.quantity;
      if (newStock <= product.reorderLevel) {
        await products.insertLowStockNotification({ ...product, stock: newStock }, client);
      }
    }
    await orders.updateOrderStatus(id, 'CANCELLED', client);
    return serializeOrder(await orders.findOrderById(id, client));
  });
}

export async function advanceStatus(id, status) {
  return withTransaction(async (client) => {
    const order = await orders.lockOrder(id, client);
    if (!order) throw new NotFoundError('Order not found');
    const allowed = (order.status === 'PENDING' && status === 'PROCESSING') ||
      (order.status === 'PROCESSING' && status === 'COMPLETED');
    if (!allowed) {
      throw new ConflictError(`Cannot move an order from ${order.status} to ${status}`);
    }
    await orders.updateOrderStatus(id, status, client);
    return serializeOrder(await orders.findOrderById(id, client));
  });
}
