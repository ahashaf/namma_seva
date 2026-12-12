import { normalizeIndianMobile } from '../utils/phone.js'
import {
  CIRCUMSTANCES,
  DOCUMENT_TYPES,
  GENDERS,
  INCOME_RANGES,
  LANGUAGES,
  OCCUPATIONS,
  STATES,
} from './constants.js'
import {
  createCollector,
  readBool,
  readEnum,
  readEnumArray,
  readInt,
  readObject,
  readText,
  requireBody,
} from './helpers.js'

/**
 * Validates a citizen profile. With `partial: true` (PATCH) only the keys that
 * were sent are checked and returned. Unknown keys are always dropped, so a
 * client can never write fields such as `demo` or `_id`.
 */
export function validateCitizen(body, { partial = false } = {}) {
  requireBody(body)
  const c = createCollector()
  const out = {}
  const has = (key) => body[key] !== undefined
  const want = (key) => !partial || has(key)

  if (want('name')) {
    out.name = readText(c, body, 'name', { label: 'Name', min: 2, max: 80 })
  }

  if (want('phone')) {
    const raw = readText(c, body, 'phone', { label: 'Phone number', min: 1, max: 20 })
    if (raw !== undefined) {
      const phone = normalizeIndianMobile(raw)
      if (phone) out.phone = phone
      else c.add('phone', 'Enter a valid 10-digit Indian mobile number (starting with 6-9).')
    }
  }

  if (want('age')) {
    out.age = readInt(c, body, 'age', { label: 'Age', min: 1, max: 120 })
  }
  if (want('gender')) {
    out.gender = readEnum(c, body, 'gender', GENDERS, { label: 'Gender' })
  }
  if (want('state')) {
    out.state = readEnum(c, body, 'state', STATES, { label: 'State' })
  }
  if (want('district')) {
    out.district = readText(c, body, 'district', { label: 'District', min: 1, max: 80 })
  }
  if (want('language')) {
    out.language = readEnum(c, body, 'language', LANGUAGES, { label: 'Language', required: false })
  }
  if (want('documents')) {
    out.documents = readEnumArray(c, body, 'documents', DOCUMENT_TYPES, { label: 'Documents' })
  }

  if (want('household')) {
    const src = readObject(c, body, 'household', { label: 'Household' })
    out.household = {
      incomeRange:
        readEnum(c, src, 'incomeRange', INCOME_RANGES, {
          label: 'Income range',
          required: false,
          allowEmpty: true,
          path: 'household.incomeRange',
        }) ?? '',
      occupation:
        readEnum(c, src, 'occupation', OCCUPATIONS, {
          label: 'Occupation',
          required: false,
          allowEmpty: true,
          path: 'household.occupation',
        }) ?? '',
      householdSize:
        readInt(c, src, 'householdSize', {
          label: 'Household size',
          min: 0,
          max: 30,
          required: false,
          path: 'household.householdSize',
        }) ?? 0,
      circumstances: readEnumArray(c, src, 'circumstances', CIRCUMSTANCES, {
        label: 'Circumstances',
        path: 'household.circumstances',
      }),
    }
  }

  if (want('consent')) {
    const src = readObject(c, body, 'consent', { label: 'Consent', required: !partial })
    const accepted = readBool(c, src, 'dataUseAccepted', {
      label: 'Data use acceptance',
      fallback: undefined,
      path: 'consent.dataUseAccepted',
    })
    if (accepted !== true && (!partial || has('consent'))) {
      c.add('consent.dataUseAccepted', 'You must accept the data use notice to continue.')
    }
    out.consent = {
      dataUseAccepted: accepted === true,
      analyticsOptIn: readBool(c, src, 'analyticsOptIn', {
        label: 'Analytics opt-in',
        fallback: false,
        path: 'consent.analyticsOptIn',
      }),
      shareWithOfficer: readBool(c, src, 'shareWithOfficer', {
        label: 'Share with officer',
        fallback: true,
        path: 'consent.shareWithOfficer',
      }),
    }
  }

  if (want('accessibility')) {
    const src = readObject(c, body, 'accessibility', { label: 'Accessibility' })
    out.accessibility = {}
    for (const key of ['largeText', 'highContrast', 'reduceMotion', 'voiceReadAloud']) {
      out.accessibility[key] = readBool(c, src, key, {
        label: key,
        fallback: key === 'voiceReadAloud',
        path: `accessibility.${key}`,
      })
    }
  }

  if (want('notificationPrefs')) {
    const src = readObject(c, body, 'notificationPrefs', { label: 'Notification preferences' })
    out.notificationPrefs = {}
    for (const key of ['schemes', 'documents', 'services', 'grievances']) {
      out.notificationPrefs[key] = readBool(c, src, key, {
        label: key,
        fallback: true,
        path: `notificationPrefs.${key}`,
      })
    }
  }

  c.throwIfInvalid()

  // Drop keys whose value is undefined so they never overwrite stored data.
  for (const key of Object.keys(out)) if (out[key] === undefined) delete out[key]
  return out
}
