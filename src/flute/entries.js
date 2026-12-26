/**
 * Mesures saisies pour un trou : ce qui est impossible est refusé, ce qui étonne se confirme.
 */
import { readTube } from './flute.js'
import { planHoles } from './plan.js'

// Un trou se perce sur le tube, pas au ras du bas
const END_MARGIN = 10
const MIN_POSITION_RATIO = 0.1
export const MIN_DIAMETER = 2

// Positions habituelles d'un trou, en mm depuis l'embouchure. Au-delà, on demande confirmation
export function positionRange(flute) {
  const { length } = readTube(flute)
  return { min: Math.ceil(length * MIN_POSITION_RATIO), max: Math.floor(length - END_MARGIN) }
}

// Un trou percé est un fait : seule une position hors du tube est refusée
export function checkPosition(flute, position) {
  return position > 0 && position < readTube(flute).length ? null : 'outside'
}

/**
 * Raison de croire à une faute de frappe, ou null : 'end', 'top' ou 'touches'. À confirmer,
 * pas à refuser. Un trou oublié peut être saisi à la suite : il se range tout seul à sa place.
 */
export function doubtPosition(flute, index, position) {
  const { min, max } = positionRange(flute)
  if (position > max) return 'end'
  if (position < min) return 'top'
  const started = [...flute.holes, flute.draft].filter(Boolean)
  const sizeAlong = (hole) => hole.oval?.[0] ?? hole.diameter
  const size = sizeAlong(started[index] ?? { diameter: planHoles(flute)[index].pilot })
  const touches = started.some((hole, i) => i !== index && Math.abs(hole.position - position) <= (sizeAlong(hole) + size) / 2)
  return touches ? 'touches' : null
}

export function checkDiameter(flute, diameter) {
  return diameter >= MIN_DIAMETER && diameter <= readTube(flute).innerDiameter ? null : 'diameter'
}
