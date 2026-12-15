export class AppError extends Error {
  constructor(message, { status = 500, code = 'INTERNAL_ERROR', details = [] } = {}) {
    super(message);
    this.name = new.target.name;
    this.status = status;
    this.code = code;
    this.details = details;
    Error.captureStackTrace?.(this, new.target);
  }
}

export class ValidationError extends AppError {
  constructor(details, message = 'Request validation failed') {
    super(message, { status: 400, code: 'VALIDATION_ERROR', details });
  }
}
export class AuthError extends AppError {
  constructor(message = 'Authentication required') {
    super(message, { status: 401, code: 'UNAUTHENTICATED' });
  }
}
export class ForbiddenError extends AppError {
  constructor(message = 'You are not allowed to perform this action') {
    super(message, { status: 403, code: 'FORBIDDEN' });
  }
}
export class NotFoundError extends AppError {
  constructor(message = 'Resource not found', details = []) {
    super(message, { status: 404, code: 'NOT_FOUND', details });
  }
}
export class ConflictError extends AppError {
  constructor(message = 'The request conflicts with current state', details = []) {
    super(message, { status: 409, code: 'CONFLICT', details });
  }
}
export class InsufficientStockError extends AppError {
  constructor(details) {
    super('One or more products do not have enough stock', {
      status: 409,
      code: 'INSUFFICIENT_STOCK',
      details
    });
  }
}
