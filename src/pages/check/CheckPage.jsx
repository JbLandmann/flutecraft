import { useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import NumberField from '../../components/fields/NumberField'
import WidenButton from '../../components/flute/WidenButton'
import TopBar from '../../components/layout/TopBar'
import Tuner from '../../components/sound/Tuner'
import { IN_TUNE_CENTS } from '../../flute/advice'
import { checkErrors, checkTarget, doubtCheckedNote, findRetouch, finishCheck, retouchHole } from '../../flute/finalCheck'
import { isFinished } from '../../flute/flute'
import { isDrillSize, roundTenth } from '../../flute/numbers'
import { isReadyToDrill } from '../../flute/tube'
import { useFluteNotes } from '../../hooks/useNoteName'
import { useRefusals } from '../../hooks/useRefusals'
import { useFlutes } from '../../storage/useFlutes'

const signed = (cents) => (cents > 0 ? `+${cents}` : `${cents}`.replace('-', '−'))

// Un seul trou à la fois, du bas vers le haut : retoucher l'un change les notes au-dessus
function Retouch({ flute, retouch, onWidened, onReplay, onKeep }) {
  const { t } = useTranslation()
  const { index, kind, cents, widenTo } = retouch
  return (
    <>
      <p className="g-lead" role="status">{t(kind === 'widen' && !isDrillSize(widenTo) ? 'check.file' : `check.${kind}`, { number: index + 1, cents: Math.abs(cents), diameter: widenTo })}</p>
      {kind === 'high' && <p>{t('guide.drill.lower_it')}</p>}
      {kind === 'widen'
        ? <WidenButton key={index} flute={flute} hole={flute.holes[index]} widenTo={widenTo} onWidened={onWidened} />
        : <button type="button" className="g-main" onClick={onReplay}>{t('check.replay', { number: index + 1 })}</button>}
      <button type="button" className="g-link" onClick={onKeep}>{t('guide.drill.keep')}</button>
    </>
  )
}

// La flûte finie, rejouée en entier : percer les trous du haut a changé les notes du bas
function CheckPage() {
  const { t } = useTranslation()
  const fluteNotes = useFluteNotes()
  const { current: flute, update } = useFlutes()
  const refusals = useRefusals(flute)
  const [notes, setNotes] = useState(() => Array(flute.holes.length + 1).fill(null))
  const [kept, setKept] = useState([])
  // Note entendue mais étonnante : { index, frequency, kind }. On la fait rejouer, sans l'interdire
  const [doubt, setDoubt] = useState(null)
  // Change à chaque « je rejoue », pour relancer l'écoute sans autre appui
  const [round, setRound] = useState(0)
  if (!isReadyToDrill(flute) || !isFinished(flute)) return <Navigate to="/fiche" replace />

  const names = fluteNotes(flute)
  const next = notes.indexOf(null)
  const done = next < 0
  const left = notes.filter((note) => note === null).length
  const errors = checkErrors(flute, notes)
  const retouch = done ? findRetouch(flute, kept) : null
  const openHoles = (index) => (index < 2 ? t(`check.open_${index}`) : t('check.open_many', { number: index }))

  const record = (index, frequency) => {
    const heard = notes.map((note, i) => (i === index ? roundTenth(frequency) : note))
    setDoubt(null)
    setNotes(heard)
    // La flûte ne change qu'une fois tout rejoué : s'arrêter en route ne mélange pas les notes
    if (!heard.includes(null)) update(finishCheck(flute, heard))
  }
  const hear = (frequency) => {
    const kind = doubtCheckedNote(flute, notes, next, frequency)
    if (kind) setDoubt({ index: next, frequency: roundTenth(frequency), kind })
    else record(next, frequency)
  }
  const replay = (heard) => {
    setNotes(heard)
    setDoubt(null)
    setRound(round + 1)
  }

  return (
    <div className="g-page">
      <TopBar />
      <main className="g-two">
        <div className="g-stack">
          <h1>{t(done ? 'check.done_title' : 'check.title')}</h1>
          {!done && <p>{t('check.intro')}</p>}
          {!done && (
            <Tuner
              key={round}
              autoStart={round > 0}
              tries={left}
              target={checkTarget(flute, notes, next)}
              targetName={names[next]}
              title={<>{openHoles(next)}{' : '}{names[next]}</>}
              action={t(left === notes.length ? 'check.start' : 'check.go_on')}
              onEach={hear}
            />
          )}
          {doubt && (
            <div className="g-problem" role="status">
              <p className="g-warning">{t(`guide.drill.suspect_${doubt.kind}`)}</p>
              <button type="button" className="g-second" onClick={() => record(doubt.index, doubt.frequency)}>
                {t('guide.tuner.keep_middle', { frequency: doubt.frequency })}
              </button>
            </div>
          )}
          {retouch && (
            <Retouch
              flute={flute}
              retouch={retouch}
              onWidened={(diameter) => {
                const { changes, notes: heard } = retouchHole(flute, notes, retouch.index, diameter)
                update(changes)
                replay(heard)
              }}
              onReplay={() => replay(notes.map((note, i) => (i === retouch.index + 1 ? null : note)))}
              onKeep={() => setKept([...kept, retouch.index])}
            />
          )}
          {done && !retouch && (
            <p className="g-lead" role="status">{t(errors.every((cents) => Math.abs(cents) <= IN_TUNE_CENTS) ? 'check.good' : 'check.kept')}</p>
          )}
          <Link className={done && !retouch ? 'g-main' : 'g-second'} to="/fiche">{t(done ? 'guide.drill.see_sheet' : 'check.skip')}</Link>
        </div>
        <div className="g-stack">
          <table className="g-sheet g-check-notes">
            <thead>
              <tr>
                <th scope="col">{t('check.open')}</th>
                {['note', 'frequency', 'cents'].map((column) => <th key={column} scope="col">{t(`guide.sheet.${column}`)}</th>)}
              </tr>
            </thead>
            <tbody>
              {notes.map((note, index) => (
                <tr key={index}>
                  <th scope="row">{index === 0 ? t('check.none') : index === 1 ? '1' : t('check.range', { number: index })}</th>
                  <td>{names[index]}</td>
                  <td>
                    <NumberField
                      key={note ?? 'empty'}
                      aria-label={t('check.field', { holes: openHoles(index) })}
                      value={note}
                      check={refusals.frequency}
                      onCommit={(value) => record(index, value)}
                    />
                  </td>
                  <td className={errors[index] !== null && Math.abs(errors[index]) > IN_TUNE_CENTS ? 'g-warning' : undefined}>
                    {errors[index] === null ? '–' : signed(errors[index])}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="g-note">{t('check.typed')}</p>
        </div>
      </main>
    </div>
  )
}

export default CheckPage
