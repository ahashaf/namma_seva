import { createCollector, readEnum, readEnumArray, readText, requireBody } from './helpers.js'
import { DOCUMENT_TYPES, LANGUAGES } from './constants.js'

/** POST /api/assistant body. The profile always comes from the session. */
export function validateAssistant(body) {
  const source = requireBody(body)
  const collector = createCollector()

  const message = readText(collector, source, 'message', {
    label: 'Question',
    min: 2,
    max: 1000,
  })
  const language = readEnum(collector, source, 'language', LANGUAGES, {
    label: 'Language',
    required: false,
  })
  const documentTypes = readEnumArray(collector, source, 'documentTypes', DOCUMENT_TYPES, {
    label: 'Documents',
    max: DOCUMENT_TYPES.length,
  })

  collector.throwIfInvalid()
  return { message, language, documentTypes }
}
