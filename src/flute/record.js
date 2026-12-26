/**
 * Lecture et partage d'une flûte. Les données viennent du navigateur ou d'un lien reçu :
 * rien n'est repris sans être vérifié.
 */
import { EMPTY_FLUTE, MAX_HOLES, MAX_SEMITONES, SCALES, TUBE_FIELDS, getSemitones, readBaseNote, readTube, sortHoles } from './flute.js'
import { numberToText } from './numbers.js'
import { isReadyToDrill } from './tube.js'

const LINK_VERSION = 1
const MAX_LINK_LENGTH = 2000
const DRAFT_STEPS = ['play', 'widen', 'done']

const isPositive = (value) => typeof value === 'number' && Number.isFinite(value) && value > 0 && value < 10000
const isText = (value) => typeof value === 'string' && value.length < 20
const isObject = (value) => value !== null && typeof value === 'object'

const isOval = (oval) => oval === undefined || (Array.isArray(oval) && oval.length === 2 && oval.every(isPositive))

const isHole = (hole) =>
  isObject(hole) && isOval(hole.oval) && isPositive(hole.position) && isPositive(hole.diameter) && isPositive(hole.frequency)

const isDraft = (draft) =>
  isObject(draft) && isOval(draft.oval) && DRAFT_STEPS.includes(draft.step) && isPositive(draft.position) && isPositive(draft.diameter) &&
  (draft.step === 'play' ? draft.frequency === null : isPositive(draft.frequency))

function isSemitones(list) {
  return Array.isArray(list) && list.length > 0 && list.length <= MAX_HOLES &&
    list.every((value, i) => Number.isInteger(value) && value > (list[i - 1] ?? 0) && value <= MAX_SEMITONES)
}

// Flûte complétée avec les valeurs par défaut, ou null si elle est inutilisable
export function cleanFlute(raw) {
  if (!isObject(raw)) return null
  const flute = { ...EMPTY_FLUTE, ...raw }
  const valid = ['transverse', 'duct'].includes(flute.type) &&
    TUBE_FIELDS.every((field) => isText(flute[field])) &&
    Array.isArray(flute.tries) && flute.tries.length === 3 && flute.tries.every(isText) &&
    (flute.semitones === null || isSemitones(flute.semitones)) &&
    (flute.scale === 'custom' ? flute.semitones !== null : Object.hasOwn(SCALES, flute.scale)) &&
    Array.isArray(flute.holes) && flute.holes.every(isHole) &&
    flute.holes.length <= getSemitones(flute).length &&
    (flute.diameters === null || (Array.isArray(flute.diameters) && flute.diameters.every(isPositive))) &&
    (flute.draft === null || isDraft(flute.draft))
  if (!valid) return null
  const hasModel = isObject(flute.model) && TUBE_FIELDS.every((field) => isText(flute.model[field]))
  return { ...flute, holes: sortHoles(flute.holes), drilled: flute.drilled === true, model: hasModel ? flute.model : null }
}

// Une flûte sans aucune saisie ne mérite pas d'être gardée dans la liste
export const isBlank = (flute) => flute.length === '' && flute.innerDiameter === '' && flute.tries.every((value) => value === '')

// Texte court, utilisable dans une adresse, qui contient toute la fiche
export function encodeFlute(flute) {
  const tube = readTube(flute)
  const record = [
    LINK_VERSION,
    flute.type === 'transverse' ? 0 : 1,
    TUBE_FIELDS.map((field) => tube[field]),
    readBaseNote(flute).frequency,
    getSemitones(flute),
    flute.holes.map((hole) => [hole.position, hole.diameter, hole.frequency, ...(hole.oval ?? [])]),
    ...(flute.drilled ? [1] : []),
  ]
  return btoa(JSON.stringify(record)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

// Flûte contenue dans un lien reçu, ou null si le lien est abîmé
export function decodeFlute(code) {
  if (code.length > MAX_LINK_LENGTH) return null
  try {
    const record = JSON.parse(atob(code.replace(/-/g, '+').replace(/_/g, '/')))
    const [version, type, tube, base, semitones, holes, drilled] = record
    if (version !== LINK_VERSION || holes.length === 0) return null
    const known = Object.keys(SCALES).find((name) => SCALES[name].join() === semitones.join())
    const flute = cleanFlute({
      type: type === 0 ? 'transverse' : 'duct',
      ...Object.fromEntries(TUBE_FIELDS.map((field, i) => [field, numberToText(tube[i])])),
      tries: Array(3).fill(numberToText(base)),
      drilled: drilled === 1,
      scale: known ?? 'custom',
      semitones: known ? null : semitones,
      holes: holes.map(([position, diameter, frequency, ...oval]) => ({ position, diameter, ...(oval.length > 0 && { oval }), frequency })),
    })
    return flute && isReadyToDrill(flute) ? flute : null
  } catch {
    return null
  }
}

/**
 * Nouvelle flûte sur le modèle d'une autre : même gamme et mêmes diamètres, mais tout
 * reste à mesurer, car deux tubes ne sont jamais identiques. `model` rappelle les
 * mesures d'origine.
 */
export function copyAsModel(flute) {
  const semitones = getSemitones(flute)
  return {
    ...EMPTY_FLUTE,
    type: flute.type,
    scale: flute.scale,
    semitones: flute.scale === 'custom' ? semitones : null,
    diameters: flute.holes.length === semitones.length ? flute.holes.map((hole) => hole.diameter) : null,
    model: Object.fromEntries(TUBE_FIELDS.map((field) => [field, flute[field]])),
  }
}
