/**
 * Parcours de perçage : où percer le trou suivant, et que faire de la note jouée.
 *
 * flute = { type, length, innerDiameter, wallThickness, temperature, tries, scale, holes }
 * Les mesures sont gardées telles que saisies (texte). `holes` contient les trous
 * terminés, du plus bas au plus haut : { position, diameter, frequency }.
 * `position` est toujours la distance depuis l'embouchure, en mm.
 */
import { calculateEmbouchureCorrection, solveHolePosition } from './acoustics.js'
import { parseNumericInput } from './inputHelpers.js'
import { MAX_FREQUENCY, MIN_FREQUENCY, centsBetween } from './tuner.js'

// Demi-tons au-dessus de la note du tube nu
export const SCALES = {
  pentatonic: [2, 4, 7, 9, 12],
  major: [2, 4, 5, 7, 9, 11],
}
export const TUBE_FIELDS = ['length', 'innerDiameter', 'wallThickness', 'temperature']

// En dessous de cet écart on n'agrandit plus ; en dessous du second, la note sonne juste
export const STOP_CENTS = 10
export const IN_TUNE_CENTS = 20
// Au-delà, la note vient sans doute d'un autre doigté ou d'un autre souffle
const SUSPECT_CENTS = 250
const STEADY_TRIES_CENTS = 20
// Un trou plus large est difficile à boucher avec le doigt
const MAX_HOLE_DIAMETER = 12

const roundHalf = (value) => Math.round(value * 2) / 2

export const EMPTY_FLUTE = {
  type: 'transverse',
  length: '',
  innerDiameter: '',
  wallThickness: '',
  temperature: '20',
  tries: ['', '', ''],
  scale: 'pentatonic',
  holes: [],
  draft: null,
}

export const isPlayable = (frequency) => frequency >= MIN_FREQUENCY && frequency <= MAX_FREQUENCY

export function readTube(flute) {
  return Object.fromEntries(TUBE_FIELDS.map((field) => [field, parseNumericInput(flute[field])]))
}

export function isTubeComplete(flute) {
  const tube = readTube(flute)
  return tube.length > 0 && tube.innerDiameter > 0 && tube.wallThickness > 0 &&
    tube.innerDiameter < tube.length && Number.isFinite(tube.temperature)
}

// Note du tube nu : médiane des trois essais, ou null s'il en manque
export function readBaseNote(flute) {
  const tries = flute.tries.map(parseNumericInput).filter(isPlayable).sort((a, b) => a - b)
  if (tries.length < flute.tries.length) return null
  return { frequency: tries[1], steady: centsBetween(tries[2], tries[0]) <= STEADY_TRIES_CENTS }
}

// Un tube ouvert sonne toujours plus grave que sa longueur : sinon une mesure est fausse
export function isBasePossible(flute) {
  const base = readBaseNote(flute)
  return base !== null && calculateEmbouchureCorrection(base.frequency, [], readTube(flute)) > 0
}

export const isReadyToDrill = (flute) => isTubeComplete(flute) && isBasePossible(flute)

// Diamètres de l'avant-trou et du trou visé, proportionnés aux petits tubes
export function drillSizes(innerDiameter) {
  const final = Math.min(9, roundHalf(innerDiameter * 0.45))
  return { pilot: roundHalf((final * 2) / 3), final }
}

// Tous les trous, terminés puis à venir. `position` est null si un trou ne trouve pas sa place.
export function planHoles(flute) {
  const tube = readTube(flute)
  const base = readBaseNote(flute).frequency
  const { final } = drillSizes(tube.innerDiameter)
  const placed = []
  let correction = calculateEmbouchureCorrection(base, [], tube)
  let solvable = true

  return SCALES[flute.scale].map((semitones, index) => {
    const target = base * Math.pow(2, semitones / 12)
    const finished = flute.holes[index]
    if (finished) {
      placed.push(finished)
      correction = calculateEmbouchureCorrection(finished.frequency, placed, tube)
      return { ...finished, target, finished: true }
    }

    const position = solvable ? solveHolePosition(target, final, placed, correction, tube) : null
    if (position === null) {
      solvable = false
      return { target, position, diameter: final, finished: false }
    }
    const hole = { position: Math.round(position), diameter: final }
    placed.push(hole)
    return { ...hole, target, finished: false }
  })
}

/**
 * Que faire après avoir joué le trou en cours ?
 * widenTo : diamètre conseillé, ou null si le trou est terminé.
 */
export function adviseHole(flute, hole, target) {
  const tube = readTube(flute)
  const cents = centsBetween(hole.frequency, target)
  if (cents >= -STOP_CENTS) return { cents, widenTo: null }

  const correction = calculateEmbouchureCorrection(hole.frequency, [...flute.holes, hole], tube)
  const maxDiameter = Math.min(MAX_HOLE_DIAMETER, tube.innerDiameter * 0.7)
  const missing = (diameter) =>
    calculateEmbouchureCorrection(target, [...flute.holes, { ...hole, diameter }], tube) - correction

  let low = hole.diameter
  let high = maxDiameter
  if (high - low < 0.5) return { cents, widenTo: null }
  if (missing(high) < 0) return { cents, widenTo: Math.floor(high * 2) / 2 }
  while (high - low > 0.01) {
    const middle = (low + high) / 2
    if (missing(middle) < 0) low = middle
    else high = middle
  }
  return { cents, widenTo: Math.max(hole.diameter + 0.5, roundHalf(low)) }
}

// Repère une note qui fausserait la suite : 'octave', 'far', ou null
export function suspectNote(frequency, target) {
  if (Math.abs(centsBetween(frequency, target * 2)) < SUSPECT_CENTS) return 'octave'
  return Math.abs(centsBetween(frequency, target)) > SUSPECT_CENTS ? 'far' : null
}
