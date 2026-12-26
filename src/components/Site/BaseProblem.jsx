import { useTranslation } from 'react-i18next'
import { expectedBaseRange, isBasePossible, planHoles, readBaseNote, readTube } from '../../utils/drilling'

// Note du tube nu invraisemblable, ou trous qui ne trouveront pas leur place : le dire avant de percer
function BaseProblem({ flute }) {
  const { t } = useTranslation()
  const { frequency } = readBaseNote(flute)
  const { low, high } = expectedBaseRange(flute)
  const values = {
    frequency: Math.round(frequency), low: Math.round(low), high: Math.round(high), length: readTube(flute).length,
  }

  let key = null
  if (!isBasePossible(flute)) key = 'too_high'
  else if (frequency < low) key = 'too_low'
  else {
    const holes = planHoles(flute)
    values.fitting = holes.filter((hole) => hole.position !== null).length
    values.total = holes.length
    if (values.fitting < values.total) key = 'no_room'
  }
  return key && <p className="g-warning" role="status">{t(`guide.problem.${key}`, values)}</p>
}

export default BaseProblem
