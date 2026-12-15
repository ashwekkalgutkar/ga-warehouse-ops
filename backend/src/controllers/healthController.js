import { AppError } from '../errors/AppError.js';
import { checkDatabase } from '../repositories/healthRepository.js';

export async function health(req, res) {
  try {
    await checkDatabase();
    res.json({ data: { status: 'ok', database: 'ok' } });
  } catch {
    throw new AppError('Database health check failed', {
      status: 503,
      code: 'SERVICE_UNAVAILABLE'
    });
  }
}
