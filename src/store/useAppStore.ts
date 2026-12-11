import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { DEMO_CITIZEN, EMPTY_CITIZEN } from '../mocks/citizen'
import { DEMO_DOCUMENTS } from '../mocks/documents'
import { SEED_ACTIONS, SEED_NOTIFICATIONS } from '../mocks/actions'
import { SEED_GRIEVANCES } from '../mocks/grievances'
import { SEED_SERVICE_REQUESTS } from '../mocks/services'
import { createGrievance, patchGrievanceStatus } from '../services/grievances.service'
import { bookCylinder, reportRationIssue } from '../services/utilities.service'
import { uid } from '../lib/utils'
import type {
  ActionItem,
  AppNotification,
  ChatMessage,
  CitizenProfile,
  DocumentRecord,
  DocumentType,
  Grievance,
  GrievanceDraft,
  GrievanceStatus,
  GrievanceStatusUpdate,
  Language,
  Role,
  ServiceRequest,
} from '../types'

interface AppState {
  role: Role
  language: Language
  citizen: CitizenProfile
  documents: DocumentRecord[]
  savedSchemeIds: string[]
  actions: ActionItem[]
  grievances: Grievance[]
  notifications: AppNotification[]
  serviceRequests: ServiceRequest[]
  chat: ChatMessage[]

  setRole: (role: Role) => void
  setLanguage: (language: Language) => void
  updateCitizen: (patch: Partial<CitizenProfile>) => void
  completeOnboarding: (profile: CitizenProfile) => void
  startDemo: (role: Role) => void
  resetDemo: () => void

  addDocument: (type: DocumentType) => void
  toggleSavedScheme: (schemeId: string) => void

  addAction: (action: ActionItem) => void
  completeAction: (id: string) => void
  dismissAction: (id: string) => void
  reopenAction: (id: string) => void

  submitGrievance: (draft: GrievanceDraft) => Promise<Grievance>
  updateGrievanceStatus: (
    id: string,
    update: GrievanceStatusUpdate,
    actor?: string,
  ) => Promise<void>
  confirmResolution: (id: string) => Promise<void>
  reopenGrievance: (id: string) => Promise<void>

  markNotificationRead: (id: string) => void
  markAllNotificationsRead: () => void
  pushNotification: (
    notification: Omit<AppNotification, 'id' | 'read' | 'createdAt'>,
  ) => void

  requestCylinderBooking: () => Promise<ServiceRequest>
  submitRationIssue: (description: string) => Promise<ServiceRequest>

  addChatMessage: (message: ChatMessage) => void
  clearChat: () => void
}

const seedCitizen = (): CitizenProfile => ({
  ...DEMO_CITIZEN,
  household: { ...DEMO_CITIZEN.household, circumstances: [...DEMO_CITIZEN.household.circumstances] },
  documents: [...DEMO_CITIZEN.documents],
  consent: { ...DEMO_CITIZEN.consent },
  accessibility: { ...DEMO_CITIZEN.accessibility },
  notificationPrefs: { ...DEMO_CITIZEN.notificationPrefs },
})

const seedDocuments = (): DocumentRecord[] => DEMO_DOCUMENTS.map((doc) => ({ ...doc }))
const seedGrievances = (): Grievance[] =>
  SEED_GRIEVANCES.map((item) => ({
    ...item,
    location: { ...item.location },
    aiAnalysis: { ...item.aiAnalysis },
    timeline: item.timeline.map((entry) => ({ ...entry })),
  }))
const seedActions = (): ActionItem[] => SEED_ACTIONS.map((item) => ({ ...item }))
const seedNotifications = (): AppNotification[] =>
  SEED_NOTIFICATIONS.map((item) => ({ ...item }))

const initialData = () => ({
  role: 'citizen' as Role,
  language: 'en' as Language,
  citizen: seedCitizen(),
  documents: seedDocuments(),
  savedSchemeIds: ['pm-ujjwala', 'pm-jay'],
  actions: seedActions(),
  grievances: seedGrievances(),
  notifications: seedNotifications(),
  serviceRequests: SEED_SERVICE_REQUESTS.map((item) => ({ ...item })),
  chat: [] as ChatMessage[],
})

export const useAppStore = create<AppState>()(
  persist(
    (set, get) => ({
      ...initialData(),

      setRole: (role) => set({ role }),
      setLanguage: (language) => {
        set({
          language,
          citizen: { ...get().citizen, language },
        })
      },
      updateCitizen: (patch) => set({ citizen: { ...get().citizen, ...patch } }),
      completeOnboarding: (profile) =>
        set({
          citizen: { ...profile, onboardingComplete: true },
          language: profile.language,
          role: 'citizen',
        }),
      startDemo: (role) => {
        const language = get().language
        set({
          ...initialData(),
          role,
          language,
          citizen: { ...seedCitizen(), language },
        })
      },
      resetDemo: () => set({ ...initialData(), language: 'en' }),

      addDocument: (type) =>
        set({
          documents: get().documents.map((doc) =>
            doc.type === type
              ? {
                  ...doc,
                  status: 'available',
                  maskedReference: 'XXXX-XXXX-0000',
                  note: 'Demo record added locally. No file is uploaded or stored remotely.',
                }
              : doc,
          ),
          citizen: {
            ...get().citizen,
            documents: get().citizen.documents.includes(type)
              ? get().citizen.documents
              : [...get().citizen.documents, type],
          },
        }),

      toggleSavedScheme: (schemeId) =>
        set({
          savedSchemeIds: get().savedSchemeIds.includes(schemeId)
            ? get().savedSchemeIds.filter((id) => id !== schemeId)
            : [...get().savedSchemeIds, schemeId],
        }),

      addAction: (action) =>
        set({
          actions: get().actions.some((item) => item.id === action.id)
            ? get().actions
            : [action, ...get().actions],
        }),

      completeAction: (id) =>
        set({
          actions: get().actions.map((action) =>
            action.id === id
              ? { ...action, status: 'done', completedAt: new Date().toISOString() }
              : action,
          ),
        }),
      dismissAction: (id) => set({ actions: get().actions.filter((action) => action.id !== id) }),
      reopenAction: (id) =>
        set({
          actions: get().actions.map((action) =>
            action.id === id ? { ...action, status: 'pending', completedAt: undefined } : action,
          ),
        }),

      submitGrievance: async (draft) => {
        const citizen = get().citizen
        const grievance = await createGrievance(draft, citizen)
        const notification: AppNotification = {
          id: uid('ntf'),
          title: `Complaint ${grievance.reference} submitted`,
          body: 'Your civic complaint is now in the ward queue. You can track the status in My Activity.',
          category: 'grievance',
          read: false,
          createdAt: new Date().toISOString(),
          to: '/app/activity',
        }
        const action: ActionItem = {
          id: uid('act'),
          title: `Track complaint ${grievance.reference}`,
          description: 'Wait for the ward desk to review the photo and location.',
          category: 'grievance',
          priority: grievance.priority,
          status: 'in-progress',
          to: '/app/activity',
          createdAt: new Date().toISOString(),
        }
        set({
          grievances: [grievance, ...get().grievances],
          notifications: [notification, ...get().notifications],
          actions: [action, ...get().actions],
        })
        return grievance
      },

      updateGrievanceStatus: async (id, update, actor = 'Municipal officer') => {
        const current = get().grievances.find((item) => item.id === id)
        if (!current) return
        const updated = await patchGrievanceStatus(current, update, actor)
        const citizenNotification: AppNotification = {
          id: uid('ntf'),
          title: `${current.reference} is now ${updated.status.replace('-', ' ')}`,
          body: update.note?.trim()
            ? update.note
            : `The complaint status changed to ${updated.status.replace('-', ' ')}.`,
          category: 'grievance',
          read: false,
          createdAt: new Date().toISOString(),
          to: '/app/activity',
        }
        set({
          grievances: get().grievances.map((item) => (item.id === id ? updated : item)),
          notifications:
            updated.citizenId === get().citizen.id
              ? [citizenNotification, ...get().notifications]
              : get().notifications,
        })
      },

      confirmResolution: async (id) => {
        await get().updateGrievanceStatus(
          id,
          { status: 'resolved', note: 'Citizen confirmed that the issue is fixed.' },
          'Citizen',
        )
      },
      reopenGrievance: async (id) => {
        await get().updateGrievanceStatus(
          id,
          { status: 'in-progress', note: 'Citizen reopened the complaint. Issue is not fully fixed.' },
          'Citizen',
        )
      },

      markNotificationRead: (id) =>
        set({
          notifications: get().notifications.map((item) =>
            item.id === id ? { ...item, read: true } : item,
          ),
        }),
      markAllNotificationsRead: () =>
        set({ notifications: get().notifications.map((item) => ({ ...item, read: true })) }),
      pushNotification: (notification) =>
        set({
          notifications: [
            {
              ...notification,
              id: uid('ntf'),
              read: false,
              createdAt: new Date().toISOString(),
            },
            ...get().notifications,
          ],
        }),

      requestCylinderBooking: async () => {
        const request = await bookCylinder()
        set({ serviceRequests: [request, ...get().serviceRequests] })
        get().pushNotification({
          title: 'Cylinder booking requested (demo)',
          body: `Reference ${request.reference}. This is a simulated booking, not a real order.`,
          category: 'service',
          to: '/app/services?tab=lpg',
        })
        return request
      },
      submitRationIssue: async (description) => {
        const request = await reportRationIssue(description)
        set({ serviceRequests: [request, ...get().serviceRequests] })
        get().pushNotification({
          title: 'Ration issue reported',
          body: `Reference ${request.reference}. The demo fair price shop desk will review it.`,
          category: 'service',
          to: '/app/services?tab=ration',
        })
        return request
      },

      addChatMessage: (message) => set({ chat: [...get().chat, message].slice(-40) }),
      clearChat: () => set({ chat: [] }),
    }),
    {
      name: 'namma-seva-demo-v1',
      version: 1,
    },
  ),
)

/** Types for statuses that are still open. */
export function isOpenStatus(status: GrievanceStatus) {
  return status !== 'resolved'
}

export { EMPTY_CITIZEN }
export type { AppState }
