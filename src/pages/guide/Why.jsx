import { useOutletContext } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import Explanation from '../../components/layout/Explanation'

// Explication d'une étape, masquable par ceux qui savent déjà. `seen` : déjà lue plus tôt
// dans le parcours, il n'en reste que la question, à ouvrir au besoin.
function Why({ topic, seen = false }) {
  const { t } = useTranslation()
  const { explain } = useOutletContext()
  if (!explain) return null
  if (!seen) return <Explanation topic={topic} />
  return (
    <details className="g-settings">
      <summary>{t(`guide.why.${topic}.question`)}</summary>
      <p>{t(`guide.why.${topic}.answer`)}</p>
    </details>
  )
}

export default Why
