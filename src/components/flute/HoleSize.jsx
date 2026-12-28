import { useTranslation } from 'react-i18next'
import { setPlannedDiameter, setRemainingDiameters } from '../../flute/edit'
import { countStarted } from '../../flute/flute'
import { planHoles } from '../../flute/plan'
import { usePlaceNotices, useSizeNotices } from '../../hooks/useNotices'
import { useRefusals } from '../../hooks/useRefusals'
import SizeField from '../fields/SizeField'
import Notices from '../layout/Notices'

/**
 * Taille finale voulue pour les trous qui restent à percer. Avec `index`, propose aussi
 * de changer ce trou seul. `withPlaces` : dit aussi quand des trous n'ont pas de place.
 */
function HoleSize({ flute, index, withPlaces = false, onChange }) {
  const { t } = useTranslation()
  const placeNotices = usePlaceNotices(onChange)
  const sizeNotices = useSizeNotices()
  const refusals = useRefusals(flute)
  const remaining = planHoles(flute).slice(countStarted(flute))
  if (remaining.length === 0) return null

  const sizes = remaining.map((hole) => hole.plannedDiameter)
  const common = sizes.every((size) => size === sizes[0]) ? sizes[0] : null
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
      <div role="status" className="g-status"><Notices items={[...(withPlaces ? placeNotices(flute) : []), ...sizeNotices(flute)]} /></div>
    </div>
  )
}

export default HoleSize
