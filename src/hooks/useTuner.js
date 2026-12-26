import { useCallback, useEffect, useRef, useState } from 'react'
import { FRAME_SIZE, createRepeatCollector, createPitchReader } from '../utils/tuner'

const NO_READING = { frequency: null, progress: 0, heard: [], phase: null, seconds: 0, uneven: null }
const READ_EVERY_MS = 40
const GIVE_UP_MS = 30000

// Ces traitements sont faits pour la voix et déforment une note tenue
const MICROPHONE = { audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }

function release(session) {
  if (!session) return
  clearInterval(session.timer)
  session.stream?.getTracks().forEach((track) => track.stop())
  session.context?.close()
  session.screen?.release()
}

// Personne ne touche l'écran pendant les essais : il ne doit pas s'éteindre
async function keepScreenOn(session, isCurrent) {
  try {
    const lock = await navigator.wakeLock.request('screen')
    if (isCurrent()) session.screen = lock
    else lock.release()
  } catch {
    // Pas proposé par ce navigateur, ou refusé : l'écoute marche quand même
  }
}

/**
 * Écoute `repeat` notes tenues à la suite, puis coupe le micro. `onEach(Hz)` reçoit chaque
 * note dès qu'elle est retenue ; `onNote(Hz)` reçoit leur médiane à la fin. Si elles se
 * contredisent, `reading.uneven` propose la médiane. Avec `onEach`, c'est la page qui juge.
 * status : 'idle' | 'asking' | 'listening' | 'silent' | 'uneven' | 'denied' | 'unavailable'
 */
export function useTuner({ sensitivity, holdSeconds, pauseSeconds, repeat }, { onNote, onEach }) {
  const [status, setStatus] = useState('idle')
  const [reading, setReading] = useState(NO_READING)
  const current = useRef(null)
  const handlers = useRef({ onNote, onEach })

  // La page peut changer pendant l'écoute : toujours prévenir sa version à jour
  useEffect(() => {
    handlers.current = { onNote, onEach }
  }, [onNote, onEach])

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
    const collect = createRepeatCollector({ holdMs: holdSeconds * 1000, pauseMs: pauseSeconds * 1000, count: repeat })
    let lastCountdownAt = performance.now()
    let count = 0

    setStatus('listening')
    keepScreenOn(session, () => current.current === session)
    session.timer = setInterval(() => {
      const now = performance.now()
      analyser.getFloatTimeDomainData(samples)
      const frequency = readPitch(samples, context.sampleRate)
      const { phase, seconds, progress, heard, result } = collect(frequency, now)
      if (phase === 'countdown') lastCountdownAt = now
      const { onEach: tellEach, onNote: tellNote } = handlers.current
      if (heard.length > count) {
        count = heard.length
        tellEach?.(heard[count - 1])
      }
      if (result && (result.even || tellEach)) {
        finish('idle')
        tellNote?.(result.frequency)
      } else if (result) {
        finish('uneven', { ...NO_READING, heard: [...heard], uneven: result.frequency })
      } else if (now - lastCountdownAt > GIVE_UP_MS) {
        finish('silent')
      } else {
        setReading({ frequency, progress, phase, seconds, heard: [...heard], uneven: null })
      }
    }, READ_EVERY_MS)
  }

  return { status, reading, start, stop: () => finish('idle') }
}
