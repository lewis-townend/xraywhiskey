import 'dotenv/config'
import { z } from 'zod'

const envSchema = z.object({
  PORT: z.coerce.number().int().positive().default(3001),

  NODE_ENV: z
    .enum(['development', 'production', 'test'])
    .default('development'),

  FRONTEND_URL: z.string().url().default('http://localhost:5173'),

  DATABASE_URL: z.string().optional(),

  JWT_SECRET: z.string().min(32),

  JWT_EXPIRES_IN: z.string().default('1d'),

  SUPABASE_URL: z.string().url().optional().or(z.literal('')),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(20).optional().or(z.literal('')),
  WYRP_ROBLOX_API_KEY: z.string().min(32).optional().or(z.literal('')),
})

const parsedEnv = envSchema.safeParse(process.env)

if (!parsedEnv.success) {
  console.error('Invalid environment configuration:')
  console.error(z.prettifyError(parsedEnv.error))
  process.exit(1)
}

export const env = parsedEnv.data