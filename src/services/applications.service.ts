import { API_ROUTES, IS_LIVE_API } from '../lib/api-config'
import { apiRequest } from '../lib/http'
import { readStoredToken } from '../lib/session-token'
import type { DocumentRecord, DocumentType, SchemeApplication } from '../types'

/**
 * Scheme applications: required documents, uploads, submission and review.
 *
 * Live mode talks to `/api/applications`. Local demo mode returns `null` so the
 * page falls back to the bundled catalogue and the in-browser wallet.
 */

/** GET /api/applications/:schemeId */
export async function fetchApplicationChecklist(schemeId: string): Promise<SchemeApplication | null> {
  if (!IS_LIVE_API) return null
  return apiRequest<SchemeApplication>(API_ROUTES.application(schemeId))
}

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result ?? ''))
    reader.onerror = () => reject(new Error('The file could not be read.'))
    reader.readAsDataURL(file)
  })
}

/** POST /api/applications/:schemeId/documents */
export async function uploadSchemeDocument(input: {
  schemeId: string
  type: DocumentType
  file: File
  aadhaarLast4?: string
  onProgress?: (percent: number) => void
}): Promise<{ document: DocumentRecord; application: SchemeApplication }> {
  if (!IS_LIVE_API) {
    throw new Error('Uploads need the Namma Seva server. Start the backend and try again.')
  }
  const dataBase64 = await readAsDataUrl(input.file)
  const token = readStoredToken()

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open('POST', API_ROUTES.applicationDocuments(input.schemeId))
    xhr.setRequestHeader('Content-Type', 'application/json')
    xhr.setRequestHeader('Accept', 'application/json')
    if (token) xhr.setRequestHeader('Authorization', `Bearer ${token}`)
    xhr.timeout = 60_000

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && input.onProgress) {
        input.onProgress(Math.min(99, Math.round((event.loaded / event.total) * 100)))
      }
    }
    xhr.onload = () => {
      let payload: {
        success?: boolean
        message?: string
        data?: { document: DocumentRecord; application: SchemeApplication }
      } | null = null
      try {
        payload = JSON.parse(xhr.responseText)
      } catch {
        payload = null
      }
      if (xhr.status >= 200 && xhr.status < 300 && payload?.data) {
        input.onProgress?.(100)
        resolve(payload.data)
      } else {
        reject(new Error(payload?.message ?? `The upload failed (${xhr.status}).`))
      }
    }
    xhr.onerror = () => reject(new Error('Could not reach the server. Check your connection.'))
    xhr.ontimeout = () => reject(new Error('The upload took too long. Try a smaller file.'))

    xhr.send(
      JSON.stringify({
        type: input.type,
        fileName: input.file.name,
        mimeType: input.file.type,
        dataBase64,
        aadhaarLast4: input.aadhaarLast4,
      }),
    )
  })
}

/** POST /api/applications/:schemeId/submit */
export async function submitSchemeApplication(schemeId: string): Promise<SchemeApplication | null> {
  if (!IS_LIVE_API) return null
  return apiRequest<SchemeApplication>(API_ROUTES.applicationSubmit(schemeId), { method: 'POST' })
}

export interface ReviewDocumentRow extends DocumentRecord {
  citizenName: string
  schemeId?: string
  applicationId?: string
}

/** GET /api/officer/documents */
export async function listDocumentsForReview(): Promise<ReviewDocumentRow[]> {
  if (!IS_LIVE_API) return []
  return apiRequest<ReviewDocumentRow[]>(API_ROUTES.officerDocuments)
}

/** PATCH /api/documents/:id/status */
export async function reviewCitizenDocument(
  id: string,
  input: { status: 'verified' | 'rejected'; note?: string },
): Promise<DocumentRecord> {
  return apiRequest<DocumentRecord>(API_ROUTES.documentStatus(id), { method: 'PATCH', body: input })
}
