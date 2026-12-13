import { env } from '../config/env.js'

export class AiError extends Error {
  constructor(message, code = 'ai-error') {
    super(message)
    this.name = 'AiError'
    this.code = code
  }
}

const MAX_OUTPUT_CHARS = 20_000

export function isAiConfigured() {
  return env.aiEnabled && Boolean(env.aiInferenceUrl)
}

/**
 * Calls the external inference endpoint and returns `output_text`.
 * The endpoint is optional: a missing URL or AI_ENABLED=false means the caller
 * must use its rule-based fallback. No credentials are sent.
 */
export async function infer({ input, instructions, fetchImpl = fetch }) {
  if (!isAiConfigured()) throw new AiError('AI inference is not configured.', 'disabled')

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), env.aiTimeoutMs)

  try {
    const response = await fetchImpl(env.aiInferenceUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ input, instructions }),
      signal: controller.signal,
    })

    if (!response.ok) {
      throw new AiError(`The AI service returned HTTP ${response.status}.`, 'http-error')
    }

    let payload
    try {
      payload = await response.json()
    } catch {
      throw new AiError('The AI service did not return JSON.', 'invalid-response')
    }

    const text = payload?.output_text
    if (typeof text !== 'string' || !text.trim()) {
      throw new AiError('The AI service returned no output text.', 'invalid-response')
    }
    return text.trim().slice(0, MAX_OUTPUT_CHARS)
  } catch (error) {
    if (error instanceof AiError) throw error
    if (error?.name === 'AbortError') throw new AiError('The AI service timed out.', 'timeout')
    throw new AiError('The AI service could not be reached.', 'network')
  } finally {
    clearTimeout(timer)
  }
}
