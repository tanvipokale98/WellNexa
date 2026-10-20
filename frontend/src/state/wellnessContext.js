import { createContext, useContext } from 'react'

export const WellnessContext = createContext(null)

export function useWellness() {
  const value = useContext(WellnessContext)

  if (!value) {
    throw new Error('useWellness must be used inside WellnessProvider')
  }

  return value
}