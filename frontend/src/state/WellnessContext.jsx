import { useCallback, useEffect, useState } from 'react'
import { WellnessContext } from './wellnessContext'
import {
  getCurrentUser,
  getWellnessData,
  logout as endSession,
  updatePreferences as persistPreferences,
} from '../services/assessmentService'

const defaultPreferences = {
  face: false,
  voice: false,
  text: true,
  context: true,
}

export function WellnessProvider({ children }) {
  const [profile, setProfile] = useState(null)
  const [latestAssessment, setLatestAssessment] = useState(null)
  const [history, setHistory] = useState([])
  const [preferences, setPreferencesState] = useState(defaultPreferences)
  const [authStatus, setAuthStatus] = useState('checking')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const clearUserData = useCallback(() => {
    setProfile(null)
    setLatestAssessment(null)
    setHistory([])
    setPreferencesState(defaultPreferences)
  }, [])

  const refreshSession = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const session = await getCurrentUser()
      const [preferenceData, assessments] = await getWellnessData()
      setError('')
      setProfile(session.user)
      setPreferencesState(preferenceData)
      setHistory(assessments)
      setLatestAssessment(assessments[0] ?? null)
      setAuthStatus('authenticated')
      return session.user
    } catch (requestError) {
      clearUserData()
      if (requestError.status === 401) {
        setError('')
        setAuthStatus('anonymous')
        return null
      }
      setError(requestError.message)
      setAuthStatus('error')
      throw requestError
    } finally {
      setLoading(false)
    }
  }, [clearUserData])

  useEffect(() => {
    let active = true

    const loadSession = async () => {
      try {
        const session = await getCurrentUser()
        const [preferenceData, assessments] = await getWellnessData()
        if (!active) return
        setProfile(session.user)
        setPreferencesState(preferenceData)
        setHistory(assessments)
        setLatestAssessment(assessments[0] ?? null)
        setError('')
        setAuthStatus('authenticated')
      } catch (requestError) {
        if (!active) return
        clearUserData()
        if (requestError.status === 401) {
          setError('')
          setAuthStatus('anonymous')
        } else {
          setError(requestError.message)
          setAuthStatus('error')
        }
      } finally {
        if (active) setLoading(false)
      }
    }

    loadSession()
    return () => {
      active = false
    }
  }, [clearUserData])

  const setPreferences = async (update) => {
    const previous = preferences
    const nextPreferences = typeof update === 'function'
      ? update(previous)
      : update
    setPreferencesState(nextPreferences)

    try {
      await persistPreferences(nextPreferences)
      setError('')
    } catch (requestError) {
      setPreferencesState(previous)
      setError(requestError.message)
    }
  }

  const saveAssessment = (assessment) => {
    setLatestAssessment(assessment)
    setHistory((items) => [assessment, ...items])
  }

  const logout = async () => {
    await endSession()
    clearUserData()
    setAuthStatus('anonymous')
    setError('')
  }

  const value = {
    profile,
    latestAssessment,
    history,
    preferences,
    authStatus,
    loading,
    error,
    setPreferences,
    saveAssessment,
    refreshSession,
    logout,
  }

  return (
    <WellnessContext.Provider value={value}>
      {children}
    </WellnessContext.Provider>
  )
}