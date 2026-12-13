import { fileURLToPath } from 'node:url'
import dotenv from 'dotenv'

// Always load backend/.env, regardless of the directory the server is started from.
dotenv.config({ path: fileURLToPath(new URL('../../.env', import.meta.url)) })

const toList = (value, fallback) =>
  (value ?? fallback)
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)

const toNumber = (value, fallback) => {
  const parsed = Number(value)
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback
}

export const env = {
  nodeEnv: process.env.NODE_ENV ?? 'development',
  isProduction: process.env.NODE_ENV === 'production',
  port: toNumber(process.env.PORT, 5000),
  mongoUri: process.env.MONGODB_URI ?? '',
  corsOrigins: toList(process.env.CORS_ORIGINS, 'http://localhost:5173'),
  trustProxy: process.env.TRUST_PROXY === '1' || process.env.TRUST_PROXY === 'true',
  lpgRefillPrice: toNumber(process.env.LPG_REFILL_PRICE, 905),
  // Secret used to sign session tokens and key OTP hashes. Required in production.
  authTokenSecret: process.env.AUTH_TOKEN_SECRET ?? '',
  authTokenTtlMinutes: toNumber(process.env.AUTH_TOKEN_TTL_MINUTES, 720),
  // Officer self-registration is closed unless an access code is configured.
  officerSignupCode: process.env.OFFICER_SIGNUP_CODE ?? '',
  // SMS gateway. "none" means no code can leave the server; the API says so.
  smsProvider: process.env.SMS_PROVIDER ?? 'none',
  msg91AuthKey: process.env.MSG91_AUTH_KEY ?? '',
  msg91TemplateId: process.env.MSG91_TEMPLATE_ID ?? '',
  msg91SenderId: process.env.MSG91_SENDER_ID ?? '',
  twilioAccountSid: process.env.TWILIO_ACCOUNT_SID ?? '',
  twilioAuthToken: process.env.TWILIO_AUTH_TOKEN ?? '',
  twilioFromNumber: process.env.TWILIO_FROM_NUMBER ?? '',
  // Registration must prove the mobile number unless explicitly relaxed.
  requirePhoneVerification:
    process.env.REQUIRE_PHONE_VERIFICATION !== undefined
      ? process.env.REQUIRE_PHONE_VERIFICATION === 'true'
      : process.env.NODE_ENV === 'production',
  // Optional grounded language model. Two setups are supported:
  // - ADAPTION_INFERENCE_URL: POST { input, instructions } -> { output_text }
  // - AI_API_KEY (+ AI_BASE_URL, AI_MODEL): OpenAI-compatible /chat/completions
  aiInferenceUrl: process.env.ADAPTION_INFERENCE_URL ?? '',
  aiApiKey: process.env.AI_API_KEY ?? '',
  aiModel: process.env.AI_MODEL ?? 'gpt-4o-mini',
  aiBaseUrl: process.env.AI_BASE_URL ?? 'https://api.openai.com/v1',
  // AI_ENABLED=false always disables external calls, whatever else is set.
  aiEnabled: process.env.AI_ENABLED !== 'false',
  aiTimeoutMs: Math.min(toNumber(process.env.AI_TIMEOUT_MS, 12_000), 30_000),
  // Development only: return the OTP in the API response so the flow is testable.
  otpDevEcho:
    process.env.OTP_DEV_ECHO !== undefined
      ? process.env.OTP_DEV_ECHO === 'true'
      : process.env.NODE_ENV !== 'production',
}

/** Fails fast with a readable message instead of a cryptic driver error. */
export function assertEnv() {
  if (!env.mongoUri) {
    throw new Error(
      'MONGODB_URI is not set. Copy backend/.env.example to backend/.env and add your MongoDB Atlas connection string.',
    )
  }
  if (!/^mongodb(\+srv)?:\/\//.test(env.mongoUri)) {
    throw new Error('MONGODB_URI must start with "mongodb://" or "mongodb+srv://".')
  }
  if (env.mongoUri.includes('<') || env.mongoUri.includes('>')) {
    throw new Error(
      'MONGODB_URI still contains <placeholders>. Replace <db_user>, <db_password> and <cluster-host> with your real values.',
    )
  }
  if (env.isProduction && env.authTokenSecret.length < 32) {
    throw new Error(
      'AUTH_TOKEN_SECRET must be set to at least 32 characters in production. Generate one with: node -e "console.log(require(\'crypto\').randomBytes(48).toString(\'base64url"))"',
    )
  }
}
