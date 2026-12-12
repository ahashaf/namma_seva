import mongoose from 'mongoose'
import { assertEnv, env } from './env.js'

mongoose.set('strictQuery', true)

/** Returns a loggable description of the target that never includes credentials. */
function describeTarget() {
  try {
    const url = new URL(env.mongoUri)
    const database = url.pathname.replace(/^\//, '') || '(default "test" database)'
    return `${url.host} / ${database}`
  } catch {
    return 'configured MongoDB'
  }
}

export async function connectDB() {
  assertEnv()
  await mongoose.connect(env.mongoUri, {
    serverSelectionTimeoutMS: 10_000,
    maxPoolSize: 10,
  })
  console.log(`[db] Connected to ${describeTarget()}`)

  mongoose.connection.on('disconnected', () => console.warn('[db] Disconnected from MongoDB'))
  mongoose.connection.on('reconnected', () => console.log('[db] Reconnected to MongoDB'))
  mongoose.connection.on('error', (error) => console.error('[db] Connection error:', error.message))
}

export async function disconnectDB() {
  await mongoose.disconnect()
}

export function dbState() {
  return ['disconnected', 'connected', 'connecting', 'disconnecting'][mongoose.connection.readyState] ?? 'unknown'
}
