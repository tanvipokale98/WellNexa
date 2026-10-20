import { randomUUID } from 'node:crypto'
import * as assessmentRepository from '../repositories/assessmentRepository.js'
import * as preferencesRepository from '../repositories/preferencesRepository.js'
import { isValidFaceAnalysis } from './analysisController.js'
import { isValidPredictions } from '../services/inferenceService.js'
import { buildAssessment } from '../services/assessmentService.js'
import { generateExplainabilityReport } from '../services/explainabilityReportService.js'

const textEmotions = new Set(['Fear', 'Sadness', 'Frustration', 'Positive', 'Neutral', 'Surprise'])

export async function listAssessments(request, response, next) {
  try {
    response.json(await assessmentRepository.findByProfileId(request.user.id))
  } catch (error) {
    next(error)
  }
}

export async function getAssessmentReport(request, response, next) {
  try {
    const assessment = await assessmentRepository.findReportById(request.user.id, request.params.id)
    if (!assessment) return response.status(404).json({ error: 'Saved report not found.' })
    response.json(assessment)
  } catch (error) {
    next(error)
  }
}

export async function createAssessment(request, response, next) {
  const reflection = request.body?.reflection
  const context = request.body?.context
  const faceAnalysis = request.body?.faceAnalysis ?? null
  const textAnalysis = request.body?.textAnalysis ?? null
  const voiceAnalysis = request.body?.voiceAnalysis ?? null

  try {
    const preferences = await preferencesRepository.findByProfileId(request.user.id)
    if (textAnalysis && !preferences.text) {
      return response.status(400).json({ error: 'Text analysis is disabled in your saved preference.' })
    }
    if (typeof reflection !== 'string' || reflection.length > 500 ||
        (textAnalysis && reflection.trim().length < 12) ||
        (!textAnalysis && reflection.trim().length > 0) ||
        (!preferences.text && textAnalysis)) {
      return response.status(400).json({ error: 'Provide a 12 to 500 character reflection only when running text analysis.' })
    }

    const workload = Number(context?.workload)
    const sleepQuality = context?.sleepQuality
    if (preferences.context && context && (typeof context.userType !== 'string' || typeof context.situation !== 'string' ||
        !Number.isInteger(workload) || workload < 0 || workload > 10 ||
        !['Poor', 'Average', 'Good'].includes(sleepQuality))) {
      return response.status(400).json({ error: 'Context values are invalid.' })
    }
    if (faceAnalysis && !isValidFaceAnalysis(faceAnalysis)) {
      return response.status(400).json({ error: 'Face analysis summary is invalid.' })
    }
    if (textAnalysis && (typeof textAnalysis.model !== 'string' || !textEmotions.has(textAnalysis.emotion) ||
        !isValidPredictions(textAnalysis.predictions, 5) || !Array.isArray(textAnalysis.indicators) ||
        textAnalysis.indicators.length > 8 || textAnalysis.indicators.some((item) => typeof item !== 'string'))) {
      return response.status(400).json({ error: 'Text analysis summary is invalid.' })
    }
    if (voiceAnalysis && (typeof voiceAnalysis.model !== 'string' || typeof voiceAnalysis.emotion !== 'string' ||
        !isValidPredictions(voiceAnalysis.predictions, 10) || !Number.isFinite(voiceAnalysis.durationSeconds) ||
        voiceAnalysis.durationSeconds < 2 || voiceAnalysis.durationSeconds > 30)) {
      return response.status(400).json({ error: 'Voice analysis summary is invalid.' })
    }

    const normalizedContext = preferences.context && context ? { ...context, workload } : null
    const normalizedReflection = textAnalysis ? reflection.trim() : ''
    const result = buildAssessment({
      reflection: normalizedReflection,
      context: normalizedContext,
      faceAnalysis,
      textAnalysis,
      voiceAnalysis,
    })
    result.face = faceAnalysis
    result.voice = voiceAnalysis
    result.explainabilityReport = await generateExplainabilityReport({
      faceAnalysis,
      textAnalysis,
      voiceAnalysis,
      modelReport: result.report,
      context: normalizedContext,
    })
    const id = randomUUID()
    await assessmentRepository.create({
      id,
      profileId: request.user.id,
      reflection: normalizedReflection,
      result,
      faceAnalysis,
      textAnalysis,
      voiceAnalysis,
    })
    response.status(201).json({ id, ...result })
  } catch (error) {
    next(error)
  }
}
