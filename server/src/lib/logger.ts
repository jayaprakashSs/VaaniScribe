import pino from 'pino';
import { env } from '../config/env.js';

export const logger = pino({
  level: env.NODE_ENV === 'test' ? 'silent' : env.LOG_LEVEL,
  redact: {
    paths: ['req.headers.authorization', 'req.headers.cookie', 'apiKey', 'GEMINI_API_KEY'],
    censor: '[REDACTED]',
  },
  base: {
    service: 'vaaniscribe-api',
    env: env.NODE_ENV,
  },
});
