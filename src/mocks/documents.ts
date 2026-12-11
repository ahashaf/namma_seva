import type { DocumentMeta, DocumentRecord, DocumentType } from '../types'

/** Fictional document metadata. No real identity numbers are stored. */
export const DOCUMENT_META: DocumentMeta[] = [
  {
    type: 'aadhaar',
    label: 'Aadhaar',
    labelTa: 'ஆதார்',
    shortLabel: 'Aadhaar',
    description: 'Identity proof used for most scheme applications.',
    inHub: true,
  },
  {
    type: 'ration-card',
    label: 'Ration Card',
    labelTa: 'குடும்ப அட்டை',
    shortLabel: 'Ration card',
    description: 'Household entitlement and address proof.',
    inHub: true,
  },
  {
    type: 'income-certificate',
    label: 'Income Certificate',
    labelTa: 'வருமானச் சான்றிதழ்',
    shortLabel: 'Income certificate',
    description: 'Verifies household income for welfare schemes.',
    inHub: true,
  },
  {
    type: 'community-certificate',
    label: 'Community Certificate',
    labelTa: 'சாதிச் சான்றிதழ்',
    shortLabel: 'Community certificate',
    description: 'Required for reserved-category scholarships.',
    inHub: true,
  },
  {
    type: 'residence-certificate',
    label: 'Residence Certificate',
    labelTa: 'வசிப்பிடச் சான்றிதழ்',
    shortLabel: 'Residence certificate',
    description: 'Proof of residence for state schemes.',
    inHub: true,
  },
  {
    type: 'driving-licence',
    label: 'Driving Licence',
    labelTa: 'ஓட்டுநர் உரிமம்',
    shortLabel: 'Driving licence',
    description: 'Photo identity and address proof. Not needed for most schemes.',
    inHub: true,
  },
  {
    type: 'voter-id',
    label: 'Voter ID',
    labelTa: 'வாக்காளர் அட்டை',
    shortLabel: 'Voter ID',
    description: 'Photo identity proof accepted at service centres.',
    inHub: true,
  },
  {
    type: 'bank-passbook',
    label: 'Bank Passbook',
    labelTa: 'வங்கி பாஸ்புக்',
    shortLabel: 'Bank passbook',
    description: 'Needed for direct benefit transfers.',
    inHub: false,
  },
  {
    type: 'land-records',
    label: 'Land Records',
    labelTa: 'நிலப் பத்திரங்கள்',
    shortLabel: 'Land records',
    description: 'Proof of land ownership for farmer schemes.',
    inHub: false,
  },
]

export const DOCUMENT_META_MAP: Record<DocumentType, DocumentMeta> = DOCUMENT_META.reduce(
  (acc, meta) => ({ ...acc, [meta.type]: meta }),
  {} as Record<DocumentType, DocumentMeta>,
)

export const HUB_DOCUMENTS = DOCUMENT_META.filter((doc) => doc.inHub)

/** Demo document wallet for the preconfigured profile. */
export const DEMO_DOCUMENTS: DocumentRecord[] = [
  {
    type: 'aadhaar',
    maskedReference: 'XXXX-XXXX-4821',
    status: 'verified',
    issuedOn: '2016-08-14',
    note: 'Demo record — masked reference only.',
  },
  {
    type: 'ration-card',
    maskedReference: 'XXXX-XXXX-1193',
    status: 'available',
    issuedOn: '2019-02-02',
    note: 'Card type: Priority Household (demo).',
  },
  {
    type: 'income-certificate',
    maskedReference: 'XXXX-XXXX-7742',
    status: 'verified',
    issuedOn: '2025-05-19',
    expiresOn: '2026-05-18',
    note: 'Demo certificate issued by the taluk office.',
  },
  {
    type: 'community-certificate',
    maskedReference: 'Not added',
    status: 'missing',
    note: 'Add this to check reserved-category scholarships.',
  },
  {
    type: 'residence-certificate',
    maskedReference: 'XXXX-XXXX-3325',
    status: 'available',
    issuedOn: '2023-11-08',
    note: 'Demo residence proof for Madurai district.',
  },
  {
    type: 'driving-licence',
    maskedReference: 'XXXX-XXXX-9087',
    status: 'expired',
    issuedOn: '2014-03-21',
    expiresOn: '2024-03-20',
    note: 'Expired in 2024. Renew before using as identity proof.',
  },
  {
    type: 'voter-id',
    maskedReference: 'XXXX-XXXX-6204',
    status: 'available',
    issuedOn: '2018-09-30',
    note: 'Demo voter ID record.',
  },
  {
    type: 'bank-passbook',
    maskedReference: 'XXXX-XXXX-5540',
    status: 'verified',
    note: 'Demo bank account linked for direct benefit transfer.',
  },
  {
    type: 'land-records',
    maskedReference: 'Not added',
    status: 'missing',
    note: 'Needed only for farmer support schemes.',
  },
]

export function demoDocumentTypes(): DocumentType[] {
  return DEMO_DOCUMENTS.filter((doc) => doc.status === 'verified' || doc.status === 'available').map(
    (doc) => doc.type,
  )
}
