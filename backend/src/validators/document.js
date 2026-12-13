import { DOCUMENT_TYPES } from './constants.js'
import { createCollector, readEnum, requireBody } from './helpers.js'

const MIME_TYPES = ['application/pdf', 'image/jpeg', 'image/png']
const DATE = /^\d{4}-\d{2}-\d{2}$/

function readDate(c, body, key, label) {
  const raw = body[key]
  if (raw === undefined || raw === null || raw === '') return ''
  if (typeof raw !== 'string' || !DATE.test(raw) || Number.isNaN(Date.parse(raw))) {
    c.add(key, `${label} must be a date such as 2026-01-31.`)
    return ''
  }
  return raw
}

/** POST /api/documents */
export function validateDocumentUpload(body) {
  requireBody(body)
  const c = createCollector()

  const type = readEnum(c, body, 'type', DOCUMENT_TYPES, { label: 'Document type' })
  const mimeType = readEnum(c, body, 'mimeType', MIME_TYPES, { label: 'File type' })

  const fileName = typeof body.fileName === 'string' ? body.fileName.trim() : ''
  if (!fileName) c.add('fileName', 'Choose a file to upload.')
  if (typeof body.dataBase64 !== 'string' || !body.dataBase64) {
    c.add('file', 'Choose a file to upload.')
  }

  let aadhaarLast4 = ''
  if (body.aadhaarLast4 !== undefined && body.aadhaarLast4 !== '') {
    if (typeof body.aadhaarLast4 !== 'string' || !/^\d{4}$/.test(body.aadhaarLast4)) {
      c.add('aadhaarLast4', 'Enter only the last 4 digits of Aadhaar. Never share the full number.')
    } else {
      aadhaarLast4 = body.aadhaarLast4
    }
  }
  if (type === 'aadhaar' && !/^\d{12}$/.test(String(body.aadhaarLast4 ?? '')) && body.aadhaarLast4 && !aadhaarLast4) {
    c.add('aadhaarLast4', 'Enter only the last 4 digits of Aadhaar.')
  }

  const issuedOn = readDate(c, body, 'issuedOn', 'Issue date')
  const expiresOn = readDate(c, body, 'expiresOn', 'Expiry date')
  if (issuedOn && expiresOn && expiresOn < issuedOn) {
    c.add('expiresOn', 'Expiry date must be after the issue date.')
  }

  let note = ''
  if (body.note !== undefined && body.note !== null) {
    if (typeof body.note !== 'string' || body.note.length > 240) {
      c.add('note', 'Note must be 240 characters or fewer.')
    } else {
      note = body.note.trim()
    }
  }

  c.throwIfInvalid()
  return {
    type,
    mimeType,
    fileName,
    dataBase64: body.dataBase64,
    aadhaarLast4,
    issuedOn,
    expiresOn,
    note,
  }
}

/** PATCH /api/applications/:id/review */
export function validateApplicationReview(body) {
  requireBody(body)
  const c = createCollector()
  const status = readEnum(c, body, 'status', ['approved', 'rejected'], { label: 'Review status' })
  let note = ''
  if (body.note !== undefined && body.note !== null) {
    if (typeof body.note !== 'string' || body.note.length > 240) {
      c.add('note', 'Note must be 240 characters or fewer.')
    } else {
      note = body.note.trim()
    }
  }
  if (status === 'rejected' && !note) {
    c.add('note', 'Add a short reason when an application is rejected.')
  }
  c.throwIfInvalid()
  return { status, note }
}

/** PATCH /api/documents/:id/status */
export function validateDocumentStatus(body) {
  requireBody(body)
  const c = createCollector()
  const status = readEnum(c, body, 'status', ['verified', 'rejected'], { label: 'Review status' })
  let note = ''
  if (body.note !== undefined && body.note !== null) {
    if (typeof body.note !== 'string' || body.note.length > 240) {
      c.add('note', 'Note must be 240 characters or fewer.')
    } else {
      note = body.note.trim()
    }
  }
  if (status === 'rejected' && !note) {
    c.add('note', 'Add a short reason when a document is rejected.')
  }
  c.throwIfInvalid()
  return { status, note }
}

