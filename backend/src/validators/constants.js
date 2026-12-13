// Allowed values. These mirror the unions in the frontend's src/types/index.ts.
export const STATES = [
  'Tamil Nadu',
  'Karnataka',
  'Kerala',
  'Andhra Pradesh',
  'Telangana',
  'Maharashtra',
  'Delhi',
]
export const GENDERS = ['female', 'male', 'other']
export const LANGUAGES = ['en', 'ta', 'tanglish']
export const INCOME_RANGES = ['below-1l', '1l-2l', '2l-3l', '3l-5l', 'above-5l']
export const OCCUPATIONS = [
  'farmer',
  'daily-wage',
  'self-employed',
  'salaried',
  'homemaker',
  'student',
  'unemployed',
  'retired',
]
export const CIRCUMSTANCES = [
  'bpl-card',
  'no-lpg-connection',
  'no-pucca-house',
  'disability',
  'senior-citizen',
  'pregnant',
  'student-household',
  'farm-land',
]
export const DOCUMENT_TYPES = [
  'aadhaar',
  'ration-card',
  'income-certificate',
  'community-certificate',
  'residence-certificate',
  'driving-licence',
  'voter-id',
  'bank-passbook',
  'land-records',
  'photo',
  'age-proof',
]
export const GRIEVANCE_CATEGORIES = ['garbage', 'road', 'streetlight', 'water']
export const GRIEVANCE_STATUSES = ['submitted', 'under-review', 'assigned', 'in-progress', 'resolved']
export const PRIORITIES = ['low', 'medium', 'high']
export const SERVICE_REQUEST_TYPES = ['lpg-booking', 'ration-issue']
export const SERVICE_REQUEST_STATUSES = [
  'requested',
  'confirmed',
  'out-for-delivery',
  'completed',
  'open',
  'acknowledged',
]

export const STATUS_LABELS = {
  submitted: 'Submitted',
  'under-review': 'Under Review',
  assigned: 'Assigned',
  'in-progress': 'In Progress',
  resolved: 'Resolved',
}
export const DEPARTMENT_BY_CATEGORY = {
  garbage: 'Sanitation',
  road: 'Roads',
  streetlight: 'Electrical',
  water: 'Water Supply',
}
export const TITLE_BY_CATEGORY = {
  garbage: 'Garbage accumulation reported',
  road: 'Road damage and pothole reported',
  streetlight: 'Streetlight failure reported',
  water: 'Water leakage reported',
}
