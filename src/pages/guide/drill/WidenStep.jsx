import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import SizeField from '../../../components/fields/SizeField'
import PitchGauge from '../../../components/sound/PitchGauge'
import { useRefusals } from '../../../hooks/useRefusals'
import Why from '../Why'

function WidenStep({ flute, index, hole, advice, cents, note, plannedDiameter, onWidened, onKeep }) {
  const { t } = useTranslation()
  const refusals = useRefusals(flute)
  const [drill, setDrill] = useState(null)
  const used = drill ?? advice.widenTo
  const check = (diameter) => refusals.diameter(diameter) ?? (diameter < hole.diameter ? t('guide.drill.not_smaller', { diameter: hole.diameter }) : null)

  return (
    <>
      <p className="g-lead">{t('guide.drill.widen_to')}</p>
      <p className="g-big">{t('guide.number', { value: advice.widenTo })}<small> mm</small></p>
      <PitchGauge cents={cents} />
      <p>{t('guide.drill.missing', { cents: Math.abs(cents), note })}</p>
      {advice.widenTo > plannedDiameter + 1 && <p>{t('size.beyond', { diameter: plannedDiameter })}</p>}
      <button type="button" className="g-main" onClick={() => onWidened(used)}>{t('guide.drill.widened', { diameter: used })}</button>
      <details className="g-settings">
        <summary>{t('guide.drill.other_drill')}</summary>
        <p>{t('guide.drill.other_drill_hint')}</p>
        <SizeField label={t('guide.drill.real_size')} value={used} check={check} onCommit={setDrill} />
      </details>
      <button type="button" className="g-link" onClick={onKeep}>{t('guide.drill.keep')}</button>
      <Why topic="cent" seen={index > 0} />
    </>
  )
}

export default WidenStep
