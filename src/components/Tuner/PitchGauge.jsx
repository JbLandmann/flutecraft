import { useTranslation } from 'react-i18next'
import { IN_TUNE_CENTS } from '../../utils/drilling'

// Règle de -100 à +100 cents, avec la zone où la note sonne juste
function PitchGauge({ cents }) {
  const { t } = useTranslation()
  const shown = cents === null ? null : Math.max(-98, Math.min(98, cents))

  return (
    <div className="g-gauge">
      <div className="g-gauge-line">
        <span className="g-gauge-zone" style={{ left: `${50 - IN_TUNE_CENTS / 2}%`, width: `${IN_TUNE_CENTS}%` }} />
        {shown !== null && (
          <span
            className={Math.abs(cents) <= IN_TUNE_CENTS ? 'g-gauge-mark' : 'g-gauge-mark off'}
            style={{ left: `${50 + shown / 2}%` }}
          />
        )}
      </div>
      <div className="g-gauge-labels">
        <span>{t('guide.gauge.low')}</span>
        <span>{t('guide.gauge.good')}</span>
        <span>{t('guide.gauge.high')}</span>
      </div>
    </div>
  )
}

export default PitchGauge
