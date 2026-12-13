import { createCollector, readEnum, readText, requireBody } from './helpers.js'

/** POST /api/assistant */
export function validateAssistantRequest(body) {
  requireBody(body)
  const c = createCollector()
  const message = readText(c, body, 'message', { label: 'Message', min: 1, max: 2000 })
  const language = readEnum(c, body, 'language', ['en', 'ta', 'tanglish'], {
    label: 'Language',
    required: false,
  })
  c.throwIfInvalid()
  return { message, language: language ?? 'en' }
}
