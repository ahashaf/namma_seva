/* Shared domain models for Namma Seva.
 * These interfaces are the contract between the UI, the mock adapters and any
 * future backend. Keep them stable when replacing mocks with real endpoints.
 */

export type Language = 'en' | 'ta' | 'tanglish'
export type Role = 'citizen' | 'officer'

export type StateName =
  | 'Tamil Nadu'
  | 'Karnataka'
  | 'Kerala'
  | 'Andhra Pradesh'
  | 'Telangana'
  | 'Maharashtra'
  | 'Delhi'

export type IncomeRange =
  | 'below-1l'
  | '1l-2l'
  | '2l-3l'
  | '3l-5l'
  | 'above-5l'

export type Occupation =
  | 'farmer'
  | 'daily-wage'
  | 'self-employed'
  | 'salaried'
  | 'homemaker'
  | 'student'
  | 'unemployed'
  | 'retired'

/* ------------------------------------------------------------------ */
/* Documents                                                           */
/* ------------------------------------------------------------------ */

export type DocumentType =
  | 'aadhaar'
  | 'ration-card'
  | 'income-certificate'
  | 'community-certificate'
  | 'residence-certificate'
  | 'driving-licence'
  | 'voter-id'
  | 'bank-passbook'
  | 'land-records'
  | 'photo'
  | 'age-proof'

export type DocumentStatus = 'verified' | 'available' | 'missing' | 'expired'

export interface DocumentRecord {
  /** Database id. Present for documents uploaded through the API. */
  id?: string
  type: DocumentType
  /** Masked reference. Never a real identity number. */
  maskedReference: string
  status: DocumentStatus
  /** Review state of an uploaded file (API documents only). */
  reviewStatus?: 'pending_review' | 'verified' | 'rejected'
  fileName?: string
  mimeType?: string
  size?: number
  uploadedAt?: string
  issuedOn?: string
  expiresOn?: string
  note?: string
  /** Scheme and application this file was uploaded for. */
  schemeId?: string
  applicationId?: string
}

/* Scheme-wise document checklist and application */
export type ApplicationDocumentState = 'missing' | 'under_review' | 'verified' | 'rejected'
export type ApplicationReadiness = 'pending' | 'completed' | 'verified'
export type ApplicationStatus =
  | 'draft'
  | 'submitted'
  | 'under_review'
  | 'approved'
  | 'rejected'

export interface SchemeDocumentRequirement {
  type: DocumentType
  label: string
  labelTa: string
  description: string
  descriptionTa: string
  instructions: string
  instructionsTa: string
  mandatory: boolean
  state: ApplicationDocumentState
  document: {
    id: string
    fileName: string
    uploadedAt: string
    status: 'pending_review' | 'verified' | 'rejected'
    note?: string
  } | null
}

export interface SchemeApplication {
  id: string
  schemeId: string
  schemeName: string
  schemeNameTa: string
  status: ApplicationStatus
  submittedAt?: string | null
  readiness: ApplicationReadiness
  canSubmit: boolean
  pending: DocumentType[]
  rejected: DocumentType[]
  requirements: SchemeDocumentRequirement[]
}

export interface DocumentMeta {
  type: DocumentType
  label: string
  labelTa: string
  shortLabel: string
  description: string
  inHub: boolean
}

export interface DocumentReadiness {
  schemeId: string
  schemeName: string
  available: DocumentType[]
  missing: DocumentType[]
  expired: DocumentType[]
  progress: number
  nextSteps: string[]
}

/* ------------------------------------------------------------------ */
/* Citizen                                                             */
/* ------------------------------------------------------------------ */

export type Circumstance =
  | 'bpl-card'
  | 'no-lpg-connection'
  | 'no-pucca-house'
  | 'disability'
  | 'senior-citizen'
  | 'pregnant'
  | 'student-household'
  | 'farm-land'

export interface Household {
  incomeRange: IncomeRange | ''
  occupation: Occupation | ''
  householdSize: number
  circumstances: Circumstance[]
}

export interface AccessibilitySettings {
  largeText: boolean
  highContrast: boolean
  reduceMotion: boolean
  voiceReadAloud: boolean
}

export interface NotificationPreferences {
  schemes: boolean
  documents: boolean
  services: boolean
  grievances: boolean
}

export interface ConsentSettings {
  dataUseAccepted: boolean
  analyticsOptIn: boolean
  shareWithOfficer: boolean
  consentDate?: string
}

export interface CitizenProfile {
  id: string
  name: string
  /** Account contact details, copied from the signed-in user. */
  email?: string
  phone?: string
  /** True only after the mobile number OTP was verified. */
  phoneVerified?: boolean
  /** ISO date (YYYY-MM-DD). When present the server derives the age. */
  dateOfBirth?: string
  address?: string
  pincode?: string
  annualIncome?: number
  /** Last four digits only. The full Aadhaar number is never stored. */
  aadhaarLast4?: string
  familyDetails?: {
    fatherName?: string
    motherName?: string
    maritalStatus?: '' | 'single' | 'married' | 'widowed' | 'divorced'
    dependents?: number
  }
  age: number | ''
  gender: 'female' | 'male' | 'other' | ''
  state: StateName | ''
  district: string
  language: Language
  household: Household
  documents: DocumentType[]
  consent: ConsentSettings
  accessibility: AccessibilitySettings
  notificationPrefs: NotificationPreferences
  onboardingComplete: boolean
}

/* ------------------------------------------------------------------ */
/* Schemes & eligibility                                               */
/* ------------------------------------------------------------------ */

export type SchemeCategory = 'central' | 'state'
export type SchemeDomain =
  | 'Energy'
  | 'Agriculture'
  | 'Pension'
  | 'Health'
  | 'Education'
  | 'Housing'
  | 'Welfare'

export type RuleField =
  | 'age'
  | 'income'
  | 'occupation'
  | 'householdSize'
  | 'gender'
  | 'state'
  | 'circumstance'
  | 'document'

export type RuleOperator = 'gte' | 'lte' | 'eq' | 'in' | 'has' | 'not-has'

export interface EligibilityRule {
  id: string
  field: RuleField
  operator: RuleOperator
  value: string | number | string[]
  /** Human readable criterion, e.g. "Age 18 years or above". */
  label: string
}

export type EligibilityStatus = 'eligible' | 'more-info' | 'not-met'

export interface EligibilityResult {
  schemeId: string
  status: EligibilityStatus
  met: string[]
  unmet: string[]
  /** Fields or documents the citizen can add to get a clearer answer. */
  missingInfo: string[]
  explanation: string
  checkedAt: string
}

export interface Scheme {
  id: string
  name: string
  nameTa: string
  /** Structured eligibility fields supplied by the API catalogue. */
  minAge?: number | null
  maxAge?: number | null
  eligibleGender?: string | null
  eligibleStates?: string[]
  incomeLimit?: number | null
  lastVerified?: string
  category: SchemeCategory
  domain: SchemeDomain
  state?: StateName
  summary: string
  benefit: string
  benefitAmount?: string
  tags: string[]
  rules: EligibilityRule[]
  requiredDocuments: DocumentType[]
  officialSource: { label: string; url: string }
  applicationSteps: string[]
  processingTime: string
}

/* ------------------------------------------------------------------ */
/* Grievances                                                          */
/* ------------------------------------------------------------------ */

export type GrievanceCategory = 'garbage' | 'road' | 'streetlight' | 'water'

export type GrievanceStatus =
  | 'submitted'
  | 'under-review'
  | 'assigned'
  | 'in-progress'
  | 'resolved'

export type Priority = 'low' | 'medium' | 'high'

export interface GeoLocation {
  address: string
  ward: string
  city: string
  district: string
  lat: number
  lng: number
}

export interface GrievanceTimelineEntry {
  status: GrievanceStatus
  at: string
  note: string
  by: string
}

export interface AiVisionAnalysis {
  detectedCondition: string
  confidence: number
  suggestedCategory: GrievanceCategory
  suggestedDepartment: string
  summary: string
  severity: Priority
  duplicateOf?: string
  /** Clear statement that vision output is not proof of authenticity. */
  limitations: string
}

export interface Grievance {
  id: string
  reference: string
  citizenId: string
  citizenName: string
  category: GrievanceCategory
  title: string
  description: string
  location: GeoLocation
  photoUrl?: string
  photoLabel?: string
  aiAnalysis: AiVisionAnalysis
  status: GrievanceStatus
  priority: Priority
  department: string
  assignedTo: string
  officerNote?: string
  createdAt: string
  updatedAt: string
  timeline: GrievanceTimelineEntry[]
}

export interface GrievanceDraft {
  /** One-time idempotency key so a retried submit cannot create a duplicate. */
  clientRequestId?: string
  category: GrievanceCategory
  title: string
  description: string
  location: GeoLocation
  photoUrl?: string
  photoLabel?: string
  analysis?: AiVisionAnalysis
  priority: Priority
}

export interface GrievanceStatusUpdate {
  status: GrievanceStatus
  note?: string
  assignedTo?: string
  priority?: Priority
  officerNote?: string
}

/* ------------------------------------------------------------------ */
/* Assistant                                                           */
/* ------------------------------------------------------------------ */

export type AssistantCardType =
  | 'scheme'
  | 'checklist'
  | 'grievance'
  | 'service'
  | 'reminder'
  | 'info'

export interface AssistantAction {
  label: string
  to: string
  variant?: 'primary' | 'secondary'
}

export interface AssistantCard {
  id: string
  type: AssistantCardType
  title: string
  subtitle?: string
  body?: string
  meta?: string
  status?: EligibilityStatus | GrievanceStatus
  items?: string[]
  actions: AssistantAction[]
}

export interface AssistantRequest {
  message: string
  language: Language
  profile: CitizenProfile | null
  documentTypes: DocumentType[]
  /** Current grievances, so the assistant can answer "track my complaint". */
  grievances?: Grievance[]
  attachmentName?: string
}

export interface AssistantResponse {
  id: string
  reply: string
  language: Language
  intent: string
  cards: AssistantCard[]
  suggestions: string[]
  /** Honest marker: local engine, API rules, or a real model. */
  source: 'mock-intent-engine' | 'grounded-rules' | 'live-ai' | 'rule-based'
}

export interface NextBestAction {
  title: string
  description: string
  /** In-app route only; the server builds it, never the model. */
  to: string
  schemeId?: string
}

export interface ChatMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  createdAt: string
  cards?: AssistantCard[]
  suggestions?: string[]
  isVoice?: boolean
  attachmentName?: string
}

/* ------------------------------------------------------------------ */
/* Notifications, actions, services                                    */
/* ------------------------------------------------------------------ */

export type NotificationCategory =
  | 'scheme'
  | 'document'
  | 'service'
  | 'grievance'
  | 'system'

export interface AppNotification {
  id: string
  title: string
  body: string
  category: NotificationCategory
  read: boolean
  createdAt: string
  to?: string
}

export type ActionCategory =
  | 'benefit'
  | 'scheme'
  | 'document'
  | 'grievance'
  | 'service'
  | 'reminder'

export type ActionStatus = 'pending' | 'in-progress' | 'done'

export interface ActionItem {
  id: string
  title: string
  description: string
  category: ActionCategory
  priority: Priority
  status: ActionStatus
  dueDate?: string
  to: string
  createdAt: string
  completedAt?: string
}

export interface RationShop {
  name: string
  address: string
  timings: string
  contact: string
}

export interface RationInfo {
  cardNumberMasked: string
  cardType: string
  shop: RationShop
  monthlyEntitlement: { item: string; quantity: string }[]
  distributionStatus: 'collected' | 'ready' | 'pending'
  distributionMonth: string
  lastCollectedOn: string
  reminderDate: string
  membersLinked: number
}

export interface LpgRefill {
  id: string
  bookedOn: string
  deliveredOn?: string
  status: 'delivered' | 'cancelled'
  amount: number
  provider: string
}

export interface LpgConnection {
  connectionMasked: string
  provider: string
  consumerNumberMasked: string
  lastRefill: LpgRefill | null
  estimatedNextRefill: string
  cylindersPerYear: number
  subsidyStatus: 'linked' | 'not-linked'
}

export type ServiceRequestType = 'lpg-booking' | 'ration-issue'
export type ServiceRequestStatus =
  | 'requested'
  | 'confirmed'
  | 'out-for-delivery'
  | 'completed'
  | 'open'
  | 'acknowledged'

export interface ServiceRequest {
  id: string
  type: ServiceRequestType
  title: string
  status: ServiceRequestStatus
  createdAt: string
  details: string
  amount?: number
  reference: string
}

/* ------------------------------------------------------------------ */
/* Officer analytics                                                   */
/* ------------------------------------------------------------------ */

export interface OfficerStats {
  total: number
  open: number
  resolved: number
  highPriority: number
  byCategory: { category: GrievanceCategory; count: number }[]
  byStatus: { status: GrievanceStatus; count: number }[]
  resolutionTrend: { day: string; submitted: number; resolved: number }[]
  avgResolutionDays: number
}

export interface ApiErrorShape {
  code: string
  message: string
}
