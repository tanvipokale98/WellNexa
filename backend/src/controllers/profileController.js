import * as preferencesRepository from '../repositories/preferencesRepository.js'
import { publicProfile } from '../services/authService.js'

const preferenceFields = ['face', 'voice', 'text', 'context']

export function getProfile(request, response) {
  response.json(publicProfile(request.user))
}

export async function getPreferences(request, response, next) {
  try {
    response.json(await preferencesRepository.findByProfileId(request.user.id))
  } catch (error) {
    next(error)
  }
}

export async function updatePreferences(request, response, next) {
  const preferences = request.body
  if (!preferenceFields.every((field) => typeof preferences?.[field] === 'boolean')) {
    return response.status(400).json({ error: 'All preference values must be boolean.' })
  }
  try {
    await preferencesRepository.updateByProfileId(request.user.id, preferences)
    response.json(preferences)
  } catch (error) {
    next(error)
  }
}