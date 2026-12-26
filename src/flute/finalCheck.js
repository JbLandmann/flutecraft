/**
 * Vérification de la flûte finie : toutes les notes rejouées du bas vers le haut, trous du
 * haut bouchés. `notes` : la note du tube tous trous bouchés, puis celle de chaque trou, en
 * Hz, ou null tant qu'elle n'est pas jouée.
 */
import { centsBetween, noteAbove } from '../sound/pitch.js'
import { IN_TUNE_CENTS, adviseHole, repeatsPreviousNote, suspectNote } from './advice.js'
import { playedHole, setDiameter } from './edit.js'
import { getSemitones, readBaseNote } from './flute.js'
import { numberToText } from './numbers.js'

// Note attendue : la gamme se compte depuis la note du tube, telle qu'elle sonne maintenant
export function checkTarget(flute, notes, index) {
  const base = readBaseNote(flute).frequency
  return index === 0 ? base : noteAbove(notes[0] ?? base, getSemitones(flute)[index - 1])
}

// Raison de faire rejouer une note : 'closed', 'octave', 'far', ou null
export function doubtCheckedNote(flute, notes, index, frequency) {
  if (index > 0 && repeatsPreviousNote({ ...flute, ...finishCheck(flute, notes) }, index - 1, frequency)) return 'closed'
  return suspectNote(frequency, checkTarget(flute, notes, index))
}

/**
 * Champs à changer une fois les notes rejouées. Elles l'ont été sur la flûte finie : c'est ce
 * que dit `drilled`. Une note pas encore rejouée garde sa valeur d'avant.
 */
export function finishCheck(flute, notes) {
  const [base, ...played] = notes
  return {
    ...(base !== null && { tries: Array(flute.tries.length).fill(numberToText(base)) }),
    holes: flute.holes.map((hole, i) => (played[i] === null ? hole : playedHole(hole, played[i]))),
    drilled: true,
  }
}

/**
 * Premier trou à retoucher en partant du bas, ou null : { index, kind, cents, widenTo }.
 * kind : 'widen', 'low' (trop bas mais déjà très grand) ou 'high'. `kept` : trous à laisser.
 */
export function findRetouch(flute, kept = []) {
  const notes = [readBaseNote(flute).frequency]
  for (const [index, hole] of flute.holes.entries()) {
    const target = checkTarget(flute, notes, index + 1)
    const others = flute.holes.flatMap((other, i) => (i === index ? [] : [i < index ? other : { ...other, closed: true }]))
    const { cents, widenTo } = adviseHole({ ...flute, holes: others }, hole, target)
    if (Math.abs(cents) > IN_TUNE_CENTS && !kept.includes(index)) {
      const kind = cents > 0 ? 'high' : widenTo ? 'widen' : 'low'
      return { index, kind, cents: Math.round(cents), widenTo }
    }
  }
  return null
}

// Écart de chaque note jouée avec la note attendue, en cents, ou null
export const checkErrors = (flute, notes) =>
  notes.map((frequency, i) => (frequency === null ? null : Math.round(centsBetween(frequency, checkTarget(flute, notes, i)))))

// Trou agrandi sur la flûte finie : sa note et celles des trous au-dessus sont à rejouer
export function retouchHole(flute, notes, index, diameter) {
  return {
    changes: setDiameter(flute, index, diameter),
    notes: notes.map((frequency, i) => (i > index ? null : frequency)),
  }
}
