import { Router } from 'express';
import { authenticate, requireRole } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { validate } from '../middleware/validate.js';
import { userRoleRequest } from '../schemas/requestSchemas.js';
import * as controller from '../controllers/userController.js';

const router = Router();
router.patch('/:id/role', authenticate, validate(userRoleRequest), requireRole('ADMIN'), asyncHandler(controller.changeRole));
export default router;
