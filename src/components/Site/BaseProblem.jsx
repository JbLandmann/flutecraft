import { useTranslation } from 'react-i18next'
import { expectedBaseRange, findMisheardHole, isBasePossible, planHoles, readBaseNote, readTube, smallestFittingDiameter } from '../../utils/drilling'
import { setRemainingDiameters } from '../../utils/workshop'

// Note du tube nu invraisemblable, ou trous qui ne trouveront pas leur place : le dire avant de percer
function BaseProblem({ flute, onChange }) {
  const { t } = useTranslation()
  const { frequency } = readBaseNote(flute)
  const { low, high } = expectedBaseRange(flute)
  const values = {
    frequency: Math.round(frequency), low: Math.round(low), high: Math.round(high), length: readTube(flute).length,
  }

  let key = null
  let fitting = null
  if (!isBasePossible(flute)) key = 'too_high'
  else if (frequency < low) key = 'too_low'
  else {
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
  if (!key) return null
  return (
    <div className="g-problem" role="status">
      <p className="g-warning">{t(`guide.problem.${key}`, { ...values, diameter: fitting })}</p>
      {fitting && (
        <button type="button" className="g-second" onClick={() => onChange(setRemainingDiameters(flute, fitting))}>
          {t('guide.problem.fix_small', { diameter: fitting })}
        </button>
      )}
    </div>
  )
}

export default BaseProblem
