import { Citizen } from '../models/Citizen.js'
import { DocumentModel } from '../models/Document.js'
import { Scheme } from '../models/Scheme.js'
import { SchemeApplicationModel } from '../models/SchemeApplication.js'
import { getSchemeById } from '../services/catalogue.js'
import {
  applicationReadiness,
  isAllowedDocumentType,
  requirementsFor,
} from '../services/documentRequirements.js'
import { presentDocument } from './documents.js'
import { decodeDocument, removeStoredDocument, storeDocument } from '../services/storage.js'
import { validateApplicationReview, validateDocumentUpload } from '../validators/document.js'
import { ApiError } from '../utils/ApiError.js'
import { asyncHandler } from '../utils/asyncHandler.js'
import { ok } from '../utils/response.js'

async function requireCitizenId(account) {
  if (!account?.citizenId) {
    throw ApiError.badRequest('Complete your citizen profile before applying.')
  }
  return String(account.citizenId)
}

async function findScheme(schemeId) {
  const scheme = (await getSchemeById(schemeId)) ?? (await Scheme.findOne({ id: schemeId, active: true }))
  if (!scheme) throw ApiError.notFound('Scheme not found.')
  return scheme
}

async function documentsFor(citizenId, schemeId) {
  const docs = await DocumentModel.find({ citizenId, schemeId }).lean()
  return docs.map((doc) => ({
    id: String(doc._id),
    type: doc.type,
    status: doc.status,
    fileName: doc.fileName,
    reviewNote: doc.reviewNote,
    note: doc.note,
    uploadedAt: doc.createdAt,
  }))
}

/** Creates the draft row on first visit so uploads always have an application. */
async function ensureApplication(citizenId, schemeId) {
  const existing = await SchemeApplicationModel.findOne({ citizenId, schemeId })
  if (existing) return existing
  return SchemeApplicationModel.create({ citizenId, schemeId })
}

export async function presentApplication(application, scheme) {
  const requirements = requirementsFor(scheme)
  const documents = await documentsFor(String(application.citizenId), application.schemeId)
  const readiness = applicationReadiness(requirements, documents)
  return {
    id: String(application._id ?? application.id),
    schemeId: application.schemeId,
    schemeName: scheme.name,
    schemeNameTa: scheme.nameTa ?? '',
    status: application.status,
    submittedAt: application.submittedAt ?? null,
    reviewedBy: application.reviewedBy ?? '',
    reviewedAt: application.reviewedAt ?? null,
    reviewNote: application.reviewNote ?? '',
    readiness: readiness.readiness,
    canSubmit: readiness.canSubmit && application.status === 'draft',
    pending: readiness.pending,
    rejected: readiness.rejected,
    requirements: readiness.items,
  }
}

/** GET /api/applications/:schemeId — the checklist for one scheme. */
export const getApplication = asyncHandler(async (req, res) => {
  const citizenId = await requireCitizenId(req.account)
  const scheme = await findScheme(req.params.schemeId)
  const application = await ensureApplication(citizenId, scheme.id)
  res.json(ok('Application checklist loaded.', await presentApplication(application, scheme)))
})

/** POST /api/applications/:schemeId/documents — upload one required document. */
export const uploadApplicationDocument = asyncHandler(async (req, res) => {
  const citizenId = await requireCitizenId(req.account)
  const scheme = await findScheme(req.params.schemeId)
  const application = await ensureApplication(citizenId, scheme.id)

  if (!['draft', 'rejected'].includes(application.status)) {
    throw ApiError.conflict('This application was already submitted. You cannot change its documents.')
  }

  const input = validateDocumentUpload(req.body)
  if (!isAllowedDocumentType(scheme, input.type)) {
    throw ApiError.validation([
      { field: 'type', message: 'This scheme does not ask for that document.' },
    ])
  }

  const buffer = decodeDocument({ dataBase64: input.dataBase64, mimeType: input.mimeType })
  const stored = await storeDocument({
    citizenId,
    buffer,
    fileName: input.fileName,
    mimeType: input.mimeType,
  })

  // One current file per document type for this scheme. An optional-document
  // upload never removes another scheme's file.
  const previous = await DocumentModel.find({ citizenId, schemeId: scheme.id, type: input.type }).select(
    '+storageKey',
  )
  for (const doc of previous) await removeStoredDocument(doc.storageKey)
  await DocumentModel.deleteMany({ citizenId, schemeId: scheme.id, type: input.type })

  const maskedReference =
    input.type === 'aadhaar' && input.aadhaarLast4
      ? `XXXX XXXX ${input.aadhaarLast4}`
      : `DOC-${stored.checksum.slice(0, 4).toUpperCase()}-${stored.checksum.slice(4, 8).toUpperCase()}`

  const created = await DocumentModel.create({
    ...stored,
    citizenId,
    ownerAccountId: String(req.account._id),
    schemeId: scheme.id,
    applicationId: String(application._id),
    type: input.type,
    mimeType: input.mimeType,
    maskedReference,
    aadhaarLast4: input.type === 'aadhaar' ? input.aadhaarLast4 : '',
    issuedOn: input.issuedOn,
    expiresOn: input.expiresOn,
    note: input.note,
    status: 'pending_review',
  })

  if (application.status === 'rejected') {
    application.status = 'draft'
    application.reviewNote = ''
    application.reviewedBy = ''
    application.reviewedAt = undefined
    await application.save()
  }

  res.status(201).json(
    ok('Document uploaded. It is awaiting review.', {
      document: presentDocument(created),
      application: await presentApplication(application, scheme),
    }),
  )
})

/** POST /api/applications/:schemeId/submit — blocked until every mandatory file exists. */
export const submitApplication = asyncHandler(async (req, res) => {
  const citizenId = await requireCitizenId(req.account)
  const scheme = await findScheme(req.params.schemeId)
  const application = await ensureApplication(citizenId, scheme.id)

  if (application.status !== 'draft') {
    throw ApiError.conflict('This application was already submitted.')
  }

  const view = await presentApplication(application, scheme)
  if (!view.canSubmit) {
    throw ApiError.conflict(
      'Upload every mandatory document before you submit.',
      view.pending.map((type) => ({ field: type, message: 'This document is still needed.' })),
    )
  }

  application.status = 'submitted'
  application.submittedAt = new Date()
  application.documents = view.requirements
    .filter((item) => item.document)
    .map((item) => ({ type: item.type, documentId: item.document.id }))
  await application.save()

  res.json(ok('Application submitted for document review.', await presentApplication(application, scheme)))
})

/** GET /api/applications — officer list of submitted applications. */
export const listApplications = asyncHandler(async (req, res) => {
  if (req.account.role !== 'officer') {
    throw ApiError.forbidden('Only a municipal officer can review applications.')
  }
  const applications = await SchemeApplicationModel.find({ status: { $in: ['submitted', 'under_review'] } })
    .sort({ submittedAt: 1 })
    .limit(100)
  const schemes = new Map((await Scheme.find({ active: true })).map((scheme) => [scheme.id, scheme]))
  const citizens = new Map(
    (await Citizen.find({ _id: { $in: applications.map((item) => item.citizenId) } })).map((citizen) => [
      String(citizen._id),
      citizen.name,
    ]),
  )

  const rows = []
  for (const application of applications) {
    const scheme = schemes.get(application.schemeId)
    if (!scheme) continue
    const view = await presentApplication(application, scheme)
    rows.push({ ...view, citizenName: citizens.get(String(application.citizenId)) ?? 'Citizen' })
  }
  res.json(ok('Applications loaded.', rows))
})

/** PATCH /api/applications/:id/review — officer approves or rejects an application. */
export const reviewApplication = asyncHandler(async (req, res) => {
  if (req.account.role !== 'officer') {
    throw ApiError.forbidden('Only a municipal officer can review applications.')
  }
  const application = await SchemeApplicationModel.findById(req.params.id)
  if (!application) throw ApiError.notFound('Application not found.')
  const input = validateApplicationReview(req.body)

  application.status = input.status
  application.reviewNote = input.note
  application.reviewedBy = String(req.account.name ?? 'Officer')
  application.reviewedAt = new Date()
  await application.save()

  const scheme = await findScheme(application.schemeId)
  res.json(ok('Application review saved.', await presentApplication(application, scheme)))
})

/** GET /api/officer/documents — every uploaded file waiting for a decision. */
export const listDocumentsForReview = asyncHandler(async (req, res) => {
  if (req.account.role !== 'officer') {
    throw ApiError.forbidden('Only a municipal officer can review documents.')
  }
  const documents = await DocumentModel.find({ status: 'pending_review' }).sort({ createdAt: 1 }).limit(100)
  const citizens = new Map(
    (await Citizen.find({ _id: { $in: documents.map((doc) => doc.citizenId) } })).map((citizen) => [
      String(citizen._id),
      citizen.name,
    ]),
  )
  res.json(
    ok(
      'Documents waiting for review.',
      documents.map((doc) => {
        const view = presentDocument(doc)
        return {
          ...view,
          citizenName: citizens.get(String(doc.citizenId)) ?? 'Citizen',
          schemeId: doc.schemeId ?? '',
          applicationId: doc.applicationId ?? '',
        }
      }),
    ),
  )
})
