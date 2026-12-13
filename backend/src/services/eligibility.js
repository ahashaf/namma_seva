/**
 * Deterministic eligibility rules: the same verified checks the frontend runs.
 * The AI never decides eligibility; it only ranks and explains these results.
 */

export const INCOME_VALUES = {
  'below-1l': 80000,
  '1l-2l': 150000,
  '2l-3l': 250000,
  '3l-5l': 400000,
  'above-5l': 650000,
}

export const DOCUMENT_LABELS = {
  aadhaar: 'Aadhaar',
  'ration-card': 'Ration Card',
  'income-certificate': 'Income Certificate',
  'community-certificate': 'Community Certificate',
  'residence-certificate': 'Residence Certificate',
  'driving-licence': 'Driving Licence',
  'voter-id': 'Voter ID',
  'bank-passbook': 'Bank Passbook',
  'land-records': 'Land Records',
}

function evaluateRule(rule, profile, documents) {
  const options = profile.household ?? {}
  const income = options.incomeRange ?? ''
  const numericIncome = income ? INCOME_VALUES[income] ?? null : null

  const compare = (actual) => {
    const target = Number(rule.value)
    if (actual === null || Number.isNaN(target)) return false
    if (rule.operator === 'gte') return actual >= target
    if (rule.operator === 'lte') return actual <= target
    if (rule.operator === 'eq') return actual === target
    return false
  }

  switch (rule.field) {
    case 'age':
      if (!profile.age) return { met: false, unknown: true, missingLabel: 'Age' }
      return { met: compare(Number(profile.age)), unknown: false }
    case 'income':
      if (!numericIncome) return { met: false, unknown: true, missingLabel: 'Household income range' }
      return { met: compare(numericIncome), unknown: false }
    case 'householdSize':
      if (!options.householdSize) return { met: false, unknown: true, missingLabel: 'Household size' }
      return { met: compare(options.householdSize), unknown: false }
    case 'occupation': {
      const allowed = Array.isArray(rule.value) ? rule.value : [String(rule.value)]
      if (!options.occupation) return { met: false, unknown: true, missingLabel: 'Occupation' }
      return { met: allowed.includes(options.occupation), unknown: false }
    }
    case 'gender': {
      if (!profile.gender) return { met: false, unknown: true, missingLabel: 'Gender' }
      const allowed = Array.isArray(rule.value) ? rule.value : [String(rule.value)]
      return { met: allowed.includes(profile.gender), unknown: false }
    }
    case 'state': {
      if (!profile.state) return { met: false, unknown: true, missingLabel: 'State' }
      const allowed = Array.isArray(rule.value) ? rule.value : [String(rule.value)]
      return { met: allowed.includes(profile.state), unknown: false }
    }
    case 'circumstance': {
      const required = Array.isArray(rule.value) ? rule.value : [String(rule.value)]
      const own = options.circumstances ?? []
      return { met: required.every((item) => own.includes(item)), unknown: false }
    }
    case 'document': {
      const required = Array.isArray(rule.value) ? rule.value : [String(rule.value)]
      const hasAll = required.every((doc) => documents.includes(doc))
      return {
        met: hasAll,
        unknown: !hasAll,
        missingLabel: hasAll
          ? undefined
          : `${required.map((doc) => DOCUMENT_LABELS[doc] ?? doc).join(', ')} — document not yet added`,
      }
    }
    default:
      return { met: false, unknown: true }
  }
}

export function assessScheme(scheme, profile, documents = []) {
  const met = []
  const unmet = []
  const missingInfo = []

  for (const rule of scheme.rules ?? []) {
    const outcome = evaluateRule(rule, profile ?? {}, documents)
    if (outcome.unknown) {
      missingInfo.push(outcome.missingLabel ? `${outcome.missingLabel} — ${rule.label}` : rule.label)
    } else if (outcome.met) {
      met.push(rule.label)
    } else {
      unmet.push(rule.label)
    }
  }

  let status = 'eligible'
  if (unmet.length > 0) status = 'not-met'
  else if (missingInfo.length > 0) status = 'more-info'

  let explanation
  if (status === 'eligible') {
    explanation = `All ${(scheme.rules ?? []).length} listed criteria appear to be met for this profile. This is a preliminary check, not an approval.`
  } else if (status === 'more-info') {
    explanation = `${missingInfo.length} piece${
      missingInfo.length === 1 ? '' : 's'
    } of profile information are missing, so the result is incomplete.`
  } else {
    explanation = `The profile does not appear to meet ${unmet.length} criterion${
      unmet.length === 1 ? '' : 's'
    } for this scheme.`
  }

  return { schemeId: scheme.id, status, met, unmet, missingInfo, explanation }
}
