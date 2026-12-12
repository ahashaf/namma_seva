import type { CitizenProfile } from '../types'
import { sampleDocumentTypes } from './documents'

export const SAMPLE_CITIZEN: CitizenProfile = {
  id: 'citizen-demo',
  name: 'Kavitha Raman',
  email: 'citizen@nammaseva.in',
  phone: '9000000001',
  age: 34,
  gender: 'female',
  state: 'Tamil Nadu',
  district: 'Madurai',
  language: 'en',
  household: {
    incomeRange: 'below-1l',
    occupation: 'homemaker',
    householdSize: 4,
    circumstances: ['bpl-card', 'no-lpg-connection'],
  },
  documents: sampleDocumentTypes(),
  consent: {
    dataUseAccepted: true,
    analyticsOptIn: false,
    shareWithOfficer: true,
    consentDate: '2026-11-02T09:15:00.000Z',
  },
  accessibility: {
    largeText: false,
    highContrast: false,
    reduceMotion: false,
    voiceReadAloud: true,
  },
  notificationPrefs: {
    schemes: true,
    documents: true,
    services: true,
    grievances: true,
  },
  onboardingComplete: true,
}

export const EMPTY_CITIZEN: CitizenProfile = {
  id: 'citizen-guest',
  name: '',
  age: '',
  gender: '',
  state: '',
  district: '',
  language: 'en',
  household: {
    incomeRange: '',
    occupation: '',
    householdSize: 0,
    circumstances: [],
  },
  documents: [],
  consent: {
    dataUseAccepted: false,
    analyticsOptIn: false,
    shareWithOfficer: true,
  },
  accessibility: {
    largeText: false,
    highContrast: false,
    reduceMotion: false,
    voiceReadAloud: true,
  },
  notificationPrefs: {
    schemes: true,
    documents: true,
    services: true,
    grievances: true,
  },
  onboardingComplete: false,
}

export const DISTRICTS_BY_STATE: Record<string, string[]> = {
  'Tamil Nadu': ['Chennai', 'Coimbatore', 'Madurai', 'Tiruchirappalli', 'Salem', 'Tirunelveli'],
  Karnataka: ['Bengaluru Urban', 'Mysuru', 'Mangaluru', 'Belagavi'],
  Kerala: ['Thiruvananthapuram', 'Kochi', 'Kozhikode'],
  'Andhra Pradesh': ['Visakhapatnam', 'Vijayawada', 'Tirupati'],
  Telangana: ['Hyderabad', 'Warangal', 'Karimnagar'],
  Maharashtra: ['Mumbai', 'Pune', 'Nagpur'],
  Delhi: ['New Delhi', 'North Delhi', 'South Delhi'],
}

export const INCOME_OPTIONS = [
  { value: 'below-1l', label: 'Below ₹1,00,000' },
  { value: '1l-2l', label: '₹1,00,000 – ₹2,00,000' },
  { value: '2l-3l', label: '₹2,00,000 – ₹3,00,000' },
  { value: '3l-5l', label: '₹3,00,000 – ₹5,00,000' },
  { value: 'above-5l', label: 'Above ₹5,00,000' },
] as const

export const OCCUPATION_OPTIONS = [
  { value: 'homemaker', label: 'Homemaker' },
  { value: 'farmer', label: 'Farmer' },
  { value: 'daily-wage', label: 'Daily wage worker' },
  { value: 'self-employed', label: 'Self-employed' },
  { value: 'salaried', label: 'Salaried' },
  { value: 'student', label: 'Student' },
  { value: 'unemployed', label: 'Unemployed' },
  { value: 'retired', label: 'Retired' },
] as const

export const CIRCUMSTANCE_OPTIONS = [
  { value: 'bpl-card', label: 'Below poverty line ration card' },
  { value: 'no-lpg-connection', label: 'No LPG connection at home' },
  { value: 'no-pucca-house', label: 'No pucca house' },
  { value: 'disability', label: 'Disability in the household' },
  { value: 'senior-citizen', label: 'Senior citizen in the household' },
  { value: 'pregnant', label: 'Pregnancy in the household' },
  { value: 'student-household', label: 'School or college student at home' },
  { value: 'farm-land', label: 'Owns farm land' },
] as const
