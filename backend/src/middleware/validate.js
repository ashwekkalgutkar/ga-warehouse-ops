import { ValidationError } from '../errors/AppError.js';

export function validate(schema) {
  return (req, res, next) => {
    const parsed = schema.safeParse({
      body: req.body ?? {},
      params: req.params ?? {},
      query: req.query ?? {},
      headers: req.headers
    });
    if (!parsed.success) {
      const details = parsed.error.issues.map((issue) => ({
        field: [issue.path[0], ...issue.path.slice(1)].join('.'),
        message: issue.message
      }));
      return next(new ValidationError(details));
    }
    req.validated = parsed.data;
    return next();
  };
}
