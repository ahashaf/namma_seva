import { ApiError } from './ApiError.js'
import { maskPhone } from './phone.js'

/**
 * Shapes a citizen profile for the person asking.
 *
 * - The owner always sees their own record.
 * - An officer sees the operational fields but never the full contact number
 *   unless the citizen allowed it (`consent.shareWithOfficer`), and never the
 *   household, consent or accessibility settings.
 * - Anyone else is refused.
 */
export function presentCitizen(citizen, { account, isOwner }) {
  if (!account) throw ApiError.unauthorized('Sign in to continue.')

  const json = citizen.toJSON()
  if (isOwner) return json
  if (account.role !== 'officer') throw ApiError.forbidden('You can only read your own profile.')

  const { household, consent, accessibility, notificationPrefs, ...rest } = json
  const sharesContact = citizen.consent?.shareWithOfficer !== false

  return {
    ...rest,
    phone: sharesContact ? rest.phone : maskPhone(rest.phone),
  }
}
