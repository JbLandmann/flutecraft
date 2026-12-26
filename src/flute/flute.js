/**
 * Ce qu'est une flûte pour le site, et comment lire ses mesures.
 *
 * flute = { type, length, innerDiameter, wallThickness, temperature, tries, scale,
 *           semitones, diameters, holes, draft, drilled, model }
 * Les mesures sont gardées telles que saisies (texte). `holes` contient les trous
 * terminés, du plus bas au plus haut : { position, diameter, oval?, frequency, replay? }. `replay`
 * veut dire que le diamètre a changé depuis la note : elle ne sert plus à caler le calcul. `draft` est
 * le trou en cours : { step, position, diameter, oval?, frequency }.
 * `oval` : [le long du tube, en travers] ; `diameter` est alors celui du trou rond équivalent.
 * `semitones` ne sert que si `scale` vaut 'custom', `diameters` que s'il est renseigné.
 * `drilled` : la flûte était déjà percée, chaque note a été jouée avec les trous du haut bouchés.
 * `model` rappelle les mesures de la flûte copiée, s'il y en a une.
 * `position` est toujours la distance depuis l'embouchure, en mm.
 */
import { centsBetween, isPlayable } from '../sound/pitch.js'
import { parseNumericInput } from './numbers.js'

// Demi-tons au-dessus de la note du tube nu
export const SCALES = {
  pentatonic: [2, 4, 7, 9, 12],
  major: [2, 4, 5, 7, 9, 11],
}

// Bornes d'une gamme personnalisée, en trous et en demi-tons
export const MAX_HOLES = 8
export const MAX_SEMITONES = 14
export const TUBE_FIELDS = ['length', 'innerDiameter', 'wallThickness', 'temperature']
const STEADY_TRIES_CENTS = 20

export const EMPTY_FLUTE = {
  type: 'transverse',
  length: '',
  innerDiameter: '',
  wallThickness: '',
  temperature: '20',
  tries: ['', '', ''],
  scale: 'pentatonic',
  semitones: null,
  diameters: null,
  holes: [],
  draft: null,
  drilled: false,
  model: null,
}

export const getSemitones = (flute) => (flute.scale === 'custom' ? flute.semitones : SCALES[flute.scale])

export const isFinished = (flute) => flute.holes.length === getSemitones(flute).length

// Trous terminés, plus celui en cours
export const countStarted = (flute) => flute.holes.length + (flute.draft ? 1 : 0)

// Les trous se rangent toujours du bas vers l'embouchure, quel que soit l'ordre de saisie
export const sortHoles = (holes) => [...holes].sort((a, b) => b.position - a.position)

export function readTube(flute) {
  return Object.fromEntries(TUBE_FIELDS.map((field) => [field, parseNumericInput(flute[field])]))
}

// Note du tube nu : médiane des trois essais, ou null s'il en manque
export function readBaseNote(flute) {
  const tries = flute.tries.map(parseNumericInput).filter(isPlayable).sort((a, b) => a - b)
  if (tries.length < flute.tries.length) return null
  const spread = centsBetween(tries[2], tries[0])
  return { frequency: tries[1], spread, steady: spread <= STEADY_TRIES_CENTS }
}
