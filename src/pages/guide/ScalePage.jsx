import { Navigate, useNavigate, useOutletContext } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import BaseProblem from '../../components/flute/BaseProblem'
import HoleSize from '../../components/flute/HoleSize'
import { setScale } from '../../flute/edit'
import { SCALES } from '../../flute/flute'
import { isDrillingStarted, isReadyToDrill } from '../../flute/tube'
import { useFluteNotes } from '../../hooks/useNoteName'
import Why from './Why'

function ScalePage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const fluteNotes = useFluteNotes()
  const { flute, updateFlute } = useOutletContext()
  if (!isReadyToDrill(flute)) return <Navigate to="/note" replace />

  // La gamme ne se change plus ici une fois le perçage commencé
  const locked = isDrillingStarted(flute)
  const scales = flute.semitones ? [...Object.keys(SCALES), 'custom'] : Object.keys(SCALES)

  return (
    <div className="g-two">
      <div className="g-stack">
        <h1>{t('guide.note.scale_title')}</h1>
        <div className="g-pair">
          {scales.map((scale) => (
            <button
              key={scale}
              type="button"
              className="g-card"
              aria-pressed={flute.scale === scale}
              disabled={locked}
              onClick={() => scale !== flute.scale && updateFlute(setScale(flute, scale))}
            >
              <strong>{t(`guide.note.${scale}`)}</strong>
              <span>{fluteNotes({ ...flute, scale }).join(', ')}</span>
            </button>
          ))}
        </div>
        <Why topic="scale" />
      </div>
      <div className="g-stack">
        {locked ? <p>{t('guide.note.locked')}</p> : (
          <>
            <h2>{t('size.title')}</h2>
            <HoleSize showPositions flute={flute} onChange={updateFlute} />
          </>
        )}
        <BaseProblem only="holes" flute={flute} onChange={updateFlute} />
        <button type="button" className="g-main" onClick={() => navigate('/percer')}>
          {t(locked ? 'guide.note.resume' : 'guide.note.next')}
        </button>
        {!locked && <Why topic="size" />}
      </div>
    </div>
  )
}

export default ScalePage
