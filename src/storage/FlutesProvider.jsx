import { useEffect, useState } from 'react'
import { EMPTY_FLUTE } from '../flute/flute'
import { cleanFlute } from '../flute/record'
import { KEYS, readText, writeText } from './storage'
import { FlutesContext } from './useFlutes'

function parse(text) {
  try {
    const saved = JSON.parse(text)
    const flutes = saved.flutes.filter((flute) => typeof flute?.id === 'string').map(cleanFlute).filter(Boolean)
    return { flutes, currentId: saved.currentId }
  } catch {
    return { flutes: [], currentId: null }
  }
}

const newId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`

function FlutesProvider({ children }) {
  const [store, setStore] = useState(() => parse(readText(KEYS.flutes)))

  useEffect(() => {
    writeText(KEYS.flutes, JSON.stringify(store))
  }, [store])

  // Le site ouvert dans un autre onglet ne doit pas écraser ce qui vient d'être saisi
  useEffect(() => {
    const onStorage = (event) => {
      if (event.key === KEYS.flutes) setStore((mine) => ({ ...parse(event.newValue), currentId: mine.currentId }))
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
