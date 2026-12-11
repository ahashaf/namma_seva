import { readinessFor } from '../lib/eligibility'
import { delay } from '../lib/mock-client'
import { DEMO_DOCUMENTS } from '../mocks/documents'
import { SCHEMES } from '../mocks/schemes'
import type { DocumentReadiness, DocumentRecord, DocumentType } from '../types'

/** GET /api/documents — demo wallet records (fictional metadata only). */
export async function fetchDocuments(): Promise<DocumentRecord[]> {
  return delay(DEMO_DOCUMENTS.map((doc) => ({ ...doc })))
}

/**
 * GET /api/documents/readiness?schemeId=...
 * Compares the wallet against a scheme's document checklist.
 */
export async function fetchDocumentReadiness(input: {
  schemeId: string
  documentTypes: DocumentType[]
  expiredTypes?: DocumentType[]
}): Promise<DocumentReadiness | null> {
  const scheme = SCHEMES.find((item) => item.id === input.schemeId)
  if (!scheme) return delay(null)
  return delay(
    readinessFor(scheme, input.documentTypes, input.expiredTypes ?? []),
    450,
  )
}

/** POST /api/documents — would upload metadata to the document wallet. */
export async function addDocument(input: {
  type: DocumentType
  records: DocumentRecord[]
}): Promise<DocumentRecord[]> {
  const next = input.records.map((record) =>
    record.type === input.type
      ? {
          ...record,
          status: 'available' as const,
          maskedReference: 'XXXX-XXXX-0000',
          note: 'Demo record added locally. No document file is uploaded.',
        }
      : record,
  )
  return delay(next, 500)
}
