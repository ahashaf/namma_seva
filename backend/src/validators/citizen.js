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

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/

/** Whole years between a date of birth and today. */
export function ageFromDateOfBirth(value, now = new Date()) {
  const dob = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(dob.getTime())) return null
  let age = now.getFullYear() - dob.getFullYear()
  const month = now.getMonth() - dob.getMonth()
  if (month < 0 || (month === 0 && now.getDate() < dob.getDate())) age -= 1
  return age
}

function readDateOfBirth(c, body) {
  const raw = body.dateOfBirth
  if (raw === undefined || raw === null || raw === '') return null
  if (typeof raw !== 'string' || !DATE_ONLY.test(raw) || Number.isNaN(Date.parse(raw))) {
    c.add('dateOfBirth', 'Date of birth must be a date such as 1992-04-18.')
    return null
  }
  const dob = new Date(`${raw}T00:00:00.000Z`)
  if (dob.getTime() > Date.now()) {
    c.add('dateOfBirth', 'Date of birth cannot be in the future.')
    return null
  }
  const age = ageFromDateOfBirth(dob)
  if (age === null || age < 1 || age > 120) {
    c.add('dateOfBirth', 'Date of birth gives an age outside 1-120 years.')
    return null
  }
  return { date: dob, age }
}

/**
 * Validates a citizen profile. With `partial: true` (PATCH) only the keys that
 * were sent are checked and returned. Unknown keys are always dropped, so a
 * client can never write fields such as `demo` or `_id`.
 *
 * When a date of birth is sent, the age is always calculated on the server.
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

  const dob = has('dateOfBirth') ? readDateOfBirth(c, body) : null
  if (dob) {
    out.dateOfBirth = dob.date
    out.age = dob.age
  } else if (want('age')) {
    out.age = readInt(c, body, 'age', { label: 'Age', min: 1, max: 120 })
  }

  if (want('phone')) {
    const raw = readText(c, body, 'phone', { label: 'Phone number', min: 1, max: 20 })
    if (raw !== undefined) {
      const phone = normalizeIndianMobile(raw)
      if (phone) out.phone = phone
      else c.add('phone', 'Enter a valid 10-digit Indian mobile number (starting with 6-9).')
    }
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
  if (want('address')) {
    out.address = readText(c, body, 'address', {
      label: 'Address',
      min: 1,
      max: 200,
      required: false,
    }) ?? ''
  }
  if (want('pincode')) {
    const raw = body.pincode
    if (raw === undefined || raw === null || raw === '') out.pincode = ''
    else if (typeof raw !== 'string' || !/^[1-9]\d{5}$/.test(raw.trim())) {
      c.add('pincode', 'Enter a valid 6-digit PIN code.')
    } else out.pincode = raw.trim()
  }
  if (want('annualIncome')) {
    const raw = body.annualIncome
    if (raw === undefined || raw === null || raw === '') out.annualIncome = undefined
    else if (typeof raw !== 'number' || !Number.isFinite(raw) || raw < 0 || raw > 100000000) {
      c.add('annualIncome', 'Annual income must be a number between 0 and 10,00,00,000.')
    } else out.annualIncome = Math.round(raw)
  }
  if (want('aadhaarLast4')) {
    const raw = body.aadhaarLast4
    if (raw === undefined || raw === null || raw === '') out.aadhaarLast4 = ''
    else if (typeof raw !== 'string' || !/^\d{4}$/.test(raw.trim())) {
      c.add('aadhaarLast4', 'Enter only the last 4 digits of Aadhaar. Never share the full number.')
    } else out.aadhaarLast4 = raw.trim()
  }
  if (want('language')) {
    out.language = readEnum(c, body, 'language', LANGUAGES, { label: 'Language', required: false })
  }
  if (want('documents')) {
    out.documents = readEnumArray(c, body, 'documents', DOCUMENT_TYPES, { label: 'Documents' })
  }

  if (want('familyDetails')) {
    const src = readObject(c, body, 'familyDetails', { label: 'Family details' })
    out.familyDetails = {
      fatherName:
        readText(c, src, 'fatherName', {
          label: 'Father name',
          max: 80,
          required: false,
          path: 'familyDetails.fatherName',
        }) ?? '',
      motherName:
        readText(c, src, 'motherName', {
          label: 'Mother name',
          max: 80,
          required: false,
          path: 'familyDetails.motherName',
        }) ?? '',
      maritalStatus:
        readEnum(c, src, 'maritalStatus', ['', 'single', 'married', 'widowed', 'divorced'], {
          label: 'Marital status',
          required: false,
          allowEmpty: true,
          path: 'familyDetails.maritalStatus',
        }) ?? '',
      dependents:
        readInt(c, src, 'dependents', {
          label: 'Dependents',
          min: 0,
          max: 30,
          required: false,
          path: 'familyDetails.dependents',
        }) ?? 0,
    }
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
