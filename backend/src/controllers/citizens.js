import { Citizen } from '../models/Citizen.js'
import { ApiError } from '../utils/ApiError.js'
import { asyncHandler } from '../utils/asyncHandler.js'
import { ok } from '../utils/response.js'
import { validateCitizen } from '../validators/citizen.js'
import { assertObjectId } from '../validators/grievance.js'

const PHONE_TAKEN = 'This mobile number is already registered. Use a different number.'

const isDuplicatePhone = (error) =>
  error?.code === 11000 && (error.keyPattern?.phone || String(error.message).includes('phone'))

/** POST /api/citizens — save the onboarding details. */
export const createCitizen = asyncHandler(async (req, res) => {
  const input = validateCitizen(req.body)

  // Friendly pre-check; the unique index below is what actually guarantees no duplicates.
  if (await Citizen.exists({ phone: input.phone })) {
    throw ApiError.conflict(PHONE_TAKEN, [{ field: 'phone', message: PHONE_TAKEN }])
  }

  try {
    const citizen = await Citizen.create({
      ...input,
      consent: { ...input.consent, consentDate: new Date() },
    })
    res.status(201).json(ok('Your details were saved successfully.', citizen))
  } catch (error) {
    if (isDuplicatePhone(error)) {
      throw ApiError.conflict(PHONE_TAKEN, [{ field: 'phone', message: PHONE_TAKEN }])
    }
    throw error
  }
})

/** GET /api/citizens/:id */
export const getCitizen = asyncHandler(async (req, res) => {
  const citizen = await Citizen.findById(assertObjectId(req.params.id, 'citizen id'))
  if (!citizen) throw ApiError.notFound('Citizen profile not found.')
  res.json(ok('Citizen profile loaded.', citizen))
})

/** PATCH /api/citizens/:id — profile page save. */
export const updateCitizen = asyncHandler(async (req, res) => {
  const id = assertObjectId(req.params.id, 'citizen id')
  const patch = validateCitizen(req.body, { partial: true })
  if (Object.keys(patch).length === 0) throw ApiError.badRequest('Nothing to update.')

  const citizen = await Citizen.findById(id)
  if (!citizen) throw ApiError.notFound('Citizen profile not found.')

  if (patch.phone && patch.phone !== citizen.phone) {
    if (await Citizen.exists({ phone: patch.phone, _id: { $ne: id } })) {
      throw ApiError.conflict(PHONE_TAKEN, [{ field: 'phone', message: PHONE_TAKEN }])
    }
  }

  const { consent, household, accessibility, notificationPrefs, ...flat } = patch
  citizen.set(flat)
  if (household) citizen.set('household', household)
  if (accessibility) citizen.set('accessibility', accessibility)
  if (notificationPrefs) citizen.set('notificationPrefs', notificationPrefs)
  if (consent) {
    citizen.set('consent.analyticsOptIn', consent.analyticsOptIn)
    citizen.set('consent.shareWithOfficer', consent.shareWithOfficer)
    citizen.set('consent.dataUseAccepted', true)
  }

  try {
    await citizen.save()
  } catch (error) {
    if (isDuplicatePhone(error)) {
      throw ApiError.conflict(PHONE_TAKEN, [{ field: 'phone', message: PHONE_TAKEN }])
    }
    throw error
  }
  res.json(ok('Profile updated successfully.', citizen))
})
