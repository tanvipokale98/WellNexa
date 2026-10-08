
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react'

import { historySeed, initialAssessment } from '../data/mockData'

const WellnessContext = createContext(null)

const HISTORY_KEY = 'wellnexa-assessment-history'

const PREFERENCES_KEY = 'wellnexa-preferences'

const defaultPreferences = {
  face: true,
  voice: true,
  text: true,
  context: true,
}

export function WellnessProvider({ children }) {
  const [latestAssessment, setLatestAssessment] =
    useState(initialAssessment)

  const [history, setHistory] = useState(() => {
    try {
      return (
        JSON.parse(localStorage.getItem(HISTORY_KEY)) ||
        historySeed
      )
    } catch {
      return historySeed
    }
  })

  const [preferences, setPreferences] = useState(() => {
    try {
      return {
        ...defaultPreferences,
        ...JSON.parse(localStorage.getItem(PREFERENCES_KEY)),
      }
    } catch {
      return defaultPreferences
    }
  })

  useEffect(() => {
    localStorage.setItem(
      HISTORY_KEY,
      JSON.stringify(history),
    )
  }, [history])

  useEffect(() => {
    localStorage.setItem(
      PREFERENCES_KEY,
      JSON.stringify(preferences),
    )
  }, [preferences])

  const saveAssessment = (assessment) => {
    setLatestAssessment(assessment)

    setHistory((items) => [
      assessment,
      ...items.filter((item) => item.id !== assessment.id),
    ])
  }

  const value = useMemo(
    () => ({
      latestAssessment,
      history,
      preferences,
      setPreferences,
      saveAssessment,
    }),
    [latestAssessment, history, preferences],
  )

  return (
    <WellnessContext.Provider value={value}>
      {children}
    </WellnessContext.Provider>
  )
}

export function useWellness() {
  const value = useContext(WellnessContext)

  if (!value) {
    throw new Error(
      'useWellness must be used inside WellnessProvider',
    )
  }

  return value
}

