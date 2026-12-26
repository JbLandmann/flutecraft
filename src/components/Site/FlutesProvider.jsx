import { useEffect, useState } from 'react'
import { FlutesContext } from '../../hooks/useFlutes'
import { EMPTY_FLUTE } from '../../utils/drilling'
import { cleanFlute } from '../../utils/fluteRecord'

const STORAGE_KEY = 'flutecraft-flutes'

function parse(text) {
  try {
    const saved = JSON.parse(text)
    const flutes = saved.flutes.filter((flute) => typeof flute?.id === 'string').map(cleanFlute).filter(Boolean)
    return { flutes, currentId: saved.currentId }
  } catch {
    return { flutes: [], currentId: null }
  }
}

function read() {
  try {
    return parse(localStorage.getItem(STORAGE_KEY))
  } catch {
    return parse(null)
  }
}

const newId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`

function FlutesProvider({ children }) {
  const [store, setStore] = useState(read)

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(store))
    } catch {
      // Stockage refusé (navigation privée) : les flûtes vivent le temps de la page
    }
  }, [store])

  // Le site ouvert dans un autre onglet ne doit pas écraser ce qui vient d'être saisi
  useEffect(() => {
    const onStorage = (event) => {
      if (event.key === STORAGE_KEY) setStore((mine) => ({ ...parse(event.newValue), currentId: mine.currentId }))
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  const add = (flute) => {
    const added = { ...flute, id: newId(), updatedAt: Date.now() }
    setStore(({ flutes }) => ({ flutes: [added, ...flutes], currentId: added.id }))
  }

  const current = store.flutes.find((flute) => flute.id === store.currentId) ?? EMPTY_FLUTE
  const update = (changes) => {
    if (!current.id) {
      add({ ...EMPTY_FLUTE, ...changes })
      return
    }
    const updatedAt = Date.now()
    setStore((previous) => ({
      ...previous,
      flutes: previous.flutes.map((flute) => (flute.id === current.id ? { ...flute, ...changes, updatedAt } : flute)),
    }))
  }

  const value = {
    flutes: store.flutes,
    current,
    update,
    add,
    open: (id) => setStore((previous) => ({ ...previous, currentId: id })),
    startNew: () => setStore((previous) => ({ ...previous, currentId: null })),
    remove: (id) => setStore((previous) => ({ ...previous, flutes: previous.flutes.filter((flute) => flute.id !== id) })),
  }

  return <FlutesContext.Provider value={value}>{children}</FlutesContext.Provider>
}

export default FlutesProvider
