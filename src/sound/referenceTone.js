/**
 * Son de référence : la note visée, jouée doucement et brièvement.
 *
 * Le site ne connaît pas le volume de l'appareil. Il limite donc ce qu'il contrôle :
 * l'amplitude, la durée, la montée du son et les fréquences jouées.
 */
export const TONE_SECONDS = 3
export const FADE_SECONDS = 0.25
// Amplitudes, sur une échelle où 1 est le maximum de la sortie audio
export const MAX_GAIN = 0.15
export const VOLUME_GAINS = { low: 0.05, medium: 0.1, high: MAX_GAIN }

const MIN_TONE = 150
const MAX_TONE = 1500

export const canPlayTone = (frequency) => frequency >= MIN_TONE && frequency <= MAX_TONE

export const toneGain = (volume) => Math.min(VOLUME_GAINS[volume] ?? VOLUME_GAINS.low, MAX_GAIN)

// Programme le son sur `context` et renvoie une fonction qui l'arrête en douceur
export function playTone(context, frequency, volume, onEnd) {
  if (!canPlayTone(frequency)) return null

  const oscillator = context.createOscillator()
  const envelope = context.createGain()
  const start = context.currentTime
  const level = toneGain(volume)

  oscillator.type = 'sine'
  oscillator.frequency.value = frequency
  envelope.gain.setValueAtTime(0, start)
  envelope.gain.linearRampToValueAtTime(level, start + FADE_SECONDS)
  envelope.gain.setValueAtTime(level, start + TONE_SECONDS - FADE_SECONDS)
  envelope.gain.linearRampToValueAtTime(0, start + TONE_SECONDS)

  oscillator.connect(envelope).connect(context.destination)
  oscillator.onended = onEnd
  oscillator.start(start)
  oscillator.stop(start + TONE_SECONDS)

  return () => {
    const now = context.currentTime
    envelope.gain.cancelScheduledValues(now)
    // setTargetAtTime part de la valeur en cours : pas de claquement
    envelope.gain.setTargetAtTime(0, now, 0.03)
    oscillator.stop(now + 0.2)
  }
}
