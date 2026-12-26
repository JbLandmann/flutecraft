import { useTranslation } from 'react-i18next'
import { IN_TUNE_CENTS } from '../../../flute/advice'
import { positionRange } from '../../../flute/entries'
import { planHoles, previewPosition } from '../../../flute/plan'
import { useRefusals } from '../../../hooks/useRefusals'

// Au-delà, changer la taille du trou ne suffit sans doute plus à atteindre la note
const RECOVERABLE_CENTS = 100
// Écart avec la position conseillée qui ressemble à une faute de frappe, en mm
const TYPO_DISTANCE = 30
// En deçà, la position est celle prévue pour un autre trou, en mm
const SAME_PLACE = 5

// Ce que change une position réelle différente de celle conseillée, et le doute éventuel
function ActualPosition({ flute, index, planned, position }) {
  const { t } = useTranslation()
  const refusals = useRefusals(flute)
  const refused = refusals.position(position)
  if (refused) return <p className="g-warning" role="status">{refused}</p>

  const early = planHoles(flute).findIndex((hole, i) => i > index && hole.position !== null && Math.abs(hole.position - position) <= SAME_PLACE)
  if (early >= 0 && Math.abs(position - planned) > SAME_PLACE) {
    return <p className="g-warning" role="status">{t('guide.drill.early', { number: early + 1, current: index + 1 })}</p>
  }

  const { rank, cents } = previewPosition(flute, position)
  let doubt = refusals.doubtPosition(index)(position)
  if (!doubt && Math.abs(position - planned) > TYPO_DISTANCE) doubt = t('workshop.doubt.far', { position, planned })
  let effect = 'same'
  if (position < positionRange(flute).min) effect = 'unknown'
  else if (Math.abs(cents) > RECOVERABLE_CENTS) effect = cents > 0 ? 'far_higher' : 'far_lower'
  else if (Math.abs(cents) > IN_TUNE_CENTS / 2) effect = cents > 0 ? 'higher' : 'lower'

  return (
    <div role="status">
      {doubt && <p className="g-warning">{doubt} {t('guide.drill.confirm', { position })}</p>}
      {rank < index && <p>{t('guide.drill.reordered', { number: rank + 1 })}</p>}
      <p>{t(`guide.drill.effect.${effect}`, { cents: Math.abs(cents) })}</p>
    </div>
  )
}

export default ActualPosition
