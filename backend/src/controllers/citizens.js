import { Account } from '../models/Account.js'
import { Citizen } from '../models/Citizen.js'
import { ApiError } from '../utils/ApiError.js'
import { asyncHandler } from '../utils/asyncHandler.js'
import { presentCitizen } from '../utils/present.js'
import { ok } from '../utils/response.js'
import { validateCitizen } from '../validators/citizen.js'
import { assertObjectId } from '../validators/grievance.js'

const PHONE_TAKEN = 'This mobile number is already registered. Use a different number.'

const isDuplicatePhone = (error) =>
  error?.code === 11000 && (error.keyPattern?.phone || String(error.message).includes('phone'))

const isOwner = (account, citizen) =>
  Boolean(account?.citizenId) && String(account.citizenId) === String(citizen._id)

/**
 * POST /api/citizens — save the onboarding details for the signed-in citizen.
 * The number must be the one on the account, so nobody can register a profile
 * for a phone they do not control.
 */
export const createCitizen = asyncHandler(async (req, res) => {
  const account = req.account
  if (account.role !== 'citizen') {
    throw ApiError.forbidden('Only a citizen account can create a citizen profile.')
  }
  if (account.citizenId) {
    throw ApiError.conflict('A profile is already saved for this account. Use the profile page to change it.')
  }

  const input = validateCitizen(req.body)
  if (input.phone !== account.phone) {
    throw ApiError.forbidden('You can only register the mobile number on your own account.')
  }

  try {
    const citizen = await Citizen.create({
      ...input,
      phoneVerified: Boolean(account.phoneVerified),
      phoneVerifiedAt: account.phoneVerifiedAt,
      consent: { ...input.consent, consentDate: new Date() },
    })
    account.citizenId = String(citizen._id)
    await account.save()
    res.status(201).json(ok('Your details were saved successfully.', citizen.toJSON()))
  } catch (error) {
    if (isDuplicatePhone(error)) {
      throw ApiError.conflict(PHONE_TAKEN, [{ field: 'phone', message: PHONE_TAKEN }])
    }
    throw error
  }
})

/** GET /api/citizens/:id — the owner, or an officer acting on a complaint. */
export const getCitizen = asyncHandler(async (req, res) => {
  const citizen = await Citizen.findById(assertObjectId(req.params.id, 'citizen id'))
  if (!citizen) throw ApiError.notFound('Citizen profile not found.')

  const owner = isOwner(req.account, citizen)
  res.json(ok('Citizen profile loaded.', presentCitizen(citizen, { account: req.account, isOwner: owner })))
})

/** PATCH /api/citizens/:id — profile page save. Owner only. */
export const updateCitizen = asyncHandler(async (req, res) => {
  const id = assertObjectId(req.params.id, 'citizen id')
  const citizen = await Citizen.findById(id)
  if (!citizen) throw ApiError.notFound('Citizen profile not found.')

  if (!isOwner(req.account, citizen)) {
    throw ApiError.forbidden('You can only change your own profile.')
  }

  const patch = validateCitizen(req.body, { partial: true })
  if (Object.keys(patch).length === 0) throw ApiError.badRequest('Nothing to update.')

  if (patch.phone && patch.phone !== citizen.phone) {
    if (await Citizen.exists({ phone: patch.phone, _id: { $ne: id } })) {
      throw ApiError.conflict(PHONE_TAKEN, [{ field: 'phone', message: PHONE_TAKEN }])
    }
    if (await Account.exists({ phone: patch.phone, _id: { $ne: req.account._id } })) {
      throw ApiError.conflict(PHONE_TAKEN, [{ field: 'phone', message: PHONE_TAKEN }])
    }
  }

  const { consent, household, accessibility, notificationPrefs, familyDetails, ...flat } = patch
  citizen.set(flat)
  if (household) citizen.set('household', household)
  if (familyDetails) citizen.set('familyDetails', familyDetails)
  // A profile changes the number only after the new number was verified.
  if (patch.phone && patch.phone !== citizen.phone && !req.account.phoneVerified) {
    citizen.set('phoneVerified', false)
  }
  if (accessibility) citizen.set('accessibility', accessibility)
  if (notificationPrefs) citizen.set('notificationPrefs', notificationPrefs)
  if (consent) {
    citizen.set('consent.analyticsOptIn', consent.analyticsOptIn)
    citizen.set('consent.shareWithOfficer', consent.shareWithOfficer)
    citizen.set('consent.dataUseAccepted', true)
  }

  try {
    await citizen.save()
    // Keep the sign-in account in step so the next login uses the new number.
    if (patch.phone && patch.phone !== req.account.phone) {
      await Account.updateOne({ _id: req.account._id }, { phone: patch.phone })
    }
  } catch (error) {
    if (isDuplicatePhone(error)) {
      throw ApiError.conflict(PHONE_TAKEN, [{ field: 'phone', message: PHONE_TAKEN }])
    }
    throw error
  }
  res.json(ok('Profile updated successfully.', presentCitizen(citizen, { account: req.account, isOwner: true })))
})
