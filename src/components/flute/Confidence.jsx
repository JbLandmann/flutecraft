import { useTranslation } from 'react-i18next'
import { rateConfidence } from '../../flute/confidence'

const LEVELS = ['low', 'medium', 'good']

// Jusqu'où croire les positions calculées. Les raisons s'ouvrent d'elles-mêmes si elle est faible
function Confidence({ flute }) {
  const { t } = useTranslation()
  const { level, reasons } = rateConfidence(flute)
  return (
    <details className="g-confidence" key={level} open={level === 'low'}>
      <summary>
        <span className="g-dots" aria-hidden="true">
          {LEVELS.map((name, i) => <i key={name} className={i <= LEVELS.indexOf(level) ? 'on' : undefined} />)}
        </span>
        {' '}
        {t('confidence.title')} <strong>{t(`confidence.${level}`)}</strong>
      </summary>
      {reasons.map(({ kind, cents }) => <p key={kind}>{t(`confidence.reason.${kind}`, { cents })}</p>)}
    </details>
  )
}

export default Confidence
