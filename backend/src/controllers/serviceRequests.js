import { Citizen } from '../models/Citizen.js'
import { nextSequence } from '../models/Counter.js'
import { ServiceRequest } from '../models/ServiceRequest.js'
import { env } from '../config/env.js'
import { ApiError } from '../utils/ApiError.js'
import { asyncHandler } from '../utils/asyncHandler.js'
import { ok } from '../utils/response.js'
import { isObjectId } from '../validators/helpers.js'
import {
  validateLpgBooking,
  validateRationIssue,
  validateServiceRequestQuery,
} from '../validators/serviceRequest.js'

async function assertCitizenExists(citizenId) {
  if (!isObjectId(citizenId)) return // the shared demo citizen has no stored profile
  const exists = await Citizen.exists({ _id: citizenId })
  if (!exists) {
    throw ApiError.notFound('Your profile was not found. Please complete registration again.')
  }
}

/** A request may only be created for the signed-in citizen's own profile. */
function assertOwnCitizen(account, citizenId) {
  if (account.role !== 'citizen') {
    throw ApiError.forbidden('Only a citizen account can create a service request.')
  }
  if (!account.citizenId) {
    throw ApiError.badRequest('Complete your profile before using this service.')
  }
  if (String(citizenId) !== String(account.citizenId)) {
    throw ApiError.forbidden('You can only create requests for your own account.')
  }
}

/** Creates a request once per clientRequestId; a retry returns the original. */
async function createOnce(input, build, prefix, message, res) {
  await assertCitizenExists(input.citizenId)

  if (input.clientRequestId) {
    const existing = await ServiceRequest.findOne({ clientRequestId: input.clientRequestId })
    if (existing) {
      if (existing.citizenId !== input.citizenId) {
        throw ApiError.conflict('This request id has already been used.')
      }
      return res.status(200).json(ok('This request was already submitted.', existing))
    }
  }

  const seq = await nextSequence(prefix)
  try {
    const created = await ServiceRequest.create({
      ...build(),
      citizenId: input.citizenId,
      clientRequestId: input.clientRequestId,
      reference: `${prefix}-${1000 + seq}`,
    })
    return res.status(201).json(ok(message, created))
  } catch (error) {
    if (error?.code === 11000 && input.clientRequestId) {
      const existing = await ServiceRequest.findOne({ clientRequestId: input.clientRequestId })
      if (existing) return res.status(200).json(ok('This request was already submitted.', existing))
    }
    throw error
  }
}

/** POST /api/utilities/lpg/bookings — simulated booking (no real order or payment). */
export const bookLpg = asyncHandler(async (req, res) => {
  const input = validateLpgBooking(req.body)
  assertOwnCitizen(req.account, input.citizenId)
  return createOnce(
    input,
    () => ({
      type: 'lpg-booking',
      title: 'LPG refill booking requested',
      status: 'requested',
      details:
        'Demo booking sent to the provider. No real order is placed and no payment is collected.',
      amount: env.lpgRefillPrice,
    }),
    'LPG',
    'Cylinder booking requested.',
    res,
  )
})

/** POST /api/utilities/ration/issues */
export const reportRation = asyncHandler(async (req, res) => {
  const input = validateRationIssue(req.body)
  assertOwnCitizen(req.account, input.citizenId)
  return createOnce(
    input,
    () => ({
      type: 'ration-issue',
      title: 'Ration issue reported',
      status: 'open',
      details: input.description,
    }),
    'RAT',
    'Ration issue reported.',
    res,
  )
})

/** GET /api/utilities/requests?citizenId= */
export const listRequests = asyncHandler(async (req, res) => {
  const { citizenId } = validateServiceRequestQuery(req.query)
  const isOfficer = req.account.role === 'officer'

  if (!isOfficer && String(citizenId) !== String(req.account.citizenId ?? '')) {
    throw ApiError.forbidden('You can only read your own requests.')
  }

  const requests = await ServiceRequest.find({ citizenId }).sort({ createdAt: -1 }).limit(200)
  res.json(ok(`${requests.length} request(s) found.`, requests))
})
