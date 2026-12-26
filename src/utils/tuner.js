/**
 * Écoute d'une note jouée, sans lien avec le navigateur : tout ici se teste avec
 * de simples tableaux d'échantillons. Le micro est géré par hooks/useTuner.js.
 */
import { PitchDetector } from 'pitchy'

// Environ 90 ms de son : assez long pour le grave, assez court pour suivre le souffle
export const FRAME_SIZE = 4096
export const MIN_FREQUENCY = 80
export const MAX_FREQUENCY = 3000

// Netteté minimale de la note (0 à 1) : en dessous, c'est du souffle ou du bruit
const MIN_CLARITY = 0.93
// Écart toléré entre les lectures d'une même note tenue
const STEADY_CENTS = 30
// Au-delà de ce silence, on repart de zéro
const MAX_GAP_MS = 300

// Niveau minimal du son, en décibels sous le maximum du micro
export const SENSITIVITY_LEVELS = { low: -35, normal: -45, high: -60 }
export const HOLD_DURATIONS = [1, 2, 3]
export const REPEAT_COUNTS = [1, 3]
export const DEFAULT_TUNER_SETTINGS = { sensitivity: 'normal', hold: 1, repeat: 3, volume: 'low' }
// Au-delà, les essais d'une même note se contredisent
const UNEVEN_CENTS = 40

export const centsBetween = (frequency, reference) => 1200 * Math.log2(frequency / reference)

export const median = (values) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)]

// Renvoie une fonction (échantillons, fréquence d'échantillonnage) => Hz, ou null sans note nette
export function createPitchReader(sensitivity = 'normal') {
  const detector = PitchDetector.forFloat32Array(FRAME_SIZE)
  const minLevel = SENSITIVITY_LEVELS[sensitivity] ?? SENSITIVITY_LEVELS.normal

  return (samples, sampleRate) => {
    let energy = 0
    for (const sample of samples) energy += sample * sample
    if (10 * Math.log10(energy / samples.length) < minLevel) return null

    const [frequency, clarity] = detector.findPitch(samples, sampleRate)
    const inRange = frequency >= MIN_FREQUENCY && frequency <= MAX_FREQUENCY
    return clarity >= MIN_CLARITY && inRange ? frequency : null
  }
}

/**
 * Attend une note tenue. À appeler avec chaque lecture ; `progress` va de 0 à 1 et
 * `note` (médiane des lectures, en Hz) apparaît quand la note a tenu assez longtemps.
 */
export function createNoteCollector(holdMs) {
  let readings = []

  return (frequency, time) => {
    const last = readings[readings.length - 1]
    if (last && time - last.time > MAX_GAP_MS) readings = []
    if (frequency === null) {
      return { progress: readings.length ? (last.time - readings[0].time) / holdMs : 0, note: null }
    }

    readings.push({ frequency, time })
    // Garder la fin stable : l'attaque du souffle et les changements de note sont oubliés
    let start = readings.length - 1
    let low = frequency
    let high = frequency
    while (start > 0) {
      const previous = readings[start - 1].frequency
      if (centsBetween(Math.max(high, previous), Math.min(low, previous)) > STEADY_CENTS) break
      low = Math.min(low, previous)
      high = Math.max(high, previous)
      start -= 1
    }
    readings = readings.slice(start)

    const progress = Math.min(1, (time - readings[0].time) / holdMs)
    return { progress, note: progress === 1 ? median(readings.map((r) => r.frequency)) : null }
  }
}

/**
 * Réunit plusieurs essais d'une même note, séparés par un silence. `heard` contient les
 * notes déjà tenues ; `result` arrive au dernier essai : { frequency, even }.
 */
export function createRepeatCollector(holdMs, count) {
  let collect = createNoteCollector(holdMs)
  const heard = []
  let silentSince = null
  let waiting = false

  return (frequency, time) => {
    if (waiting) {
      if (frequency !== null) silentSince = null
      else silentSince ??= time
      if (silentSince === null || time - silentSince < MAX_GAP_MS) return { progress: 0, heard, waiting, result: null }
      waiting = false
      collect = createNoteCollector(holdMs)
    }
    const { progress, note } = collect(frequency, time)
    if (note === null) return { progress, heard, waiting, result: null }

    heard.push(note)
    silentSince = null
    waiting = heard.length < count
    const even = centsBetween(Math.max(...heard), Math.min(...heard)) <= UNEVEN_CENTS
    return { progress: 0, heard, waiting, result: waiting ? null : { frequency: median(heard), even } }
  }
}
