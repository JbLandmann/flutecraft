/**
 * Lignes du tableau de l'Atelier : chaque trou, son état, et ce qu'il faut en faire.
 */
import { IN_TUNE_CENTS, TOO_HIGH_CENTS, adviseHole, repeatsPreviousNote, suspectNote } from './advice.js'
import { checkPosition } from './entries.js'
import { planHoles } from './plan.js'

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
