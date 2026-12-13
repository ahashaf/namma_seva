import { Grievance } from '../models/Grievance.js'
import { askAssistant } from '../services/assistant.js'
import { asyncHandler } from '../utils/asyncHandler.js'
import { ok } from '../utils/response.js'
import { validateAssistant } from '../validators/assistant.js'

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

  res.json(ok('Assistant reply ready.', answer))
})
