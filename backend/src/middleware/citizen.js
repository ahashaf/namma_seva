import { ApiError } from '../utils/ApiError.js'
import { asyncHandler } from '../utils/asyncHandler.js'
import { Citizen } from '../models/Citizen.js'

/**
 * The AI features act on the signed-in citizen's own stored profile. The client
 * never sends a profile, so one account cannot ask about another's details.
 */
export async function loadCitizenForAccount(account) {
  if (!account?.citizenId) return null
  return Citizen.findById(account.citizenId)
}

export const requireCitizen = asyncHandler(async (req, _res, next) => {
  const citizen = await loadCitizenForAccount(req.account)
  if (!citizen) {
    throw ApiError.notFound(
      'No citizen profile is linked to this account. Complete onboarding to use this feature.',
    )
  }
  req.citizen = citizen
  next()
})
