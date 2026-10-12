import express, { Router } from 'express'
import { analyzeFaceFrame, analyzeText, analyzeVoice } from '../controllers/analysisController.js'

const router = Router()
router.post('/face/frame', express.raw({ type: ['image/jpeg', 'image/png'], limit: '2mb' }), analyzeFaceFrame)
router.post('/voice', express.raw({ type: ['audio/webm', 'audio/ogg', 'audio/wav', 'audio/mp4'], limit: '8mb' }), analyzeVoice)
router.post('/text', analyzeText)

export default router