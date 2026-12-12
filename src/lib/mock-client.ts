import { LOCAL_LATENCY_MS } from './api-config'

/** Simulates network latency so loading and skeleton states are exercised. */
export function delay<T>(value: T, ms = LOCAL_LATENCY_MS): Promise<T> {
  return new Promise((resolve) => setTimeout(() => resolve(value), ms))
}

/** Simulates a recoverable API failure for error-state testing. */
export function simulateFailure(message: string): Promise<never> {
  return new Promise((_, reject) =>
    setTimeout(() => reject(new Error(message)), LOCAL_LATENCY_MS),
  )
}

export class MockApiError extends Error {
  code: string

  constructor(code: string, message: string) {
    super(message)
    this.name = 'MockApiError'
    this.code = code
  }
}
