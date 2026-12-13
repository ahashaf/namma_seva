import {
  DOCUMENT_CATALOGUE,
  EXTRA_REQUIRED_DOCUMENTS,
  OPTIONAL_DOCUMENTS,
} from '../data/documents.js'

/** 'missing' | 'under_review' | 'verified' | 'rejected' for one requirement. */
const DOCUMENT_STATE = {
  pending_review: 'under_review',
  verified: 'verified',
  rejected: 'rejected',
}

/**
 * Builds the checklist for one scheme: mandatory documents first, then the
 * optional ones. Only documents the scheme actually lists are returned.
 */
export function requirementsFor(scheme) {
  if (!scheme) return []
  const required = [...(scheme.requiredDocuments ?? []), ...(EXTRA_REQUIRED_DOCUMENTS[scheme.id] ?? [])]
  const optional = OPTIONAL_DOCUMENTS[scheme.id] ?? []
  const seen = new Set()
  const rows = []

  for (const type of required) {
    if (seen.has(type) || !DOCUMENT_CATALOGUE[type]) continue
    seen.add(type)
    rows.push({ ...DOCUMENT_CATALOGUE[type], type, mandatory: true })
  }
  for (const type of optional) {
    if (seen.has(type) || !DOCUMENT_CATALOGUE[type]) continue
    seen.add(type)
    rows.push({ ...DOCUMENT_CATALOGUE[type], type, mandatory: false })
  }
  return rows
}

export function isAllowedDocumentType(scheme, type) {
  return requirementsFor(scheme).some((row) => row.type === type)
}

/** Latest uploaded document per type. A rejected copy does not count as present. */
function latestByType(documents) {
  const map = new Map()
  const sorted = [...(documents ?? [])].sort(
    (a, b) => new Date(b.uploadedAt ?? 0).getTime() - new Date(a.uploadedAt ?? 0).getTime(),
  )
  for (const doc of sorted) {
    if (!map.has(doc.type)) map.set(doc.type, doc)
  }
  return map
}

/**
 * Compares uploaded documents with a scheme checklist.
 *
 * - `pending`: at least one mandatory document is missing or rejected.
 * - `completed`: every mandatory document is uploaded and waiting for review.
 * - `verified`: every mandatory document is approved by an officer.
 */
export function applicationReadiness(requirements, documents) {
  const latest = latestByType(documents)
  const items = requirements.map((row) => {
    const doc = latest.get(row.type)
    const state = doc ? (DOCUMENT_STATE[doc.status] ?? 'under_review') : 'missing'
    return {
      type: row.type,
      label: row.label,
      labelTa: row.labelTa,
      description: row.description,
      descriptionTa: row.descriptionTa,
      instructions: row.instructions,
      instructionsTa: row.instructionsTa,
      mandatory: row.mandatory,
      state,
      document: doc
        ? {
            id: doc.id,
            fileName: doc.fileName,
            uploadedAt: doc.uploadedAt,
            status: doc.status,
            note: doc.reviewNote || doc.note || '',
          }
        : null,
    }
  })

  const mandatory = items.filter((item) => item.mandatory)
  const rejected = mandatory.filter((item) => item.state === 'rejected')
  const missing = mandatory.filter((item) => item.state === 'missing' || item.state === 'rejected')
  const uploaded = mandatory.filter((item) => item.state !== 'missing' && item.state !== 'rejected')
  const verified = mandatory.filter((item) => item.state === 'verified')

  let readiness = 'pending'
  if (mandatory.length && verified.length === mandatory.length) readiness = 'verified'
  else if (mandatory.length && uploaded.length === mandatory.length) readiness = 'completed'

  return {
    items,
    readiness,
    canSubmit: mandatory.length > 0 && missing.length === 0,
    pending: missing.map((item) => item.type),
    rejected: rejected.map((item) => item.type),
    uploaded: uploaded.map((item) => item.type),
  }
}
