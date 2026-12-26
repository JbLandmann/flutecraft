import { Link, Navigate, useNavigate, useOutletContext } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import BaseProblem from '../../components/Site/BaseProblem'
import Tuner from '../../components/Tuner/Tuner'
import { useNoteName } from '../../hooks/useNoteName'
import { SCALES, getSemitones, isBasePossible, isPlayable, isTubeComplete, readBaseNote } from '../../utils/drilling'
import { parseNumericInput, sanitizeNumericInput } from '../../utils/inputHelpers'
import Why from './Why'

function NotePage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const noteName = useNoteName()
  const { flute, updateFlute } = useOutletContext()
  if (!isTubeComplete(flute)) return <Navigate to="/tube" replace />

  // Changer la note ou la gamme rendrait faux les trous déjà percés
  const locked = flute.holes.length > 0 || flute.draft !== null
  const base = readBaseNote(flute)
  const possible = isBasePossible(flute)
  const nextTry = flute.tries.findIndex((value) => !isPlayable(parseNumericInput(value)))
  const setTry = (index, value) => updateFlute({ tries: flute.tries.map((old, i) => (i === index ? value : old)) })
  const scales = flute.semitones ? [...Object.keys(SCALES), 'custom'] : Object.keys(SCALES)
  const scaleNotes = (scale) =>
    [0, ...getSemitones({ ...flute, scale })].map((semitones) => noteName(base.frequency * Math.pow(2, semitones / 12))).join(', ')

  return (
    <div className="g-stack">
      <h1>{t('guide.note.title')}</h1>
      <p>{t('guide.note.intro')}</p>
      <p>{t('guide.note.existing')} <Link to="/atelier">{t('guide.note.existing_link')}</Link></p>
      <div className="g-tries">
        {flute.tries.map((value, index) => (
          <label key={index}>
            {t('guide.note.try', { number: index + 1 })}
            <input
              inputMode="decimal"
              autoComplete="off"
              disabled={locked}
              value={value}
              onChange={(event) => setTry(index, sanitizeNumericInput(event.target.value))}
            />
          </label>
        ))}
      </div>
      {!locked && nextTry >= 0 && (
        <Tuner onNote={(frequency) => setTry(nextTry, sanitizeNumericInput(frequency.toFixed(1)))} />
      )}
      {!locked && nextTry < 0 && (
        <button type="button" className="g-second" onClick={() => updateFlute({ tries: ['', '', ''] })}>
          {t('guide.note.again')}
        </button>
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
      {base && <BaseProblem flute={flute} />}
      <Why topic="base" />

      {base && possible && (
        <>
          <h2>{t('guide.note.scale_title')}</h2>
          {scales.map((scale) => (
            <button
              key={scale}
              type="button"
              className="g-card"
              aria-pressed={flute.scale === scale}
              disabled={locked}
              onClick={() => scale !== flute.scale && updateFlute({ scale, diameters: null })}
            >
              <strong>{t(`guide.note.${scale}`)}</strong>
              <span>{scaleNotes(scale)}</span>
            </button>
          ))}
          <Why topic="scale" />
          {locked && <p>{t('guide.note.locked')}</p>}
          <button type="button" className="g-main" onClick={() => navigate('/percer')}>
            {t(locked ? 'guide.note.resume' : 'guide.note.next')}
          </button>
        </>
      )}
    </div>
  )
}

export default NotePage
