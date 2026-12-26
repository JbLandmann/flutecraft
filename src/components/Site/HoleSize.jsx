import { useId } from 'react'
import { useTranslation } from 'react-i18next'
import { useRefusals } from '../../hooks/useRefusals'
import { findSizeProblem, planHoles } from '../../utils/drilling'
import { countStarted, setPlannedDiameter, setRemainingDiameters } from '../../utils/workshop'
import NumberField from './NumberField'

/**
 * Taille finale voulue pour les trous qui restent à percer. Avec `index`, propose aussi
 * de changer ce trou seul. `showPositions` : pour les pages sans dessin de la flûte.
 */
function HoleSize({ flute, index, showPositions = false, onChange }) {
  const { t } = useTranslation()
  const id = useId()
  const refusals = useRefusals(flute)
  const remaining = planHoles(flute).slice(countStarted(flute))
  if (remaining.length === 0) return null

  const sizes = remaining.map((hole) => hole.plannedDiameter)
  const common = sizes.every((size) => size === sizes[0]) ? sizes[0] : null
  const positions = remaining.map((hole) => hole.position).filter((position) => position !== null)
  const problem = findSizeProblem(flute)
  const field = (name, value, onCommit) => (
    <label key={name} htmlFor={`${id}${name}`}>
      {t(`size.${name}`)}
      <span className="g-unit" data-unit="mm">
        <NumberField
          key={value ?? 'mixed'}
          id={`${id}${name}`}
          value={value}
          placeholder={`${Math.min(...sizes)}–${Math.max(...sizes)}`.replaceAll('.', ',')}
          check={refusals.diameter}
          onCommit={onCommit}
        />
      </span>
    </label>
  )

  return (
    <div className="g-size">
      <div className="g-pair">
        {index !== undefined && field('one', planHoles(flute)[index].plannedDiameter, (value) => onChange(setPlannedDiameter(flute, index, value)))}
        {(index === undefined || remaining.length > 1) && field('all', common, (value) => onChange(setRemainingDiameters(flute, value)))}
      </div>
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
