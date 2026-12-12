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
}
