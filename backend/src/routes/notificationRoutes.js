import { Router } from 'express';
import { authenticate } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { validate } from '../middleware/validate.js';
import { noInputRequest, notificationIdRequest } from '../schemas/requestSchemas.js';
import * as controller from '../controllers/notificationController.js';

const router = Router();
router.get('/', authenticate, validate(noInputRequest), asyncHandler(controller.list));
router.patch('/:id/read', authenticate, validate(notificationIdRequest), asyncHandler(controller.markRead));
export default router;
