const A4 = 440
const A = 9

// Note de la gamme tempérée la plus proche : 0 pour do, jusqu'à 11 pour si
export function closestNoteIndex(frequency) {
  const semitones = Math.round(12 * Math.log2(frequency / A4)) + A
  return ((semitones % 12) + 12) % 12
}
