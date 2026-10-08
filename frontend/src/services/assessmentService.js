
import { initialAssessment } from '../data/mockData'

const delay = (milliseconds) =>
  new Promise((resolve) => setTimeout(resolve, milliseconds))

export async function analyzeFace() {
  await delay(1800)
  return initialAssessment.face
}

export async function analyzeVoice() {
  await delay(1800)
  return initialAssessment.voice
}

export async function analyzeText(text) {
  await delay(1400)
  return {
    ...initialAssessment.text,
    response: text,
  }
}

export async function analyzeContext(context) {
  await delay(400)
  return context
}

export async function runAssessment(data) {
  await delay(3000)

  return {
    ...initialAssessment,
    ...data,
    id: `assessment-${Date.now()}`,
    completedAt: 'Just now',
    shortDate: 'Today',
  }
}

