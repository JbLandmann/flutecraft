/**
 * Changements d'une flûte. Chaque fonction renvoie les champs à changer, sans toucher à la
 * flûte reçue. Le parcours guidé et l'Atelier passent tous les deux par ici.
 */
import { MAX_HOLES, MAX_SEMITONES, SCALES, countStarted, getSemitones, readTube, sortHoles } from './flute.js'
import { roundTenth } from './numbers.js'
import { planHoles } from './plan.js'

// Trou terminé : ses mesures et sa note, sans l'étape en cours ni la demande de rejouer
export function playedHole({ position, diameter, oval }, frequency) {
  return { position, diameter, ...(oval && { oval }), frequency }
}

/**
 * Termine le trou en cours du parcours guidé. Percé plus bas que d'autres, il se range avant
 * eux : leur note a été jouée sans lui, elle est à rejouer.
 */
export function finishDraft({ holes, draft }) {
  const others = holes.map((hole) => (hole.position < draft.position ? { ...hole, replay: true } : hole))
  return { holes: sortHoles([...others, playedHole(draft, draft.frequency)]), draft: null }
}

// Le parcours guidé garde un trou joué « en cours » ; ici, un trou joué est terminé
export function settleDraft(flute) {
  const { draft } = flute
  if (!draft?.frequency) return flute
  return { ...flute, holes: sortHoles([...flute.holes, playedHole(draft, draft.frequency)]), draft: null }
}

/**
 * Tube raccourci par le bas : toutes les notes ont changé, celle du tube nu comme celles des
 * trous. Les trous restent où ils sont, sauf ceux partis avec le morceau coupé.
 */
export function cutTube(flute) {
  const { length } = readTube(flute)
  const { draft } = flute
  return {
    tries: ['', '', ''],
    holes: flute.holes.filter((hole) => hole.position < length).map((hole) => ({ ...hole, replay: true })),
    draft: draft && draft.position < length ? { ...draft, step: 'play', frequency: null } : null,
  }
}

const replace = (list, index, value) => list.map((item, i) => (i === index ? value : item))

// Le trou en cours, ou l'avant-trou prévu si rien n'est encore percé
function currentDraft(flute, index) {
  if (flute.draft) return flute.draft
  const { planned, pilot } = planHoles(flute)[index]
  return { step: 'play', position: planned, diameter: pilot, frequency: null }
}

export function setPosition(flute, index, position) {
  if (index < flute.holes.length) {
    return { holes: sortHoles(replace(flute.holes, index, { ...flute.holes[index], position })) }
  }
  return { draft: { ...currentDraft(flute, index), position } }
}

function setSize(flute, index, size) {
  // Agrandi ou corrigé, le trou garde sa note, mais elle est à rejouer ou à confirmer
  if (index < flute.holes.length) {
    return { holes: replace(flute.holes, index, { ...flute.holes[index], ...size, replay: true }) }
  }
  return { draft: { ...currentDraft(flute, index), ...size } }
}

// Un diamètre décrit un trou rond : il efface les mesures d'un ovale
export const setDiameter = (flute, index, diameter) => setSize(flute, index, { diameter, oval: undefined })

/**
 * Trou ovale : [le long du tube, en travers]. Le calcul le remplace par le trou rond de
 * même surface. Deux mesures égales décrivent un trou rond.
 */
export function setOval(flute, index, oval) {
  if (oval[0] === oval[1]) return setDiameter(flute, index, oval[0])
  return setSize(flute, index, { diameter: roundTenth(Math.sqrt(oval[0] * oval[1])), oval })
}

export function setFrequency(flute, index, frequency) {
  if (index < flute.holes.length) {
    return { holes: replace(flute.holes, index, playedHole(flute.holes[index], frequency)) }
  }
  const draft = currentDraft(flute, index)
  return { holes: sortHoles([...flute.holes, playedHole(draft, frequency)]), draft: null }
}

const plannedDiameters = (flute) => planHoles(flute).map((hole) => hole.plannedDiameter)

export function setPlannedDiameter(flute, index, diameter) {
  return { diameters: replace(plannedDiameters(flute), index, diameter) }
}

// Même taille pour tous les trous qui restent à percer
export function setRemainingDiameters(flute, diameter) {
  const started = countStarted(flute)
  return { diameters: plannedDiameters(flute).map((old, i) => (i < started ? old : diameter)) }
}

// Change de gamme en gardant la taille choisie, si elle vaut pour tous les trous
export function setScale(flute, scale) {
  const { diameters } = flute
  const count = (SCALES[scale] ?? flute.semitones).length
  if (!diameters || diameters.length === count) return { scale, diameters }
  const same = diameters.every((diameter) => diameter === diameters[0])
  return { scale, diameters: same ? Array(count).fill(diameters[0]) : null }
}

/**
 * Retire une ligne sans toucher aux autres mesures. Un trou percé est effacé et les
 * suivants se décalent ; un trou pas encore percé disparaît avec sa note.
 */
export function deleteRow(flute, index) {
  if (index < flute.holes.length) return { holes: flute.holes.filter((_, i) => i !== index) }
  if (index === flute.holes.length && flute.draft) return { draft: null }
  const semitones = getSemitones(flute)
  if (semitones.length === 1) return null
  return {
    scale: 'custom',
    semitones: semitones.filter((_, i) => i !== index),
    diameters: flute.diameters && flute.diameters.filter((_, i) => i !== index),
  }
}

// Monte ou baisse une note d'un demi-ton, ou renvoie null si elle rejoindrait sa voisine
export function shiftNote(flute, index, direction) {
  const semitones = getSemitones(flute)
  const value = semitones[index] + direction
  const lowest = (semitones[index - 1] ?? 0) + 1
  const highest = (semitones[index + 1] ?? MAX_SEMITONES + 1) - 1
  if (value < lowest || value > highest) return null
  return { scale: 'custom', semitones: replace(semitones, index, value) }
}

export function addHole(flute) {
  const semitones = getSemitones(flute)
  const last = semitones[semitones.length - 1]
  if (semitones.length >= MAX_HOLES || last >= MAX_SEMITONES) return null
  return {
    scale: 'custom',
    semitones: [...semitones, Math.min(last + 2, MAX_SEMITONES)],
    diameters: flute.diameters && [...flute.diameters, flute.diameters[flute.diameters.length - 1]],
  }
}

export function removeHole(flute) {
  const semitones = getSemitones(flute)
  const started = countStarted(flute)
  if (semitones.length === 1 || semitones.length <= started) return null
  return {
    scale: 'custom',
    semitones: semitones.slice(0, -1),
    diameters: flute.diameters && flute.diameters.slice(0, semitones.length - 1),
  }
}
