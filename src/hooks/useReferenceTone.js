import { useEffect, useRef, useState } from 'react'
import { playTone } from '../utils/referenceTone'

// Un seul son à la fois ; il s'arrête seul, ou quand on quitte la page
export function useReferenceTone() {
  const [playing, setPlaying] = useState(false)
  const current = useRef(null)

  const silence = () => {
    current.current?.stop?.()
    current.current = null
    setPlaying(false)
  }

  useEffect(() => () => {
    current.current?.stop?.()
    current.current = null
  }, [])

  const play = (frequency, volume) => {
    silence()
    const context = new AudioContext()
    const sound = {}
    sound.stop = playTone(context, frequency, volume, () => {
      context.close()
      if (current.current === sound) {
        current.current = null
        setPlaying(false)
      }
    })
    if (!sound.stop) {
      context.close()
      return
    }
    context.resume()
    current.current = sound
    setPlaying(true)
  }

  return { playing, play, silence }
}
