import { logger } from '../config/logger.js';
import { AppError, ConflictError, ValidationError } from '../errors/AppError.js';

export function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);

  let appError = error;
  if (error?.type === 'entity.parse.failed') {
    appError = new ValidationError([{ field: 'body', message: 'Request body must be valid JSON' }]);
  } else if (error?.type === 'entity.too.large') {
    return res.status(413).json({
      error: { code: 'PAYLOAD_TOO_LARGE', message: 'Request body is too large', details: [] }
    });
  }
  if (error?.code === '23505') {
    appError = new ConflictError('A resource with that value already exists');
  }

  if (!(appError instanceof AppError)) {
    logger.error({ err: error, method: req.method, path: req.path }, 'Unhandled request error');
    return res.status(500).json({
      error: { code: 'INTERNAL_ERROR', message: 'An unexpected server error occurred', details: [] }
    });
  }

  if (appError.status >= 500) {
    logger.error({ err: appError, method: req.method, path: req.path }, 'Request failed');
  }

  return res.status(appError.status).json({
    error: { code: appError.code, message: appError.message, details: appError.details }
  });
}
