import { NotFoundError } from '../errors/AppError.js';
import * as categories from '../repositories/categoryRepository.js';

export const list = () => categories.listCategories();

export async function create(name) {
  return categories.insertCategory(name.trim());
}

export async function ensureExists(id) {
  if (!(await categories.categoryExists(id))) throw new NotFoundError('Category not found');
}
