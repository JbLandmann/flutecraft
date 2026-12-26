import { useTranslation } from 'react-i18next'

function Explanation({ topic }) {
  const { t } = useTranslation()
  return (
    <aside className="g-why">
      <strong>{t(`guide.why.${topic}.question`)}</strong>
      <p>{t(`guide.why.${topic}.answer`)}</p>
    </aside>
  )
}

export default Explanation
