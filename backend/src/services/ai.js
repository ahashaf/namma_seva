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
  return env.aiEnabled && Boolean(env.aiInferenceUrl || env.aiApiKey)
}

async function callInferenceEndpoint({ input, instructions, signal }) {
  const response = await fetch(env.aiInferenceUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ input, instructions }),
    signal,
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
  return text.trim()
}

async function callOpenAiCompatible({ input, instructions, signal }) {
  const response = await fetch(`${env.aiBaseUrl.replace(/\/$/, '')}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      Authorization: `Bearer ${env.aiApiKey}`,
    },
    body: JSON.stringify({
      model: env.aiModel,
      temperature: 0.2,
      max_tokens: 500,
      messages: [
        { role: 'system', content: instructions },
        { role: 'user', content: input },
      ],
    }),
    signal,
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

  const text = payload?.choices?.[0]?.message?.content
  if (typeof text !== 'string' || !text.trim()) {
    throw new AiError('The AI service returned no output text.', 'invalid-response')
  }
  return text.trim()
}

/**
 * Calls the configured AI service and returns the model text.
 * The service is optional: a missing URL and key, or AI_ENABLED=false, means the
 * caller must use its rule-based fallback. No credentials are sent to any other
 * service; with ADAPTION_INFERENCE_URL no credential is sent at all.
 */
export async function infer({ input, instructions, fetchImpl }) {
  if (!isAiConfigured()) throw new AiError('AI inference is not configured.', 'disabled')

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), env.aiTimeoutMs)

  try {
    const args = { input, instructions, signal: controller.signal, fetchImpl }
    // `fetchImpl` exists for tests that stub the network.
    const call = env.aiInferenceUrl ? callInferenceEndpoint : callOpenAiCompatible
    if (fetchImpl) {
      const originalFetch = globalThis.fetch
      globalThis.fetch = fetchImpl
      try {
        return (await call(args)).slice(0, MAX_OUTPUT_CHARS)
      } finally {
        globalThis.fetch = originalFetch
      }
    }
    return (await call(args)).slice(0, MAX_OUTPUT_CHARS)
  } catch (error) {
    if (error instanceof AiError) throw error
    if (error?.name === 'AbortError') throw new AiError('The AI service timed out.', 'timeout')
    throw new AiError('The AI service could not be reached.', 'network')
  } finally {
    clearTimeout(timer)
  }
}
