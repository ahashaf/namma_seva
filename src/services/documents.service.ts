import { API_ROUTES, IS_LIVE_API } from '../lib/api-config'
import { apiRequest } from '../lib/http'
import { readStoredToken } from '../lib/session-token'
import { readinessFor } from '../lib/eligibility'
import { delay } from '../lib/mock-client'
import { SAMPLE_DOCUMENTS } from '../mocks/documents'
import { SCHEMES } from '../mocks/schemes'
import type { DocumentReadiness, DocumentRecord, DocumentType } from '../types'

/**
 * Document Hub service.
 *
 * Live mode uses the API: metadata is stored in MongoDB and the file itself on
 * the server. Local demo mode keeps the bundled sample wallet and never uploads.
 */

/** GET /api/documents */
export async function listDocuments(): Promise<DocumentRecord[]> {
  if (!IS_LIVE_API) return delay(SAMPLE_DOCUMENTS.map((doc) => ({ ...doc })))
  return apiRequest<DocumentRecord[]>(API_ROUTES.documents)
}

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result ?? ''))
    reader.onerror = () => reject(new Error('The file could not be read.'))
    reader.readAsDataURL(file)
  })
}

/**
 * POST /api/documents
 * Uploads one file with real progress. Resolves only after the API confirms the
 * record was saved.
 */
export async function uploadDocument(input: {
  type: DocumentType
  file: File
  aadhaarLast4?: string
  issuedOn?: string
  expiresOn?: string
  note?: string
  /** Present when the file belongs to a scheme application. */
  schemeId?: string
  onProgress?: (percent: number) => void
}): Promise<DocumentRecord> {
  if (!IS_LIVE_API) {
    await delay(600)
    return {
      type: input.type,
      status: 'available',
      reviewStatus: 'pending_review',
      maskedReference: 'Saved in this browser only',
      fileName: input.file.name,
      note: 'Local demo mode. No file was uploaded.',
    }
  }

  const dataBase64 = await readAsDataUrl(input.file)
  const token = readStoredToken()

  return new Promise<DocumentRecord>((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open('POST', API_ROUTES.documents)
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
      let payload: { success?: boolean; message?: string; data?: DocumentRecord } | null = null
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
        issuedOn: input.issuedOn,
        expiresOn: input.expiresOn,
        note: input.note,
      }),
    )
  })
}

/** DELETE /api/documents/:id */
export async function deleteDocument(id: string): Promise<void> {
  if (!IS_LIVE_API) return
  await apiRequest(API_ROUTES.document(id), { method: 'DELETE' })
}

/** Opens a stored file as a temporary blob URL (the file route needs the token). */
export async function getDocumentFileUrl(id: string): Promise<string> {
  const token = readStoredToken()
  const response = await fetch(API_ROUTES.documentFile(id), {
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
  })
  if (!response.ok) {
    throw new Error(
      response.status === 404
        ? 'The stored file is not available. Upload it again.'
        : 'The document could not be opened.',
    )
  }
  return URL.createObjectURL(await response.blob())
}

/**
 * GET /api/documents/readiness?schemeId=...
 * Compares the uploaded documents with a scheme's checklist.
 */
export async function fetchDocumentReadiness(input: {
  schemeId: string
  documentTypes: DocumentType[]
  expiredTypes?: DocumentType[]
}): Promise<DocumentReadiness | null> {
  if (IS_LIVE_API) {
    try {
      return await apiRequest<DocumentReadiness>(API_ROUTES.documentReadiness, {
        query: { schemeId: input.schemeId },
      })
    } catch {
      // A citizen without a saved profile cannot compare yet; show the local view.
    }
  }
  const scheme = SCHEMES.find((item) => item.id === input.schemeId)
  if (!scheme) return delay(null)
  return delay(readinessFor(scheme, input.documentTypes, input.expiredTypes ?? []), IS_LIVE_API ? 0 : 450)
}
