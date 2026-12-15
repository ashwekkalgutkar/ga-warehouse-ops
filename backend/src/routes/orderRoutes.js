import { Router } from 'express';
import { authenticate, requireRole } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { validate } from '../middleware/validate.js';
import {
  orderCreateRequest, orderIdRequest, orderListRequest, orderStatusRequest
} from '../schemas/requestSchemas.js';
import * as controller from '../controllers/orderController.js';

const router = Router();
router.post('/', authenticate, validate(orderCreateRequest), asyncHandler(controller.create));
router.get('/', authenticate, validate(orderListRequest), asyncHandler(controller.list));
router.get('/:id', authenticate, validate(orderIdRequest), asyncHandler(controller.get));
router.post('/:id/cancel', authenticate, validate(orderIdRequest), asyncHandler(controller.cancel));
router.patch('/:id/status', authenticate, validate(orderStatusRequest), requireRole('ADMIN'), asyncHandler(controller.advanceStatus));
export default router;
