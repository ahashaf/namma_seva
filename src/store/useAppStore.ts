import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { toast } from 'sonner'
import { DEMO_CITIZEN_ID, IS_LIVE_API, isBackendCitizenId } from '../lib/api-config'
import { incomeRangeFromAnnual } from '../lib/income'
import { EMPTY_CITIZEN, SAMPLE_CITIZEN } from '../mocks/citizen'
import { SAMPLE_DOCUMENTS } from '../mocks/documents'
import { SAMPLE_ACTIONS, SAMPLE_NOTIFICATIONS } from '../mocks/actions'
import { SAMPLE_GRIEVANCES } from '../mocks/grievances'
import { SAMPLE_SERVICE_REQUESTS } from '../mocks/services'
import { fetchCitizen, registerCitizen, updateCitizenProfile } from '../services/citizens.service'
import {
  deleteDocument as deleteStoredDocument,
  listDocuments,
  uploadDocument as uploadDocumentFile,
} from '../services/documents.service'
import { createGrievance, listGrievances, patchGrievanceStatus } from '../services/grievances.service'
import { bookCylinder, listServiceRequests, reportRationIssue } from '../services/utilities.service'
import { uid } from '../lib/utils'
import type { AuthSession } from '../auth/types'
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
  /** Ration and LPG records are only present when the account is linked. */
  linkedUtilities: { ration: boolean; lpg: boolean }

  setLanguage: (language: Language) => void
  updateCitizen: (patch: Partial<CitizenProfile>) => void
  /** Persists profile edits to the API in live mode; local-only otherwise. */
  saveCitizenProfile: (profile: CitizenProfile) => Promise<void>
  /** Loads complaints and service requests from MongoDB. No-op in local mode. */
  syncFromBackend: () => Promise<void>
  completeOnboarding: (profile: CitizenProfile) => void
  /** Loads the workspace that belongs to the signed-in account. */
  applySession: (session: AuthSession) => void
  /** Clears all workspace data when the session ends. */
  clearWorkspace: () => void

  addDocument: (type: DocumentType) => void
  /** Uploads a real file through the API and refreshes the wallet. */
  uploadCitizenDocument: (
    type: DocumentType,
    file: File,
    aadhaarLast4?: string,
    onProgress?: (percent: number) => void,
    schemeId?: string,
  ) => Promise<DocumentRecord>
  deleteCitizenDocument: (id: string) => Promise<void>
  refreshDocuments: () => Promise<void>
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

const cloneCitizenProfile = (profile: CitizenProfile): CitizenProfile => ({
  ...profile,
  household: { ...profile.household, circumstances: [...profile.household.circumstances] },
  documents: [...profile.documents],
  consent: { ...profile.consent },
  accessibility: { ...profile.accessibility },
  notificationPrefs: { ...profile.notificationPrefs },
})

const seedDocuments = (): DocumentRecord[] => SAMPLE_DOCUMENTS.map((doc) => ({ ...doc }))
const seedGrievances = (): Grievance[] =>
  SAMPLE_GRIEVANCES.map((item) => ({
    ...item,
    location: { ...item.location },
    aiAnalysis: { ...item.aiAnalysis },
    timeline: item.timeline.map((entry) => ({ ...entry })),
  }))
const seedActions = (): ActionItem[] => SAMPLE_ACTIONS.map((item) => ({ ...item }))
const seedNotifications = (): AppNotification[] =>
  SAMPLE_NOTIFICATIONS.map((item) => ({ ...item }))

const emptyWorkspace = () => ({
  role: 'citizen' as Role,
  language: 'en' as Language,
  citizen: cloneCitizenProfile({ ...EMPTY_CITIZEN }),
  documents: [] as DocumentRecord[],
  savedSchemeIds: [] as string[],
  actions: [] as ActionItem[],
  grievances: [] as Grievance[],
  notifications: [] as AppNotification[],
  serviceRequests: [] as ServiceRequest[],
  chat: [] as ChatMessage[],
  linkedUtilities: { ration: false, lpg: false },
})

/** Workspace for the preconfigured citizen sample account. */
const sampleCitizenWorkspace = (session: AuthSession) => {
  const citizen: CitizenProfile = cloneCitizenProfile({
    ...SAMPLE_CITIZEN,
    // In live mode the seeded sample account links a real profile id. Only the
    // local demo falls back to the reserved id, which the API accepts for writes.
    id: session.user.citizenId ?? DEMO_CITIZEN_ID,
    name: session.user.name,
    email: session.user.email,
    phone: session.user.phone,
    onboardingComplete: true,
  })
  return {
    role: 'citizen' as Role,
    language: citizen.language,
    citizen,
    // In live mode the wallet comes from MongoDB (see syncFromBackend).
    documents: IS_LIVE_API ? [] : seedDocuments(),
    savedSchemeIds: ['pm-ujjwala', 'pm-jay'],
    actions: seedActions(),
    // In live mode complaints and requests come from MongoDB (see syncFromBackend).
    grievances: IS_LIVE_API ? [] : seedGrievances(),
    notifications: seedNotifications(),
    serviceRequests: IS_LIVE_API ? [] : SAMPLE_SERVICE_REQUESTS.map((item) => ({ ...item })),
    chat: [] as ChatMessage[],
    linkedUtilities: { ration: true, lpg: true },
  }
}

/** Workspace for the preconfigured officer sample account. */
const sampleOfficerWorkspace = () => ({
  ...emptyWorkspace(),
  role: 'officer' as Role,
  grievances: IS_LIVE_API ? [] : seedGrievances(),
})

/** A newly registered citizen starts with an empty workspace. */
const newCitizenWorkspace = (session: AuthSession) => ({
  ...emptyWorkspace(),
  role: 'citizen' as Role,
  citizen: cloneCitizenProfile({
    ...EMPTY_CITIZEN,
    // The API returns the linked profile id, so a returning citizen skips onboarding.
    id: session.user.citizenId ?? session.user.id,
    name: session.user.name,
    email: session.user.email,
    phone: session.user.phone,
    // The profile setup form shows these answers as read-only, so the citizen
    // does not have to enter the same income details twice.
    aadhaarLast4: session.user.aadhaarLast4,
    annualIncome: session.user.annualFamilyIncome,
    household: {
      ...EMPTY_CITIZEN.household,
      incomeRange: incomeRangeFromAnnual(session.user.annualFamilyIncome),
      householdSize: session.user.familyMembers ?? 0,
    },
    onboardingComplete: Boolean(session.user.citizenId),
  }),
})

let lastSyncErrorAt = 0

export const useAppStore = create<AppState>()(
  persist(
    (set, get) => ({
      ...emptyWorkspace(),

      setLanguage: (language) => {
        set({
          language,
          citizen: { ...get().citizen, language },
        })
      },
      updateCitizen: (patch) => set({ citizen: { ...get().citizen, ...patch } }),

      saveCitizenProfile: async (profile) => {
        const current = get().citizen
        if (!IS_LIVE_API || !isBackendCitizenId(current.id)) {
          set({ citizen: { ...current, ...profile } })
          return
        }
        const saved = await updateCitizenProfile(current.id, profile)
        set({ citizen: { ...current, ...saved } })
      },

      syncFromBackend: async () => {
        const { role, citizen } = get()

        try {
          if (!IS_LIVE_API) {
            // Offline mode: complaints are shared through browser storage, so a
            // complaint filed by a citizen also appears in the officer queue.
            if (role === 'officer') {
              set({ grievances: await listGrievances() })
              return
            }
            if (!citizen.onboardingComplete) return
            set({ grievances: await listGrievances({ citizenId: citizen.id }) })
            return
          }

          if (role === 'officer') {
            set({ grievances: await listGrievances() })
            return
          }
          if (!citizen.onboardingComplete) return

          let citizenId = citizen.id
          if (!isBackendCitizenId(citizenId)) {
            // A profile completed while the app was offline has no database id yet.
            const saved = await registerCitizen(citizen)
            set({ citizen: { ...citizen, ...saved } })
            citizenId = saved.id
          }
          if (!isBackendCitizenId(citizenId)) return

          const [profile, grievances, serviceRequests, storedDocuments] = await Promise.all([
            fetchCitizen(citizenId),
            listGrievances({ citizenId }),
            listServiceRequests(citizenId),
            listDocuments(),
          ])
          set({
            // The database is the source of truth once a profile is linked.
            citizen: {
              ...get().citizen,
              ...profile,
              email: get().citizen.email,
              onboardingComplete: true,
            },
            grievances,
            serviceRequests,
            documents: storedDocuments,
          })
        } catch (error) {
          const now = Date.now()
          if (now - lastSyncErrorAt > 8000) {
            lastSyncErrorAt = now
            toast.error('Could not load your saved data', {
              description: error instanceof Error ? error.message : 'Please try again.',
            })
          }
        }
      },

      completeOnboarding: (profile) =>
        set({
          citizen: { ...profile, onboardingComplete: true },
          language: profile.language,
          role: 'citizen',
        }),

      applySession: (session) => {
        if (session.user.role === 'officer') {
          set(session.user.isSample ? sampleOfficerWorkspace() : { ...emptyWorkspace(), role: 'officer' })
        } else {
          set(session.user.isSample ? sampleCitizenWorkspace(session) : newCitizenWorkspace(session))
        }
        void get().syncFromBackend()
      },

      clearWorkspace: () => set(emptyWorkspace()),

      addDocument: (type) => {
        set({
          documents: get().documents.map((doc) =>
            doc.type === type
              ? {
                  ...doc,
                  status: 'available',
                  maskedReference: `XXXX-XXXX-${Math.floor(1000 + Math.random() * 9000)}`,
                  note: 'Saved to your document wallet. No file is uploaded or stored remotely.',
                }
              : doc,
          ),
          citizen: {
            ...get().citizen,
            documents: get().citizen.documents.includes(type)
              ? get().citizen.documents
              : [...get().citizen.documents, type],
          },
        })

        const { citizen } = get()
        if (IS_LIVE_API && isBackendCitizenId(citizen.id)) {
          updateCitizenProfile(citizen.id, { documents: citizen.documents }).catch((error: unknown) => {
            toast.error('Could not save this document', {
              description: error instanceof Error ? error.message : 'Please try again.',
            })
          })
        }
      },

      uploadCitizenDocument: async (type, file, aadhaarLast4, onProgress, schemeId) => {
        const saved = await uploadDocumentFile({ type, file, aadhaarLast4, onProgress, schemeId })
        if (IS_LIVE_API) {
          set({ documents: await listDocuments() })
          return saved
        }
        // Local demo mode has no server: keep the file in the in-browser wallet
        // so the scheme checklist shows it as uploaded for review.
        const record: DocumentRecord = {
          ...saved,
          id: saved.id ?? uid('doc'),
          uploadedAt: new Date().toISOString(),
          schemeId,
        }
        set({
          documents: [...get().documents.filter((doc) => doc.type !== type), record],
        })
        return record
      },

      deleteCitizenDocument: async (id) => {
        await deleteStoredDocument(id)
        set({ documents: await listDocuments() })
      },

      refreshDocuments: async () => {
        if (IS_LIVE_API) set({ documents: await listDocuments() })
      },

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
        const grievance = await createGrievance({ ...draft, clientRequestId: draft.clientRequestId ?? uid('req') }, citizen)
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
        const citizenId = get().citizen.id
        const request = await bookCylinder(citizenId, uid('req'))
        set({ serviceRequests: [request, ...get().serviceRequests] })
        get().pushNotification({
          title: 'Cylinder booking requested',
          body: `Reference ${request.reference}. The distributor will confirm your delivery slot.`,
          category: 'service',
          to: '/app/services?tab=lpg',
        })
        return request
      },
      submitRationIssue: async (description) => {
        const citizenId = get().citizen.id
        const request = await reportRationIssue(description, citizenId, uid('req'))
        set({ serviceRequests: [request, ...get().serviceRequests] })
        get().pushNotification({
          title: 'Ration issue reported',
          body: `Reference ${request.reference}. The fair price shop desk will review it.`,
          category: 'service',
          to: '/app/services?tab=ration',
        })
        return request
      },

      addChatMessage: (message) => set({ chat: [...get().chat, message].slice(-40) }),
      clearChat: () => set({ chat: [] }),
    }),
    {
      name: 'namma-seva-workspace-v1',
      version: 1,
      // In live mode complaints and requests live in MongoDB. Keeping them out of
      // localStorage also avoids stale data and the storage quota (photos are large).
      partialize: (state) =>
        IS_LIVE_API ? { ...state, grievances: [], serviceRequests: [] } : state,
      merge: (persisted, current) => {
        const merged = { ...current, ...(persisted as Partial<AppState>) }
        return IS_LIVE_API ? { ...merged, grievances: [], serviceRequests: [] } : merged
      },
    },
  ),
)

/** Types for statuses that are still open. */
export function isOpenStatus(status: GrievanceStatus) {
  return status !== 'resolved'
}

export { EMPTY_CITIZEN }
export type { AppState }
