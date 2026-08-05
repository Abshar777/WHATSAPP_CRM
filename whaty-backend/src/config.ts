import { z } from 'zod';

// Bun loads .env automatically; parse and default everything in one place.
const envSchema = z.object({
  PORT: z.coerce.number().default(4000),
  FRONTEND_URL: z.string().default('http://localhost:3000'),
  // Public URL of the app (used in Facebook data-deletion status links); set to
  // your live https domain in production.
  PUBLIC_APP_URL: z.string().default('http://localhost:3000'),
  MONGODB_URI: z.string().default('mongodb://localhost:27017/whaty'),
  REDIS_URL: z.string().default('redis://localhost:6379'),
  JWT_ACCESS_SECRET: z.string().default('change-me-access-secret'),
  JWT_REFRESH_SECRET: z.string().default('change-me-refresh-secret'),
  // 32-byte key (64 hex chars) for encrypting secrets at rest (WhatsApp tokens).
  // Generate: openssl rand -hex 32. If unset, a dev key is derived from the JWT secret.
  ENCRYPTION_KEY: z.string().default(''),
  JWT_ACCESS_TTL: z.string().default('15m'),
  JWT_REFRESH_TTL: z.string().default('7d'),
  WHATSAPP_VERIFY_TOKEN: z.string().default('delta-connect-verify-token'),
  WHATSAPP_API_VERSION: z.string().default('v25.0'),
  META_APP_SECRET: z.string().default(''),
  // Embedded Signup (self-service onboarding). Empty → the feature is hidden and
  // businesses fall back to the manual "paste token" connect form.
  META_APP_ID: z.string().default(''),
  META_CONFIG_ID: z.string().default(''),
  // AI Agents (Phase 6). Empty key → AI replies degrade to a configured fallback.
  ANTHROPIC_API_KEY: z.string().default(''),
  AI_MODEL: z.string().default('claude-opus-4-8'),
});

export const config = envSchema.parse(process.env);
