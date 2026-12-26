import { useTranslation } from 'react-i18next'

// À lire avant de jouer le tube nu : une cloison mal dégagée change déjà cette note
function BambooTip() {
  const { t } = useTranslation()
  return (
    <details className="g-settings">
      <summary>{t('bamboo.question')}</summary>
      <p>{t('bamboo.answer')}</p>
    </details>
  )
}

export default BambooTip
