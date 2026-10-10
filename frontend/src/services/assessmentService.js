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

export const runAssessment = ({ reflection, context }) => request('/assessments', {
  method: 'POST',
  body: JSON.stringify({ reflection, context }),
})
