import { connectDB, disconnectDB } from './config/db.js'
import { env } from './config/env.js'
import { createApp } from './app.js'
import { Account } from './models/Account.js'
import { Citizen } from './models/Citizen.js'
import { Counter } from './models/Counter.js'
import { Grievance } from './models/Grievance.js'
import { OtpChallenge } from './models/OtpChallenge.js'
import { ServiceRequest } from './models/ServiceRequest.js'
import { Scheme } from './models/Scheme.js'
import { SCHEMES } from './data/schemes.js'

async function start() {
  await connectDB()

  // Make sure unique indexes (email, phone, reference, clientRequestId) exist BEFORE taking
  // traffic, otherwise duplicate protection would silently not be enforced.
  await Promise.all(
    [Account, Citizen, Grievance, ServiceRequest, Counter, OtpChallenge, Scheme].map((model) =>
      model.init(),
    ),
  )

  // The scheme catalogue is reference data. Load it once so a fresh database
  // still returns real schemes; later edits are kept because this only runs
  // when the collection is empty.
  if ((await Scheme.estimatedDocumentCount()) === 0) {
    await Scheme.insertMany(SCHEMES)
    console.log(`[db] Scheme catalogue loaded (${SCHEMES.length} schemes)`)
  }
  console.log('[db] Indexes ready')

  const server = createApp().listen(env.port, () => {
    console.log(`[api] Namma Seva API listening on http://localhost:${env.port}/api`)
    console.log(`[api] Allowed frontend origins: ${env.corsOrigins.join(', ')}`)
    if (!env.authTokenSecret) {
      console.warn('[auth] AUTH_TOKEN_SECRET is not set. Sessions will end when the server restarts.')
    }
    if (env.otpDevEcho) {
      console.warn('[auth] OTP_DEV_ECHO is on. Codes are returned in the API response (development only).')
    }
    if (env.smsProvider === 'none') {
      console.warn('[otp] SMS_PROVIDER is not set. No verification SMS can be sent.')
    }
    if (!env.aiApiKey) {
      console.warn('[assistant] AI_API_KEY is not set. Grounded rule-based answers are used.')
    }
  })

  const shutdown = (signal) => {
    console.log(`[api] ${signal} received, shutting down`)
    server.close(async () => {
      await disconnectDB()
      process.exit(0)
    })
    setTimeout(() => process.exit(1), 10_000).unref()
  }
  process.on('SIGINT', () => shutdown('SIGINT'))
  process.on('SIGTERM', () => shutdown('SIGTERM'))
}

start().catch((error) => {
  console.error('\n[api] Could not start the server.')
  console.error(`      ${error.message}`)
  if (/ENOTFOUND|querySrv|ECONNREFUSED/.test(error.message)) {
    console.error('      Check the cluster host in MONGODB_URI and your internet connection.')
  }
  if (/auth|Authentication/i.test(error.message)) {
    console.error('      Check the database username/password in MONGODB_URI (URL-encode special characters).')
  }
  if (/Server selection timed out|ReplicaSetNoPrimary|whitelist|IP/i.test(error.message)) {
    console.error('      In Atlas > Network Access, add your current IP address (or 0.0.0.0/0 for testing only).')
  }
  process.exit(1)
})
