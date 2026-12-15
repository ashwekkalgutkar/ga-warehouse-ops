import * as orderService from '../services/orderService.js';

export async function create(req, res) {
  const { order, replay } = await orderService.create(
    req.validated.body, req.user, req.validated.headers['idempotency-key']
  );
  if (replay) res.set('Idempotent-Replay', 'true');
  res.status(replay ? 200 : 201).json({ data: order });
}

export async function list(req, res) {
  const filters = req.validated.query;
  const result = await orderService.list(filters, req.user);
  res.json({
    data: result.data,
    meta: {
      page: filters.page, limit: filters.limit, total: result.total,
      totalPages: Math.ceil(result.total / filters.limit)
    }
  });
}

export async function get(req, res) {
  res.json({ data: await orderService.get(req.validated.params.id, req.user) });
}

export async function cancel(req, res) {
  res.json({ data: await orderService.cancel(req.validated.params.id, req.user) });
}

export async function advanceStatus(req, res) {
  res.json({
    data: await orderService.advanceStatus(
      req.validated.params.id, req.validated.body.status
    )
  });
}
