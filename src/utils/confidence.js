/**
 * Jusqu'où croire les positions calculées, d'après ce qu'on a mesuré : la régularité des
 * essais, l'accord entre la note et la longueur du tube, et les trous déjà joués.
 * C'est un repère, pas une probabilité.
 */
import { IN_TUNE_CENTS, expectedBaseRange, predictionErrors, readBaseNote } from './drilling.js'

// Un écart au-delà de `DOUBT` fait douter, au-delà de `STRONG` il suffit à baisser au minimum.
// Sur une même flûte rejouée, le souffle seul change souvent la note de 7 à 27 cents.
const DOUBT_CENTS = 30
const STRONG_CENTS = 50
// Le calcul se recale à chaque trou : seuls les derniers disent s'il est bon maintenant
const RECENT_HOLES = 2
// Autant d'écarts du même côté : le calcul décrit sans doute mal ce tube
const DRIFT_HOLES = 3

/**
 * Écart moyen des derniers trous, en cents, s'ils sont tous plus hauts (positif) ou tous plus
 * bas (négatif) que prévu et que cela s'entend. Sinon null.
 */
function findDrift(errors) {
  const last = errors.slice(-DRIFT_HOLES)
  if (last.length < DRIFT_HOLES || new Set(last.map(Math.sign)).size > 1) return null
  const mean = last.reduce((sum, cents) => sum + cents, 0) / last.length
  return Math.abs(mean) > IN_TUNE_CENTS ? Math.round(mean) : null
}

/**
 * level : 'low', 'medium' ou 'good'. reasons : [{ kind, cents? }], jamais vide.
 * Sans aucun trou joué, rien n'a encore vérifié le calcul : au mieux 'medium'.
 */
export function rateConfidence(flute) {
  const base = readBaseNote(flute)
  const { low, high } = expectedBaseRange(flute)
  const allErrors = predictionErrors(flute)
  const errors = allErrors.slice(-RECENT_HOLES)
  const drift = findDrift(allErrors)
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
  else if (errors.length === 0) reasons.push({ kind: 'untested' })
  else if (drift === null) reasons.push({ kind: 'confirmed', cents: worst })
  if (drift !== null) {
    const kind = drift > 0 ? 'sharp' : 'flat'
    // De grands écarts font déjà douter : ne pas compter deux fois les mêmes trous
    if (worst > DOUBT_CENTS) reasons.push({ kind, cents: Math.abs(drift) })
    else doubt(kind, false, Math.abs(drift))
  }

  if (doubts >= 2) return { level: 'low', reasons }
  return { level: doubts === 1 || errors.length === 0 ? 'medium' : 'good', reasons }
}

// La moitié de la note irait bien avec le tube : on a sans doute joué l'octave
export function looksLikeOctave(flute) {
  const { frequency } = readBaseNote(flute)
  const { low, high } = expectedBaseRange(flute)
  return frequency / 2 >= low && frequency / 2 <= high
}
