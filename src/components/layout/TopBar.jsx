import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { KEYS, writeText } from '../../storage/storage'

// Haut de page commun : retour à l'accueil, langue, et explications si la page en a.
// `steps` : ce qui se place dessous, dans le même bandeau vert.
function TopBar({ explain, onExplain, steps, children }) {
  const { t, i18n } = useTranslation()
  const other = i18n.language === 'fr' ? 'en' : 'fr'

  const switchLanguage = () => {
    i18n.changeLanguage(other)
    writeText(KEYS.language, other)
  }

  return (
    <header className="g-head">
      <div className="g-top">
        <Link className="g-brand" to="/">Flutecraft</Link>
        <button type="button" className="g-toggle" onClick={switchLanguage} lang={other}>{t('guide.other_language')}</button>
        {onExplain && (
          <button type="button" className="g-toggle" aria-pressed={explain} onClick={onExplain}>{t('guide.explain')}</button>
        )}
        {children}
      </div>
      {steps}
    </header>
  )
}

export default TopBar
