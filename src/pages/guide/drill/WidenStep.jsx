import { useTranslation } from 'react-i18next'
import WidenButton from '../../../components/flute/WidenButton'
import PitchGauge from '../../../components/sound/PitchGauge'
import Why from '../Why'

function WidenStep({ flute, index, hole, advice, cents, note, plannedDiameter, onWidened, onKeep }) {
  const { t } = useTranslation()

  return (
    <>
      <p className="g-lead">{t('guide.drill.widen_to')}</p>
      <p className="g-big">{t('guide.number', { value: advice.widenTo })}<small> mm</small></p>
      <PitchGauge cents={cents} />
      <p>{t('guide.drill.missing', { cents: Math.abs(cents), note })}</p>
      {advice.widenTo > plannedDiameter + 1 && <p>{t('size.beyond', { diameter: plannedDiameter })}</p>}
      <WidenButton flute={flute} hole={hole} widenTo={advice.widenTo} onWidened={onWidened} />
      <button type="button" className="g-link" onClick={onKeep}>{t('guide.drill.keep')}</button>
      <Why topic="cent" seen={index > 0} />
    </>
  )
}

export default WidenStep
