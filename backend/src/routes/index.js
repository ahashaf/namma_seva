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
import { getOne as getScheme, list as listSchemeCatalogue } from '../controllers/schemes.js'
import {
  login,
  logout,
  me,
  register,
  requestOtp,
  verifyOtp,
} from '../controllers/auth.js'
import {
  createCitizen,
  getCitizen,
  updateCitizen,
} from '../controllers/citizens.js'
import {
  createGrievance,
  getGrievance,
  getGrievanceStats,
  listGrievances,
  updateGrievanceStatus,
} from '../controllers/grievances.js'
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
router.get('/auth/me', authenticate, me)
router.post('/auth/logout', authenticate, logout)

// AI-backed experiences. Both read the citizen profile from the session and
// have their own tight limit; an unavailable model returns a rule-based answer.
router.post('/assistant', authenticate, aiLimiter, requireCitizen, ask)
router.get('/recommendations', authenticate, aiLimiter, requireCitizen, listRecommendations)

router.use(writeLimiter)

// Public scheme catalogue, read from MongoDB (bundled fallback if unseeded).
router.get('/schemes', listSchemeCatalogue)
router.get('/schemes/:id', getScheme)

// Citizens (onboarding + profile). Readable by the owner, or by an officer.
router.post('/citizens', registrationLimiter, authenticate, createCitizen)
router.get('/citizens/:id', authenticate, getCitizen)
router.patch('/citizens/:id', authenticate, updateCitizen)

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
