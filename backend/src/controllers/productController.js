import * as productService from '../services/productService.js';

export async function list(req, res) {
  const filters = req.validated.query;
  const result = await productService.list(filters);
  res.json({
    data: result.data,
    meta: {
      page: filters.page, limit: filters.limit, total: result.total,
      totalPages: Math.ceil(result.total / filters.limit)
    }
  });
}

export async function get(req, res) {
  res.json({ data: await productService.get(req.validated.params.id) });
}

export async function create(req, res) {
  res.status(201).json({
    data: await productService.create(req.validated.body, req.user.id)
  });
}

export async function update(req, res) {
  res.json({
    data: await productService.update(req.validated.params.id, req.validated.body)
  });
}

export async function remove(req, res) {
  await productService.remove(req.validated.params.id);
  res.status(204).end();
}

export async function adjustStock(req, res) {
  res.json({
    data: await productService.adjustStock(
      req.validated.params.id, req.validated.body.delta, req.user.id
    )
  });
}
