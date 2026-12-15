import { withTransaction } from '../db/pool.js';
import { InsufficientStockError, NotFoundError } from '../errors/AppError.js';
import * as categories from '../repositories/categoryRepository.js';
import * as products from '../repositories/productRepository.js';

const serializeProduct = (product) => product && ({
  ...product,
  pricePaise: Number(product.pricePaise)
});

export async function list(filters) {
  const result = await products.listProducts(filters);
  return { ...result, data: result.data.map(serializeProduct) };
}

export async function get(id) {
  const product = await products.findProductById(id);
  if (!product) throw new NotFoundError('Product not found');
  return serializeProduct(product);
}

export async function create(input, actorId) {
  return withTransaction(async (client) => {
    if (!(await categories.categoryExists(input.categoryId, client))) {
      throw new NotFoundError('Category not found');
    }
    const product = await products.insertProduct(input, client);
    if (input.stock > 0) {
      const updated = await products.adjustProductStock(product.id, input.stock, client);
      product.stock = updated.stock;
      await products.insertStockMovement({
        productId: product.id, delta: input.stock, reason: 'INITIAL', createdBy: actorId
      }, client);
    }
    if (product.stock <= product.reorderLevel) {
      await products.insertLowStockNotification(product, client);
    }
    return serializeProduct(product);
  });
}

export async function update(id, input) {
  if (!(await categories.categoryExists(input.categoryId))) {
    throw new NotFoundError('Category not found');
  }
  const updated = await products.updateProduct(id, input);
  if (!updated) throw new NotFoundError('Product not found');
  return serializeProduct(updated);
}

export async function remove(id) {
  const deleted = await products.softDeleteProduct(id);
  if (!deleted) throw new NotFoundError('Product not found');
}

export async function adjustStock(id, delta, actorId) {
  return withTransaction(async (client) => {
    const [product] = await products.lockProductsByIds([id], client);
    if (!product) throw new NotFoundError('Product not found');
    if (product.stock + delta < 0) {
      throw new InsufficientStockError([{
        productId: product.id,
        sku: product.sku,
        name: product.name,
        requested: Math.abs(delta),
        available: product.stock
      }]);
    }
    const updated = await products.adjustProductStock(id, delta, client);
    if (!updated) throw new NotFoundError('Product not found');
    await products.insertStockMovement({
      productId: id, delta, reason: 'ADJUSTMENT', createdBy: actorId
    }, client);
    if (updated.stock <= updated.reorderLevel) {
      await products.insertLowStockNotification({ ...product, ...updated }, client);
    }
    return { ...updated, stock: Number(updated.stock) };
  });
}
