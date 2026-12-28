import { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import FluteSheet from '../../components/flute/FluteSheet'
import HoleCorrections from '../../components/flute/HoleCorrections'
import TopBar from '../../components/layout/TopBar'
import { settleDraft } from '../../flute/edit'
import { isFinished } from '../../flute/flute'
import { copyAsModel, encodeFlute } from '../../flute/record'
import { isReadyToDrill } from '../../flute/tube'
import { useFlutes } from '../../storage/useFlutes'

function ShareLink({ flute }) {
  const { t } = useTranslation()
  const [status, setStatus] = useState(null)
  const link = `${window.location.origin}${window.location.pathname}#/partage/${encodeFlute(flute)}`

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link)
      setStatus('copied')
    } catch {
      setStatus('manual')
    }
  }

  return (
    <div className="g-share">
      <button type="button" className="g-second" onClick={copy}>{t('share.copy')}</button>
      {status && <p role="status">{t(`share.${status}`)}</p>}
      {status && (
        <input readOnly aria-label={t('share.link')} value={link} onFocus={(event) => event.target.select()} />
      )}
      <p className="g-note">{t('share.hint')}</p>
    </div>
  )
}

function SheetPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { current, add, update } = useFlutes()
  // La copie devient la flûte ouverte avant le changement de page : elle n'a pas encore de fiche
  const [leaving, setLeaving] = useState(false)
  if (leaving) return null
  if (!isReadyToDrill(current)) return <Navigate to="/" replace />
  // Un trou joué dans le parcours compte, même s'il n'est pas encore validé
  const flute = settleDraft(current)
  if (flute.holes.length === 0) return <Navigate to="/" replace />

  const workshop = current.mode === 'workshop'
  const remake = () => {
    setLeaving(true)
    add({ ...copyAsModel(flute), mode: current.mode })
    navigate(workshop ? '/atelier' : '/tube')
  }

  return (
    <div className="g-page">
      <TopBar />
      <main className="g-two">
        <div className="g-stack"><FluteSheet flute={flute} /></div>
        <div className="g-stack">
          <HoleCorrections flute={flute} onChange={(changes) => update({ holes: flute.holes, draft: flute.draft, ...changes })} />
          {isFinished(flute) && (
            <Link className={flute.drilled ? 'g-second' : 'g-main'} to="/verifier">{t(flute.drilled ? 'check.again' : 'check.open_page')}</Link>
          )}
          {isFinished(flute) && (
            <button type="button" className={flute.drilled ? 'g-main' : 'g-second'} onClick={remake}>{t('guide.sheet.remake')}</button>
          )}
          <Link className="g-second" to={workshop || isFinished(flute) ? '/atelier' : '/percer'}>
            {t(workshop || isFinished(flute) ? 'guide.sheet.to_workshop' : 'guide.note.resume')}
          </Link>
          <button type="button" className="g-second" onClick={() => window.print()}>{t('guide.sheet.print')}</button>
          <ShareLink flute={flute} />
        </div>
      </main>
    </div>
  )
}

export default SheetPage
