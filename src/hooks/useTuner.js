import { useCallback, useEffect, useRef, useState } from 'react'
import { FRAME_SIZE, createNoteCollector, createPitchReader } from '../utils/tuner'

const READ_EVERY_MS = 40
const GIVE_UP_MS = 30000

// Ces traitements sont faits pour la voix et déforment une note tenue
const MICROPHONE = { audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }

function release(session) {
  if (!session) return
  clearInterval(session.timer)
  session.stream?.getTracks().forEach((track) => track.stop())
  session.context?.close()
}

/**
 * Écoute le micro jusqu'à entendre une note tenue, puis appelle `onNote(Hz)` et coupe le micro.
 * status : 'idle' | 'asking' | 'listening' | 'silent' | 'denied' | 'unavailable'
 */
export function useTuner({ sensitivity, hold }, onNote) {
  const [status, setStatus] = useState('idle')
  const [reading, setReading] = useState({ frequency: null, progress: 0 })
  const current = useRef(null)
  const latestOnNote = useRef(onNote)

  // La page peut changer pendant l'écoute : toujours prévenir sa version à jour
  useEffect(() => {
    latestOnNote.current = onNote
  }, [onNote])

  const finish = useCallback((nextStatus) => {
    release(current.current)
    current.current = null
    setStatus(nextStatus)
    setReading({ frequency: null, progress: 0 })
  }, [])

  useEffect(() => () => {
    release(current.current)
    current.current = null
  }, [])

  const start = async () => {
    release(current.current)
    if (!navigator.mediaDevices?.getUserMedia) {
      finish('unavailable')
      return
    }

    const session = {}
    current.current = session
    setStatus('asking')
    try {
      // Créé pendant le clic, sinon certains navigateurs le laissent en pause
      session.context = new AudioContext()
      session.stream = await navigator.mediaDevices.getUserMedia(MICROPHONE)
      if (current.current !== session) {
        session.stream.getTracks().forEach((track) => track.stop())
        return
      }
      await session.context.resume()
      if (current.current !== session) return
    } catch (error) {
      if (current.current === session) finish(error.name === 'NotAllowedError' ? 'denied' : 'unavailable')
      return
    }

    const { context, stream } = session
    const analyser = context.createAnalyser()
    analyser.fftSize = FRAME_SIZE
    context.createMediaStreamSource(stream).connect(analyser)

    const samples = new Float32Array(FRAME_SIZE)
    const readPitch = createPitchReader(sensitivity)
    const collect = createNoteCollector(hold * 1000)
    const startedAt = performance.now()

    setStatus('listening')
    session.timer = setInterval(() => {
      const now = performance.now()
      analyser.getFloatTimeDomainData(samples)
      const frequency = readPitch(samples, context.sampleRate)
      const { progress, note } = collect(frequency, now)
      if (note !== null) {
        finish('idle')
        latestOnNote.current(note)
      } else if (now - startedAt > GIVE_UP_MS) {
        finish('silent')
      } else {
        setReading({ frequency, progress })
      }
    }, READ_EVERY_MS)
  }

  return { status, reading, start, stop: () => finish('idle') }
}
