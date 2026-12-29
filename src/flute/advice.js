/**
 * Que penser de la note qu'on vient de jouer, et que faire du trou.
 */
import { centsBetween } from '../sound/pitch.js'
import { calculateEmbouchureCorrection } from './acoustics.js'
import { readBaseNote, readTube } from './flute.js'
import { isDrillSize, roundHalf } from './numbers.js'

// En dessous de cet écart on n'agrandit plus ; en dessous du second, la note sonne juste
export const STOP_CENTS = 10
export const IN_TUNE_CENTS = 20
// Au-delà, un trou trop haut ne se rattrape pas sur la suite : mieux vaut rejouer
export const TOO_HIGH_CENTS = 50
// Au-delà, la note vient sans doute d'un autre doigté ou d'un autre souffle
const SUSPECT_CENTS = 250
// Ouvrir un trou monte la note : en dessous de cet écart, le trou n'était pas ouvert
const SAME_NOTE_CENTS = 30
// Un trou plus large est difficile à boucher avec le doigt
const MAX_HOLE_DIAMETER = 12

// Au-delà, on n'agrandit plus : le trou se bouche mal, ou mange trop le tube
export const widestHole = (tube) => Math.min(MAX_HOLE_DIAMETER, tube.innerDiameter * 0.7)

// Le plus grand foret du commerce qui ne dépasse pas la taille utile. S'il est déjà passé, le
// reste se fait à la lime, vers une taille qu'aucun foret courant n'a.
function nextSize(current, wanted) {
  if (isDrillSize(wanted) && wanted > current) return wanted
  const drill = Math.floor(wanted)
  return drill > current ? drill : Math.max(current + 0.5, wanted)
}

/**
 * Que faire après avoir joué le trou en cours ?
 * widenTo : diamètre conseillé, ou null si le trou est terminé. S'il n'est pas entier
 *           (isDrillSize), il s'atteint à la lime.
 */
export function adviseHole(flute, hole, target) {
  const tube = readTube(flute)
  const cents = centsBetween(hole.frequency, target)
  if (cents >= -STOP_CENTS) return { cents, widenTo: null }

  const correction = calculateEmbouchureCorrection(hole.frequency, [...flute.holes, hole], tube)
  const maxDiameter = widestHole(tube)
  const missing = (diameter) =>
    calculateEmbouchureCorrection(target, [...flute.holes, { ...hole, diameter }], tube) - correction

  let low = hole.diameter
  let high = maxDiameter
  if (high - low < 0.5) return { cents, widenTo: null }
  if (missing(high) < 0) return { cents, widenTo: nextSize(hole.diameter, Math.floor(high * 2) / 2) }
  while (high - low > 0.01) {
    const middle = (low + high) / 2
    if (missing(middle) < 0) low = middle
    else high = middle
  }
  return { cents, widenTo: nextSize(hole.diameter, roundHalf(low)) }
}

// La note du trou `index` est-elle celle qu'on avait déjà avant de l'ouvrir ?
export function repeatsPreviousNote(flute, index, frequency) {
  const previous = flute.holes[index - 1]?.frequency ?? readBaseNote(flute).frequency
  return centsBetween(frequency, previous) < SAME_NOTE_CENTS
}

// Repère une note qui fausserait la suite : 'octave', 'far', ou null
export function suspectNote(frequency, target) {
  if (Math.abs(centsBetween(frequency, target * 2)) < SUSPECT_CENTS) return 'octave'
  return Math.abs(centsBetween(frequency, target)) > SUSPECT_CENTS ? 'far' : null
}
