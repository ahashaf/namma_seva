import cors from 'cors'
import express from 'express'
import helmet from 'helmet'
import { env } from './config/env.js'
import { errorHandler } from './middleware/errorHandler.js'
import { notFound } from './middleware/notFound.js'
import { globalLimiter } from './middleware/rateLimit.js'
import routes from './routes/index.js'
import { ApiError } from './utils/ApiError.js'

export function createApp() {
  const app = express()

  if (env.trustProxy) app.set('trust proxy', 1)
  app.disable('x-powered-by')

  // The API is called cross-origin by the frontend, so allow cross-origin reads of its responses.
  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }))

  // Only the configured frontend origins may call this API from a browser.
  app.use(
    cors({
      origin(origin, callback) {
        // Requests with no Origin header (curl, health checks, server-to-server) are allowed.
        if (!origin || env.corsOrigins.includes(origin)) return callback(null, true)
        return callback(new ApiError(403, `Origin ${origin} is not allowed by CORS.`))
      },
      methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Accept', 'Authorization'],
      maxAge: 600,
    }),
  )

  // 8 MB covers a 5 MB document sent as base64 (~6.7 MB) or a resized photo.
  app.use(express.json({ limit: '8mb' }))
  app.use('/api', globalLimiter, routes)

  app.use(notFound)
  app.use(errorHandler)
  return app
}
