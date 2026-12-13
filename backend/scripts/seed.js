// Usage: npm run seed
//
// Creates the records a fresh MongoDB Atlas database needs:
//   - the sample citizen profile and its sign-in account
//   - the sample municipal officer account
//   - a few complaints so the officer queue is not empty
//   - two service requests
//
// The script is idempotent: running it twice does not duplicate anything.
// Passwords come from the environment when set:
//   SEED_CITIZEN_PASSWORD, SEED_OFFICER_PASSWORD
// Set SEED_RESET_PASSWORDS=true to force the sample passwords back to the defaults.
import mongoose from 'mongoose'
import { connectDB, disconnectDB } from '../src/config/db.js'
import { Account } from '../src/models/Account.js'
import { Citizen } from '../src/models/Citizen.js'
import { Counter } from '../src/models/Counter.js'
import { Scheme } from '../src/models/Scheme.js'
import { SCHEMES } from '../src/data/schemes.js'
import { Grievance } from '../src/models/Grievance.js'
import { ServiceRequest } from '../src/models/ServiceRequest.js'
import { hashPassword } from '../src/services/password.js'

const CITIZEN = {
  name: 'Kavitha Raman',
  email: 'citizen@nammaseva.in',
  phone: '9000000001',
  password: process.env.SEED_CITIZEN_PASSWORD ?? 'Citizen@123',
  age: 34,
  gender: 'female',
  state: 'Tamil Nadu',
  district: 'Madurai',
  language: 'ta',
}

const OFFICER = {
  name: 'Arun Prakash',
  email: 'officer@nammaseva.in',
  phone: '9000000002',
  password: process.env.SEED_OFFICER_PASSWORD ?? 'Officer@123',
  designation: 'Municipal Officer · Ward 12',
}

const GRIEVANCES = [
  {
    clientRequestId: 'seed-grievance-0001',
    reference: 'NS-GRV-1001',
    category: 'garbage',
    title: 'Garbage not collected for four days',
    description:
      'Garbage has not been collected from the corner bin near the school gate for four days. It is blocking the footpath and attracting stray dogs.',
    location: {
      address: '12, Kamarajar Street, near Government School',
      ward: 'Ward 12',
      city: 'Madurai',
      district: 'Madurai',
      lat: 9.9252,
      lng: 78.1198,
    },
    priority: 'high',
    status: 'in-progress',
    assignedTo: 'Arun Prakash',
    note: 'Sanitation team scheduled for the morning shift.',
  },
  {
    clientRequestId: 'seed-grievance-0002',
    reference: 'NS-GRV-1002',
    category: 'streetlight',
    title: 'Streetlight not working on the main road',
    description:
      'The streetlight in front of house number 40 has not worked for two weeks, so the road is dark after 6 pm.',
    location: {
      address: '40, Bypass Road',
      ward: 'Ward 12',
      city: 'Madurai',
      district: 'Madurai',
      lat: 9.9195,
      lng: 78.1303,
    },
    priority: 'medium',
    status: 'under-review',
    assignedTo: 'Unassigned',
  },
  {
    clientRequestId: 'seed-grievance-0003',
    reference: 'NS-GRV-1003',
    category: 'road',
    title: 'Deep pothole near the bus stop',
    description:
      'A deep pothole near the bus stop fills with water and two-wheelers swerve into traffic to avoid it.',
    location: {
      address: 'Bus stop, Anna Nagar Main Road',
      ward: 'Ward 12',
      city: 'Madurai',
      district: 'Madurai',
      lat: 9.9312,
      lng: 78.1245,
    },
    priority: 'high',
    status: 'assigned',
    assignedTo: 'Arun Prakash',
  },
  {
    clientRequestId: 'seed-grievance-0004',
    reference: 'NS-GRV-1004',
    category: 'water',
    title: 'Water pipe leaking on the pavement',
    description:
      'A drinking water pipe is leaking on the pavement outside the grocery shop, and water has been running all day.',
    location: {
      address: '8, Periyar Nagar',
      ward: 'Ward 12',
      city: 'Madurai',
      district: 'Madurai',
      lat: 9.9281,
      lng: 78.1136,
    },
    priority: 'medium',
    status: 'resolved',
    assignedTo: 'Arun Prakash',
    note: 'Leak repaired and the pavement was cleaned.',
  },
]

const CONDITIONS = {
  garbage: 'Garbage accumulation near a public space',
  road: 'Road surface damage with a pothole',
  streetlight: 'Non-functioning street light',
  water: 'Water leakage on a public road',
}

const DEPARTMENTS = {
  garbage: 'Sanitation',
  road: 'Roads',
  streetlight: 'Electrical',
  water: 'Water Supply',
}

function timelineFor(item, createdAt) {
  const entries = [
    {
      status: 'submitted',
      at: createdAt,
      note: 'Complaint submitted by citizen with one photo.',
      by: 'Citizen',
    },
  ]
  if (item.status !== 'submitted') {
    entries.push({
      status: item.status,
      at: new Date(createdAt.getTime() + 6 * 60 * 60 * 1000),
      note: item.note ?? `Status changed to ${item.status.replace('-', ' ')}.`,
      by: 'Arun Prakash',
    })
  }
  return entries
}

async function upsertAccount({ name, email, phone, password, role, designation, demo = false }) {
  const existing = await Account.findOne({ email })
  if (existing) {
    if (process.env.SEED_RESET_PASSWORDS === 'true') {
      existing.passwordHash = await hashPassword(password)
    }
    existing.name = name
    existing.phone = phone
    existing.role = role
    existing.active = true
    existing.demo = demo
    if (designation) existing.designation = designation
    existing.tokenVersion = (existing.tokenVersion ?? 0) + 1 // invalidate old sessions
    await existing.save()
  } else {
    await Account.create({
      name,
      email,
      phone,
      passwordHash: await hashPassword(password),
      role,
      designation,
      demo,
    })
  }
  return Account.findOne({ email }).select('+passwordHash')
}

async function upsertCitizenProfile() {
  const existing = await Citizen.findOne({ phone: CITIZEN.phone })
  if (existing) return existing

  return Citizen.create({
    name: CITIZEN.name,
    phone: CITIZEN.phone,
    age: CITIZEN.age,
    dateOfBirth: new Date('1992-04-18'),
    gender: CITIZEN.gender,
    state: CITIZEN.state,
    district: CITIZEN.district,
    address: '12, Kamarajar Street, Anna Nagar',
    pincode: '625020',
    annualIncome: 150000,
    aadhaarLast4: '4821',
    familyDetails: { fatherName: 'Raman', motherName: 'Lakshmi', maritalStatus: 'married', dependents: 2 },
    phoneVerified: false,
    language: CITIZEN.language,
    household: {
      incomeRange: '1l-2l',
      occupation: 'self-employed',
      householdSize: 4,
      circumstances: ['bpl-card', 'no-lpg-connection'],
    },
    documents: ['aadhaar', 'ration-card'],
    consent: { dataUseAccepted: true, analyticsOptIn: false, shareWithOfficer: true, consentDate: new Date() },
    onboardingComplete: true,
    demo: true,
  })
}

/** Loads the curated scheme catalogue. Existing entries are updated in place. */
async function upsertSchemes() {
  let created = 0
  for (const scheme of SCHEMES) {
    const result = await Scheme.updateOne(
      { id: scheme.id },
      { $set: scheme },
      { upsert: true, runValidators: true },
    )
    if (result.upsertedCount) created += 1
  }
  return { created, total: SCHEMES.length }
}

async function upsertGrievances(citizen) {
  let created = 0
  for (const [index, item] of GRIEVANCES.entries()) {
    const exists = await Grievance.exists({ clientRequestId: item.clientRequestId })
    if (exists) continue

    const createdAt = new Date(Date.now() - (GRIEVANCES.length - index) * 36 * 60 * 60 * 1000)
    await Grievance.create({
      reference: item.reference,
      citizenId: String(citizen._id),
      citizenName: citizen.name,
      category: item.category,
      title: item.title,
      description: item.description,
      location: item.location,
      aiAnalysis: {
        detectedCondition: CONDITIONS[item.category],
        confidence: 0.82,
        suggestedCategory: item.category,
        suggestedDepartment: `${DEPARTMENTS[item.category]} — municipal ward team`,
        summary: 'Seeded example complaint. Analysis generated from the citizen description only.',
        severity: item.priority,
        limitations:
          'Vision output identifies visible conditions only and does not verify authenticity.',
      },
      status: item.status,
      priority: item.priority,
      department: DEPARTMENTS[item.category],
      assignedTo: item.assignedTo,
      officerNote: item.note,
      clientRequestId: item.clientRequestId,
      createdAt,
      updatedAt: createdAt,
      timeline: timelineFor(item, createdAt),
    })
    created += 1
  }
  return created
}

async function upsertServiceRequests(citizen) {
  const citizenId = String(citizen._id)
  const samples = [
    {
      clientRequestId: 'seed-service-0001',
      reference: 'LPG-1001',
      type: 'lpg-booking',
      title: 'LPG refill booking requested',
      status: 'confirmed',
      details: 'Booking request created. The distributor will confirm your delivery slot.',
      amount: 905,
    },
    {
      clientRequestId: 'seed-service-0002',
      reference: 'RAT-1001',
      type: 'ration-issue',
      title: 'Ration issue reported',
      status: 'open',
      details: 'The fair price shop did not open on the announced distribution day.',
    },
  ]

  let created = 0
  for (const sample of samples) {
    const exists = await ServiceRequest.exists({ clientRequestId: sample.clientRequestId })
    if (exists) continue
    await ServiceRequest.create({ ...sample, citizenId })
    created += 1
  }
  return created
}

/**
 * Seeded records already own reference numbers (NS-GRV-1001…1004, LPG-1001, RAT-1001).
 * Move each counter past the highest stored number, otherwise the next live request
 * builds a reference that is already taken and fails with a duplicate-key error.
 */
async function syncCounters() {
  const plan = [
    { counter: 'grievance', model: Grievance, prefix: 'NS-GRV-' },
    { counter: 'LPG', model: ServiceRequest, prefix: 'LPG-' },
    { counter: 'RAT', model: ServiceRequest, prefix: 'RAT-' },
  ]

  for (const { counter, model, prefix } of plan) {
    const docs = await model
      .find({ reference: new RegExp(`^${prefix}\\d+$`) })
      .select('reference')
      .lean()
    let highest = 0
    for (const doc of docs) {
      const digits = Number(String(doc.reference).slice(prefix.length))
      if (Number.isFinite(digits)) highest = Math.max(highest, digits - 1000)
    }
    if (highest <= 0) continue
    await Counter.updateOne({ _id: counter }, { $max: { seq: highest } }, { upsert: true })
    console.log(`  counter ${counter.padEnd(9)} now at ${highest}`)
  }
}

async function main() {
  await connectDB()
  await Promise.all([Account, Citizen, Grievance, ServiceRequest, Counter, Scheme].map((model) => model.init()))

  const citizenProfile = await upsertCitizenProfile()

  const citizenAccount = await upsertAccount({
    ...CITIZEN,
    role: 'citizen',
    demo: true,
  })
  citizenAccount.citizenId = String(citizenProfile._id)
  await citizenAccount.save()

  await upsertAccount({
    ...OFFICER,
    role: 'officer',
    demo: true,
  })

  const grievanceSeed = await upsertGrievances(citizenProfile)
  const requestSeed = await upsertServiceRequests(citizenProfile)
  const schemeSeed = await upsertSchemes()
  await syncCounters()

  console.log('\nSeed complete')
  console.log(`  citizen profile  ${citizenProfile._id} (${CITIZEN.phone})`)
  console.log(`  citizen account  ${CITIZEN.email}`)
  console.log(`  officer account  ${OFFICER.email}`)
  console.log(`  complaints       ${grievanceSeed} created, ${GRIEVANCES.length - grievanceSeed} already present`)
  console.log(`  service requests ${requestSeed} created, ${2 - requestSeed} already present`)
  console.log(`  schemes          ${schemeSeed.created} created, ${schemeSeed.total - schemeSeed.created} updated`)
  if (process.env.SEED_RESET_PASSWORDS !== 'true') {
    console.log('\nExisting accounts keep their passwords. Set SEED_RESET_PASSWORDS=true to reset the sample ones.')
  }

  await disconnectDB()
}

main().catch(async (error) => {
  console.error('\nSeed failed:', error.message)
  if (error?.code === 11000) {
    console.error('A record with the same email, phone or reference already exists.')
  }
  await mongoose.disconnect().catch(() => {})
  process.exit(1)
})
