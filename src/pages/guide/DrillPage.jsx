import { useState } from 'react'
import { Link, Navigate, useNavigate, useOutletContext } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import HoleCorrections from '../../components/Site/HoleCorrections'
import HoleSize from '../../components/Site/HoleSize'
import NoteHint from '../../components/Site/NoteHint'
import OvalFields from '../../components/Site/OvalFields'
import Tuner from '../../components/Tuner/Tuner'
import PitchGauge from '../../components/Tuner/PitchGauge'
import { useNoteName } from '../../hooks/useNoteName'
import { useRefusals } from '../../hooks/useRefusals'
import {
  IN_TUNE_CENTS, TOO_HIGH_CENTS, adviseHole, isPlayable, isReadyToDrill, planHoles, positionRange, readBaseNote, readTube,
  repeatsPreviousNote, suspectNote,
} from '../../utils/drilling'
import { parseNumericInput, sanitizeNumericInput } from '../../utils/inputHelpers'
import { playedHole } from '../../utils/workshop'
import FluteColumn from './FluteColumn'
import Why from './Why'

function DrillStep({ flute, index, hole, max, onDrilled, onChange }) {
  const { t } = useTranslation()
  const { pilot, plannedDiameter } = hole
  const [actual, setActual] = useState('')
  const [typing, setTyping] = useState(false)
  const typed = parseNumericInput(actual)
  // Dans le parcours, on perce du bas vers l'embouchure : pas plus bas que le trou d'avant
  const refusePosition = useRefusals(flute).position(index)
  let refused = null
  if (actual !== '') refused = typed > max ? t('guide.drill.bad_position', { min: positionRange(flute).min, max }) : refusePosition(typed)

  return (
    <>
      <p className="g-lead">{t('guide.drill.drill_at')}</p>
      <p className="g-big">{hole.position}<small> mm</small></p>
      <p>{t('guide.drill.drill_from', { diameter: pilot })}</p>
      <Why topic="pilot" />
      <button type="button" className="g-main" disabled={refused !== null} onClick={() => onDrilled(actual === '' ? hole.position : typed)}>
        {t('guide.drill.drilled')}
      </button>
      <details className="g-settings">
        <summary>{t('size.change', { diameter: plannedDiameter })}</summary>
        <HoleSize flute={flute} index={index} onChange={onChange} />
      </details>
      <details className="g-settings">
        <summary>{t('guide.drill.elsewhere')}</summary>
        <label>
          {t('guide.drill.actual_position')}
          <input
            inputMode="decimal"
            autoComplete="off"
            value={actual}
            onFocus={() => setTyping(true)}
            onBlur={() => setTyping(false)}
            onChange={(event) => setActual(sanitizeNumericInput(event.target.value))}
          />
        </label>
        {refused && !typing && <p className="g-warning" role="status">{refused}</p>}
      </details>
    </>
  )
}

function PlayStep({ flute, number, target, onPlayed }) {
  const { t } = useTranslation()
  const [typed, setTyped] = useState('')
  const frequency = parseNumericInput(typed)
  const usable = isPlayable(frequency)
  let suspect = null
  if (usable) suspect = repeatsPreviousNote(flute, number - 1, frequency) ? 'closed' : suspectNote(frequency, target)

  return (
    <>
      <p className="g-lead">{t(number === 1 ? 'guide.drill.play_one' : 'guide.drill.play', { number })}</p>
      <Tuner target={target} onNote={(heard) => setTyped(sanitizeNumericInput(heard.toFixed(1)))} />
      <NoteHint values={[typed]}>
        <label className="g-heard">
          {t('guide.drill.heard', { target: Math.round(target) })}
          <span className="g-unit" data-unit="Hz">
            <input inputMode="decimal" autoComplete="off" value={typed} onChange={(event) => setTyped(sanitizeNumericInput(event.target.value))} />
          </span>
        </label>
      </NoteHint>
      {suspect && <p className="g-warning" role="status">{t(`guide.drill.suspect_${suspect}`)}</p>}
      <button type="button" className={usable ? 'g-main' : 'g-second'} disabled={!usable} onClick={() => onPlayed(frequency)}>
        {t(suspect ? 'guide.drill.validate_anyway' : 'guide.drill.validate')}
      </button>
      <Why topic="breath" />
    </>
  )
}

function DrillPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const noteName = useNoteName()
  const { flute, updateFlute } = useOutletContext()
  if (!isReadyToDrill(flute)) return <Navigate to="/note" replace />

  const holes = planHoles(flute)
  const index = flute.holes.length
  if (index === holes.length) return <Navigate to="/fiche" replace />

  const { draft } = flute
  const tube = readTube(flute)
  const isLast = index === holes.length - 1
  const { target, pilot, plannedDiameter } = holes[index]

  // Avant le premier trou, un plan impossible vient des mesures ; ensuite, des trous précédents
  if (holes[index].position === null) {
    return (
      <div className="g-stack">
        <h1>{t('guide.drill.no_place_title')}</h1>
        <p>
          {t(index ? 'guide.drill.no_place_next' : 'guide.drill.no_place_first', {
            length: tube.length, bore: tube.innerDiameter, wall: tube.wallThickness, frequency: Math.round(readBaseNote(flute).frequency),
          })}
        </p>
        <Link className="g-main" to="/tube">{t('guide.drill.check_tube')}</Link>
        {index > 0 && <Link className="g-second" to="/fiche">{t('guide.drill.see_sheet')}</Link>}
        <HoleCorrections flute={flute} onChange={updateFlute} />
      </div>
    )
  }

  const step = draft?.step ?? 'drill'
  const advice = draft?.frequency ? adviseHole(flute, draft, target) : null
  const cents = advice ? Math.round(advice.cents) : 0
  const inTune = Math.abs(cents) <= IN_TUNE_CENTS
  const tooHigh = cents > TOO_HIGH_CENTS
  const verdict = inTune ? 'good' : tooHigh ? 'over' : cents > 0 ? 'high' : 'low'
  const setDraft = (changes) => updateFlute({ draft: { ...draft, ...changes } })

  const played = (frequency) => {
    const { widenTo } = adviseHole(flute, { ...draft, frequency }, target)
    setDraft({ frequency, step: widenTo ? 'widen' : 'done' })
  }
  const keepHole = () => {
    updateFlute({ holes: [...flute.holes, playedHole(draft, draft.frequency)], draft: null })
    if (isLast) navigate('/fiche')
  }
  const goBack = () => {
    if (step === 'play') {
      updateFlute({ draft: null })
    } else {
      setDraft({ step: 'play', frequency: null })
    }
  }

  return (
    <div className="g-drill">
      <FluteColumn holes={holes} current={index} drilled={draft !== null} length={tube.length} />
      <div className="g-stack">
        <h1>{t('guide.drill.title', { number: index + 1, total: holes.length, note: noteName(target) })}</h1>
        {step === 'drill' && (
          <DrillStep
            key={index}
            flute={flute}
            index={index}
            hole={holes[index]}
            max={index ? flute.holes[index - 1].position : positionRange(flute).max}
            onDrilled={(position) => updateFlute({ draft: { step: 'play', position, diameter: pilot, frequency: null } })}
            onChange={updateFlute}
          />
        )}
        {step === 'play' && (
          <>
            <PlayStep flute={flute} number={index + 1} target={target} onPlayed={played} />
            <details className="g-settings">
              <summary>{t('workshop.oval.question')}</summary>
              <OvalFields flute={flute} index={index} hole={draft} onChange={updateFlute} />
            </details>
          </>
        )}
        {step === 'widen' && (
          <>
            <p className="g-lead">{t('guide.drill.widen_to')}</p>
            <p className="g-big">{t('guide.number', { value: advice.widenTo })}<small> mm</small></p>
            <PitchGauge cents={cents} />
            <p>{t('guide.drill.missing', { cents: Math.abs(cents), note: noteName(target) })}</p>
            {advice.widenTo > plannedDiameter + 1 && <p>{t('size.beyond', { diameter: plannedDiameter })}</p>}
            <Why topic="cent" />
            <button type="button" className="g-main" onClick={() => setDraft({ step: 'play', diameter: advice.widenTo, oval: undefined, frequency: null })}>
              {t('guide.drill.widened')}
            </button>
            <button type="button" className="g-link" onClick={() => setDraft({ step: 'done' })}>{t('guide.drill.keep')}</button>
          </>
        )}
        {step === 'done' && (
          <>
            <p className="g-verdict" role="status">{t(`guide.drill.verdict_${verdict}`)}</p>
            <PitchGauge cents={cents} />
            <p>
              {t(cents === 0 ? 'guide.drill.exact' : cents > 0 ? 'guide.drill.over' : 'guide.drill.under', { cents: Math.abs(cents) })}
              {' '}
              {tooHigh ? t('guide.drill.too_high') : !isLast && t('guide.drill.next_adjusts')}
            </p>
            <button type="button" className="g-main" onClick={keepHole}>
              {isLast ? t('guide.drill.see_sheet') : t('guide.drill.next_hole', { number: index + 2 })}
            </button>
          </>
        )}
        {step !== 'drill' && (
          <button type="button" className="g-link" onClick={goBack}>
            {t(step === 'play' ? 'guide.drill.back' : 'guide.drill.replay')}
          </button>
        )}
        <HoleCorrections flute={flute} onChange={updateFlute} />
      </div>
    </div>
  )
}

export default DrillPage
