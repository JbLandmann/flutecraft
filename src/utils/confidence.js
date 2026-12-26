/**
 * Jusqu'où croire les positions calculées, d'après ce qu'on a mesuré : la régularité des
 * essais, l'accord entre la note et la longueur du tube, et les trous déjà joués.
 * C'est un repère, pas une probabilité.
 */
import { expectedBaseRange, predictionErrors, readBaseNote } from './drilling.js'

// Un écart au-delà de `DOUBT` fait douter, au-delà de `STRONG` il suffit à baisser au minimum.
// Sur une même flûte rejouée, le souffle seul change souvent la note de 7 à 27 cents.
const DOUBT_CENTS = 30
const STRONG_CENTS = 50
// Le calcul se recale à chaque trou : seuls les derniers disent s'il est bon maintenant
const RECENT_HOLES = 2

/**
 * level : 'low', 'medium' ou 'good'. reasons : [{ kind, cents? }], jamais vide.
 * Sans aucun trou joué, rien n'a encore vérifié le calcul : au mieux 'medium'.
 */
export function rateConfidence(flute) {
  const base = readBaseNote(flute)
  const { low, high } = expectedBaseRange(flute)
  const errors = predictionErrors(flute).slice(-RECENT_HOLES)
  const worst = Math.round(Math.max(0, ...errors.map(Math.abs)))
  const reasons = []
  let doubts = 0
  const doubt = (kind, strong, cents) => {
    reasons.push({ kind, cents })
    doubts += strong ? 2 : 1
  }

  if (looksLikeOctave(flute)) doubt('octave', true)
  else if (base.frequency < low || base.frequency > high) doubt('surprising', false)
  if (!base.steady) doubt('unsteady', base.spread > STRONG_CENTS, Math.round(base.spread))
  if (worst > DOUBT_CENTS) doubt('holes', worst > STRONG_CENTS, worst)
  else if (errors.length > 0) reasons.push({ kind: 'confirmed', cents: worst })
  else reasons.push({ kind: 'untested' })

  if (doubts >= 2) return { level: 'low', reasons }
  return { level: doubts === 1 || errors.length === 0 ? 'medium' : 'good', reasons }
}

// La moitié de la note irait bien avec le tube : on a sans doute joué l'octave
export function looksLikeOctave(flute) {
  const { frequency } = readBaseNote(flute)
  const { low, high } = expectedBaseRange(flute)
  return frequency / 2 >= low && frequency / 2 <= high
}
