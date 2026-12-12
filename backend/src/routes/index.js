import { Router } from 'express'
import mongoose from 'mongoose'
import { dbState } from '../config/db.js'
import { registrationLimiter, writeLimiter } from '../middleware/rateLimit.js'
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

router.use(writeLimiter)

// Citizens (onboarding + profile)
router.post('/citizens', registrationLimiter, createCitizen)
router.get('/citizens/:id', getCitizen)
router.patch('/citizens/:id', updateCitizen)

// Grievances (Civic Lens + officer console). "/stats" must stay above "/:id".
router.post('/grievances', createGrievance)
router.get('/grievances', listGrievances)
router.get('/grievances/stats', getGrievanceStats)
router.get('/grievances/:id', getGrievance)
router.patch('/grievances/:id/status', updateGrievanceStatus)

// Everyday services (LPG booking, ration issues)
router.post('/utilities/lpg/bookings', bookLpg)
router.post('/utilities/ration/issues', reportRation)
router.get('/utilities/requests', listRequests)

export default router
