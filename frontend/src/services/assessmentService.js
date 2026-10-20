async function request(path, options = {}) {
  const response = await fetch(`/api${path}`, {
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    ...options,
  })
  const payload = response.status === 204 ? {} : await response.json().catch(() => ({}))

  if (!response.ok) {
    const error = new Error(payload.error || 'The WellNexa API request failed.')
    error.status = response.status
    throw error
  }

  return payload
}

export const getCurrentUser = () => request('/auth/me')

export const getWellnessData = () => Promise.all([
  request('/preferences'),
  request('/assessments'),
])

export const getAssessmentReport = (id) => request(`/assessments/${id}/report`)

export const signup = (data) => request('/auth/signup', {
  method: 'POST',
  body: JSON.stringify(data),
})

export const login = (data) => request('/auth/login', {
  method: 'POST',
  body: JSON.stringify(data),
})

export const logout = () => request('/auth/logout', { method: 'POST' })

export const updatePreferences = (preferences) => request('/preferences', {
  method: 'PUT',
  body: JSON.stringify(preferences),
})

export const analyzeText = (reflection) => request('/analyze/text', {
  method: 'POST',
  body: JSON.stringify({ reflection }),
})

export async function analyzeVoiceRecording(recording) {
  const response = await fetch('/api/analyze/voice', {
    method: 'POST',
    headers: { 'Content-Type': recording.type || 'audio/webm' },
    credentials: 'include',
    body: recording,
  })
  const payload = await response.json().catch(() => ({}))

  if (!response.ok) {
    throw new Error(payload.error || 'Voice analysis failed.')
  }

  return payload
}

export async function analyzeFaceFrame(frame) {
  const response = await fetch('/api/analyze/face/frame', {
    method: 'POST',
    headers: { 'Content-Type': frame.type || 'image/jpeg' },
    credentials: 'include',
    body: frame,
  })
  const payload = await response.json().catch(() => ({}))

  if (!response.ok) {
    throw new Error(payload.error || 'Facial expression analysis failed.')
  }

  return payload
}

export const runAssessment = ({ reflection, context, faceAnalysis, textAnalysis, voiceAnalysis }) => request('/assessments', {
  method: 'POST',
  body: JSON.stringify({ reflection, context, faceAnalysis, textAnalysis, voiceAnalysis }),
})
