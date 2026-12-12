// Usage: npm run db:check
// Connects to MongoDB Atlas using backend/.env and reports success or a helpful hint.
import mongoose from 'mongoose'
import { assertEnv, env } from '../src/config/env.js'

try {
  assertEnv()
  await mongoose.connect(env.mongoUri, { serverSelectionTimeoutMS: 10_000 })
  await mongoose.connection.db.admin().ping()
  const { host, name } = mongoose.connection
  console.log(`OK: connected to MongoDB (host: ${host}, database: ${name}) and ping succeeded.`)
  await mongoose.disconnect()
  process.exit(0)
} catch (error) {
  console.error(`FAILED: ${error.message}`)
  if (/auth/i.test(error.message)) console.error('Hint: wrong database user/password. URL-encode special characters.')
  else if (/ENOTFOUND|querySrv/.test(error.message)) console.error('Hint: wrong cluster host or no internet.')
  else if (/timed out|ReplicaSet|IP/i.test(error.message)) {
    console.error('Hint: add your IP in Atlas > Network Access.')
  }
  process.exit(1)
}
