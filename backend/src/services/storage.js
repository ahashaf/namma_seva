import { createHash, randomUUID } from 'node:crypto'
import { mkdir, readFile, unlink, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { ApiError } from '../utils/ApiError.js'

/** Uploads live outside the source tree and outside MongoDB. */
const UPLOAD_ROOT = fileURLToPath(new URL('../../uploads', import.meta.url))

export const MAX_DOCUMENT_BYTES = 5 * 1024 * 1024

const SIGNATURES = {
  'application/pdf': (buffer) => buffer.subarray(0, 5).toString('latin1') === '%PDF-',
  'image/jpeg': (buffer) => buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff,
  'image/png': (buffer) =>
    buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47,
}

const EXTENSIONS = { 'application/pdf': 'pdf', 'image/jpeg': 'jpg', 'image/png': 'png' }

/** Removes a data-URL prefix if the client sent one. */
function stripDataUrl(value) {
  const match = /^data:[^;]+;base64,(.*)$/s.exec(value)
  return match ? match[1] : value
}

/**
 * Checks the declared type against the file signature, so a renamed executable
 * cannot be stored as a "PDF".
 */
export function decodeDocument({ dataBase64, mimeType }) {
  if (typeof dataBase64 !== 'string' || dataBase64.length === 0) {
    throw ApiError.badRequest('Choose a file to upload.')
  }
  const signatureCheck = SIGNATURES[mimeType]
  if (!signatureCheck) {
    throw ApiError.validation([
      { field: 'file', message: 'Only PDF, JPG and PNG files are accepted.' },
    ])
  }

  let buffer
  try {
    buffer = Buffer.from(stripDataUrl(dataBase64), 'base64')
  } catch {
    throw ApiError.badRequest('The file could not be read. Choose it again.')
  }
  if (!buffer.length) throw ApiError.badRequest('The file is empty.')
  if (buffer.length > MAX_DOCUMENT_BYTES) {
    throw ApiError.validation([{ field: 'file', message: 'The file must be 5 MB or smaller.' }])
  }
  if (!signatureCheck(buffer)) {
    throw ApiError.validation([
      { field: 'file', message: 'The file content does not match a PDF, JPG or PNG file.' },
    ])
  }
  return buffer
}

function safeName(fileName, mimeType) {
  const base = String(fileName ?? '')
    .replace(/[^\w.\- ]+/g, '')
    .replace(/\s+/g, '-')
    .slice(-80)
  return base && base.includes('.') ? base : `document.${EXTENSIONS[mimeType]}`
}

/** Writes the file to disk and returns the metadata the database needs. */
export async function storeDocument({ citizenId, buffer, fileName, mimeType }) {
  const folder = `${UPLOAD_ROOT}/${citizenId}`
  await mkdir(folder, { recursive: true })
  const storageKey = `${citizenId}/${randomUUID()}.${EXTENSIONS[mimeType]}`
  await writeFile(`${UPLOAD_ROOT}/${storageKey}`, buffer, { mode: 0o600 })
  return {
    storageKey,
    size: buffer.length,
    fileName: safeName(fileName, mimeType),
    checksum: createHash('sha256').update(buffer).digest('hex'),
  }
}

/** Reads a stored file. `storageKey` comes from the database, never the client. */
export async function readStoredDocument(storageKey) {
  if (!/^[A-Za-z0-9]+\/[A-Za-z0-9-]+\.(pdf|jpg|png)$/.test(String(storageKey))) {
    throw ApiError.badRequest('Invalid stored file reference.')
  }
  try {
    return await readFile(`${UPLOAD_ROOT}/${storageKey}`)
  } catch {
    throw ApiError.notFound('The stored file is not available. Upload it again.')
  }
}

export async function removeStoredDocument(storageKey) {
  try {
    await unlink(`${UPLOAD_ROOT}/${storageKey}`)
  } catch {
    // Already gone: the database record is still removed.
  }
}
