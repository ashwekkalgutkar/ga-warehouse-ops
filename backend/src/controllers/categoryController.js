import * as categoryService from '../services/categoryService.js';

export async function list(req, res) {
  res.json({ data: await categoryService.list() });
}

export async function create(req, res) {
  res.status(201).json({ data: await categoryService.create(req.validated.body.name) });
}
