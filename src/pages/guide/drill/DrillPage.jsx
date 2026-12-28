import { useEffect, useState } from 'react'
import { Link, Navigate, useOutletContext } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import FluteBar from '../../../components/flute/FluteBar'
import HoleCorrections from '../../../components/flute/HoleCorrections'
import OvalFields from '../../../components/flute/OvalFields'
import { adviseHole } from '../../../flute/advice'
import { finishDraft } from '../../../flute/edit'
import { readBaseNote, readTube } from '../../../flute/flute'
import { planHoles, previewPosition } from '../../../flute/plan'
import { isReadyToDrill } from '../../../flute/tube'
import { useFluteNotes } from '../../../hooks/useNoteName'
import DoneStep from './DoneStep'
import DrillStep from './DrillStep'
import FluteColumn from './FluteColumn'
import PlayStep from './PlayStep'
import WidenStep from './WidenStep'

function DrillPage() {
  const { t, i18n } = useTranslation()
  const fluteNotes = useFluteNotes()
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
  // Dernier trou terminé : la flûte se vérifie en entier, une fois
  if (index === holes.length) return <Navigate to={flute.drilled ? '/fiche' : '/verifier'} replace />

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
  const note = fluteNotes(flute)[rank + 1]
  const below = { ...flute, holes: flute.holes.slice(0, rank) }
  const advice = draft?.frequency ? adviseHole(below, draft, target) : null
  const cents = advice ? Math.round(advice.cents) : 0
  const stale = flute.holes.flatMap((hole, i) => (hole.replay ? [String(i + 1)] : []))
  const setDraft = (changes) => updateFlute({ draft: { ...draft, ...changes } })

  const stateOf = (hole, i) => {
    if (i === index) return draft ? 'next drilled' : 'next'
    return hole.finished ? 'finished' : 'waiting'
  }

  const played = (frequency) => {
    const { widenTo } = adviseHole(below, { ...draft, frequency }, target)
    setDraft({ frequency, step: widenTo ? 'widen' : 'done' })
  }
  const keepHole = () => updateFlute(finishDraft(flute))
  const goBack = () => {
    if (step === 'play') {
      updateFlute({ draft: null })
    } else {
      setDraft({ step: 'play', frequency: null })
    }
  }

  return (
    <div className="g-drill">
      <div className="g-lying">
        <FluteBar ruler holes={holes.map((hole, i) => ({ ...hole, state: stateOf(hole, i) }))} length={tube.length} label={t('guide.drill.flute_label', { number: index + 1, position: holes[index].position })} />
      </div>
      <FluteColumn holes={holes} current={index} drilled={draft !== null} length={tube.length} />
      <div className="g-stack g-step">
        <h1>{t('guide.drill.title', { number: rank + 1, total: holes.length, note })}</h1>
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
              note={note}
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
            note={note}
            plannedDiameter={plannedDiameter}
            onWidened={(diameter) => setDraft({ step: 'play', diameter, oval: undefined, frequency: null })}
            onKeep={() => setDraft({ step: 'done' })}
          />
        )}
        {step === 'done' && (
          <DoneStep cents={cents} next={isLast ? null : index + 2} onNext={keepHole} />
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
