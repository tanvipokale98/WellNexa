import { Router } from 'express'
import { createAssessment, getAssessmentReport, listAssessments } from '../controllers/assessmentController.js'

const router = Router()
router.get('/', listAssessments)
router.get('/:id/report', getAssessmentReport)
router.post('/', createAssessment)

export default router
