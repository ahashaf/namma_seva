import {
  GRIEVANCE_CATEGORIES,
  GRIEVANCE_STATUSES,
  PRIORITIES,
} from './constants.js'
import {
  DEMO_CITIZEN_ID,
  createCollector,
  isObjectId,
  isPlainObject,
  readClientRequestId,
  readEnum,
  readNumber,
  readObject,
  readText,
  requireBody,
} from './helpers.js'
import { ApiError } from '../utils/ApiError.js'

const MAX_PHOTO_LENGTH = 1_500_000 // characters of the data URL (~1.1 MB of image)
const LOCAL_IMAGE = /^\/images\/[A-Za-z0-9._-]{1,100}$/
const DATA_IMAGE = /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/

export function validateCitizenRef(c, value, path = 'citizenId') {
  if (typeof value !== 'string' || !(isObjectId(value) || value === DEMO_CITIZEN_ID)) {
    c.add(path, 'A valid citizen id is required.')
    return undefined
  }
  return value
}

function readPhoto(c, source) {
  const raw = source.photoUrl
  if (raw === undefined || raw === null || raw === '') return undefined
  if (typeof raw !== 'string' || raw.length > MAX_PHOTO_LENGTH) {
    c.add('photoUrl', 'The photo is too large. Choose a smaller image.')
    return undefined
  }
  if (!LOCAL_IMAGE.test(raw) && !DATA_IMAGE.test(raw)) {
    c.add('photoUrl', 'The photo must be a JPEG, PNG or WebP image.')
    return undefined
  }
  return raw
}

function readAnalysis(c, source) {
  const raw = source.analysis
  if (raw === undefined || raw === null) return undefined
  if (!isPlainObject(raw)) {
    c.add('analysis', 'Analysis must be an object.')
    return undefined
  }
  const confidence = readNumber(c, raw, 'confidence', {
    label: 'Confidence',
    min: 0,
    max: 1,
    path: 'analysis.confidence',
  })
  return {
    detectedCondition: readText(c, raw, 'detectedCondition', {
      label: 'Detected condition',
      max: 300,
      path: 'analysis.detectedCondition',
    }),
    confidence,
    suggestedCategory: readEnum(c, raw, 'suggestedCategory', GRIEVANCE_CATEGORIES, {
      label: 'Suggested category',
      path: 'analysis.suggestedCategory',
    }),
    suggestedDepartment: readText(c, raw, 'suggestedDepartment', {
      label: 'Suggested department',
      max: 200,
      path: 'analysis.suggestedDepartment',
    }),
    summary: readText(c, raw, 'summary', { label: 'Summary', max: 1000, path: 'analysis.summary' }),
    severity: readEnum(c, raw, 'severity', PRIORITIES, {
      label: 'Severity',
      path: 'analysis.severity',
    }),
    duplicateOf: readText(c, raw, 'duplicateOf', {
      label: 'Duplicate reference',
      max: 40,
      required: false,
      path: 'analysis.duplicateOf',
    }),
    limitations: readText(c, raw, 'limitations', {
      label: 'Limitations',
      max: 500,
      path: 'analysis.limitations',
    }),
  }
}

export function validateGrievanceCreate(body) {
  requireBody(body)
  const c = createCollector()

  const citizenId = validateCitizenRef(c, body.citizenId)
  const location = readObject(c, body, 'location', { label: 'Location', required: true })

  const input = {
    citizenId,
    citizenName: readText(c, body, 'citizenName', { label: 'Citizen name', max: 80, required: false }),
    category: readEnum(c, body, 'category', GRIEVANCE_CATEGORIES, { label: 'Category' }),
    title: readText(c, body, 'title', { label: 'Title', min: 3, max: 120, required: false }),
    description: readText(c, body, 'description', { label: 'Description', min: 10, max: 4000 }),
    location: {
      address: readText(c, location, 'address', {
        label: 'Address',
        max: 200,
        path: 'location.address',
      }),
      ward: readText(c, location, 'ward', { label: 'Ward', max: 80, path: 'location.ward' }),
      city: readText(c, location, 'city', { label: 'City', max: 80, path: 'location.city' }),
      district: readText(c, location, 'district', {
        label: 'District',
        max: 80,
        path: 'location.district',
      }),
      lat: readNumber(c, location, 'lat', {
        label: 'Latitude',
        min: -90,
        max: 90,
        path: 'location.lat',
      }),
      lng: readNumber(c, location, 'lng', {
        label: 'Longitude',
        min: -180,
        max: 180,
        path: 'location.lng',
      }),
    },
    photoUrl: readPhoto(c, body),
    photoLabel: readText(c, body, 'photoLabel', { label: 'Photo label', max: 150, required: false }),
    analysis: readAnalysis(c, body),
    priority: readEnum(c, body, 'priority', PRIORITIES, { label: 'Priority', required: false }) ?? 'medium',
    clientRequestId: readClientRequestId(c, body),
  }

  c.throwIfInvalid()
  return input
}

export function validateStatusUpdate(body) {
  requireBody(body)
  const c = createCollector()
  const update = {
    status: readEnum(c, body, 'status', GRIEVANCE_STATUSES, { label: 'Status' }),
    note: readText(c, body, 'note', { label: 'Note', max: 500, required: false }),
    assignedTo: readText(c, body, 'assignedTo', { label: 'Assignee', max: 80, required: false }),
    priority: readEnum(c, body, 'priority', PRIORITIES, { label: 'Priority', required: false }),
    officerNote: readText(c, body, 'officerNote', { label: 'Officer note', max: 1000, required: false }),
    actor:
      readText(c, body, 'actor', { label: 'Actor', max: 80, required: false }) ?? 'Municipal officer',
  }
  c.throwIfInvalid()
  return update
}

/** Query-string filters for GET /grievances. Everything is validated before it reaches MongoDB. */
export function validateGrievanceQuery(query) {
  const c = createCollector()
  const filter = {}
  const single = (value) => (typeof value === 'string' ? value : undefined)

  if (query.citizenId !== undefined) {
    const id = single(query.citizenId)
    if (id && (isObjectId(id) || id === DEMO_CITIZEN_ID)) filter.citizenId = id
    else c.add('citizenId', 'citizenId is invalid.')
  }
  if (query.status !== undefined) {
    const status = single(query.status)
    if (status && GRIEVANCE_STATUSES.includes(status)) filter.status = status
    else c.add('status', 'status is invalid.')
  }
  if (query.category !== undefined) {
    const category = single(query.category)
    if (category && GRIEVANCE_CATEGORIES.includes(category)) filter.category = category
    else c.add('category', 'category is invalid.')
  }
  let limit = 200
  if (query.limit !== undefined) {
    const parsed = Number(single(query.limit))
    if (Number.isInteger(parsed) && parsed >= 1 && parsed <= 500) limit = parsed
    else c.add('limit', 'limit must be a whole number between 1 and 500.')
  }
  c.throwIfInvalid()
  return { filter, limit }
}

export function assertObjectId(id, label = 'id') {
  if (!isObjectId(id)) throw ApiError.badRequest(`The ${label} is not valid.`)
  return id
}

