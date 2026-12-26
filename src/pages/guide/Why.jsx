import { useOutletContext } from 'react-router-dom'
import { useTranslation } from 'react-i18next'

// Explication d'une étape, masquable par ceux qui savent déjà
function Why({ topic }) {
  const { explain } = useOutletContext()
  const { t } = useTranslation()
  if (!explain) return null

  return (
    <aside className="g-why">
      <strong>{t(`guide.why.${topic}.question`)}</strong>
      <p>{t(`guide.why.${topic}.answer`)}</p>
    </aside>
  )
}

export default Why
