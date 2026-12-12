import mongoose from 'mongoose'
import { env } from '../config/env.js'
import { ApiError } from '../utils/ApiError.js'

/** Single place that turns every error into the { success:false, message, errors } shape. */
// eslint-disable-next-line no-unused-vars
export function errorHandler(error, req, res, _next) {
  if (error instanceof ApiError) {
    return res
      .status(error.statusCode)
      .json({ success: false, message: error.message, ...(error.errors.length && { errors: error.errors }) })
  }

  // express.json(): malformed or oversized bodies
  if (error?.type === 'entity.parse.failed') {
    return res.status(400).json({ success: false, message: 'The request body is not valid JSON.' })
  }
  if (error?.type === 'entity.too.large') {
    return res
      .status(413)
      .json({ success: false, message: 'The request is too large. Try a smaller photo.' })
  }

  if (error instanceof mongoose.Error.ValidationError) {
    const errors = Object.values(error.errors).map((item) => ({ field: item.path, message: item.message }))
    return res.status(400).json({ success: false, message: 'Some details are not valid.', errors })
  }
  if (error instanceof mongoose.Error.CastError) {
    return res.status(400).json({ success: false, message: `Invalid value for "${error.path}".` })
  }
  if (error instanceof mongoose.Error.VersionError) {
    return res.status(409).json({
      success: false,
      message: 'This record was changed by someone else. Reload and try again.',
    })
  }
  if (error?.code === 11000) {
    return res
      .status(409)
      .json({ success: false, message: 'This record already exists, so it was not saved again.' })
  }

  // Database unreachable
  if (
    error?.name === 'MongooseServerSelectionError' ||
    error?.name === 'MongoNetworkError' ||
    error?.name === 'MongoServerSelectionError'
  ) {
    console.error('[db] Database unavailable:', error.message)
    return res
      .status(503)
      .json({ success: false, message: 'The database is temporarily unavailable. Please try again shortly.' })
  }

  console.error(`[error] ${req.method} ${req.originalUrl}`, error)
  res.status(500).json({
    success: false,
    message: 'Something went wrong on our side. Please try again.',
    ...(!env.isProduction && { detail: error?.message }),
  })
}
