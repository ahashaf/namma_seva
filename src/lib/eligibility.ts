import type {
  CitizenProfile,
  DocumentType,
  EligibilityResult,
  EligibilityRule,
  EligibilityStatus,
  IncomeRange,
  Scheme,
} from '../types'

export const INCOME_LABELS: Record<IncomeRange, string> = {
  'below-1l': 'Below ₹1,00,000',
  '1l-2l': '₹1,00,000 – ₹2,00,000',
  '2l-3l': '₹2,00,000 – ₹3,00,000',
  '3l-5l': '₹3,00,000 – ₹5,00,000',
  'above-5l': 'Above ₹5,00,000',
}

export const INCOME_VALUES: Record<IncomeRange, number> = {
  'below-1l': 80000,
  '1l-2l': 150000,
  '2l-3l': 250000,
  '3l-5l': 400000,
  'above-5l': 650000,
}

export const DOCUMENT_LABELS: Record<DocumentType, string> = {
  aadhaar: 'Aadhaar',
  'ration-card': 'Ration Card',
  'income-certificate': 'Income Certificate',
  'community-certificate': 'Community Certificate',
  'residence-certificate': 'Residence Certificate',
  'driving-licence': 'Driving Licence',
  'voter-id': 'Voter ID',
  'bank-passbook': 'Bank Passbook',
  'land-records': 'Land Records',
  photo: 'Passport-size Photograph',
  'age-proof': 'Age Proof',
}

export const OCCUPATION_LABELS: Record<string, string> = {
  farmer: 'Farmer',
  'daily-wage': 'Daily wage worker',
  'self-employed': 'Self-employed',
  salaried: 'Salaried',
  homemaker: 'Homemaker',
  student: 'Student',
  unemployed: 'Unemployed',
  retired: 'Retired',
}

function evaluateRule(
  rule: EligibilityRule,
  profile: CitizenProfile,
  docs: DocumentType[],
): { met: boolean; unknown: boolean; missingLabel?: string } {
  const income = profile.household.incomeRange
  const numericIncome: number | null = income ? INCOME_VALUES[income] : null

  const compare = (actual: number | null): boolean => {
    const target = Number(rule.value)
    if (actual === null || Number.isNaN(target)) return false
    if (rule.operator === 'gte') return actual >= target
    if (rule.operator === 'lte') return actual <= target
    if (rule.operator === 'eq') return actual === target
    return false
  }

  switch (rule.field) {
    case 'age': {
      if (!profile.age) return { met: false, unknown: true, missingLabel: 'Age' }
      return { met: compare(Number(profile.age)), unknown: false }
    }
    case 'income': {
      if (!numericIncome) {
        return { met: false, unknown: true, missingLabel: 'Household income range' }
      }
      return { met: compare(numericIncome), unknown: false }
    }
    case 'householdSize': {
      if (!profile.household.householdSize) {
        return { met: false, unknown: true, missingLabel: 'Household size' }
      }
      return { met: compare(profile.household.householdSize), unknown: false }
    }
    case 'occupation': {
      const occupations = Array.isArray(rule.value) ? rule.value : [String(rule.value)]
      if (!profile.household.occupation) {
        return { met: false, unknown: true, missingLabel: 'Occupation' }
      }
      return { met: occupations.includes(profile.household.occupation), unknown: false }
    }
    case 'gender': {
      if (!profile.gender) return { met: false, unknown: true, missingLabel: 'Gender' }
      if (rule.operator === 'eq') return { met: profile.gender === rule.value, unknown: false }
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
      const has = required.every((c) => profile.household.circumstances.includes(c as never))
      return { met: has, unknown: false }
    }
    case 'document': {
      const required = Array.isArray(rule.value) ? rule.value : [String(rule.value)]
      const hasAll = required.every((doc) => docs.includes(doc as DocumentType))
      return {
        met: hasAll,
        unknown: !hasAll,
        missingLabel: hasAll
          ? undefined
          : `${required.map((d) => DOCUMENT_LABELS[d as DocumentType]).join(', ')} — document not yet added`,
      }
    }
    default:
      return { met: false, unknown: true }
  }
}

export function assessScheme(
  scheme: Scheme,
  profile: CitizenProfile,
  docs: DocumentType[],
): EligibilityResult {
  const met: string[] = []
  const unmet: string[] = []
  const missingInfo: string[] = []

  for (const rule of scheme.rules) {
    const outcome = evaluateRule(rule, profile, docs)
    if (outcome.unknown) {
      missingInfo.push(outcome.missingLabel ? `${outcome.missingLabel} — ${rule.label}` : rule.label)
    } else if (outcome.met) {
      met.push(rule.label)
    } else {
      unmet.push(rule.label)
    }
  }

  let status: EligibilityStatus = 'eligible'
  if (unmet.length > 0) status = 'not-met'
  else if (missingInfo.length > 0) status = 'more-info'

  let explanation = ''
  if (status === 'eligible') {
    explanation = `Based on the citizen profile, all ${scheme.rules.length} listed criteria appear to be met. This is a preliminary check, not an approval.`
  } else if (status === 'more-info') {
    explanation = `Some criteria could not be checked because ${missingInfo.length} piece${
      missingInfo.length > 1 ? 's' : ''
    } of information is missing. Add it to get a clearer preliminary result.`
  } else {
    explanation = `The citizen profile does not appear to meet ${unmet.length} criterion${
      unmet.length > 1 ? 's' : ''
    } for this scheme. Other schemes may still apply.`
  }

  return {
    schemeId: scheme.id,
    status,
    met,
    unmet,
    missingInfo,
    explanation,
    checkedAt: new Date().toISOString(),
  }
}

export function readinessFor(
  scheme: Scheme,
  docs: DocumentType[],
  expired: DocumentType[] = [],
) {
  const available = scheme.requiredDocuments.filter((d) => docs.includes(d))
  const missing = scheme.requiredDocuments.filter((d) => !docs.includes(d) && !expired.includes(d))
  const expiredDocs = scheme.requiredDocuments.filter((d) => expired.includes(d))
  const total = scheme.requiredDocuments.length
  const progress = total === 0 ? 100 : Math.round((available.length / total) * 100)
  const nextSteps = [
    ...missing.map((doc) => `Add your ${DOCUMENT_LABELS[doc]} to the Document Hub.`),
    ...expiredDocs.map((doc) => `Renew your ${DOCUMENT_LABELS[doc]} before applying.`),
  ]

  return {
    schemeId: scheme.id,
    schemeName: scheme.name,
    available,
    missing,
    expired: expiredDocs,
    progress,
    nextSteps: nextSteps.length ? nextSteps : ['All required documents are ready. Review the application steps.'],
  }
}
