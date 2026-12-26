import { NavLink, Outlet } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { usePersistentState } from '../../hooks/usePersistentState'
import { EMPTY_FLUTE, SCALES, isReadyToDrill, isTubeComplete } from '../../utils/drilling'
import './guide.css'

function GuideLayout() {
  const { t, i18n } = useTranslation()
  const [flute, updateFlute] = usePersistentState('flutecraft-flute', EMPTY_FLUTE)
  const [options, updateOptions] = usePersistentState('flutecraft-guide', { explain: true })

  const ready = isReadyToDrill(flute)
  const steps = [
    { path: '/tube', name: 'tube', open: true },
    { path: '/note', name: 'note', open: isTubeComplete(flute) },
    { path: '/percer', name: 'drill', open: ready },
    { path: '/fiche', name: 'sheet', open: ready && flute.holes.length === SCALES[flute.scale].length },
  ]

  const otherLanguage = i18n.language === 'fr' ? 'en' : 'fr'
  const switchLanguage = () => {
    i18n.changeLanguage(otherLanguage)
    try {
      localStorage.setItem('flutecraft-language', otherLanguage)
    } catch {
      // Stockage refusé : la langue choisie vaut pour cette visite
    }
  }

  return (
    <div className="guide" lang={i18n.language}>
      <div className="g-page">
        <div className="g-top">
          <span className="g-brand">Flutecraft</span>
          <button type="button" className="g-link" onClick={switchLanguage} lang={otherLanguage}>
            {t('guide.other_language')}
          </button>
          <button
            type="button"
            className="g-toggle"
            aria-pressed={options.explain}
            onClick={() => updateOptions({ explain: !options.explain })}
          >
            {t('guide.explain')}
          </button>
        </div>
        <nav className="g-steps" aria-label={t('guide.steps_label')}>
          {steps.map((step) => (step.open
            ? <NavLink key={step.name} to={step.path}>{t(`guide.steps.${step.name}`)}</NavLink>
            : <span key={step.name}>{t(`guide.steps.${step.name}`)}</span>))}
        </nav>
        <main>
          <Outlet context={{ flute, updateFlute, explain: options.explain }} />
        </main>
      </div>
    </div>
  )
}

export default GuideLayout
