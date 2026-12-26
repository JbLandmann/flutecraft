import { useCallback, useEffect, useRef, useState } from 'react'
import { FRAME_SIZE, createRepeatCollector, createPitchReader } from '../utils/tuner'

const NO_READING = { frequency: null, progress: 0, heard: [], waiting: false, uneven: null }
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
 * Écoute le micro jusqu'à entendre `repeat` notes tenues, puis appelle `onNote(Hz)` avec leur
 * médiane et coupe le micro. Si elles se contredisent, `reading.uneven` propose la médiane.
 * status : 'idle' | 'asking' | 'listening' | 'silent' | 'uneven' | 'denied' | 'unavailable'
 */
export function useTuner({ sensitivity, hold, repeat }, onNote) {
  const [status, setStatus] = useState('idle')
  const [reading, setReading] = useState(NO_READING)
  const current = useRef(null)
  const latestOnNote = useRef(onNote)

  // La page peut changer pendant l'écoute : toujours prévenir sa version à jour
  useEffect(() => {
    latestOnNote.current = onNote
  }, [onNote])

  const finish = useCallback((nextStatus, lastReading = NO_READING) => {
    release(current.current)
    current.current = null
    setStatus(nextStatus)
    setReading(lastReading)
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
    const collect = createRepeatCollector(hold * 1000, repeat)
    let lastNoteAt = performance.now()
    let count = 0

    setStatus('listening')
    session.timer = setInterval(() => {
      const now = performance.now()
      analyser.getFloatTimeDomainData(samples)
      const frequency = readPitch(samples, context.sampleRate)
      const { progress, heard, waiting, result } = collect(frequency, now)
      if (heard.length > count) {
        count = heard.length
        lastNoteAt = now
      }
      if (result?.even) {
        finish('idle')
        latestOnNote.current(result.frequency)
      } else if (result) {
        finish('uneven', { ...NO_READING, heard: [...heard], uneven: result.frequency })
      } else if (now - lastNoteAt > GIVE_UP_MS) {
        finish('silent')
      } else {
        setReading({ frequency, progress, heard: [...heard], waiting, uneven: null })
      }
    }, READ_EVERY_MS)
  }

  return { status, reading, start, stop: () => finish('idle') }
}
