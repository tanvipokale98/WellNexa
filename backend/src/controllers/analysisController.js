import * as preferencesRepository from '../repositories/preferencesRepository.js'
import { faceLabels, forwardModelRequest } from '../services/inferenceService.js'

async function forwardToModel(path, options, response, next, timeoutMs) {
  try {
    const result = await forwardModelRequest(path, options, timeoutMs)
    if (!result.ok) {
      return response.status(result.status).json({ error: result.payload.detail || 'Signal inference failed.' })
    }
    response.json(result.payload)
  } catch (error) {
    next(error)
  }
}

export async function analyzeFaceFrame(request, response, next) {
  if (!Buffer.isBuffer(request.body) || request.body.length === 0) {
    return response.status(400).json({ error: 'A JPEG or PNG frame is required.' })
  }
  try {
    if (!await preferencesRepository.isEnabled(request.user.id, 'face')) {
      return response.status(403).json({ error: 'Enable facial analysis in your profile before sending frames.' })
    }
    await forwardToModel('/analyze-frame', {
      method: 'POST',
      headers: { 'Content-Type': request.headers['content-type'] },
      body: request.body,
    }, response, next, 60_000)
  } catch (error) {
    next(error)
  }
}

export async function analyzeVoice(request, response, next) {
  if (!Buffer.isBuffer(request.body) || request.body.length === 0) {
    return response.status(400).json({ error: 'An audio recording is required.' })
  }
  try {
    if (!await preferencesRepository.isEnabled(request.user.id, 'voice')) {
      return response.status(403).json({ error: 'Enable voice analysis in your profile before recording audio.' })
    }
    await forwardToModel('/analyze-voice', {
      method: 'POST',
      headers: { 'Content-Type': request.headers['content-type'] },
      body: request.body,
    }, response, next)
  } catch (error) {
    next(error)
  }
}

export async function analyzeText(request, response, next) {
  const reflection = request.body?.reflection
  if (typeof reflection !== 'string' || reflection.trim().length < 12 || reflection.length > 500) {
    return response.status(400).json({ error: 'Reflection must contain 12 to 500 characters.' })
  }
  try {
    if (!await preferencesRepository.isEnabled(request.user.id, 'text')) {
      return response.status(403).json({ error: 'Enable text analysis in your profile before analyzing a reflection.' })
    }
    await forwardToModel('/analyze-text', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reflection: reflection.trim() }),
    }, response, next)
  } catch (error) {
    next(error)
  }
}

export function isValidFaceAnalysis(analysis) {
  return Number.isInteger(analysis?.framesAnalyzed) && analysis.framesAnalyzed >= 1 && analysis.framesAnalyzed <= 15 &&
    Array.isArray(analysis.expressionDistribution) && analysis.expressionDistribution.length === faceLabels.size &&
    analysis.expressionDistribution.every((item) => faceLabels.has(item.label) &&
      Number.isFinite(item.score) && item.score >= 0 && item.score <= 1) &&
    Math.abs(analysis.expressionDistribution.reduce((sum, item) => sum + item.score, 0) - 1) <= 0.01 &&
    faceLabels.has(analysis.mostCommonExpression)
}