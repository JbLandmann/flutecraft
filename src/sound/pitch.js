/**
 * Hauteurs des notes, en Hz : tout le reste du site passe par ces quelques règles.
 */

// Notes que le site sait écouter
export const MIN_FREQUENCY = 80
export const MAX_FREQUENCY = 3000

const A4 = 440
const A_INDEX = 9

export const isPlayable = (frequency) => frequency >= MIN_FREQUENCY && frequency <= MAX_FREQUENCY

export const centsBetween = (frequency, reference) => 1200 * Math.log2(frequency / reference)

export const noteAbove = (frequency, semitones) => frequency * Math.pow(2, semitones / 12)

// Note de la gamme tempérée la plus proche : 0 pour do, jusqu'à 11 pour si
export function closestNoteIndex(frequency) {
  const semitones = Math.round(12 * Math.log2(frequency / A4)) + A_INDEX
  return ((semitones % 12) + 12) % 12
}
