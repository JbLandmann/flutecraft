/**
 * Atelier : tous les trous sur une page. Chaque fonction de saisie renvoie les champs
 * de la flûte à changer. C'est la même flûte que dans le parcours guidé, donc on peut
 * passer de l'un à l'autre.
 */
import {
  IN_TUNE_CENTS, TOO_HIGH_CENTS, MAX_HOLES, MAX_SEMITONES, SCALES, adviseHole, getSemitones, planHoles, positionRange, readTube,
  repeatsPreviousNote, sortHoles, suspectNote,
} from './drilling.js'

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

export const MIN_DIAMETER = 2

function judge(flute, hole, index) {
  const { cents, widenTo } = adviseHole({ ...flute, holes: flute.holes.slice(0, index) }, hole, hole.target)
  const suspect = suspectNote(hole.frequency, hole.target)
  let kind = 'good'
  if (checkPosition(flute, hole.position)) kind = 'end'
  else if (hole.replay) kind = 'replay'
  else if (repeatsPreviousNote(flute, index, hole.frequency)) kind = index ? 'repeat' : 'base'
  else if (suspect) kind = suspect
  else if (widenTo) kind = 'widen'
  else if (cents > TOO_HIGH_CENTS) kind = 'over'
  else if (cents > IN_TUNE_CENTS) kind = 'high'
  else if (cents < -IN_TUNE_CENTS) kind = 'low'
  return { kind, cents: Math.round(cents), widenTo }
}

// Lignes du tableau : trous terminés, puis le prochain, puis ceux qui attendent
export function workshopRows(flute) {
  return planHoles(flute).map((hole, index) => {
    if (hole.finished) return { ...hole, state: 'finished', result: judge(flute, hole, index) }
    if (index > flute.holes.length) return { ...hole, state: 'waiting' }
    const { draft } = flute
    return { ...hole, state: 'next', drilled: draft !== null, diameter: draft?.diameter ?? hole.pilot, oval: draft?.oval }
  })
}

const replace = (list, index, value) => list.map((item, i) => (i === index ? value : item))

function currentDraft(flute, row) {
  return flute.draft ?? { step: 'play', position: row.planned, diameter: row.diameter, frequency: null }
}

export function setPosition(flute, index, position) {
  if (index < flute.holes.length) {
    return { holes: sortHoles(replace(flute.holes, index, { ...flute.holes[index], position })) }
  }
  return { draft: { ...currentDraft(flute, workshopRows(flute)[index]), position } }
}

function setSize(flute, index, size) {
  // Agrandi ou corrigé, le trou garde sa note, mais elle est à rejouer ou à confirmer
  if (index < flute.holes.length) {
    return { holes: replace(flute.holes, index, { ...flute.holes[index], ...size, replay: true }) }
  }
  return { draft: { ...currentDraft(flute, workshopRows(flute)[index]), ...size } }
}

// Un diamètre décrit un trou rond : il efface les mesures d'un ovale
export const setDiameter = (flute, index, diameter) => setSize(flute, index, { diameter, oval: undefined })

/**
 * Trou ovale : [le long du tube, en travers]. Le calcul le remplace par le trou rond de
 * même surface. Deux mesures égales décrivent un trou rond.
 */
export function setOval(flute, index, oval) {
  if (oval[0] === oval[1]) return setDiameter(flute, index, oval[0])
  return setSize(flute, index, { diameter: Math.round(Math.sqrt(oval[0] * oval[1]) * 10) / 10, oval })
}

export function setFrequency(flute, index, frequency) {
  if (index < flute.holes.length) {
    return { holes: replace(flute.holes, index, playedHole(flute.holes[index], frequency)) }
  }
  const draft = currentDraft(flute, workshopRows(flute)[index])
  return { holes: sortHoles([...flute.holes, playedHole(draft, frequency)]), draft: null }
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
  const size = sizeAlong(started[index] ?? workshopRows(flute)[index])
  const touches = started.some((hole, i) => i !== index && Math.abs(hole.position - position) <= (sizeAlong(hole) + size) / 2)
  return touches ? 'touches' : null
}

export function checkDiameter(flute, diameter) {
  return diameter >= MIN_DIAMETER && diameter <= readTube(flute).innerDiameter ? null : 'diameter'
}

const plannedDiameters = (flute) => planHoles(flute).map((hole) => hole.plannedDiameter)

export function setPlannedDiameter(flute, index, diameter) {
  return { diameters: replace(plannedDiameters(flute), index, diameter) }
}

// Trous terminés, plus celui en cours
export const countStarted = (flute) => flute.holes.length + (flute.draft ? 1 : 0)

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
