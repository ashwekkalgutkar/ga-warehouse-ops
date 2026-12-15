import { z } from 'zod';

const empty = z.object({});
const id = z.coerce.number().int().positive().safe();
const pagination = {
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20)
};
const request = ({ body = empty, params = empty, query = empty, headers = empty } = {}) =>
  z.object({ body, params, query, headers });

export const registerRequest = request({
  body: z.object({
    name: z.string().trim().min(1).max(120),
    email: z.string().trim().email().max(254),
    password: z.string().min(12).max(128)
  })
});
export const loginRequest = request({
  body: z.object({
    email: z.string().trim().email().max(254),
    password: z.string().min(1).max(128)
  })
});
export const userRoleRequest = request({
  params: z.object({ id }),
  body: z.object({ role: z.enum(['ADMIN', 'EMPLOYEE']) })
});
export const productListRequest = request({
  query: z.object({
    ...pagination,
    q: z.string().trim().max(100).optional(),
    categoryId: id.optional(),
    sort: z.enum(['name', '-name', 'price', '-price', 'stock', '-stock', 'newest']).default('name'),
    lowStock: z.enum(['true', 'false']).transform((value) => value === 'true').default('false')
  })
});
export const productIdRequest = request({ params: z.object({ id }) });

const productBody = z.object({
  sku: z.string().trim().min(1).max(80),
  name: z.string().trim().min(1).max(160),
  description: z.string().max(2000).default(''),
  categoryId: id,
  pricePaise: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER),
  reorderLevel: z.number().int().min(0).max(2147483647),
  stock: z.number().int().min(0).max(2147483647).default(0)
});
export const productCreateRequest = request({ body: productBody });
export const productUpdateRequest = request({
  params: z.object({ id }),
  body: productBody.omit({ stock: true })
});
export const stockAdjustmentRequest = request({
  params: z.object({ id }),
  body: z.object({ delta: z.number().int().min(-2147483647).max(2147483647).refine((value) => value !== 0) })
});
export const categoryCreateRequest = request({
  body: z.object({ name: z.string().trim().min(1).max(100) })
});
export const categoryListRequest = request();
export const orderCreateRequest = request({
  body: z.object({
    customerName: z.string().trim().min(1).max(160),
    customerPhone: z.string().trim().max(40).nullable().optional(),
    items: z.array(z.object({
      productId: id,
      quantity: z.number().int().min(1).max(2147483647)
    })).min(1).max(100)
  }),
  headers: z.object({
    'idempotency-key': z.string().trim().min(1).max(200).optional()
  })
});
export const orderListRequest = request({
  query: z.object({
    ...pagination,
    status: z.enum(['PENDING', 'PROCESSING', 'COMPLETED', 'CANCELLED']).optional()
  })
});
export const orderIdRequest = request({ params: z.object({ id }) });
export const orderStatusRequest = request({
  params: z.object({ id }),
  body: z.object({ status: z.enum(['PROCESSING', 'COMPLETED']) })
});
export const notificationIdRequest = request({ params: z.object({ id }) });
export const noInputRequest = request();
