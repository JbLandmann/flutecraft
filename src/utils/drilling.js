/**
 * Parcours de perçage : où percer le trou suivant, et que faire de la note jouée.
 *
 * flute = { type, length, innerDiameter, wallThickness, temperature, tries, scale,
 *           semitones, diameters, holes, draft, drilled }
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
import { calculateEmbouchureCorrection, calculateEffectiveLength, solveHolePosition } from './acoustics.js'
import { parseNumericInput } from './inputHelpers.js'
import { MAX_FREQUENCY, MIN_FREQUENCY, centsBetween } from './tuner.js'

// Demi-tons au-dessus de la note du tube nu
export const SCALES = {
  pentatonic: [2, 4, 7, 9, 12],
  major: [2, 4, 5, 7, 9, 11],
}
// Bornes d'une gamme personnalisée, en trous et en demi-tons
export const MAX_HOLES = 8
export const MAX_SEMITONES = 14
export const TUBE_FIELDS = ['length', 'innerDiameter', 'wallThickness', 'temperature']

// En dessous de cet écart on n'agrandit plus ; en dessous du second, la note sonne juste
export const STOP_CENTS = 10
export const IN_TUNE_CENTS = 20
// Au-delà, un trou trop haut ne se rattrape pas sur la suite : mieux vaut rejouer
export const TOO_HIGH_CENTS = 50
// Au-delà, la note vient sans doute d'un autre doigté ou d'un autre souffle
const SUSPECT_CENTS = 250
const STEADY_TRIES_CENTS = 20
// Ouvrir un trou monte la note : en dessous de cet écart, le trou n'était pas ouvert
const SAME_NOTE_CENTS = 30
// Un trou se perce sur le tube, pas au ras du bas
const END_MARGIN = 10
const MIN_POSITION_RATIO = 0.1
// Un trou plus large est difficile à boucher avec le doigt
const MAX_HOLE_DIAMETER = 12
// Tailles à signaler : sur 14 vraies flûtes, les trous vont de 4,8 à 8,9 mm
const WIDE_HOLE = 9
const SMALL_HOLE = 5
// À garder pour agrandir à l'oreille, et bois à laisser entre deux trous, en mm
const WIDENING_MARGIN = 1
const MIN_WOOD = 3
// Entre deux doigts voisins, en mm. Les 14 vraies flûtes ne dépassent pas 48 mm
const MAX_FINGER_GAP = 60
const FINGERS = 4
// Températures plausibles pour jouer, en °C
const MIN_TEMPERATURE = -10
const MAX_TEMPERATURE = 45

// Des mesures plus petites sont sans doute en centimètres : aucune flûte n'est aussi petite
const MIN_LENGTH = 100
const MIN_BORE = 4
const MIN_WALL = 1
// Une paroi au moins aussi épaisse, sur un intérieur minuscule, est sans doute le diamètre
const MIN_SWAPPED_BORE = 8
// Une embouchure allonge rarement la colonne d'air davantage : la note serait trop grave
const MAX_CORRECTION_RATIO = 0.35
const MAX_CORRECTION_MARGIN = 80

// Part de la dernière note dans le recalage. À 1, un souffle irrégulier fait zigzaguer les
// trous ; à 1/2, le calcul reste aussi bon sur 14 flûtes mesurées et supporte mieux le souffle.
const LATEST_NOTE_WEIGHT = 0.5

const roundHalf = (value) => Math.round(value * 2) / 2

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

export const isPlayable = (frequency) => frequency >= MIN_FREQUENCY && frequency <= MAX_FREQUENCY

export function readTube(flute) {
  return Object.fromEntries(TUBE_FIELDS.map((field) => [field, parseNumericInput(flute[field])]))
}

export function isTubeFilled(flute) {
  const tube = readTube(flute)
  return tube.length > 0 && tube.innerDiameter > 0 && tube.wallThickness > 0 && Number.isFinite(tube.temperature)
}

// Un champ rempli avec 0 ou un nombre négatif : aucune mesure du tube ne peut l'être
export const hasNegativeMeasure = (flute) =>
  ['length', 'innerDiameter', 'wallThickness'].some((field) => flute[field] !== '' && !(parseNumericInput(flute[field]) > 0))

function factorTo(value, minimum) {
  let factor = 1
  while (value * factor < minimum) factor *= 10
  return factor
}

const inText = (value) => String(Number(value.toPrecision(6))).replace('.', ',')

export const isTemperaturePossible = (value) => value >= MIN_TEMPERATURE && value <= MAX_TEMPERATURE

/**
 * Mesure du tube impossible, ou null. À appeler sur un tube rempli.
 * kind : 'swap_length' (longueur et diamètre intervertis) ou 'swap_wall' (diamètre et paroi),
 *        `fix` les remet dans l'ordre, 'unit' (centimètres ou mètres, `fix` donne les champs corrigés),
 *        'wall' (diamètre extérieur à la place de la paroi), 'bore',
 *        'fahrenheit' (`fix` donne les degrés Celsius) ou 'temperature'.
 */
export function findTubeProblem(flute) {
  const { length, innerDiameter, wallThickness, temperature } = readTube(flute)
  if (innerDiameter >= MIN_LENGTH && length >= MIN_BORE && length < innerDiameter / 2) {
    return { kind: 'swap_length', fix: { length: inText(innerDiameter), innerDiameter: inText(length) } }
  }
  // Une vraie paroi dépasse rarement le tiers de l'intérieur ; « 2 et 4 » reste sans doute 2 cm et 4 mm
  if (length >= MIN_LENGTH && innerDiameter >= MIN_WALL && wallThickness >= MIN_SWAPPED_BORE && wallThickness > innerDiameter * 3) {
    return { kind: 'swap_wall', fix: { innerDiameter: inText(wallThickness), wallThickness: inText(innerDiameter) } }
  }
  if (length < MIN_LENGTH || innerDiameter < MIN_BORE) {
    return {
      kind: 'unit',
      fix: {
        length: inText(length * factorTo(length, MIN_LENGTH)),
        innerDiameter: inText(innerDiameter * factorTo(innerDiameter, MIN_BORE)),
        // Les unités sont parfois mélangées : « 72, 20 et 0,4 » veut dire 720, 20 et 4 mm
        wallThickness: inText(wallThickness * factorTo(wallThickness, MIN_WALL)),
      },
    }
  }
  if (innerDiameter >= length / 2) return { kind: 'bore' }
  if (wallThickness >= innerDiameter) return { kind: 'wall' }
  if (!isTemperaturePossible(temperature)) {
    const celsius = Math.round(((temperature - 32) * 5) / 9)
    return temperature > 0 && isTemperaturePossible(celsius)
      ? { kind: 'fahrenheit', fix: { temperature: inText(celsius) } }
      : { kind: 'temperature' }
  }
  return null
}

// Paroi étonnamment fine : possible en métal, mais souvent écrite en centimètres. Ne bloque pas.
export function findThinWall(flute) {
  const { wallThickness } = readTube(flute)
  if (wallThickness >= MIN_WALL) return null
  return { kind: 'thin', fix: { wallThickness: inText(wallThickness * factorTo(wallThickness, MIN_WALL)) } }
}

export const isTubeComplete = (flute) => isTubeFilled(flute) && findTubeProblem(flute) === null

// Note du tube nu : médiane des trois essais, ou null s'il en manque
export function readBaseNote(flute) {
  const tries = flute.tries.map(parseNumericInput).filter(isPlayable).sort((a, b) => a - b)
  if (tries.length < flute.tries.length) return null
  const spread = centsBetween(tries[2], tries[0])
  return { frequency: tries[1], spread, steady: spread <= STEADY_TRIES_CENTS }
}

/**
 * Notes attendues pour ce tube, en Hz. Hors de là, une mesure ou le souffle est à vérifier.
 * La note jouée reste un fait : elle fait douter, elle ne bloque pas.
 */
export function expectedBaseRange(flute) {
  const tube = readTube(flute)
  const { temperature } = tube
  // La longueur acoustique et la fréquence sont inversement proportionnelles
  const high = calculateEffectiveLength(1, temperature) /
    (calculateEffectiveLength(1000, temperature) - calculateEmbouchureCorrection(1000, [], tube))
  const correction = Math.max(tube.length * MAX_CORRECTION_RATIO, MAX_CORRECTION_MARGIN)
  const low = calculateEffectiveLength(1, temperature) / (calculateEffectiveLength(high, temperature) + correction)
  return { low, high }
}

export const isReadyToDrill = (flute) => isTubeComplete(flute) && readBaseNote(flute) !== null

// Diamètre visé par défaut, plus petit sur les petits tubes, et avant-trou correspondant.
// 7 mm est la médiane des 84 trous de 14 vraies flûtes ; 8 sur 10 font entre 5,6 et 7,9 mm.
const defaultDiameter = (innerDiameter) => Math.min(7, roundHalf(innerDiameter * 0.45))
const pilotFor = (diameter) => roundHalf((diameter * 2) / 3)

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
  const targets = getSemitones(flute).map((semitones) => base * Math.pow(2, semitones / 12))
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

// Au-delà, on n'agrandit plus : le trou se bouche mal, ou mange trop le tube
const widestHole = (tube) => Math.min(MAX_HOLE_DIAMETER, tube.innerDiameter * 0.7)

/**
 * Tailles qui posent problème parmi les trous à percer : [{ kind, numbers, diameter }].
 * kind : 'margin' (plus rien à agrandir si la note est basse), 'wide' (difficile à boucher)
 *        ou 'small' (plus petit que sur les vraies flûtes), un seul groupe par sorte ;
 *        'close' (trou trop près du suivant), un groupe par paire.
 */
export function findSizeProblems(flute) {
  const widest = widestHole(readTube(flute))
  const holes = planHoles(flute)
  const started = flute.holes.length + (flute.draft ? 1 : 0)
  const judge = (diameter) => {
    if (diameter > widest - WIDENING_MARGIN) return 'margin'
    if (diameter > WIDE_HOLE) return 'wide'
    return diameter < SMALL_HOLE ? 'small' : null
  }
  const sized = ['margin', 'wide', 'small'].map((kind) => {
    const numbers = holes.flatMap((hole, i) => (i >= started && judge(hole.plannedDiameter) === kind ? [i + 1] : []))
    return { kind, numbers, diameter: holes[numbers[0] - 1]?.plannedDiameter }
  })
  const close = holes.flatMap((hole, i) => {
    const next = holes[i + 1]
    if (i < started || hole.position === null || !next || next.position === null) return []
    const wood = hole.position - next.position - (hole.plannedDiameter + next.plannedDiameter) / 2
    return wood < MIN_WOOD ? [{ kind: 'close', numbers: [i + 1, i + 2] }] : []
  })
  return [...sized.filter(({ numbers }) => numbers.length > 0), ...close]
}

/**
 * Trous voisins peut-être trop écartés pour les doigts : [{ number, gap }], du trou
 * `number` au suivant. L'écart entre les deux mains ne compte pas : on suppose que le
 * joueur les place au mieux. Ne regarde que les écarts qui peuvent encore changer.
 */
export function findWideGaps(flute) {
  const holes = planHoles(flute).filter((hole) => hole.position !== null)
  const started = flute.holes.length + (flute.draft ? 1 : 0)
  const gaps = holes.slice(1).map((hole, i) => ({ number: i + 1, gap: Math.round(holes[i].position - hole.position) }))
  // `number` trous pour la main du bas, le reste pour celle du haut
  const splits = gaps.filter(({ number }) => number <= FINGERS && holes.length - number <= FINGERS)
  const widest = Math.max(...splits.map(({ gap }) => gap))
  const betweenHands = splits.find(({ gap }) => gap === widest)
  return gaps.filter((item) => item !== betweenHands && item.gap > MAX_FINGER_GAP && item.number >= started)
}

/**
 * Trou percé après lequel la suite ne trouve plus sa place, alors que le tube seul le
 * permettait : { number }, ou null. Sa note est sans doute fausse.
 */
export function findMisheardHole(flute) {
  const total = getSemitones(flute).length
  const fitting = (count) =>
    planHoles({ ...flute, holes: flute.holes.slice(0, count), draft: count < flute.holes.length ? null : flute.draft })
      .filter((hole) => hole.position !== null).length
  if (flute.holes.length === 0 || fitting(flute.holes.length) === total) return null
  if (planHoles({ ...flute, holes: [], draft: null }).some((hole) => hole.position === null)) return null
  const index = flute.holes.findIndex((_, i) => fitting(i + 1) < total)
  return index < 0 ? null : { number: index + 1 }
}

// Plus petite taille avec laquelle tous les trous à percer trouvent leur place, ou null
export function smallestFittingDiameter(flute) {
  const widest = widestHole(readTube(flute))
  for (let diameter = Math.ceil(SMALL_HOLE); diameter <= widest; diameter += 0.5) {
    const holes = planHoles({ ...flute, diameters: getSemitones(flute).map(() => diameter) })
    if (holes.every((hole) => hole.position !== null)) return diameter
  }
  return null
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
  const maxDiameter = widestHole(tube)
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

// Positions habituelles d'un trou, en mm depuis l'embouchure. Au-delà, on demande confirmation
export function positionRange(flute) {
  const { length } = readTube(flute)
  return { min: Math.ceil(length * MIN_POSITION_RATIO), max: Math.floor(length - END_MARGIN) }
}

// Les trous se rangent toujours du bas vers l'embouchure, quel que soit l'ordre de saisie
export const sortHoles = (holes) => [...holes].sort((a, b) => b.position - a.position)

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
