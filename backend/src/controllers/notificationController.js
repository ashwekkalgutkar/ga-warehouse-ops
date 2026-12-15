import * as notificationService from '../services/notificationService.js';

export async function list(req, res) {
  res.json({ data: await notificationService.list() });
}

export async function markRead(req, res) {
  res.json({
    data: await notificationService.markRead(req.validated.params.id)
  });
}
