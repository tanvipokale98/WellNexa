import { randomUUID } from 'node:crypto'
import * as assessmentRepository from '../repositories/assessmentRepository.js'
import * as preferencesRepository from '../repositories/preferencesRepository.js'
import { isValidFaceAnalysis } from './analysisController.js'
import { isValidPredictions } from '../services/inferenceService.js'
import { buildAssessment } from '../services/assessmentService.js'

const textEmotions = new Set(['Fear', 'Sadness', 'Frustration', 'Positive', 'Neutral', 'Surprise'])

export async function listAssessments(request, response, next) {
  try {
    response.json(await assessmentRepository.findByProfileId(request.user.id))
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
  const workload = Number(context?.workload)
  const sleepQuality = context?.sleepQuality

  if (typeof reflection !== 'string' || reflection.length > 500 ||
      (textAnalysis && reflection.trim().length < 12) ||
      (!textAnalysis && reflection.trim().length > 0 && reflection.trim().length < 12)) {
    return response.status(400).json({ error: 'Reflection must contain 12 to 500 characters.' })
  }
  if (!context || typeof context.userType !== 'string' || typeof context.situation !== 'string' ||
      !Number.isInteger(workload) || workload < 0 || workload > 10 ||
      !['Poor', 'Average', 'Good'].includes(sleepQuality)) {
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

  try {
    const preferences = await preferencesRepository.findByProfileId(request.user.id)
    if (preferences.text !== Boolean(textAnalysis)) {
      return response.status(400).json({ error: 'Text analysis does not match your saved preference.' })
    }

    const normalizedContext = { ...context, workload }
    const result = buildAssessment({ reflection: reflection.trim(), context: normalizedContext, textAnalysis })
    result.face = faceAnalysis
    result.voice = voiceAnalysis
    const id = randomUUID()
    await assessmentRepository.create({
      id,
      profileId: request.user.id,
      reflection: reflection.trim(),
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