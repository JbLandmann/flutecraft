import { useCallback, useState } from 'react'

function read(key, initial) {
  try {
    return { ...initial, ...JSON.parse(localStorage.getItem(key)) }
  } catch {
    return initial
  }
}

// Objet gardé dans le navigateur. `update` reçoit seulement les champs qui changent.
export function usePersistentState(key, initial) {
  const [value, setValue] = useState(() => read(key, initial))

  const update = useCallback((changes) => {
    setValue((current) => {
      const next = { ...current, ...changes }
      try {
        localStorage.setItem(key, JSON.stringify(next))
      } catch {
        // Stockage refusé (navigation privée) : la flûte vit le temps de la page
      }
      return next
    })
  }, [key])

  return [value, update]
}
