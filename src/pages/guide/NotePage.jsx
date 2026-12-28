import { useState } from 'react'
import { Link, Navigate, useNavigate, useOutletContext } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import DecimalInput from '../../components/fields/DecimalInput'
import NoteHint from '../../components/fields/NoteHint'
import BaseProblem from '../../components/flute/BaseProblem'
import HoleSize from '../../components/flute/HoleSize'
import Tuner from '../../components/sound/Tuner'
import { setScale } from '../../flute/edit'
import { SCALES, getSemitones, readBaseNote } from '../../flute/flute'
import { parseNumericInput, sanitizeNumericInput } from '../../flute/numbers'
import { isTubeComplete } from '../../flute/tube'
import { useNoteName } from '../../hooks/useNoteName'
import { isPlayable, noteAbove } from '../../sound/pitch'
import Why from './Why'

function NotePage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const noteName = useNoteName()
  const { flute, updateFlute } = useOutletContext()
  // Essai à remplacer, ou null pour remplir le premier vide
  const [chosen, setChosen] = useState(null)
  if (!isTubeComplete(flute)) return <Navigate to="/tube" replace />

  // La note se corrige toujours ; la gamme ne se change plus ici une fois le perçage commencé
  const locked = flute.holes.length > 0 || flute.draft !== null
  const base = readBaseNote(flute)
  const firstEmpty = flute.tries.findIndex((value) => !isPlayable(parseNumericInput(value)))
  const nextTry = chosen ?? firstEmpty
  const empty = flute.tries.filter((value) => !isPlayable(parseNumericInput(value))).length
  const setTry = (index, value) => updateFlute({ tries: flute.tries.map((old, i) => (i === index ? value : old)) })
  const scales = flute.semitones ? [...Object.keys(SCALES), 'custom'] : Object.keys(SCALES)
  const scaleNotes = (scale) =>
    [0, ...getSemitones({ ...flute, scale })].map((semitones) => noteName(noteAbove(base.frequency, semitones))).join(', ')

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
        {flute.holes.length === 0 && (
          <p className="g-note">{t('guide.note.existing')} <Link to="/atelier">{t('guide.note.existing_link')}</Link></p>
        )}
        {base && (
          <div className="g-base">
            <strong>{noteName(base.frequency)}</strong>
            <span>
              {t('guide.note.median', { frequency: Math.round(base.frequency) })}
              <small>{t(base.steady ? 'guide.note.steady' : 'guide.note.unsteady')}</small>
            </span>
          </div>
        )}
        {base && <BaseProblem only="note" flute={flute} onChange={updateFlute} />}
      </div>
      {base && (
        <>
          <div className="g-two">
            <div className="g-stack">
              <h2>{t('guide.note.scale_title')}</h2>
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
                    <span>{scaleNotes(scale)}</span>
                  </button>
                ))}
              </div>
              <Why topic="scale" />
              {locked && <p>{t('guide.note.locked')}</p>}
            </div>
            <div className="g-stack">
              {!locked && (
                <>
                  <h2>{t('size.title')}</h2>
                  <HoleSize showPositions flute={flute} onChange={updateFlute} />
                  <Why topic="size" />
                </>
              )}
              <BaseProblem only="holes" flute={flute} onChange={updateFlute} />
            </div>
          </div>
          <div className="g-stack g-center">
            <button type="button" className="g-main" onClick={() => navigate('/percer')}>
              {t(locked ? 'guide.note.resume' : 'guide.note.next')}
            </button>
          </div>
        </>
      )}
    </div>
  )
}

export default NotePage
