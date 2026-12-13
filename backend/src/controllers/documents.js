import { DocumentModel } from '../models/Document.js'
import { ApiError } from '../utils/ApiError.js'
import { asyncHandler } from '../utils/asyncHandler.js'
import { ok } from '../utils/response.js'
import { decodeDocument, readStoredDocument, removeStoredDocument, storeDocument } from '../services/storage.js'
import { validateDocumentStatus, validateDocumentUpload } from '../validators/document.js'

const TODAY = () => new Date().toISOString().slice(0, 10)

/**
 * Maps stored metadata to the shape the Document Hub already renders.
 * `reviewStatus` keeps the review state visible without changing the existing
 * badge contract.
 */
export function presentDocument(doc) {
  const json = typeof doc.toJSON === 'function' ? doc.toJSON() : { ...doc }
  let status = 'available'
  if (json.status === 'verified') status = 'verified'
  else if (json.status === 'rejected') status = 'missing'
  if (json.expiresOn && json.expiresOn < TODAY()) status = 'expired'

  return {
    id: json.id,
    type: json.type,
    maskedReference: json.maskedReference,
    status,
    reviewStatus: json.status,
    fileName: json.fileName,
    mimeType: json.mimeType,
    size: json.size,
    issuedOn: json.issuedOn || undefined,
    expiresOn: json.expiresOn || undefined,
    note: json.note || json.reviewNote || undefined,
    uploadedAt: json.createdAt,
    reviewedAt: json.reviewedAt,
    schemeId: json.schemeId || '',
    applicationId: json.applicationId || '',
  }
}

async function requireCitizenId(account) {
  if (!account?.citizenId) {
    throw ApiError.badRequest('Complete your citizen profile before adding documents.')
  }
  return String(account.citizenId)
}

/** GET /api/documents — the signed-in citizen's own documents only. */
export const listDocuments = asyncHandler(async (req, res) => {
  const citizenId = await requireCitizenId(req.account)
  const docs = await DocumentModel.find({ citizenId }).sort({ type: 1, createdAt: -1 })
  res.json(ok('Documents loaded.', docs.map(presentDocument)))
})

/** POST /api/documents — uploads a PDF, JPG or PNG (max 5 MB). */
export const uploadDocument = asyncHandler(async (req, res) => {
  const citizenId = await requireCitizenId(req.account)
  const input = validateDocumentUpload(req.body)
  const buffer = decodeDocument({ dataBase64: input.dataBase64, mimeType: input.mimeType })
  const stored = await storeDocument({
    citizenId,
    buffer,
    fileName: input.fileName,
    mimeType: input.mimeType,
  })

  // One current file per document type: a new upload replaces the earlier one.
  const previous = await DocumentModel.find({ citizenId, type: input.type }).select('+storageKey')
  for (const doc of previous) await removeStoredDocument(doc.storageKey)
  await DocumentModel.deleteMany({ citizenId, type: input.type })

  const maskedReference =
    input.type === 'aadhaar' && input.aadhaarLast4
      ? `XXXX XXXX ${input.aadhaarLast4}`
      : `DOC-${stored.checksum.slice(0, 4).toUpperCase()}-${stored.checksum.slice(4, 8).toUpperCase()}`

  const created = await DocumentModel.create({
    ...stored,
    citizenId,
    ownerAccountId: String(req.account._id),
    type: input.type,
    mimeType: input.mimeType,
    maskedReference,
    aadhaarLast4: input.type === 'aadhaar' ? input.aadhaarLast4 : '',
    issuedOn: input.issuedOn,
    expiresOn: input.expiresOn,
    note: input.note,
    status: 'pending_review',
  })

  res.status(201).json(ok('Document uploaded. It is awaiting review.', presentDocument(created)))
})

/** GET /api/documents/:id/file — the owner, or an officer, can read the file. */
export const downloadDocument = asyncHandler(async (req, res) => {
  const doc = await DocumentModel.findById(req.params.id).select('+storageKey')
  if (!doc) throw ApiError.notFound('Document not found.')

  const owner = String(doc.citizenId) === String(req.account.citizenId ?? '')
  if (!owner && req.account.role !== 'officer') {
    throw ApiError.forbidden('You can only open your own documents.')
  }

  const file = await readStoredDocument(doc.storageKey)
  res.setHeader('Content-Type', doc.mimeType)
  res.setHeader('Content-Disposition', `inline; filename="${doc.fileName.replace(/"/g, '')}"`)
  res.setHeader('Cache-Control', 'private, no-store')
  res.send(file)
})

/** DELETE /api/documents/:id — owner only. Removes the record and the file. */
export const deleteDocument = asyncHandler(async (req, res) => {
  const doc = await DocumentModel.findById(req.params.id).select('+storageKey')
  if (!doc) throw ApiError.notFound('Document not found.')
  if (String(doc.citizenId) !== String(req.account.citizenId ?? '')) {
    throw ApiError.forbidden('You can only delete your own documents.')
  }
  await removeStoredDocument(doc.storageKey)
  await doc.deleteOne()
  res.json(ok('Document deleted.'))
})

/** PATCH /api/documents/:id/status — officer review only. */
export const reviewDocument = asyncHandler(async (req, res) => {
  if (req.account.role !== 'officer') {
    throw ApiError.forbidden('Only a municipal officer can review documents.')
  }
  const doc = await DocumentModel.findById(req.params.id)
  if (!doc) throw ApiError.notFound('Document not found.')

  const input = validateDocumentStatus(req.body)
  doc.status = input.status
  doc.reviewNote = input.note
  doc.reviewedBy = String(req.account.name ?? 'Officer')
  doc.reviewedAt = new Date()
  await doc.save()
  res.json(ok('Document review saved.', presentDocument(doc)))
})

/** GET /api/schemes documents for a scheme's checklist (helper for tests). */
export async function uploadedTypesFor(citizenId) {
  const docs = await DocumentModel.find({ citizenId, status: { $ne: 'rejected' } }).select('type').lean()
  return [...new Set(docs.map((doc) => doc.type))]
}

