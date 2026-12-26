/**
 * Atelier : tous les trous sur une page. Chaque fonction de saisie renvoie les champs
 * de la flûte à changer. C'est la même flûte que dans le parcours guidé, donc on peut
 * passer de l'un à l'autre.
 */
import {
  IN_TUNE_CENTS, MAX_HOLES, MAX_SEMITONES, adviseHole, getSemitones, planHoles, suspectNote,
} from './drilling.js'

// Le parcours guidé garde un trou joué « en cours » ; ici, un trou joué est terminé
export function settleDraft(flute) {
  const { draft } = flute
  if (!draft?.frequency) return flute
  const { position, diameter, frequency } = draft
  return { ...flute, holes: [...flute.holes, { position, diameter, frequency }], draft: null }
}

function judge(flute, hole, index) {
  const { cents, widenTo } = adviseHole({ ...flute, holes: flute.holes.slice(0, index) }, hole, hole.target)
  const suspect = suspectNote(hole.frequency, hole.target)
  let kind = 'good'
  if (suspect) kind = suspect
  else if (widenTo) kind = 'widen'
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
    return { ...hole, state: 'next', drilled: draft !== null, diameter: draft?.diameter ?? hole.pilot }
  })
}

const replace = (list, index, value) => list.map((item, i) => (i === index ? value : item))

function currentDraft(flute, row) {
  return flute.draft ?? { step: 'play', position: row.planned, diameter: row.diameter, frequency: null }
}

export function setPosition(flute, index, position) {
  if (index < flute.holes.length) {
    return { holes: replace(flute.holes, index, { ...flute.holes[index], position }) }
  }
  return { draft: { ...currentDraft(flute, workshopRows(flute)[index]), position } }
}

export function setDiameter(flute, index, diameter) {
  const last = flute.holes.length - 1
  if (index === last && flute.draft === null) {
    // Le trou vient d'être agrandi : sa note est à rejouer
    const { position } = flute.holes[last]
    return { holes: flute.holes.slice(0, last), draft: { step: 'play', position, diameter, frequency: null } }
  }
  if (index <= last) return { holes: replace(flute.holes, index, { ...flute.holes[index], diameter }) }
  return { draft: { ...currentDraft(flute, workshopRows(flute)[index]), diameter } }
}

export function setFrequency(flute, index, frequency) {
  if (index < flute.holes.length) {
    return { holes: replace(flute.holes, index, { ...flute.holes[index], frequency }) }
  }
  const { position, diameter } = currentDraft(flute, workshopRows(flute)[index])
  return { holes: [...flute.holes, { position, diameter, frequency }], draft: null }
}

export function setPlannedDiameter(flute, index, diameter) {
  return { diameters: replace(planHoles(flute).map((hole) => hole.plannedDiameter), index, diameter) }
}

// Monte ou baisse une note d'un demi-ton, ou renvoie null si elle rejoindrait sa voisine
export function shiftNote(flute, index, direction) {
  const semitones = getSemitones(flute)
  const value = semitones[index] + direction
  const lowest = (semitones[index - 1] ?? 0) + 1
  const highest = (semitones[index + 1] ?? MAX_SEMITONES + 1) - 1
  if (index < flute.holes.length || value < lowest || value > highest) return null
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
  const started = flute.holes.length + (flute.draft ? 1 : 0)
  if (semitones.length === 1 || semitones.length <= started) return null
  return {
    scale: 'custom',
    semitones: semitones.slice(0, -1),
    diameters: flute.diameters && flute.diameters.slice(0, semitones.length - 1),
  }
}
