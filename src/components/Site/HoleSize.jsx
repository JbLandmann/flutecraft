import { useTranslation } from 'react-i18next'
import { useRefusals } from '../../hooks/useRefusals'
import { findSizeProblem, planHoles } from '../../utils/drilling'
import { countStarted, setPlannedDiameter, setRemainingDiameters } from '../../utils/workshop'
import SizeField from './SizeField'

/**
 * Taille finale voulue pour les trous qui restent à percer. Avec `index`, propose aussi
 * de changer ce trou seul. `showPositions` : pour les pages sans dessin de la flûte.
 */
function HoleSize({ flute, index, showPositions = false, onChange }) {
  const { t } = useTranslation()
  const refusals = useRefusals(flute)
  const remaining = planHoles(flute).slice(countStarted(flute))
  if (remaining.length === 0) return null

  const sizes = remaining.map((hole) => hole.plannedDiameter)
  const common = sizes.every((size) => size === sizes[0]) ? sizes[0] : null
  const positions = remaining.map((hole) => hole.position).filter((position) => position !== null)
  const problem = findSizeProblem(flute)
  const range = `${Math.min(...sizes)}–${Math.max(...sizes)}`.replaceAll('.', ',')

  return (
    <div className="g-size">
      {index !== undefined && (
        <SizeField
          label={t('size.one')}
          value={planHoles(flute)[index].plannedDiameter}
          check={refusals.diameter}
          onCommit={(value) => onChange(setPlannedDiameter(flute, index, value))}
        />
      )}
      {(index === undefined || remaining.length > 1) && (
        <SizeField
          label={t('size.all')}
          value={common}
          placeholder={range}
          check={refusals.diameter}
          onCommit={(value) => onChange(setRemainingDiameters(flute, value))}
        />
      )}
      {showPositions && positions.length > 0 && <p>{t('size.positions', { count: positions.length, positions: positions.join(', ') })}</p>}
      {problem && (
        <p className="g-warning" role="status">
          {t(`size.problem.${problem.kind}`, { number: problem.number, next: problem.number + 1, diameter: problem.diameter })}
        </p>
      )}
    </div>
  )
}

export default HoleSize
