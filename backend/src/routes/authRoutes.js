import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { AppError } from '../errors/AppError.js';
import { authenticate } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { validate } from '../middleware/validate.js';
import { loginRequest, noInputRequest, registerRequest } from '../schemas/requestSchemas.js';
import * as controller from '../controllers/authController.js';

const router = Router();
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res, next) => next(new AppError(
    'Too many authentication attempts; try again shortly',
    { status: 429, code: 'RATE_LIMITED' }
  ))
});

router.post('/register', authLimiter, validate(registerRequest), asyncHandler(controller.register));
router.post('/login', authLimiter, validate(loginRequest), asyncHandler(controller.login));
router.get('/me', authenticate, validate(noInputRequest), asyncHandler(controller.me));

export default router;
