import { Link, useNavigate, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import FluteSheet from '../../components/flute/FluteSheet'
import TopBar from '../../components/layout/TopBar'
import { isFinished } from '../../flute/flute'
import { copyAsModel, decodeFlute } from '../../flute/record'
import { useFlutes } from '../../storage/useFlutes'

// Fiche reçue par un lien. Rien n'est gardé tant qu'on ne le demande pas.
function SharedPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { code } = useParams()
  const { add } = useFlutes()
  const flute = decodeFlute(code)

  const keep = () => {
    add({ ...flute, mode: 'workshop' })
    navigate('/fiche')
  }
  const remake = () => {
    add({ ...copyAsModel(flute), mode: 'guide' })
    navigate('/tube')
  }

  return (
    <div className="g-page">
      <TopBar />
      <main className="g-stack g-after-top">
        {flute ? (
          <>
            <FluteSheet flute={flute} title={t('share.received')} />
            {isFinished(flute) && <button type="button" className="g-main" onClick={remake}>{t('share.remake')}</button>}
            <button type="button" className="g-second" onClick={keep}>{t('share.keep')}</button>
          </>
        ) : (
          <>
            <h1>{t('share.broken_title')}</h1>
            <p>{t('share.broken')}</p>
            <Link className="g-main" to="/">{t('share.home')}</Link>
          </>
        )}
      </main>
    </div>
  )
}

export default SharedPage
