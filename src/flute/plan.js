/**
 * Le plan de perçage : où percer chaque trou, d'après le tube et les notes déjà jouées.
 */
import { MAX_FREQUENCY, centsBetween, noteAbove } from '../sound/pitch.js'
import { calculateEmbouchureCorrection, solveHolePosition } from './acoustics.js'
import { getSemitones, readBaseNote, readTube } from './flute.js'

// Part de la dernière note dans le recalage. À 1, un souffle irrégulier fait zigzaguer les
// trous ; à 1/2, le calcul reste aussi bon sur 14 flûtes mesurées et supporte mieux le souffle.
const LATEST_NOTE_WEIGHT = 0.5
// Diamètre visé par défaut, plus petit sur les petits tubes, et avant-trou correspondant.
// 7 mm est la médiane des 84 trous de 14 vraies flûtes ; 8 sur 10 font entre 5,6 et 7,9 mm.
// Tailles de forets courants, donc entières. L'avant-trou s'arrondit vers le bas : il s'agrandit
const defaultDiameter = (innerDiameter) => Math.min(7, Math.round(innerDiameter * 0.45))
const pilotFor = (diameter) => Math.max(1, Math.floor((diameter * 2) / 3))

// Trous présents quand la note du trou `count` a été jouée, 0 pour celle du tube nu
function holesWhenPlayed(flute, count) {
  const above = flute.drilled ? flute.holes.slice(count).map((hole) => ({ ...hole, closed: true })) : []
  return [...flute.holes.slice(0, count), ...above]
}

/**
 * Correction d'embouchure connue avant chaque trou terminé, puis après le dernier. Chaque
 * note jouée la recale, sauf si elle est à rejouer.
 */
function calibrate(flute) {
  const tube = readTube(flute)
  const corrections = [calculateEmbouchureCorrection(readBaseNote(flute).frequency, holesWhenPlayed(flute, 0), tube)]
  flute.holes.forEach((hole, i) => {
    const before = corrections[i]
    const heard = hole.replay ? before : calculateEmbouchureCorrection(hole.frequency, holesWhenPlayed(flute, i + 1), tube)
    corrections.push(before + LATEST_NOTE_WEIGHT * (heard - before))
  })
  return corrections
}

/**
 * Note la plus grave que le calcul prévoit avec ces trous ouverts, en Hz. On monte depuis
 * une note trop grave jusqu'à ce que la colonne d'air soit assez courte.
 */
function predictFrequency(holes, correction, flute) {
  const tube = readTube(flute)
  const tooLow = (frequency) => calculateEmbouchureCorrection(frequency, holes, tube) > correction
  let low = readBaseNote(flute).frequency * 0.9
  let high = low
  while (tooLow(high) && high < MAX_FREQUENCY) {
    low = high
    high *= 1.01
  }
  while (high - low > 0.01) {
    const middle = (low + high) / 2
    if (tooLow(middle)) low = middle
    else high = middle
  }
  return high
}

// Écart entre la note entendue et la note prévue pour chaque trou joué, en cents
export function predictionErrors(flute) {
  const corrections = calibrate(flute)
  return flute.holes.flatMap((hole, i) => (
    hole.replay ? [] : [centsBetween(hole.frequency, predictFrequency(holesWhenPlayed(flute, i + 1), corrections[i], flute))]
  ))
}

/**
 * Trou percé ou sur le point de l'être à `position` : son rang depuis le bas, la note visée
 * à ce rang, et l'écart prévu avec elle, en cents, une fois le trou à sa taille finale.
 */
export function previewPosition(flute, position) {
  const below = flute.holes.filter((hole) => hole.position > position)
  const { target, plannedDiameter } = planHoles({ ...flute, draft: null })[below.length]
  const predicted = predictFrequency([...below, { position, diameter: plannedDiameter }], calibrate(flute)[below.length], flute)
  return { rank: below.length, target, cents: Math.round(centsBetween(predicted, target)) }
}

/**
 * Combien percer les trous du haut fera changer chaque note, en cents, de la note du tube nu
 * à celle du dernier trou. Même bouché par un doigt, un trou ajoute un peu d'air : les notes
 * déjà jouées baissent, celle du tube nu le plus. `holes` : trous placés, du bas vers le haut.
 */
function settlingCents(flute, holes, corrections) {
  return [0, ...holes].map((_, count) => {
    const open = holes.slice(0, count)
    const above = holes.slice(count).map((hole) => ({ ...hole, closed: true }))
    if (above.length === 0) return 0
    const correction = corrections[Math.min(count, corrections.length - 1)]
    return centsBetween(predictFrequency([...open, ...above], correction, flute), predictFrequency(open, correction, flute))
  })
}

/**
 * Tous les trous, terminés puis à venir. Pour chacun :
 * target : note à obtenir au moment du perçage, pour que la flûte finie soit juste ;
 * planned : position calculée pour le diamètre visé, ou null s'il ne trouve pas sa place ;
 * pilot : diamètre de l'avant-trou ;
 * position : position réelle si le trou est percé, sinon la position calculée.
 */
export function planHoles(flute) {
  const base = readBaseNote(flute).frequency
  const corrections = calibrate(flute)
  const targets = getSemitones(flute).map((semitones) => noteAbove(base, semitones))
  // Un premier plan suffit pour savoir où seront les trous du haut, à un ou deux millimètres près
  const plan = placeHoles(flute, targets, corrections)
  // Sur une flûte déjà percée, les notes jouées sont déjà celles de la flûte finie
  if (flute.drilled) return plan
  const placed = plan.filter((hole) => hole.position !== null)
  const [baseShift, ...shifts] = settlingCents(flute, placed, corrections)
  const settled = targets.map((target, i) => target * Math.pow(2, (baseShift - (shifts[i] ?? 0)) / 1200))
  const settledPlan = placeHoles(flute, settled, corrections)
  // Sur un tube minuscule, ces quelques cents peuvent priver un trou de sa place : mieux vaut s'en passer
  return placed.length === plan.length && settledPlan.some((hole) => hole.position === null) ? plan : settledPlan
}

function placeHoles(flute, targets, corrections) {
  const tube = readTube(flute)
  const placed = []
  let solvable = true

  return targets.map((target, index) => {
    const diameter = flute.diameters?.[index] ?? defaultDiameter(tube.innerDiameter)
    const solved = solvable ? solveHolePosition(target, diameter, [...placed, ...holesWhenPlayed(flute, index + 1).slice(index + 1)], corrections[Math.min(index, flute.holes.length)], tube) : null
    const planned = solved === null ? null : Math.round(solved)

    const finished = flute.holes[index]
    if (finished) {
      placed.push(finished)
      solvable = true
      return { ...finished, target, planned, plannedDiameter: diameter, finished: true }
    }

    const drilled = index === flute.holes.length ? flute.draft?.position : undefined
    const position = drilled ?? planned
    if (position === null) solvable = false
    else placed.push({ position, diameter })
    return { target, position, diameter, planned, plannedDiameter: diameter, pilot: pilotFor(diameter), finished: false }
  })
}
