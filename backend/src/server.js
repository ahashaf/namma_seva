import { connectDB, disconnectDB } from './config/db.js'
import { env } from './config/env.js'
import { createApp } from './app.js'
import { Account } from './models/Account.js'
import { Citizen } from './models/Citizen.js'
import { Counter } from './models/Counter.js'
import { Grievance } from './models/Grievance.js'
import { OtpChallenge } from './models/OtpChallenge.js'
import { ServiceRequest } from './models/ServiceRequest.js'

async function start() {
  await connectDB()

  // Make sure unique indexes (email, phone, reference, clientRequestId) exist BEFORE taking
  // traffic, otherwise duplicate protection would silently not be enforced.
  await Promise.all(
    [Account, Citizen, Grievance, ServiceRequest, Counter, OtpChallenge].map((model) => model.init()),
  )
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
