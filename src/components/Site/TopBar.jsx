import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'

// Haut de page commun : retour à l'accueil, langue, et explications si la page en a
function TopBar({ explain, onExplain, children }) {
  const { t, i18n } = useTranslation()
  const other = i18n.language === 'fr' ? 'en' : 'fr'

  const switchLanguage = () => {
    i18n.changeLanguage(other)
    try {
      localStorage.setItem('flutecraft-language', other)
    } catch {
      // Stockage refusé : la langue choisie vaut pour cette visite
    }
  }

  return (
    <div className="g-top">
      <Link className="g-brand" to="/">Flutecraft</Link>
      <button type="button" className="g-link" onClick={switchLanguage} lang={other}>{t('guide.other_language')}</button>
      {onExplain && (
        <button type="button" className="g-toggle" aria-pressed={explain} onClick={onExplain}>{t('guide.explain')}</button>
      )}
      {children}
    </div>
  )
}

export default TopBar
