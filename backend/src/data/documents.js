/**
 * Document catalogue for scheme applications.
 *
 * One entry per document type the platform accepts. Both languages are kept
 * together so an API response can be rendered without a second request. Files
 * are still validated by type (PDF, JPG, PNG) in `services/storage.js`.
 */
export const DOCUMENT_CATALOGUE = {
  aadhaar: {
    label: 'Aadhaar Card',
    labelTa: 'ஆதார் அட்டை',
    description: 'Identity and address proof for most scheme applications.',
    descriptionTa: 'பெரும்பாலான திட்ட விண்ணப்பங்களுக்கான அடையாளம் மற்றும் முகவரி சான்று.',
    instructions: 'Upload a clear copy of the front and back. Mask the first eight digits if you wish.',
    instructionsTa: 'முன் மற்றும் பின் பக்கத்தின் தெளிவான நகலைப் பதிவேற்றவும். விரும்பினால் முதல் எட்டு இலக்கங்களை மறைக்கலாம்.',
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
    description: 'Issued by the taluk office. Shows the annual household income.',
    descriptionTa: 'வட்டாட்சியர் அலுவலகத்தால் வழங்கப்படுகிறது. ஆண்டு குடும்ப வருமானத்தைக் காட்டுகிறது.',
    instructions: 'Upload the certificate issued in the last 12 months.',
    instructionsTa: 'கடந்த 12 மாதங்களில் வழங்கப்பட்ட சான்றிதழைப் பதிவேற்றவும்.',
  },
  'community-certificate': {
    label: 'Community Certificate',
    labelTa: 'சாதிச் சான்றிதழ்',
    description: 'Needed for reserved-category scholarships and assistance.',
    descriptionTa: 'இட ஒதுக்கீட்டு உதவித்தொகை மற்றும் உதவிகளுக்குத் தேவை.',
    instructions: 'Upload the certificate issued by the revenue authority.',
    instructionsTa: 'வருவாய் அதிகாரியால் வழங்கப்பட்ட சான்றிதழைப் பதிவேற்றவும்.',
  },
  'residence-certificate': {
    label: 'Residence Certificate',
    labelTa: 'வசிப்பிடச் சான்றிதழ்',
    description: 'Proof that you live in the state named by the scheme.',
    descriptionTa: 'திட்டம் குறிப்பிடும் மாநிலத்தில் நீங்கள் வசிப்பதற்கான சான்று.',
    instructions: 'Upload a certificate that shows your current address.',
    instructionsTa: 'உங்கள் தற்போதைய முகவரியைக் காட்டும் சான்றிதழைப் பதிவேற்றவும்.',
  },
  'driving-licence': {
    label: 'Driving Licence',
    labelTa: 'ஓட்டுநர் உரிமம்',
    description: 'Photo identity and address proof.',
    descriptionTa: 'புகைப்பட அடையாளம் மற்றும் முகவரி சான்று.',
    instructions: 'Upload the page with your photo and licence number.',
    instructionsTa: 'உங்கள் புகைப்படம் மற்றும் உரிம எண் உள்ள பக்கத்தைப் பதிவேற்றவும்.',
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
    description: 'Needed for direct benefit transfer to your account.',
    descriptionTa: 'உங்கள் கணக்கிற்கு நேரடி பயன் பணப்பரிமாற்றத்திற்குத் தேவை.',
    instructions: 'Upload the page with the account number and IFSC code.',
    instructionsTa: 'கணக்கு எண் மற்றும் IFSC குறியீடு உள்ள பக்கத்தைப் பதிவேற்றவும்.',
  },
  'land-records': {
    label: 'Land Records',
    labelTa: 'நிலப் பத்திரங்கள்',
    description: 'Proof of cultivable land ownership for farmer schemes.',
    descriptionTa: 'விவசாயி திட்டங்களுக்கான நில உரிமைச் சான்று.',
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
    description: 'Shows your date of birth for age-based schemes.',
    descriptionTa: 'வயது அடிப்படையிலான திட்டங்களுக்கு உங்கள் பிறந்த தேதியைக் காட்டுகிறது.',
    instructions: 'Upload a birth certificate, school record or Aadhaar with the date of birth.',
    instructionsTa: 'பிறப்புச் சான்றிதழ், பள்ளிப் பதிவேடு அல்லது பிறந்த தேதி உள்ள ஆதாரைப் பதிவேற்றவும்.',
  },
}

export const DOCUMENT_TYPE_IDS = Object.keys(DOCUMENT_CATALOGUE)

/**
 * Documents a scheme needs in addition to `requiredDocuments`, and documents
 * it accepts but does not require. `requiredDocuments` stays the source of
 * truth for the eligibility engine; this map only extends the upload checklist.
 */
export const EXTRA_REQUIRED_DOCUMENTS = {
  'pm-ujjwala': ['photo'],
  'nsap-old-age': ['age-proof', 'photo'],
  'tn-old-age-pension': ['age-proof', 'photo'],
  'post-matric-scholarship': ['photo'],
  'tn-community-scholarship': ['photo'],
}

export const OPTIONAL_DOCUMENTS = {
  'pm-kisan': ['voter-id'],
  'pm-jay': ['income-certificate'],
  'tn-cmchis': ['residence-certificate'],
  'pmay-grammin': [],
  'pmay-gramin': ['land-records'],
  'post-matric-scholarship': ['residence-certificate'],
}
