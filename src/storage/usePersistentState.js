import { useCallback, useState } from 'react'
import { readText, writeText } from './storage'

function read(key, initial) {
  try {
    return { ...initial, ...JSON.parse(readText(key)) }
  } catch {
    return initial
  }
}

// Réglages gardés dans le navigateur. `update` reçoit seulement les champs qui changent.
export function usePersistentState(key, initial) {
  const [value, setValue] = useState(() => read(key, initial))

  const update = useCallback((changes) => {
    setValue((current) => {
      const next = { ...current, ...changes }
      writeText(key, JSON.stringify(next))
      return next
    })
  }, [key])

  return [value, update]
}
