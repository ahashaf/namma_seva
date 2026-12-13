/**
 * Deterministic eligibility rules engine.
 *
 * It reads only stored facts (the citizen profile and the documents the citizen
 * uploaded) and the published rule set of a scheme. Nothing here predicts or
 * approves a benefit: the output is a preliminary match with reasons. The AI
 * never decides eligibility; it only ranks and explains these results.
 */

/** Mid-point annual income for each stored income band (INR). */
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

/**
 * Reads the facts the engine needs from a stored profile. `documents` is the
 * list of document types the citizen has uploaded and that are not rejected.
 */
export function profileFacts(citizen, documents = []) {
  const household = citizen?.household ?? {}
  return {
    age: Number(citizen?.age) || null,
    gender: citizen?.gender || '',
    state: citizen?.state || '',
    district: citizen?.district || '',
    incomeRange: household.incomeRange || '',
    annualIncome:
      Number(citizen?.annualIncome) > 0
        ? Number(citizen.annualIncome)
        : INCOME_VALUES[household.incomeRange] ?? null,
    occupation: household.occupation || '',
    householdSize: Number(household.householdSize) || 0,
    circumstances: Array.isArray(household.circumstances) ? household.circumstances : [],
    documents: Array.isArray(documents) ? documents : [],
  }
}

/**
 * Accepts either a stored citizen profile (with `household`) or prepared facts,
 * so callers can pass the profile directly and keep one rule implementation.
 */
export function toFacts(input, documents) {
  if (!input) return profileFacts({}, documents ?? [])
  if (input.household) return profileFacts(input, documents ?? input.documents ?? [])
  return { ...input, documents: documents ?? input.documents ?? [] }
}

function compare(actual, operator, target) {
  if (actual === null || Number.isNaN(Number(target))) return false
  if (operator === 'gte') return actual >= Number(target)
  if (operator === 'lte') return actual <= Number(target)
  if (operator === 'eq') return actual === Number(target)
  return false
}

function evaluateRule(rule, facts) {
  const value = rule.value
  switch (rule.field) {
    case 'age':
      if (!facts.age) return { met: false, unknown: true, missingLabel: 'Age' }
      return { met: compare(facts.age, rule.operator, value), unknown: false }
    case 'income':
      if (!facts.annualIncome) {
        return { met: false, unknown: true, missingLabel: 'Household income range' }
      }
      return { met: compare(facts.annualIncome, rule.operator, value), unknown: false }
    case 'householdSize':
      if (!facts.householdSize) return { met: false, unknown: true, missingLabel: 'Household size' }
      return { met: compare(facts.householdSize, rule.operator, value), unknown: false }
    case 'occupation': {
      if (!facts.occupation) return { met: false, unknown: true, missingLabel: 'Occupation' }
      const allowed = Array.isArray(value) ? value : [String(value)]
      return { met: allowed.includes(facts.occupation), unknown: false }
    }
    case 'gender': {
      if (!facts.gender) return { met: false, unknown: true, missingLabel: 'Gender' }
      if (rule.operator === 'eq') return { met: facts.gender === value, unknown: false }
      const allowed = Array.isArray(value) ? value : [String(value)]
      return { met: allowed.includes(facts.gender), unknown: false }
    }
    case 'state': {
      if (!facts.state) return { met: false, unknown: true, missingLabel: 'State' }
      const allowed = Array.isArray(value) ? value : [String(value)]
      return { met: allowed.includes(facts.state), unknown: false }
    }
    case 'circumstance': {
      const required = Array.isArray(value) ? value : [String(value)]
      if (rule.operator === 'not-has') {
        return { met: !required.every((item) => facts.circumstances.includes(item)), unknown: false }
      }
      return {
        met: required.every((item) => facts.circumstances.includes(item)),
        unknown: false,
      }
    }
    case 'document': {
      const required = Array.isArray(value) ? value : [String(value)]
      const hasAll = required.every((doc) => facts.documents.includes(doc))
      return {
        met: hasAll,
        unknown: !hasAll,
        missingLabel: hasAll
          ? undefined
          : `${required.map((doc) => DOCUMENT_LABELS[doc] ?? doc).join(', ')} — document not yet uploaded`,
      }
    }
    default:
      return { met: false, unknown: true }
  }
}

/**
 * Evaluates one scheme against the profile or the prepared facts.
 * Returns the contract the frontend already renders:
 * `{ schemeId, status, met, unmet, missingInfo, explanation, checkedAt }`.
 */
export function assessScheme(scheme, input, documents) {
  const facts = toFacts(input, documents)
  const met = []
  const unmet = []
  const missingInfo = []

  for (const rule of scheme.rules ?? []) {
    const outcome = evaluateRule(rule, facts)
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

  const total = (scheme.rules ?? []).length
  let explanation
  if (status === 'eligible') {
    explanation = `Based on the stored profile, all ${total} listed criteria appear to be met. This is a preliminary check, not an approval.`
  } else if (status === 'more-info') {
    explanation = `Some criteria could not be checked because ${missingInfo.length} piece${
      missingInfo.length > 1 ? 's' : ''
    } of information is missing. Add it to get a clearer preliminary result.`
  } else {
    explanation = `The stored profile does not appear to meet ${unmet.length} criterion${
      unmet.length > 1 ? 's' : ''
    } for this scheme. Other schemes may still apply.`
  }

  return { schemeId: scheme.id, status, met, unmet, missingInfo, explanation, checkedAt: new Date().toISOString() }
}

const STATUS_WEIGHT = { eligible: 0, 'more-info': 1, 'not-met': 2 }

/** Every scheme with its result, best match first. */
export function assessAll(schemes, facts) {
  return schemes
    .map((scheme) => ({ scheme, result: assessScheme(scheme, facts) }))
    .sort((a, b) => {
      const byStatus = STATUS_WEIGHT[a.result.status] - STATUS_WEIGHT[b.result.status]
      return byStatus !== 0 ? byStatus : a.scheme.name.localeCompare(b.scheme.name)
    })
}

/** Compares the citizen's uploaded documents with a scheme's checklist. */
export function documentReadiness(scheme, input, documents) {
  const facts = toFacts(input, documents)
  const availableDocs = facts.documents.filter((doc) => scheme.requiredDocuments.includes(doc))
  const missing = scheme.requiredDocuments.filter((doc) => !facts.documents.includes(doc))
  const total = scheme.requiredDocuments.length
  const progress = total === 0 ? 100 : Math.round((availableDocs.length / total) * 100)
  const nextSteps = missing.map(
    (doc) => `Upload your ${DOCUMENT_LABELS[doc] ?? doc} (PDF, JPG or PNG) in the Document Hub.`,
  )

  return {
    schemeId: scheme.id,
    schemeName: scheme.name,
    available: availableDocs,
    missing,
    expired: [],
    progress,
    nextSteps: nextSteps.length ? nextSteps : ['All required documents are uploaded. Review the application steps.'],
  }
}
