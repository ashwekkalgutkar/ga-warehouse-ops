import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  DATABASE_URL: z.string().url().refine((value) => value.startsWith('postgresql://'), {
    message: 'Must use a PostgreSQL connection URL'
  }),
  JWT_SECRET: z.string().min(32),
  JWT_EXPIRES_IN: z.string().regex(/^\d+(ms|s|m|h|d|w|y)?$/).default('8h'),
  CORS_ORIGIN: z.string().min(1).default('http://localhost:5173'),
  SEED_PASSWORD: z.string().min(12).default('GA-Seed-2026!'),
  TEST_DATABASE_URL: z.string().url().refine((value) => value.startsWith('postgresql://'), {
    message: 'Must use a PostgreSQL connection URL'
  }).optional()
});

const result = schema.safeParse(process.env);
if (!result.success) {
  const issues = result.error.issues.map(({ path, message }) => `${path.join('.')}: ${message}`);
  throw new Error(`Invalid environment configuration: ${issues.join('; ')}`);
}

export const env = Object.freeze(result.data);
