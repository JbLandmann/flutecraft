import { useState } from 'react'
import { Link, Navigate, useNavigate, useOutletContext } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import DecimalInput from '../../components/fields/DecimalInput'
import NoteHint from '../../components/fields/NoteHint'
import BaseProblem from '../../components/flute/BaseProblem'
import Tuner from '../../components/sound/Tuner'
import { readBaseNote } from '../../flute/flute'
import { parseNumericInput, sanitizeNumericInput } from '../../flute/numbers'
import { isDrillingStarted, isTubeComplete } from '../../flute/tube'
import { useNoteName } from '../../hooks/useNoteName'
import { isPlayable } from '../../sound/pitch'
import Why from './Why'

function NotePage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const noteName = useNoteName()
  const { flute, updateFlute } = useOutletContext()
  // Essai à remplacer, ou null pour remplir le premier vide
  const [chosen, setChosen] = useState(null)
  if (!isTubeComplete(flute)) return <Navigate to="/tube" replace />

  const locked = isDrillingStarted(flute)
  const base = readBaseNote(flute)
  const firstEmpty = flute.tries.findIndex((value) => !isPlayable(parseNumericInput(value)))
  const nextTry = chosen ?? firstEmpty
  const empty = flute.tries.filter((value) => !isPlayable(parseNumericInput(value))).length
  const setTry = (index, value) => updateFlute({ tries: flute.tries.map((old, i) => (i === index ? value : old)) })

  return (
    <div className="g-stack">
      <div className="g-opening">
        <div>
          <h1>{t('guide.note.title')}</h1>
          {flute.holes.length > 0 && <p><strong>{t('guide.note.cover')}</strong></p>}
        </div>
        <Why topic="base" />
      </div>
      {/* D'abord le bouton : les cases se remplissent seules, elles ne sont pas à remplir */}
      <div className="g-stack g-center">
        {nextTry >= 0 && (
          <Tuner
            key={chosen === null ? 'next' : `again${chosen}`}
            autoStart={chosen !== null}
            tries={chosen === null ? empty : 1}
            onEach={(frequency) => {
              setChosen(null)
              setTry(nextTry, sanitizeNumericInput(frequency.toFixed(1)))
            }}
          />
        )}
        {!locked && nextTry < 0 && (
          <button type="button" className="g-second" onClick={() => updateFlute({ tries: ['', '', ''] })}>
            {t('guide.note.again')}
          </button>
        )}
        {nextTry >= 0 && <p>{t('guide.note.intro')}</p>}
        <NoteHint values={flute.tries}>
          <div className="g-tries">
            {flute.tries.map((value, index) => (
              <div key={index}>
                <label>
                  {t('guide.note.try', { number: index + 1 })}
                  <DecimalInput value={value} onText={(text) => setTry(index, text)} />
                </label>
                {isPlayable(parseNumericInput(value)) && (
                  <button type="button" className="g-link" aria-label={t('guide.note.replay_try', { number: index + 1 })} onClick={() => setChosen(index)}>
                    {t('guide.note.replay')}
                  </button>
                )}
              </div>
            ))}
          </div>
        </NoteHint>
        {nextTry >= 0 && <p className="g-note">{t('guide.note.typed')}</p>}
        {base && (
          <div className="g-base">
            <strong>{noteName(base.frequency)}</strong>
            <span>
              {t('guide.note.median', { frequency: Math.round(base.frequency) })}
              <small>{t(base.steady ? 'guide.note.steady' : 'guide.note.unsteady')}</small>
            </span>
          </div>
        )}
        {base && (
          <>
            {/* Perçage commencé : corriger la note peut aussi priver de place les trous restants */}
            <BaseProblem only={locked ? undefined : 'note'} flute={flute} onChange={updateFlute} />
            <button type="button" className="g-main" onClick={() => navigate(locked ? '/percer' : '/gamme')}>
              {t(locked ? 'guide.note.resume' : 'guide.note.choose')}
            </button>
          </>
        )}
        {flute.holes.length === 0 && (
          <p className="g-note">{t('guide.note.existing')} <Link to="/atelier">{t('guide.note.existing_link')}</Link></p>
        )}
      </div>
    </div>
  )
}

export default NotePage
