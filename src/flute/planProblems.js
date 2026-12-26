/**
 * Ce qui cloche dans un plan : tailles, écarts entre les doigts, trous sans place.
 */
import { widestHole } from './advice.js'
import { countStarted, getSemitones, readTube } from './flute.js'
import { planHoles } from './plan.js'

// Tailles à signaler : sur 14 vraies flûtes, les trous vont de 4,8 à 8,9 mm
const WIDE_HOLE = 9
const SMALL_HOLE = 5
// À garder pour agrandir à l'oreille, et bois à laisser entre deux trous, en mm
const WIDENING_MARGIN = 1
const MIN_WOOD = 3
// Entre deux doigts voisins, en mm. Les 14 vraies flûtes ne dépassent pas 48 mm
const MAX_FINGER_GAP = 60
const FINGERS = 4

/**
 * Tailles qui posent problème parmi les trous à percer : [{ kind, numbers, diameter }].
 * kind : 'margin' (plus rien à agrandir si la note est basse), 'wide' (difficile à boucher)
 *        ou 'small' (plus petit que sur les vraies flûtes), un seul groupe par sorte ;
 *        'close' (trou trop près du suivant), un groupe par paire.
 */
export function findSizeProblems(flute) {
  const widest = widestHole(readTube(flute))
  const holes = planHoles(flute)
  const started = countStarted(flute)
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
  const started = countStarted(flute)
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
