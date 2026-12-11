import { delay } from '../lib/mock-client'
import { GRIEVANCE_STATUS_LABELS, SEED_GRIEVANCES } from '../mocks/grievances'
import type {
  AiVisionAnalysis,
  CitizenProfile,
  Grievance,
  GrievanceDraft,
  GrievanceStatus,
  GrievanceStatusUpdate,
  GrievanceTimelineEntry,
  OfficerStats,
  Priority,
} from '../types'

const TITLE_BY_CATEGORY = {
  garbage: 'Garbage accumulation reported',
  road: 'Road damage and pothole reported',
  streetlight: 'Streetlight failure reported',
  water: 'Water leakage reported',
} as const

const DEPARTMENT_BY_CATEGORY = {
  garbage: 'Sanitation',
  road: 'Roads',
  streetlight: 'Electrical',
  water: 'Water Supply',
} as const

const CONDITION_BY_CATEGORY = {
  garbage: 'Garbage accumulation near a public space',
  road: 'Road surface damage with a pothole',
  streetlight: 'Non-functioning street light',
  water: 'Water leakage on a public road',
} as const

function categoryFromText(text: string) {
  const value = text.toLowerCase()
  if (/(garbage|waste|trash|kuppai|குப்பை)/.test(value)) return 'garbage' as const
  if (/(pothole|road|sadak|சாலை)/.test(value)) return 'road' as const
  if (/(streetlight|street light|light|lamp|விளக்கு)/.test(value)) return 'streetlight' as const
  if (/(water|leak|pipe|தண்ணீர்|கசிவு)/.test(value)) return 'water' as const
  return null
}

/**
 * POST /api/civic/analyze
 * Simulated vision analysis. Deterministic mock output keyed by the citizen's
 * category hint or file name. A real model can replace `analyzeCivicImage`
 * without changing the Civic Lens UI.
 */
export async function analyzeCivicImage(input: {
  fileName?: string
  description?: string
  categoryHint?: Grievance['category']
}): Promise<AiVisionAnalysis> {
  const combined = `${input.fileName ?? ''} ${input.description ?? ''}`
  const category =
    input.categoryHint ?? categoryFromText(combined) ?? ('garbage' as Grievance['category'])

  const confidence = category === 'garbage' ? 0.91 : category === 'road' ? 0.87 : category === 'water' ? 0.82 : 0.78

  return delay(
    {
      detectedCondition: CONDITION_BY_CATEGORY[category],
      confidence,
      suggestedCategory: category,
      suggestedDepartment: `${DEPARTMENT_BY_CATEGORY[category]} — municipal ward team`,
      summary: `The image appears to show ${CONDITION_BY_CATEGORY[
        category
      ].toLowerCase()}. Suggested complaint category: ${category}. ${
        confidence < 0.85
          ? 'Confidence is moderate, so please confirm the category before submitting.'
          : 'Please confirm the suggested category before submitting.'
      }`,
      severity: category === 'water' || category === 'road' ? 'high' : 'medium',
      limitations:
        'This analysis identifies visible conditions. It does not establish photo authenticity, location or the time of capture.',
    },
    1500,
  )
}

/**
 * POST /api/grievances
 * Creates a grievance with a demo reference and the first timeline entry.
 */
export async function createGrievance(
  draft: GrievanceDraft,
  citizen: Pick<CitizenProfile, 'id' | 'name'>,
): Promise<Grievance> {
  const now = new Date().toISOString()
  const reference = `NS-GRV-${Math.floor(1000 + Math.random() * 8999)}`
  const timeline: GrievanceTimelineEntry[] = [
    {
      status: 'submitted',
      at: now,
      note: 'Complaint submitted by citizen with one photo.',
      by: 'Citizen',
    },
  ]

  return delay(
    {
      id: `grv-${Date.now()}`,
      reference,
      citizenId: citizen.id,
      citizenName: citizen.name || 'Demo citizen',
      category: draft.category,
      title: draft.title || TITLE_BY_CATEGORY[draft.category],
      description: draft.description,
      location: draft.location,
      photoUrl: draft.photoUrl,
      photoLabel: draft.photoLabel,
      aiAnalysis:
        draft.analysis ??
        ({
          detectedCondition: CONDITION_BY_CATEGORY[draft.category],
          confidence: 0.8,
          suggestedCategory: draft.category,
          suggestedDepartment: `${DEPARTMENT_BY_CATEGORY[draft.category]} — municipal ward team`,
          summary: 'Analysis generated from the citizen description only.',
          severity: draft.priority,
          limitations:
            'Vision output identifies visible conditions only and does not verify authenticity.',
        } satisfies AiVisionAnalysis),
      status: 'submitted',
      priority: draft.priority,
      department: DEPARTMENT_BY_CATEGORY[draft.category],
      assignedTo: 'Unassigned',
      createdAt: now,
      updatedAt: now,
      timeline,
    },
    900,
  )
}

/** GET /api/grievances — demo dataset. The store holds the working copy. */
export async function listGrievances(): Promise<Grievance[]> {
  return delay(SEED_GRIEVANCES.map((item) => ({ ...item })))
}

/** GET /api/grievances/:id */
export async function getGrievance(id: string): Promise<Grievance | null> {
  return delay(SEED_GRIEVANCES.find((item) => item.id === id) ?? null)
}

/**
 * PATCH /api/grievances/:id/status
 * Returns an updated grievance with a new timeline entry. The caller writes it
 * back to the shared store, so the citizen timeline updates at the same time.
 */
export async function patchGrievanceStatus(
  grievance: Grievance,
  update: GrievanceStatusUpdate,
  actor = 'Municipal officer',
): Promise<Grievance> {
  const now = new Date().toISOString()
  const nextStatus: GrievanceStatus = update.status
  const nextTimeline: GrievanceTimelineEntry[] = [
    ...grievance.timeline,
    {
      status: nextStatus,
      at: now,
      note: update.note?.trim() || `Status changed to ${GRIEVANCE_STATUS_LABELS[nextStatus]}.`,
      by: actor,
    },
  ]

  return delay(
    {
      ...grievance,
      status: nextStatus,
      priority: update.priority ?? grievance.priority,
      assignedTo: update.assignedTo ?? grievance.assignedTo,
      officerNote: update.officerNote ?? grievance.officerNote,
      updatedAt: now,
      timeline: nextTimeline,
    },
    500,
  )
}

/** GET /api/grievances/stats — officer analytics aggregation. */
export async function getOfficerStats(grievances: Grievance[]): Promise<OfficerStats> {
  const open = grievances.filter((item) => item.status !== 'resolved').length
  const resolved = grievances.filter((item) => item.status === 'resolved').length

  const byCategory = (['garbage', 'road', 'streetlight', 'water'] as const).map((category) => ({
    category,
    count: grievances.filter((item) => item.category === category).length,
  }))

  const statuses: GrievanceStatus[] = [
    'submitted',
    'under-review',
    'assigned',
    'in-progress',
    'resolved',
  ]
  const byStatus = statuses.map((status) => ({
    status,
    count: grievances.filter((item) => item.status === status).length,
  }))

  const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
  const resolutionTrend = days.map((day, index) => ({
    day,
    submitted: (grievances.length + index * 2) % 7,
    resolved: (grievances.length + index) % 4,
  }))

  const resolvedItems = grievances.filter((item) => item.status === 'resolved')
  const avgResolutionDays = resolvedItems.length
    ? Number(
        (
          resolvedItems.reduce(
            (sum, item) =>
              sum +
              (new Date(item.updatedAt).getTime() - new Date(item.createdAt).getTime()) / 86400_000,
            0,
          ) / resolvedItems.length
        ).toFixed(1),
      )
    : 0

  return delay(
    {
      total: grievances.length,
      open,
      resolved,
      highPriority: grievances.filter((item) => item.priority === 'high' && item.status !== 'resolved')
        .length,
      byCategory,
      byStatus,
      resolutionTrend,
      avgResolutionDays,
    },
    450,
  )
}

export const PRIORITY_ORDER: Record<Priority, number> = { high: 0, medium: 1, low: 2 }
