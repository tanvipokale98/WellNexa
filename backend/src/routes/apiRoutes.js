import { Router } from 'express'
import { getHealth } from '../controllers/healthController.js'
import { requireAuth } from '../middleware/requireAuth.js'
import analysisRoutes from './analysisRoutes.js'
import assessmentRoutes from './assessmentRoutes.js'
import authRoutes from './authRoutes.js'
import preferencesRoutes from './preferencesRoutes.js'
import profileRoutes from './profileRoutes.js'

const router = Router()
router.get('/health', getHealth)
router.use('/auth', authRoutes)
router.use('/profile', requireAuth, profileRoutes)
router.use('/preferences', requireAuth, preferencesRoutes)
router.use('/analyze', requireAuth, analysisRoutes)
router.use('/assessments', requireAuth, assessmentRoutes)

export default router