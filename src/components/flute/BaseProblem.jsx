import { useTranslation } from 'react-i18next'
import { setRemainingDiameters } from '../../flute/edit'
import { readBaseNote, readTube } from '../../flute/flute'
import { planHoles } from '../../flute/plan'
import { findMisheardHole, smallestFittingDiameter } from '../../flute/planProblems'
import { expectedBaseRange, looksLikeOctave } from '../../flute/tube'

/**
 * Note du tube nu étonnante, ou trous qui ne trouveront pas leur place : le dire avant de percer.
 * `only` : 'note' ou 'holes' pour ne montrer que l'un des deux, là où il se corrige.
 */
function BaseProblem({ flute, only, onChange }) {
  const { t } = useTranslation()
  const { frequency } = readBaseNote(flute)
  const { low, high } = expectedBaseRange(flute)
  const values = {
    frequency: Math.round(frequency), low: Math.round(low), high: Math.round(high), length: readTube(flute).length,
  }

  let surprise = null
  if (looksLikeOctave(flute)) surprise = 'octave'
  else if (frequency > high) surprise = 'too_high'
  else if (frequency < low) surprise = 'too_low'

  let key = null
  let fitting = null
  // Une note trop grave ou une octave expliquent déjà les trous sans place
  if (only !== 'note' && (surprise === null || surprise === 'too_high')) {
    const holes = planHoles(flute)
    values.fitting = holes.filter((hole) => hole.position !== null).length
    values.total = holes.length
    const misheard = findMisheardHole(flute)
    if (misheard) {
      values.number = misheard.number
      key = 'misheard'
    } else if (values.fitting < values.total) {
      fitting = smallestFittingDiameter(flute)
      key = fitting ? 'holes_small' : 'no_room'
    }
  }
  if (only === 'holes') surprise = null
  if (!key && !surprise) return null
  return (
    <div className="g-problem" role="status">
      {surprise && <p className="g-warning">{t(`guide.problem.${surprise}`, values)}</p>}
      {key && <p className="g-warning">{t(`guide.problem.${key}`, { ...values, diameter: fitting })}</p>}
      {fitting && (
        <button type="button" className="g-second" onClick={() => onChange(setRemainingDiameters(flute, fitting))}>
          {t('guide.problem.fix_small', { diameter: fitting })}
        </button>
      )}
    </div>
  )
}

export default BaseProblem
