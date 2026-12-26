import { useTranslation } from 'react-i18next'
import { rateConfidence } from '../../utils/confidence'

const LEVELS = ['low', 'medium', 'good']

// Jusqu'où croire les positions calculées, avec les raisons
function Confidence({ flute }) {
  const { t } = useTranslation()
  const { level, reasons } = rateConfidence(flute)
  return (
    <div className="g-confidence">
      <p>
        <span className="g-dots" aria-hidden="true">
          {LEVELS.map((name, i) => <i key={name} className={i <= LEVELS.indexOf(level) ? 'on' : undefined} />)}
        </span>
        {' '}
        {t('confidence.title')} <strong>{t(`confidence.${level}`)}</strong>
      </p>
      {reasons.map(({ kind, cents }) => <p key={kind}>{t(`confidence.reason.${kind}`, { cents })}</p>)}
    </div>
  )
}

export default Confidence
