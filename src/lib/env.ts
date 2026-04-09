import { z } from "zod";

/**
 * Validated environment variables.
 *
 * Required vars fail at import-time with a clear message so missing
 * config is caught on boot rather than at runtime when a candidate
 * hits the broken path.
 *
 * Optional vars have sensible defaults. Add new vars here — never
 * read process.env directly in application code.
 */

const serverSchema = z.object({
  // ── Core ───────────────────────────────────────────
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  PORT: z.coerce.number().default(3001),
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  APP_URL: z.string().url().default("http://localhost:3001"),

  // ── Auth ───────────────────────────────────────────
  BA_JWT_SECRET: z.string().min(16, "BA_JWT_SECRET must be at least 16 characters").optional(),
  JWT_SECRET: z.string().min(16, "JWT_SECRET must be at least 16 characters").optional(),

  // ── Admin seed ─────────────────────────────────────
  ADMIN_EMAIL: z.string().email().optional(),
  ADMIN_PASSWORD: z.string().min(8).optional(),
  ADMIN_NAME: z.string().optional(),
  SEED_FORCE_ADMIN_RESET: z.string().optional(),

  // ── AI providers ───────────────────────────────────
  AI_PROVIDER: z.enum(["openai", "moonshot"]).default("openai"),
  OPENAI_API_KEY: z.string().optional(),
  OPENAI_MODEL: z.string().default("gpt-4o-mini"),
  OPENAI_REALTIME_MODEL: z.string().optional(),
  OPENAI_TRANSCRIBE_MODEL: z.string().optional(),
  MOONSHOT_API_KEY: z.string().optional(),
  MOONSHOT_BASE_URL: z.string().url().default("https://api.moonshot.ai/v1"),
  MOONSHOT_MODEL: z.string().default("moonshot-v1-8k"),

  // ── Voice / media ──────────────────────────────────
  ELEVENLABS_API_KEY: z.string().optional(),
  ELEVENLABS_VOICE_ID: z.string().optional(),

  // ── Storage (R2 / S3) ──────────────────────────────
  ASSESSMENT_MEDIA_ENDPOINT: z.string().optional(),
  ASSESSMENT_MEDIA_BUCKET: z.string().default("assessment-media"),
  ASSESSMENT_MEDIA_ACCESS_KEY_ID: z.string().optional(),
  ASSESSMENT_MEDIA_SECRET_ACCESS_KEY: z.string().optional(),

  // ── Notifications ──────────────────────────────────
  SLACK_WEBHOOK_URL: z.string().url().optional(),

  // ── Email (gog) ────────────────────────────────────
  GOG_ACCOUNT: z.string().optional(),
  GOG_KEYRING_PASSWORD: z.string().optional(),

  // ── Link secrets ───────────────────────────────────
  NDA_LINK_SECRET: z.string().optional(),
  CALL_LINK_SECRET: z.string().optional(),
  ASSISTANT_AGENT_SECRET: z.string().optional(),

  // ── Cron ───────────────────────────────────────────
  ENABLE_CRON: z
    .string()
    .default("false")
    .transform((v) => v === "true"),

  // ── Deployment (not used at runtime) ───────────────
  PROD_HOST: z.string().optional(),
});

function resolveJwtSecret(parsed: z.infer<typeof serverSchema>): string {
  const secret = parsed.BA_JWT_SECRET ?? parsed.JWT_SECRET;
  if (!secret) {
    throw new Error(
      "Either BA_JWT_SECRET or JWT_SECRET must be set (minimum 16 characters)",
    );
  }
  return secret;
}

function validateAiProvider(parsed: z.infer<typeof serverSchema>) {
  if (parsed.AI_PROVIDER === "openai" && !parsed.OPENAI_API_KEY) {
    throw new Error("OPENAI_API_KEY is required when AI_PROVIDER=openai");
  }
  if (parsed.AI_PROVIDER === "moonshot" && !parsed.MOONSHOT_API_KEY) {
    throw new Error("MOONSHOT_API_KEY is required when AI_PROVIDER=moonshot");
  }
}

function parseEnv() {
  const result = serverSchema.safeParse(process.env);

  if (!result.success) {
    const formatted = result.error.issues
      .map((issue) => `  ${issue.path.join(".")}: ${issue.message}`)
      .join("\n");
    throw new Error(`Environment validation failed:\n${formatted}`);
  }

  validateAiProvider(result.data);

  return {
    ...result.data,
    jwtSecret: resolveJwtSecret(result.data),
  };
}

export type Env = ReturnType<typeof parseEnv>;

/**
 * Validated env — import this instead of reading process.env.
 *
 * Lazy-initialized on first access so the module can be imported
 * in test files without requiring every env var to be set.
 */
let _env: Env | undefined;

export function getEnv(): Env {
  if (!_env) {
    _env = parseEnv();
  }
  return _env;
}

/** Reset cached env (for tests). */
export function resetEnv() {
  _env = undefined;
}
