import { Router } from 'express';
import { authenticate } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { validate } from '../middleware/validate.js';
import { noInputRequest } from '../schemas/requestSchemas.js';
import * as controller from '../controllers/dashboardController.js';

const router = Router();
router.get('/summary', authenticate, validate(noInputRequest), asyncHandler(controller.summary));
export default router;
