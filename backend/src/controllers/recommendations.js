import { getRecommendationPlan } from '../services/recommendations.js'
import { asyncHandler } from '../utils/asyncHandler.js'
import { ok } from '../utils/response.js'

/** GET /api/recommendations — ranked schemes and the next best action. */
export const listRecommendations = asyncHandler(async (req, res) => {
  const plan = await getRecommendationPlan(req.citizen)
  res.json(ok('Recommendations loaded.', plan))
})
