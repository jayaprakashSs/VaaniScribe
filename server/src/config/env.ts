import 'dotenv/config';
import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  CORS_ORIGIN: z.string().default('http://localhost:5173'),
  DATABASE_URL: z.string().optional(),
  ALLOW_IN_MEMORY_DB: z
    .string()
    .optional()
    .transform((v) => v === 'true'),
  STT_PROVIDER: z.enum(['auto', 'gemini', 'whisper']).default('auto'),
  GEMINI_API_KEY: z.string().optional(),
  GEMINI_LIVE_MODEL: z.string().default('gemini-3.1-flash-live-preview'),
  WHISPER_SERVER_URL: z.string().optional(),
  WHISPER_MODEL: z.string().default('Systran/faster-whisper-small'),
  TTS_SERVER_URL: z.string().optional(),
  TTS_VOICE: z.string().default('af_sky'),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'silent']).default('info'),
});

export type EnvConfig = z.infer<typeof envSchema>;

export function loadEnv(raw: NodeJS.ProcessEnv = process.env): EnvConfig {
  const parsed = envSchema.safeParse(raw);
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid environment configuration: ${details}`);
  }
  return parsed.data;
}

export const env = loadEnv();
