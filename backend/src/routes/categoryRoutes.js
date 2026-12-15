import { Router } from 'express';
import { authenticate, requireRole } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { validate } from '../middleware/validate.js';
import { categoryCreateRequest, categoryListRequest } from '../schemas/requestSchemas.js';
import * as controller from '../controllers/categoryController.js';

const router = Router();
router.get('/', authenticate, validate(categoryListRequest), asyncHandler(controller.list));
router.post('/', authenticate, validate(categoryCreateRequest), requireRole('ADMIN'), asyncHandler(controller.create));
export default router;
