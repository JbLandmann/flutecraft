import { useEffect, useState } from 'react'
import { Link, Navigate, useNavigate, useOutletContext } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import Confidence from '../../components/Site/Confidence'
import HoleCorrections from '../../components/Site/HoleCorrections'
import HoleSize from '../../components/Site/HoleSize'
import NoteHint from '../../components/Site/NoteHint'
import OvalFields from '../../components/Site/OvalFields'
import SizeField from '../../components/Site/SizeField'
import Tuner from '../../components/Tuner/Tuner'
import PitchGauge from '../../components/Tuner/PitchGauge'
import { useNoteName } from '../../hooks/useNoteName'
import { useRefusals } from '../../hooks/useRefusals'
import {
  IN_TUNE_CENTS, TOO_HIGH_CENTS, adviseHole, isPlayable, isReadyToDrill, planHoles, positionRange, previewPosition, readBaseNote, readTube,
  repeatsPreviousNote, suspectNote,
} from '../../utils/drilling'
import { parseNumericInput, sanitizeNumericInput } from '../../utils/inputHelpers'
import { finishDraft } from '../../utils/workshop'
import FluteColumn from './FluteColumn'
import Why from './Why'

// Au-delà, changer la taille du trou ne suffit sans doute plus à atteindre la note
const RECOVERABLE_CENTS = 100
// Écart avec la position conseillée qui ressemble à une faute de frappe, en mm
const TYPO_DISTANCE = 30
// En deçà, la position est celle prévue pour un autre trou, en mm
const SAME_PLACE = 5

// Ce que change une position réelle différente de celle conseillée, et le doute éventuel
function ActualPosition({ flute, index, planned, position }) {
  const { t } = useTranslation()
  const refusals = useRefusals(flute)
  const refused = refusals.position(position)
  if (refused) return <p className="g-warning" role="status">{refused}</p>

  const early = planHoles(flute).findIndex((hole, i) => i > index && hole.position !== null && Math.abs(hole.position - position) <= SAME_PLACE)
  if (early >= 0 && Math.abs(position - planned) > SAME_PLACE) {
    return <p className="g-warning" role="status">{t('guide.drill.early', { number: early + 1, current: index + 1 })}</p>
  }

  const { rank, cents } = previewPosition(flute, position)
  let doubt = refusals.doubtPosition(index)(position)
  if (!doubt && Math.abs(position - planned) > TYPO_DISTANCE) doubt = t('workshop.doubt.far', { position, planned })
  let effect = 'same'
  if (position < positionRange(flute).min) effect = 'unknown'
  else if (Math.abs(cents) > RECOVERABLE_CENTS) effect = cents > 0 ? 'far_higher' : 'far_lower'
  else if (Math.abs(cents) > IN_TUNE_CENTS / 2) effect = cents > 0 ? 'higher' : 'lower'

  return (
    <div role="status">
      {doubt && <p className="g-warning">{doubt} {t('guide.drill.confirm', { position })}</p>}
      {rank < index && <p>{t('guide.drill.reordered', { number: rank + 1 })}</p>}
      <p>{t(`guide.drill.effect.${effect}`, { cents: Math.abs(cents) })}</p>
    </div>
  )
}

function DrillStep({ flute, index, hole, onDrilled, onChange }) {
  const { t } = useTranslation()
  const { pilot, plannedDiameter } = hole
  const [actual, setActual] = useState('')
  const [drill, setDrill] = useState(null)
  const [typing, setTyping] = useState(false)
  const typed = parseNumericInput(actual)
  const refusals = useRefusals(flute)
  const position = actual === '' ? hole.position : typed
  const impossible = refusals.position(position) !== null
  const used = drill ?? pilot

  return (
    <>
      <p className="g-lead">{t('guide.drill.drill_at')}</p>
      <p className="g-big">{hole.position}<small> mm</small></p>
      <p>{t(`guide.drill.drill_from_${flute.type}`)}</p>
      <p className="g-tool">{t('guide.drill.with')} <strong>{t('guide.number', { value: pilot })} mm</strong></p>
      <p>{t('guide.drill.before')}</p>
      <button type="button" className="g-main" disabled={impossible} onClick={() => onDrilled(position, used)}>
        {t('guide.drill.drilled', { position: impossible ? hole.position : position, diameter: used })}
      </button>
      <details className="g-settings">
        <summary>{t('guide.drill.elsewhere')}</summary>
        <SizeField label={t('guide.drill.used')} value={used} check={refusals.diameter} onCommit={setDrill} />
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
        {actual !== '' && !typing && <ActualPosition flute={flute} index={index} planned={hole.position} position={typed} />}
      </details>
      <details className="g-settings">
        <summary>{t('size.change', { diameter: plannedDiameter })}</summary>
        <HoleSize flute={flute} index={index} onChange={onChange} />
      </details>
      <Confidence flute={flute} />
      <Why topic="pilot" seen={index > 0} />
    </>
  )
}

function WidenStep({ flute, index, hole, advice, cents, note, plannedDiameter, onWidened, onKeep }) {
  const { t } = useTranslation()
  const refusals = useRefusals(flute)
  const [drill, setDrill] = useState(null)
  const used = drill ?? advice.widenTo
  const check = (diameter) => refusals.diameter(diameter) ?? (diameter < hole.diameter ? t('guide.drill.not_smaller', { diameter: hole.diameter }) : null)

  return (
    <>
      <p className="g-lead">{t('guide.drill.widen_to')}</p>
      <p className="g-big">{t('guide.number', { value: advice.widenTo })}<small> mm</small></p>
      <PitchGauge cents={cents} />
      <p>{t('guide.drill.missing', { cents: Math.abs(cents), note })}</p>
      {advice.widenTo > plannedDiameter + 1 && <p>{t('size.beyond', { diameter: plannedDiameter })}</p>}
      <button type="button" className="g-main" onClick={() => onWidened(used)}>{t('guide.drill.widened', { diameter: used })}</button>
      <details className="g-settings">
        <summary>{t('guide.drill.other_drill')}</summary>
        <p>{t('guide.drill.other_drill_hint')}</p>
        <SizeField label={t('guide.drill.real_size')} value={used} check={check} onCommit={setDrill} />
      </details>
      <button type="button" className="g-link" onClick={onKeep}>{t('guide.drill.keep')}</button>
      <Why topic="cent" seen={index > 0} />
    </>
  )
}

function PlayStep({ flute, number, target, seen, autoStart, onHeard, onPlayed }) {
  const { t } = useTranslation()
  const [typed, setTyped] = useState('')
  const frequency = parseNumericInput(typed)
  const usable = isPlayable(frequency)
  let suspect = null
  if (usable) suspect = repeatsPreviousNote(flute, number - 1, frequency) ? 'closed' : suspectNote(frequency, target)

  return (
    <>
      <p className="g-lead">{t(number === 1 ? 'guide.drill.play_one' : 'guide.drill.play', { number })}</p>
      <Tuner
        target={target}
        autoStart={autoStart}
        onStart={() => setTyped('')}
        onNote={(heard) => {
          onHeard()
          setTyped(sanitizeNumericInput(heard.toFixed(1)))
        }}
      />
      <NoteHint values={[typed]}>
        <label className="g-heard">
          {t('guide.drill.heard', { target: Math.round(target) })}
          <span className="g-unit" data-unit="Hz">
            <input inputMode="decimal" autoComplete="off" value={typed} onChange={(event) => setTyped(sanitizeNumericInput(event.target.value))} />
          </span>
        </label>
      </NoteHint>
      {suspect && <p className="g-warning" role="status">{t(`guide.drill.suspect_${suspect}`)}</p>}
      <button type="button" className={usable && !suspect ? 'g-main' : 'g-second'} disabled={!usable} onClick={() => onPlayed(frequency)}>
        {t(suspect ? 'guide.drill.validate_anyway' : 'guide.drill.validate')}
      </button>
      <Why topic="breath" seen={seen} />
    </>
  )
}

function DrillPage() {
  const { t, i18n } = useTranslation()
  const navigate = useNavigate()
  const noteName = useNoteName()
  const { flute, updateFlute } = useOutletContext()
  // Note écoutée au micro sur ce trou : « je rejoue » relance alors l'écoute sans autre appui
  const [byMicrophone, setByMicrophone] = useState(false)
  const stage = `${flute.holes.length}-${flute.draft?.step ?? 'drill'}`
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [stage])
  if (!isReadyToDrill(flute)) return <Navigate to="/note" replace />

  const holes = planHoles(flute)
  const index = flute.holes.length
  if (index === holes.length) return <Navigate to="/fiche" replace />

  const { draft } = flute
  const tube = readTube(flute)
  const isLast = index === holes.length - 1
  const { plannedDiameter } = holes[index]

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
  // Un trou percé plus bas que d'autres se joue avant eux, avec sa propre note visée
  const { rank, target } = draft ? previewPosition(flute, draft.position) : { rank: index, target: holes[index].target }
  const below = { ...flute, holes: flute.holes.slice(0, rank) }
  const advice = draft?.frequency ? adviseHole(below, draft, target) : null
  const cents = advice ? Math.round(advice.cents) : 0
  const inTune = Math.abs(cents) <= IN_TUNE_CENTS
  const tooHigh = cents > TOO_HIGH_CENTS
  const verdict = inTune ? 'good' : tooHigh ? 'over' : cents > 0 ? 'high' : 'low'
  const stale = flute.holes.flatMap((hole, i) => (hole.replay ? [String(i + 1)] : []))
  const setDraft = (changes) => updateFlute({ draft: { ...draft, ...changes } })

  const played = (frequency) => {
    const { widenTo } = adviseHole(below, { ...draft, frequency }, target)
    setDraft({ frequency, step: widenTo ? 'widen' : 'done' })
  }
  const keepHole = () => {
    updateFlute(finishDraft(flute))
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
        <h1>{t('guide.drill.title', { number: rank + 1, total: holes.length, note: noteName(target) })}</h1>
        {stale.length > 0 && (
          <p className="g-warning" role="status">
            {t('guide.drill.stale', { count: stale.length, numbers: new Intl.ListFormat(i18n.language).format(stale) })}
          </p>
        )}
        {step === 'drill' && (
          <DrillStep
            key={index}
            flute={flute}
            index={index}
            hole={holes[index]}
            onDrilled={(position, diameter) => {
              setByMicrophone(false)
              updateFlute({ draft: { step: 'play', position, diameter, frequency: null } })
            }}
            onChange={updateFlute}
          />
        )}
        {step === 'play' && (
          <>
            {rank < index && <p>{t('guide.drill.cover_above', { number: rank + 1 })}</p>}
            <PlayStep
              flute={flute}
              number={rank + 1}
              target={target}
              seen={index > 0}
              autoStart={byMicrophone}
              onHeard={() => setByMicrophone(true)}
              onPlayed={played}
            />
            <details className="g-settings">
              <summary>{t('workshop.oval.question')}</summary>
              <OvalFields flute={flute} index={index} hole={draft} onChange={updateFlute} />
            </details>
          </>
        )}
        {step === 'widen' && (
          <WidenStep
            flute={flute}
            index={index}
            hole={draft}
            advice={advice}
            cents={cents}
            note={noteName(target)}
            plannedDiameter={plannedDiameter}
            onWidened={(diameter) => setDraft({ step: 'play', diameter, oval: undefined, frequency: null })}
            onKeep={() => setDraft({ step: 'done' })}
          />
        )}
        {step === 'done' && (
          <>
            <p className="g-verdict" role="status">{t(`guide.drill.verdict_${verdict}`)}</p>
            <PitchGauge cents={cents} />
            <p>
              {t(cents === 0 ? 'guide.drill.exact' : cents > 0 ? 'guide.drill.over' : 'guide.drill.under', { count: Math.abs(cents) })}
              {' '}
              {tooHigh ? t('guide.drill.too_high') : !isLast && t('guide.drill.next_adjusts')}
            </p>
            {cents > IN_TUNE_CENTS && <p>{t('guide.drill.lower_it')}</p>}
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
        <HoleCorrections key={stage} flute={flute} onChange={updateFlute} />
      </div>
    </div>
  )
}

export default DrillPage
