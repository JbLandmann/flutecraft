import { useTranslation } from 'react-i18next'
import { setPlannedDiameter, setRemainingDiameters } from '../../flute/edit'
import { countStarted } from '../../flute/flute'
import { planHoles } from '../../flute/plan'
import { findSizeProblems, findWideGaps } from '../../flute/planProblems'
import { useRefusals } from '../../hooks/useRefusals'
import SizeField from '../fields/SizeField'

/**
 * Taille finale voulue pour les trous qui restent à percer. Avec `index`, propose aussi
 * de changer ce trou seul. `showPositions` : pour les pages sans dessin de la flûte.
 */
function HoleSize({ flute, index, showPositions = false, onChange }) {
  const { t, i18n } = useTranslation()
  const refusals = useRefusals(flute)
  const remaining = planHoles(flute).slice(countStarted(flute))
  if (remaining.length === 0) return null

  const sizes = remaining.map((hole) => hole.plannedDiameter)
  const common = sizes.every((size) => size === sizes[0]) ? sizes[0] : null
  const positions = remaining.map((hole) => hole.position).filter((position) => position !== null)
  const list = new Intl.ListFormat(i18n.language)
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
      <div role="status">
        {findSizeProblems(flute).map(({ kind, numbers, diameter }) => (
          <p key={`${kind}${numbers[0]}`} className="g-warning">
            {t(`size.problem.${kind}`, { count: numbers.length, numbers: list.format(numbers.map(String)), diameter })}
          </p>
        ))}
        {findWideGaps(flute).map(({ number, gap }) => (
          <p key={number} className="g-warning">{t('size.problem.gap', { gap, number, next: number + 1 })}</p>
        ))}
      </div>
    </div>
  )
}

export default HoleSize
