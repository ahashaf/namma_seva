import type {
  ApplicationDocumentState,
  ApplicationReadiness,
  DocumentRecord,
  DocumentType,
  Scheme,
  SchemeApplication,
  SchemeDocumentRequirement,
} from '../types'

/**
 * Scheme-wise document requirements and the readiness rules.
 *
 * This mirrors `backend/src/services/documentRequirements.js`. Live mode reads
 * the checklist from the API; local demo mode uses these functions so the page
 * behaves the same with no server.
 */

export interface DocumentCatalogueEntry {
  label: string
  labelTa: string
  description: string
  descriptionTa: string
  instructions: string
  instructionsTa: string
}

export const DOCUMENT_CATALOGUE: Record<DocumentType, DocumentCatalogueEntry> = {
  aadhaar: {
    label: 'Aadhaar Card',
    labelTa: 'ஆதார் அட்டை',
    description: 'Identity and address proof for most scheme applications.',
    descriptionTa: 'பெரும்பாலான திட்ட விண்ணப்பங்களுக்கான அடையாளம் மற்றும் முகவரி சான்று.',
    instructions: 'Upload a clear copy of the front and back.',
    instructionsTa: 'முன் மற்றும் பின் பக்கத்தின் தெளிவான நகலைப் பதிவேற்றவும்.',
  },
  'ration-card': {
    label: 'Ration Card',
    labelTa: 'குடும்ப அட்டை',
    description: 'Household entitlement and address proof.',
    descriptionTa: 'குடும்ப உரிமை மற்றும் முகவரி சான்று.',
    instructions: 'Upload the page with the family member list.',
    instructionsTa: 'குடும்ப உறுப்பினர் பட்டியல் உள்ள பக்கத்தைப் பதிவேற்றவும்.',
  },
  'income-certificate': {
    label: 'Income Certificate',
    labelTa: 'வருமானச் சான்றிதழ்',
    description: 'Shows the annual household income.',
    descriptionTa: 'ஆண்டு குடும்ப வருமானத்தைக் காட்டுகிறது.',
    instructions: 'Upload a certificate issued in the last 12 months.',
    instructionsTa: 'கடந்த 12 மாதங்களில் வழங்கப்பட்ட சான்றிதழைப் பதிவேற்றவும்.',
  },
  'community-certificate': {
    label: 'Community Certificate',
    labelTa: 'சாதிச் சான்றிதழ்',
    description: 'Needed for reserved-category scholarships.',
    descriptionTa: 'இட ஒதுக்கீட்டு உதவித்தொகைகளுக்குத் தேவை.',
    instructions: 'Upload the certificate issued by the revenue authority.',
    instructionsTa: 'வருவாய் அதிகாரியால் வழங்கப்பட்ட சான்றிதழைப் பதிவேற்றவும்.',
  },
  'residence-certificate': {
    label: 'Residence Certificate',
    labelTa: 'வசிப்பிடச் சான்றிதழ்',
    description: 'Proof that you live in the state named by the scheme.',
    descriptionTa: 'திட்டம் குறிப்பிடும் மாநிலத்தில் வசிப்பதற்கான சான்று.',
    instructions: 'Upload a certificate that shows your current address.',
    instructionsTa: 'தற்போதைய முகவரியைக் காட்டும் சான்றிதழைப் பதிவேற்றவும்.',
  },
  'driving-licence': {
    label: 'Driving Licence',
    labelTa: 'ஓட்டுநர் உரிமம்',
    description: 'Photo identity and address proof.',
    descriptionTa: 'புகைப்பட அடையாளம் மற்றும் முகவரி சான்று.',
    instructions: 'Upload the page with your photo and licence number.',
    instructionsTa: 'புகைப்படம் மற்றும் உரிம எண் உள்ள பக்கத்தைப் பதிவேற்றவும்.',
  },
  'voter-id': {
    label: 'Voter ID',
    labelTa: 'வாக்காளர் அட்டை',
    description: 'Photo identity proof accepted at service centres.',
    descriptionTa: 'சேவை மையங்களில் ஏற்கப்படும் புகைப்பட அடையாளச் சான்று.',
    instructions: 'Upload the front page of the voter card.',
    instructionsTa: 'வாக்காளர் அட்டையின் முன் பக்கத்தைப் பதிவேற்றவும்.',
  },
  'bank-passbook': {
    label: 'Bank Passbook',
    labelTa: 'வங்கி பாஸ்புக்',
    description: 'Needed for direct benefit transfer.',
    descriptionTa: 'நேரடி பயன் பணப்பரிமாற்றத்திற்குத் தேவை.',
    instructions: 'Upload the page with the account number and IFSC code.',
    instructionsTa: 'கணக்கு எண் மற்றும் IFSC குறியீடு உள்ள பக்கத்தைப் பதிவேற்றவும்.',
  },
  'land-records': {
    label: 'Land Records',
    labelTa: 'நிலப் பத்திரங்கள்',
    description: 'Proof of cultivable land ownership.',
    descriptionTa: 'நில உரிமைச் சான்று.',
    instructions: 'Upload the chitta or adangal copy with the survey number.',
    instructionsTa: 'புல எண் உள்ள சிட்டா அல்லது அடங்கல் நகலைப் பதிவேற்றவும்.',
  },
  photo: {
    label: 'Passport-size Photograph',
    labelTa: 'பாஸ்போர்ட் அளவு புகைப்படம்',
    description: 'A recent photograph of the applicant.',
    descriptionTa: 'விண்ணப்பதாரரின் சமீபத்திய புகைப்படம்.',
    instructions: 'Upload a recent colour photo on a plain background.',
    instructionsTa: 'வெற்று பின்னணியில் எடுத்த சமீபத்திய வண்ணப் புகைப்படத்தைப் பதிவேற்றவும்.',
  },
  'age-proof': {
    label: 'Age Proof',
    labelTa: 'வயது சான்று',
    description: 'Shows your date of birth.',
    descriptionTa: 'உங்கள் பிறந்த தேதியைக் காட்டுகிறது.',
    instructions: 'Upload a birth certificate, school record or Aadhaar with the date of birth.',
    instructionsTa: 'பிறப்புச் சான்றிதழ், பள்ளிப் பதிவேடு அல்லது பிறந்த தேதி உள்ள ஆதாரைப் பதிவேற்றவும்.',
  },
}

/** Extra mandatory documents beyond the scheme's own `requiredDocuments`. */
export const EXTRA_REQUIRED_DOCUMENTS: Record<string, DocumentType[]> = {
  'pm-ujjwala': ['photo'],
  'nsap-old-age': ['age-proof', 'photo'],
  'tn-old-age-pension': ['age-proof', 'photo'],
  'post-matric-scholarship': ['photo'],
  'tn-community-scholarship': ['photo'],
}

/** Documents a scheme accepts but does not require. */
export const OPTIONAL_DOCUMENTS: Record<string, DocumentType[]> = {
  'pm-kisan': ['voter-id'],
  'pm-jay': ['income-certificate'],
  'tn-cmchis': ['residence-certificate'],
  'pmay-gramin': ['land-records'],
  'post-matric-scholarship': ['residence-certificate'],
}

export function requirementsFor(scheme: Scheme): Array<{
  type: DocumentType
  mandatory: boolean
}> {
  const rows: Array<{ type: DocumentType; mandatory: boolean }> = []
  const seen = new Set<DocumentType>()
  for (const type of [...scheme.requiredDocuments, ...(EXTRA_REQUIRED_DOCUMENTS[scheme.id] ?? [])]) {
    if (seen.has(type) || !DOCUMENT_CATALOGUE[type]) continue
    seen.add(type)
    rows.push({ type, mandatory: true })
  }
  for (const type of OPTIONAL_DOCUMENTS[scheme.id] ?? []) {
    if (seen.has(type) || !DOCUMENT_CATALOGUE[type]) continue
    seen.add(type)
    rows.push({ type, mandatory: false })
  }
  return rows
}

const STATE_BY_REVIEW: Record<string, ApplicationDocumentState> = {
  pending_review: 'under_review',
  verified: 'verified',
  rejected: 'rejected',
}

export interface LocalChecklist {
  requirements: SchemeDocumentRequirement[]
  readiness: ApplicationReadiness
  canSubmit: boolean
  pending: DocumentType[]
  rejected: DocumentType[]
}

/** Builds the checklist from wallet records (local mode and API fallback). */
export function localChecklist(scheme: Scheme, documents: DocumentRecord[]): LocalChecklist {
  const sorted = [...documents].sort(
    (a, b) => new Date(b.uploadedAt ?? 0).getTime() - new Date(a.uploadedAt ?? 0).getTime(),
  )
  const latest = new Map<DocumentType, DocumentRecord>()
  for (const doc of sorted) if (!latest.has(doc.type)) latest.set(doc.type, doc)

  const requirements: SchemeDocumentRequirement[] = requirementsFor(scheme).map((row) => {
    const meta = DOCUMENT_CATALOGUE[row.type]
    const record = latest.get(row.type)
    let state: ApplicationDocumentState = 'missing'
    if (record) {
      if (record.reviewStatus) state = STATE_BY_REVIEW[record.reviewStatus] ?? 'under_review'
      else state = record.status === 'verified' ? 'verified' : 'under_review'
    }
    return {
      type: row.type,
      label: meta.label,
      labelTa: meta.labelTa,
      description: meta.description,
      descriptionTa: meta.descriptionTa,
      instructions: meta.instructions,
      instructionsTa: meta.instructionsTa,
      mandatory: row.mandatory,
      state,
      document: record
        ? {
            id: record.id ?? '',
            fileName: record.fileName ?? '',
            uploadedAt: record.uploadedAt ?? '',
            status:
              record.reviewStatus ??
              (record.status === 'verified' ? 'verified' : ('pending_review' as const)),
            note: record.note,
          }
        : null,
    }
  })

  const mandatory = requirements.filter((item) => item.mandatory)
  const pending = mandatory
    .filter((item) => item.state === 'missing' || item.state === 'rejected')
    .map((item) => item.type)
  const rejected = mandatory.filter((item) => item.state === 'rejected').map((item) => item.type)
  const uploaded = mandatory.filter((item) => item.state === 'under_review' || item.state === 'verified')
  const verified = mandatory.filter((item) => item.state === 'verified')

  let readiness: ApplicationReadiness = 'pending'
  if (mandatory.length && verified.length === mandatory.length) readiness = 'verified'
  else if (mandatory.length && uploaded.length === mandatory.length) readiness = 'completed'

  return { requirements, readiness, canSubmit: pending.length === 0, pending, rejected }
}

/** Local application view for a scheme (used when the API is not in live mode). */
export function localApplication(scheme: Scheme, documents: DocumentRecord[]): SchemeApplication {
  const checklist = localChecklist(scheme, documents)
  return {
    id: `local-${scheme.id}`,
    schemeId: scheme.id,
    schemeName: scheme.name,
    schemeNameTa: scheme.nameTa,
    status: 'draft',
    readiness: checklist.readiness,
    canSubmit: checklist.canSubmit,
    pending: checklist.pending,
    rejected: checklist.rejected,
    requirements: checklist.requirements,
  }
}
