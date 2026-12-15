import { Router } from 'express';
import { authenticate, requireRole } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { validate } from '../middleware/validate.js';
import {
  productCreateRequest, productIdRequest, productListRequest,
  productUpdateRequest, stockAdjustmentRequest
} from '../schemas/requestSchemas.js';
import * as controller from '../controllers/productController.js';

const router = Router();
router.get('/', authenticate, validate(productListRequest), asyncHandler(controller.list));
router.get('/:id', authenticate, validate(productIdRequest), asyncHandler(controller.get));
router.post('/', authenticate, validate(productCreateRequest), requireRole('ADMIN'), asyncHandler(controller.create));
router.put('/:id', authenticate, validate(productUpdateRequest), requireRole('ADMIN'), asyncHandler(controller.update));
router.delete('/:id', authenticate, validate(productIdRequest), requireRole('ADMIN'), asyncHandler(controller.remove));
router.post('/:id/stock-adjustments', authenticate, validate(stockAdjustmentRequest), requireRole('ADMIN'), asyncHandler(controller.adjustStock));
export default router;
