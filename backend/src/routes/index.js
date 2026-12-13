import { Router } from 'express'
import mongoose from 'mongoose'
import { dbState } from '../config/db.js'
import { authenticate, requireRole } from '../middleware/auth.js'
import { requireCitizen } from '../middleware/citizen.js'
import {
  aiLimiter,
  authLimiter,
  otpLimiter,
  registrationLimiter,
  writeLimiter,
} from '../middleware/rateLimit.js'
import { ask } from '../controllers/assistant.js'
import { listRecommendations } from '../controllers/recommendations.js'
import { getScheme, listSchemes } from '../controllers/schemes.js'
import {
  login,
  logout,
  me,
  register,
  requestOtp,
  requestPhoneVerification,
  verifyOtp,
  verifyPhoneVerification,
} from '../controllers/auth.js'
import {
  createCitizen,
  getCitizen,
  updateCitizen,
} from '../controllers/citizens.js'
import {
  deleteDocument,
  downloadDocument,
  listDocuments,
  reviewDocument,
  uploadDocument,
} from '../controllers/documents.js'
import {
  getApplication,
  listApplications,
  listDocumentsForReview,
  reviewApplication,
  submitApplication,
  uploadApplicationDocument,
} from '../controllers/applications.js'
import {
  createGrievance,
  getGrievance,
  getGrievanceStats,
  listGrievances,
  updateGrievanceStatus,
} from '../controllers/grievances.js'
import {
  checkEligibility,
  getDocumentReadiness,
  getRecommendations,
} from '../controllers/schemes.js'
import { bookLpg, listRequests, reportRation } from '../controllers/serviceRequests.js'

const router = Router()

// Health check: also reports whether MongoDB is actually connected right now.
router.get('/health', (_req, res) => {
  const database = dbState()
  const healthy = mongoose.connection.readyState === 1
  res.status(healthy ? 200 : 503).json({
    success: healthy,
    message: healthy ? 'Namma Seva API is running.' : 'API is running but the database is not connected.',
    data: { status: healthy ? 'ok' : 'degraded', database, uptimeSeconds: Math.round(process.uptime()) },
  })
})

// Authentication. These are the only routes that accept credentials.
router.post('/auth/register', authLimiter, register)
router.post('/auth/login', authLimiter, login)
router.post('/auth/otp/request', otpLimiter, requestOtp)
router.post('/auth/otp/verify', otpLimiter, verifyOtp)
router.post('/auth/phone/request', otpLimiter, requestPhoneVerification)
router.post('/auth/phone/verify', otpLimiter, verifyPhoneVerification)
router.get('/auth/me', authenticate, me)
router.post('/auth/logout', authenticate, logout)

// Scheme catalogue is public. Personalised results need a session.
router.get('/schemes/recommendations', authenticate, getRecommendations)

// AI-backed experiences. Both read the citizen profile from the session and
// have their own tight limit; an unavailable model returns a rule-based answer.
router.post('/assistant', authenticate, aiLimiter, requireCitizen, ask)
router.get('/recommendations', authenticate, aiLimiter, requireCitizen, listRecommendations)

router.use(writeLimiter)

// Public scheme catalogue, read from MongoDB (bundled fallback if unseeded).
router.get('/schemes', listSchemes)
router.get('/schemes/:id', getScheme)

// Citizens (onboarding + profile). Readable by the owner, or by an officer.
router.post('/citizens', registrationLimiter, authenticate, createCitizen)
router.get('/citizens/:id', authenticate, getCitizen)
router.patch('/citizens/:id', authenticate, updateCitizen)

// Deterministic eligibility and the document readiness comparison.
router.post('/eligibility/check', authenticate, checkEligibility)
router.get('/documents/readiness', authenticate, getDocumentReadiness)

// Scheme applications: a document checklist per scheme, uploads, submission
// and officer review. Files stay linked to the scheme and the application.
router.get('/officer/documents', authenticate, requireRole('officer'), listDocumentsForReview)
router.get('/applications', authenticate, requireRole('officer'), listApplications)
router.get('/applications/:schemeId', authenticate, getApplication)
router.post('/applications/:schemeId/documents', authenticate, uploadApplicationDocument)
router.post('/applications/:schemeId/submit', authenticate, submitApplication)
router.patch('/applications/:id/review', authenticate, requireRole('officer'), reviewApplication)

// Document Hub. Files are stored outside MongoDB and served only after an
// ownership check.
router.get('/documents', authenticate, listDocuments)
router.post('/documents', authenticate, uploadDocument)
router.get('/documents/:id/file', authenticate, downloadDocument)
router.delete('/documents/:id', authenticate, deleteDocument)
router.patch('/documents/:id/status', authenticate, requireRole('officer'), reviewDocument)

// Grievances (Civic Lens + officer console). Citizens only see their own.
// "/stats" must stay above "/:id".
router.post('/grievances', authenticate, createGrievance)
router.get('/grievances', authenticate, listGrievances)
router.get('/grievances/stats', authenticate, requireRole('officer'), getGrievanceStats)
router.get('/grievances/:id', authenticate, getGrievance)
router.patch('/grievances/:id/status', authenticate, updateGrievanceStatus)

// Everyday services (LPG booking, ration issues)
router.post('/utilities/lpg/bookings', authenticate, requireRole('citizen'), bookLpg)
router.post('/utilities/ration/issues', authenticate, requireRole('citizen'), reportRation)
router.get('/utilities/requests', authenticate, listRequests)

export default router
