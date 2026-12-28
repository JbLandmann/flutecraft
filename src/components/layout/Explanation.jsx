import { useTranslation } from 'react-i18next'

function Explanation({ topic }) {
  const { t } = useTranslation()
  return (
    <div className="g-why">
      <strong>{t(`guide.why.${topic}.question`)}</strong>
      <p>{t(`guide.why.${topic}.answer`)}</p>
    </div>
  )
}

export default Explanation
