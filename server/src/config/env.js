import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { z } from 'zod';

const here = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(here, '../../.env'), quiet: true });

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(5000),
  MONGODB_URI: z.string().min(1, 'MONGODB_URI is required'),
  JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters'),
  SMTP_URL: z.string().optional(),
  HOLD_HOURS: z.coerce.number().positive().max(24 * 14).default(24),
  MAIL_FROM: z.string().default('KitRoom <no-reply@kitroom.test>'),
  // A public try-out: sample data, demo buttons, and sign-up codes on screen instead of by email.
  DEMO_MODE: z.enum(['true', 'false']).default('false').transform((value) => value === 'true'),
}).refine((env) => env.NODE_ENV !== 'production' || env.DEMO_MODE || env.SMTP_URL, {
  path: ['SMTP_URL'],
  message: 'SMTP_URL is required in production, or nobody can receive their sign-up code',
});

// Fail at startup with a readable message instead of failing on the first request.
export function loadEnv(source = process.env) {
  const result = schema.safeParse(source);
  if (!result.success) {
    const problems = result.error.issues.map((i) => `  - ${i.path.join('.')}: ${i.message}`);
    throw new Error(`Invalid environment. See server/.env.example\n${problems.join('\n')}`);
  }
  return result.data;
}
