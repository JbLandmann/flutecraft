import { useTranslation } from 'react-i18next'
import PitchGauge from '../../../components/sound/PitchGauge'
import { IN_TUNE_CENTS, TOO_HIGH_CENTS } from '../../../flute/advice'

function judge(cents) {
  if (Math.abs(cents) <= IN_TUNE_CENTS) return 'good'
  if (cents > TOO_HIGH_CENTS) return 'over'
  return cents > 0 ? 'high' : 'low'
}

// Trou terminé. `next` : numéro du trou suivant, ou null après le dernier
function DoneStep({ cents, next, onNext }) {
  const { t } = useTranslation()
  const verdict = judge(cents)

  return (
    <>
      <p className="g-verdict" role="status">{t(`guide.drill.verdict_${verdict}`)}</p>
      <PitchGauge cents={cents} />
      <p>
        {t(cents === 0 ? 'guide.drill.exact' : cents > 0 ? 'guide.drill.over' : 'guide.drill.under', { count: Math.abs(cents) })}
        {' '}
        {verdict === 'over' ? t('guide.drill.too_high') : next !== null && t('guide.drill.next_adjusts')}
      </p>
      {cents > IN_TUNE_CENTS && <p>{t('guide.drill.lower_it')}</p>}
      <button type="button" className="g-main" onClick={onNext}>
        {next === null ? t('guide.drill.see_sheet') : t('guide.drill.next_hole', { number: next })}
      </button>
    </>
  )
}

export default DoneStep
