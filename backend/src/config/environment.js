import 'dotenv/config';
import { randomBytes } from 'node:crypto';
import { z } from 'zod';

const isProduction = process.env.NODE_ENV === 'production';
const developmentAccessTokenSecret = isProduction
  ? undefined
  : randomBytes(48).toString('base64url');

const environmentSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(5000),
  MONGODB_URI: z.string().min(1).default('mongodb://127.0.0.1:27017/rmcs'),
  MONGODB_DATABASE: z.string().trim().min(1).default('rmcs'),
  FRONTEND_ORIGINS: z.string().min(1).default('http://localhost:5173'),
  MONGODB_SERVER_SELECTION_TIMEOUT_MS: z.coerce.number().int().positive().default(5000),
  FRONTEND_BASE_URL: z.string().url().default('http://localhost:5173'),
  ACCESS_TOKEN_SECRET: z.string().min(32),
  ACCESS_TOKEN_TTL_SECONDS: z.coerce.number().int().min(60).max(3600).default(900),
  REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().min(1).max(90).default(30),
  INVITATION_TTL_HOURS: z.coerce.number().int().min(1).max(168).default(72),
  BCRYPT_ROUNDS: z.coerce.number().int().min(10).max(14).default(12),
});

const parsedEnvironment = environmentSchema.safeParse({
  ...process.env,
  ACCESS_TOKEN_SECRET: process.env.ACCESS_TOKEN_SECRET ?? developmentAccessTokenSecret,
});

if (!parsedEnvironment.success) {
  console.error('Invalid environment configuration:', parsedEnvironment.error.flatten().fieldErrors);
  throw new Error('Backend environment configuration is invalid');
}

export const environment = {
  nodeEnv: parsedEnvironment.data.NODE_ENV,
  port: parsedEnvironment.data.PORT,
  mongodbUri: parsedEnvironment.data.MONGODB_URI,
  mongodbDatabase: parsedEnvironment.data.MONGODB_DATABASE,
  frontendOrigins: parsedEnvironment.data.FRONTEND_ORIGINS.split(',').map((origin) => origin.trim()),
  mongodbServerSelectionTimeoutMs: parsedEnvironment.data.MONGODB_SERVER_SELECTION_TIMEOUT_MS,
  frontendBaseUrl: parsedEnvironment.data.FRONTEND_BASE_URL,
  accessTokenSecret: parsedEnvironment.data.ACCESS_TOKEN_SECRET,
  accessTokenTtlSeconds: parsedEnvironment.data.ACCESS_TOKEN_TTL_SECONDS,
  refreshTokenTtlDays: parsedEnvironment.data.REFRESH_TOKEN_TTL_DAYS,
  invitationTtlHours: parsedEnvironment.data.INVITATION_TTL_HOURS,
  bcryptRounds: parsedEnvironment.data.BCRYPT_ROUNDS,
};
