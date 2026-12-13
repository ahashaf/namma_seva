// Scheme catalogue seeded into MongoDB. Generated from src/mocks/schemes.ts.
// Rules, amounts and links are examples; confirm them on the official page.
export const SCHEMES = [
  {
    "id": "pm-ujjwala",
    "name": "PM Ujjwala Yojana 2.0",
    "nameTa": "பிஎம் உஜ்வலா திட்டம் 2.0",
    "category": "central",
    "domain": "Energy",
    "summary": "A deposit-free LPG connection for women from low-income households, with the first refill and stove support.",
    "benefit": "Free LPG connection, first refill and a stove.",
    "benefitAmount": "Up to ₹1,600 support",
    "tags": [
      "LPG",
      "Women",
      "Household"
    ],
    "rules": [
      {
        "id": "ujwala-gender",
        "field": "gender",
        "operator": "eq",
        "value": "female",
        "label": "Applicant is a woman aged 18 or above"
      },
      {
        "id": "ujwala-age",
        "field": "age",
        "operator": "gte",
        "value": 18,
        "label": "Age 18 years or above"
      },
      {
        "id": "ujwala-income",
        "field": "income",
        "operator": "lte",
        "value": 200000,
        "label": "Household income below ₹2,00,000"
      },
      {
        "id": "ujwala-lpg",
        "field": "circumstance",
        "operator": "has",
        "value": "no-lpg-connection",
        "label": "No existing LPG connection in the household"
      }
    ],
    "requiredDocuments": [
      "aadhaar",
      "ration-card",
      "bank-passbook"
    ],
    "officialSource": {
      "label": "pmuy.gov.in",
      "url": "https://www.pmuy.gov.in/"
    },
    "applicationSteps": [
      "Open the official Ujjwala portal or visit your nearest LPG distributor.",
      "Keep your Aadhaar, ration card and bank details ready.",
      "Submit the KYC form at the distributor counter.",
      "Track the connection status with the distributor reference."
    ],
    "processingTime": "Roughly 2–3 weeks after KYC verification"
  },
  {
    "id": "pm-kisan",
    "name": "PM-KISAN Samman Nidhi",
    "nameTa": "பிஎம்-கிசான் சம்மான் நிதி",
    "category": "central",
    "domain": "Agriculture",
    "summary": "Income support paid in instalments to small and marginal farmer families who own cultivable land.",
    "benefit": "Direct income support transferred to the bank account of eligible farmer families.",
    "benefitAmount": "₹6,000 per year (3 instalments)",
    "tags": [
      "Farmers",
      "Income support"
    ],
    "rules": [
      {
        "id": "kisan-occ",
        "field": "occupation",
        "operator": "in",
        "value": [
          "farmer"
        ],
        "label": "Occupation is farming"
      },
      {
        "id": "kisan-land",
        "field": "circumstance",
        "operator": "has",
        "value": "farm-land",
        "label": "Household owns cultivable land"
      },
      {
        "id": "kisan-age",
        "field": "age",
        "operator": "gte",
        "value": 18,
        "label": "Age 18 years or above"
      }
    ],
    "requiredDocuments": [
      "aadhaar",
      "land-records",
      "bank-passbook"
    ],
    "officialSource": {
      "label": "pmkisan.gov.in",
      "url": "https://pmkisan.gov.in/"
    },
    "applicationSteps": [
      "Visit the PM-KISAN farmer corner or your village revenue office.",
      "Complete e-KYC with Aadhaar and land record details.",
      "Submit bank account details for direct transfer."
    ],
    "processingTime": "4–6 weeks for verification"
  },
  {
    "id": "nsap-old-age",
    "name": "National Old Age Pension (NSAP)",
    "nameTa": "தேசிய முதியோர் ஓய்வூதியம்",
    "category": "central",
    "domain": "Pension",
    "summary": "A monthly pension for citizens aged 60 and above who belong to a below-poverty-line household.",
    "benefit": "Monthly pension credited to the beneficiary bank account.",
    "benefitAmount": "₹200–₹500 per month",
    "tags": [
      "Pension",
      "Senior citizens"
    ],
    "rules": [
      {
        "id": "nsap-age",
        "field": "age",
        "operator": "gte",
        "value": 60,
        "label": "Age 60 years or above"
      },
      {
        "id": "nsap-income",
        "field": "income",
        "operator": "lte",
        "value": 100000,
        "label": "Household income below ₹1,00,000"
      }
    ],
    "requiredDocuments": [
      "aadhaar",
      "income-certificate",
      "bank-passbook"
    ],
    "officialSource": {
      "label": "nsap.nic.in",
      "url": "https://nsap.nic.in/"
    },
    "applicationSteps": [
      "Apply through the local panchayat or social welfare office.",
      "Attach age proof, income certificate and bank details.",
      "Collect the acknowledgement and track the sanction."
    ],
    "processingTime": "30–45 days"
  },
  {
    "id": "tn-old-age-pension",
    "name": "Tamil Nadu Old Age Pension",
    "nameTa": "தமிழ்நாடு முதியோர் ஓய்வூதியம்",
    "category": "state",
    "state": "Tamil Nadu",
    "domain": "Pension",
    "summary": "A state pension top-up for senior citizens residing in Tamil Nadu, distributed through the e-Sevai network.",
    "benefit": "State pension for eligible senior citizens, paid monthly.",
    "benefitAmount": "₹1,200 per month",
    "tags": [
      "Pension",
      "Tamil Nadu"
    ],
    "rules": [
      {
        "id": "tn-state",
        "field": "state",
        "operator": "in",
        "value": [
          "Tamil Nadu"
        ],
        "label": "Resident of Tamil Nadu"
      },
      {
        "id": "tn-age",
        "field": "age",
        "operator": "gte",
        "value": 60,
        "label": "Age 60 years or above"
      },
      {
        "id": "tn-income",
        "field": "income",
        "operator": "lte",
        "value": 150000,
        "label": "Household income below ₹1,50,000"
      }
    ],
    "requiredDocuments": [
      "aadhaar",
      "residence-certificate",
      "income-certificate"
    ],
    "officialSource": {
      "label": "tnesevai.tn.gov.in",
      "url": "https://tnesevai.tn.gov.in/"
    },
    "applicationSteps": [
      "Visit a nearby e-Sevai centre with the required documents.",
      "Fill the pension application form.",
      "Complete the field verification by the local revenue officer."
    ],
    "processingTime": "30–60 days"
  },
  {
    "id": "pm-jay",
    "name": "Ayushman Bharat PM-JAY",
    "nameTa": "ஆயுஷ்மான் பாரத்",
    "category": "central",
    "domain": "Health",
    "summary": "Health cover for low-income households for secondary and tertiary hospital care at empanelled hospitals.",
    "benefit": "Cashless hospital treatment at empanelled hospitals.",
    "benefitAmount": "₹5,00,000 cover per family per year",
    "tags": [
      "Health",
      "Family cover"
    ],
    "rules": [
      {
        "id": "jay-income",
        "field": "income",
        "operator": "lte",
        "value": 200000,
        "label": "Household income below ₹2,00,000"
      },
      {
        "id": "jay-size",
        "field": "householdSize",
        "operator": "gte",
        "value": 3,
        "label": "Household has 3 or more members"
      }
    ],
    "requiredDocuments": [
      "aadhaar",
      "ration-card"
    ],
    "officialSource": {
      "label": "pmjay.gov.in",
      "url": "https://pmjay.gov.in/"
    },
    "applicationSteps": [
      "Check your family on the official PM-JAY beneficiary list.",
      "Visit a Common Service Centre for e-card generation.",
      "Carry the e-card to an empanelled hospital."
    ],
    "processingTime": "Same day e-card at a CSC"
  },
  {
    "id": "tn-cmchis",
    "name": "CM Comprehensive Health Insurance (Tamil Nadu)",
    "nameTa": "முதலமைச்சரின் விரிவான மருத்துவக் காப்பீட்டுத் திட்டம்",
    "category": "state",
    "state": "Tamil Nadu",
    "domain": "Health",
    "summary": "State health insurance for families in Tamil Nadu with a valid ration card and household income below the income threshold.",
    "benefit": "Cashless treatment at government and empanelled private hospitals.",
    "benefitAmount": "₹5,00,000 cover per family per year",
    "tags": [
      "Health",
      "Tamil Nadu",
      "Ration card"
    ],
    "rules": [
      {
        "id": "cmchis-state",
        "field": "state",
        "operator": "in",
        "value": [
          "Tamil Nadu"
        ],
        "label": "Resident of Tamil Nadu"
      },
      {
        "id": "cmchis-income",
        "field": "income",
        "operator": "lte",
        "value": 250000,
        "label": "Household income below ₹2,50,000"
      }
    ],
    "requiredDocuments": [
      "aadhaar",
      "ration-card",
      "income-certificate"
    ],
    "officialSource": {
      "label": "cmchistn.com",
      "url": "https://cmchistn.com/"
    },
    "applicationSteps": [
      "Verify the ration card in the official CMCHIS portal.",
      "Generate the insurance card at a camp or e-Sevai centre.",
      "Keep the card ready for hospital admission."
    ],
    "processingTime": "1–2 weeks"
  },
  {
    "id": "post-matric-scholarship",
    "name": "Post-Matric Scholarship (SC/ST)",
    "nameTa": "மெட்ரிகுலேசன் கல்வி உதவித்தொகை",
    "category": "central",
    "domain": "Education",
    "summary": "Financial assistance for students from SC/ST communities pursuing post-matriculation courses.",
    "benefit": "Tuition support and maintenance allowance for eligible students.",
    "benefitAmount": "Course fee + monthly allowance",
    "tags": [
      "Students",
      "Education",
      "SC/ST"
    ],
    "rules": [
      {
        "id": "sch-age-min",
        "field": "age",
        "operator": "gte",
        "value": 15,
        "label": "Age 15 years or above"
      },
      {
        "id": "sch-age-max",
        "field": "age",
        "operator": "lte",
        "value": 30,
        "label": "Age 30 years or below"
      },
      {
        "id": "sch-income",
        "field": "income",
        "operator": "lte",
        "value": 250000,
        "label": "Household income below ₹2,50,000"
      }
    ],
    "requiredDocuments": [
      "aadhaar",
      "community-certificate",
      "income-certificate"
    ],
    "officialSource": {
      "label": "scholarships.gov.in",
      "url": "https://scholarships.gov.in/"
    },
    "applicationSteps": [
      "Register on the National Scholarship Portal.",
      "Complete the institute verification step.",
      "Upload community and income certificates."
    ],
    "processingTime": "One academic term"
  },
  {
    "id": "pmay-gramin",
    "name": "PM Awas Yojana (Gramin)",
    "nameTa": "பிரதான் மந்திரி வீட்டுவசதித் திட்டம்",
    "category": "central",
    "domain": "Housing",
    "summary": "Assistance to build a pucca house for households that do not own a permanent home in a rural area.",
    "benefit": "Assistance for house construction in instalments.",
    "benefitAmount": "Up to ₹1.2 lakh in instalments",
    "tags": [
      "Housing",
      "Rural"
    ],
    "rules": [
      {
        "id": "pmay-income",
        "field": "income",
        "operator": "lte",
        "value": 300000,
        "label": "Household income below ₹3,00,000"
      },
      {
        "id": "pmay-house",
        "field": "circumstance",
        "operator": "has",
        "value": "no-pucca-house",
        "label": "Household does not own a pucca house"
      }
    ],
    "requiredDocuments": [
      "aadhaar",
      "income-certificate",
      "residence-certificate",
      "bank-passbook"
    ],
    "officialSource": {
      "label": "pmayg.gov.in",
      "url": "https://pmayg.gov.in/"
    },
    "applicationSteps": [
      "Check the SECC beneficiary list at your gram panchayat.",
      "Submit the application with the panchayat secretary.",
      "Open the linked bank account for instalments."
    ],
    "processingTime": "2–3 months for sanction"
  },
  {
    "id": "tn-community-scholarship",
    "name": "Adi Dravidar Educational Assistance",
    "nameTa": "ஆதிதிராவிடர் கல்வி உதவி",
    "category": "state",
    "state": "Tamil Nadu",
    "domain": "Education",
    "summary": "State educational assistance for students from Adi Dravidar and tribal communities with a valid community certificate.",
    "benefit": "Annual education grant and hostel fee support.",
    "benefitAmount": "₹8,000 per year",
    "tags": [
      "Students",
      "Tamil Nadu",
      "Community certificate"
    ],
    "rules": [
      {
        "id": "tn-edu-state",
        "field": "state",
        "operator": "in",
        "value": [
          "Tamil Nadu"
        ],
        "label": "Resident of Tamil Nadu"
      },
      {
        "id": "tn-edu-doc",
        "field": "document",
        "operator": "has",
        "value": [
          "community-certificate"
        ],
        "label": "Valid community certificate"
      }
    ],
    "requiredDocuments": [
      "aadhaar",
      "community-certificate",
      "income-certificate"
    ],
    "officialSource": {
      "label": "tn.gov.in",
      "url": "https://www.tn.gov.in/"
    },
    "applicationSteps": [
      "Apply through the Adi Dravidar Welfare Department portal or e-Sevai.",
      "Attach the community certificate.",
      "Submit the institute bonafide certificate."
    ],
    "processingTime": "3–4 weeks"
  }
]
