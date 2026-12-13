import { Grievance } from '../models/Grievance.js'
import { Conversation } from '../models/Conversation.js'
import { askAssistant } from '../services/assistant.js'
import { asyncHandler } from '../utils/asyncHandler.js'
import { ok } from '../utils/response.js'
import { validateAssistant } from '../validators/assistant.js'

/** Removes 12-digit identity numbers and 6-digit codes before anything is stored. */
export function sanitize(text) {
  return String(text)
    .replace(/\b\d{12}\b/g, '[number hidden]')
    .replace(/\b\d{6}\b/g, '[code hidden]')
    .slice(0, 4000)
}

/** POST /api/assistant — authenticated, profile-backed Ask Namma Seva answer. */
export const ask = asyncHandler(async (req, res) => {
  const input = validateAssistant(req.body)
  const citizen = req.citizen

  const grievances = await Grievance.find({ citizenId: citizen._id })
    .sort({ updatedAt: -1 })
    .limit(5)
    .lean()

  const answer = await askAssistant({
    citizen,
    message: input.message,
    language: input.language ?? citizen.language,
    documentTypes: input.documentTypes,
    grievances,
  })

  // Store a sanitised copy so the exchange can be reviewed without personal numbers.
  await Conversation.create({
    accountId: String(req.account._id),
    language: answer.language,
    intent: answer.intent,
    message: sanitize(input.message).slice(0, 2000),
    reply: sanitize(answer.reply),
    schemeIds: (answer.cards ?? [])
      .map((card) => card.id?.replace(/^card-(docs-)?/, ''))
      .filter((id) => id && (answer.cards ?? []).some((card) => card.type === 'scheme')),
    source: answer.source === 'live-ai' ? 'live-ai' : 'rule-based',
  })

  res.json(ok('Assistant reply ready.', answer))
})
