import { Citizen } from '../models/Citizen.js'
import { Grievance } from '../models/Grievance.js'
import { nextSequence } from '../models/Counter.js'
import { buildStats } from '../services/stats.js'
import { ApiError } from '../utils/ApiError.js'
import { asyncHandler } from '../utils/asyncHandler.js'
import { ok } from '../utils/response.js'
import { DEPARTMENT_BY_CATEGORY, STATUS_LABELS, TITLE_BY_CATEGORY } from '../validators/constants.js'
import { isObjectId } from '../validators/helpers.js'
import {
  assertObjectId,
  validateGrievanceCreate,
  validateGrievanceQuery,
  validateStatusUpdate,
} from '../validators/grievance.js'

const CONDITION_BY_CATEGORY = {
  garbage: 'Garbage accumulation near a public space',
  road: 'Road surface damage with a pothole',
  streetlight: 'Non-functioning street light',
  water: 'Water leakage on a public road',
}

/** Statuses a citizen may set on their own complaint (confirm or reopen). */
const CITIZEN_STATUSES = ['resolved', 'in-progress']

const owns = (account, grievance) =>
  Boolean(account?.citizenId) && String(account.citizenId) === String(grievance.citizenId)

/** Returns the complaint already stored for this idempotency key, if any. */
async function findReplay(input) {
  if (!input.clientRequestId) return null
  const existing = await Grievance.findOne({ clientRequestId: input.clientRequestId })
  if (!existing) return null
  if (existing.citizenId !== input.citizenId) {
    throw ApiError.conflict('This request id has already been used.')
  }
  return existing
}

/** POST /api/grievances — the citizen id always comes from the session account. */
export const createGrievance = asyncHandler(async (req, res) => {
  const account = req.account
  if (account.role !== 'citizen') {
    throw ApiError.forbidden('Officer accounts do not file citizen complaints.')
  }
  if (!account.citizenId) {
    throw ApiError.badRequest('Complete your profile before filing a complaint.')
  }

  const input = validateGrievanceCreate(req.body)
  if (String(input.citizenId) !== String(account.citizenId)) {
    throw ApiError.forbidden('You can only file a complaint for your own account.')
  }

  let citizenName = input.citizenName ?? 'Demo citizen'
  if (isObjectId(input.citizenId)) {
    const citizen = await Citizen.findById(input.citizenId).select('name').lean()
    if (!citizen) {
      throw ApiError.notFound('Your profile was not found. Please complete registration again.')
    }
    citizenName = citizen.name
  }

  // Double-click / retry protection: the same request id returns the original complaint.
  const replay = await findReplay(input)
  if (replay) return res.status(200).json(ok('This complaint was already submitted.', replay))

  const department = DEPARTMENT_BY_CATEGORY[input.category]
  const aiAnalysis = input.analysis ?? {
    detectedCondition: CONDITION_BY_CATEGORY[input.category],
    confidence: 0.8,
    suggestedCategory: input.category,
    suggestedDepartment: `${department} — municipal ward team`,
    summary: 'Analysis generated from the citizen description only.',
    severity: input.priority,
    limitations:
      'Vision output identifies visible conditions only and does not verify authenticity.',
  }
  if (aiAnalysis.duplicateOf === undefined) delete aiAnalysis.duplicateOf

  const now = new Date()
  const seq = await nextSequence('grievance')

  try {
    const grievance = await Grievance.create({
      reference: `NS-GRV-${1000 + seq}`,
      citizenId: input.citizenId,
      citizenName,
      category: input.category,
      title: input.title ?? TITLE_BY_CATEGORY[input.category],
      description: input.description,
      location: input.location,
      photoUrl: input.photoUrl,
      photoLabel: input.photoLabel,
      aiAnalysis,
      status: 'submitted',
      priority: input.priority,
      department,
      assignedTo: 'Unassigned',
      clientRequestId: input.clientRequestId,
      timeline: [
        { status: 'submitted', at: now, note: 'Complaint submitted by citizen with one photo.', by: 'Citizen' },
      ],
    })
    res.status(201).json(ok('Complaint submitted successfully.', grievance))
  } catch (error) {
    // Two identical requests raced past the check above; return the winner.
    if (error?.code === 11000 && input.clientRequestId) {
      const existing = await findReplay(input)
      if (existing) return res.status(200).json(ok('This complaint was already submitted.', existing))
    }
    throw error
  }
})

/**
 * GET /api/grievances — newest first.
 * Officers see the ward queue; a citizen is always limited to their own records.
 * Filters: citizenId, status, category, limit.
 */
export const listGrievances = asyncHandler(async (req, res) => {
  const { filter, limit } = validateGrievanceQuery(req.query)

  if (req.account.role !== 'officer') {
    if (!req.account.citizenId) {
      return res.json(ok('0 complaint(s) found.', []))
    }
    filter.citizenId = String(req.account.citizenId)
  }

  const grievances = await Grievance.find(filter).sort({ createdAt: -1 }).limit(limit)
  res.json(ok(`${grievances.length} complaint(s) found.`, grievances))
})

/** GET /api/grievances/stats — officer dashboard aggregates. */
export const getGrievanceStats = asyncHandler(async (_req, res) => {
  const grievances = await Grievance.find({})
    .select('category status priority createdAt updatedAt timeline')
    .lean()
  res.json(ok('Statistics calculated.', buildStats(grievances)))
})

/** GET /api/grievances/:id — the owner, or an officer. */
export const getGrievance = asyncHandler(async (req, res) => {
  const grievance = await Grievance.findById(assertObjectId(req.params.id, 'complaint id'))
  if (!grievance) throw ApiError.notFound('Complaint not found.')

  if (req.account.role !== 'officer' && !owns(req.account, grievance)) {
    throw ApiError.forbidden('You can only read your own complaints.')
  }

  res.json(ok('Complaint loaded.', grievance))
})

/**
 * PATCH /api/grievances/:id/status
 * Officers move a complaint through the queue. Citizens may only confirm that
 * it is resolved, or reopen it when the problem is not fixed.
 */
export const updateGrievanceStatus = asyncHandler(async (req, res) => {
  const id = assertObjectId(req.params.id, 'complaint id')
  const isOfficer = req.account.role === 'officer'

  const grievance = await Grievance.findById(id)
  if (!grievance) throw ApiError.notFound('Complaint not found.')

  if (!isOfficer && !owns(req.account, grievance)) {
    throw ApiError.forbidden('You can only update your own complaints.')
  }

  const update = validateStatusUpdate(req.body)
  if (!isOfficer && !CITIZEN_STATUSES.includes(update.status)) {
    throw ApiError.forbidden('Citizens can only confirm a resolution or reopen a complaint.')
  }

  grievance.status = update.status
  if (isOfficer) {
    if (update.priority) grievance.priority = update.priority
    if (update.assignedTo) grievance.assignedTo = update.assignedTo
    if (update.officerNote !== undefined) grievance.officerNote = update.officerNote
  }
  grievance.timeline.push({
    status: update.status,
    at: new Date(),
    note: update.note ?? `Status changed to ${STATUS_LABELS[update.status]}.`,
    // The actor is taken from the session, never from the request body.
    by: isOfficer ? req.account.name : 'Citizen',
  })

  await grievance.save()
  res.json(ok('Complaint updated successfully.', grievance))
})
