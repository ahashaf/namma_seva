/** An error whose message is safe to show to API clients. */
export class ApiError extends Error {
  constructor(statusCode, message, errors = []) {
    super(message)
    this.name = 'ApiError'
    this.statusCode = statusCode
    this.errors = errors // [{ field, message }]
  }

  static badRequest(message, errors = []) {
    return new ApiError(400, message, errors)
  }

  static validation(errors) {
    return new ApiError(400, 'Please correct the highlighted details and try again.', errors)
  }

  static notFound(message = 'Resource not found.') {
    return new ApiError(404, message)
  }

  static conflict(message, errors = []) {
    return new ApiError(409, message, errors)
  }
}
