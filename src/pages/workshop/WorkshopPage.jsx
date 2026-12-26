import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import BaseProblem from '../../components/Site/BaseProblem'
import Explanation from '../../components/Site/Explanation'
import FluteBar from '../../components/Site/FluteBar'
import TopBar from '../../components/Site/TopBar'
import TubeProblem from '../../components/Site/TubeProblem'
import Tuner from '../../components/Tuner/Tuner'
import { useFlutes } from '../../hooks/useFlutes'
import { useNoteName } from '../../hooks/useNoteName'
import { usePersistentState } from '../../hooks/usePersistentState'
import {
  EMPTY_FLUTE, SCALES, TUBE_FIELDS, getSemitones, findThinWall, findTubeProblem, isReadyToDrill, isTubeComplete, isTubeFilled, readBaseNote, readTube,
} from '../../utils/drilling'
import { sanitizeNumericInput } from '../../utils/inputHelpers'
import { addHole, removeHole, setFrequency, settleDraft, workshopRows } from '../../utils/workshop'
import HoleTable from './HoleTable'

const MAX_UNDO = 50

function WorkshopPage() {
  const { t } = useTranslation()
  const noteName = useNoteName()
  const { current, update } = useFlutes()
  const [options, updateOptions] = usePersistentState('flutecraft-workshop', { explain: false })

  const flute = settleDraft(current)
  // Versions précédentes, pour rattraper une erreur sans tout ressaisir
  const [history, setHistory] = useState([])
  const change = (changes) => {
    setHistory([...history.slice(1 - MAX_UNDO), Object.fromEntries(Object.keys(EMPTY_FLUTE).map((key) => [key, flute[key]]))])
    update({ holes: flute.holes, draft: flute.draft, ...changes, mode: 'workshop' })
  }
  const undo = () => {
    update(history[history.length - 1])
    setHistory(history.slice(0, -1))
  }

  const ready = isReadyToDrill(flute)
  const base = readBaseNote(flute)
  const tubeProblem = isTubeFilled(flute) ? findTubeProblem(flute) : null
  const thinWall = isTubeFilled(flute) && !tubeProblem ? findThinWall(flute) : null
  const rows = ready ? workshopRows(flute) : []
  const next = rows.findIndex((row) => row.state === 'next')
  // Changer de gamme garde les trous percés, donc il en faut au moins autant
  const started = flute.holes.length + (flute.draft ? 1 : 0)
  const more = addHole(flute)
  const fewer = removeHole(flute)

  // Une seule case ici : les trois essais du parcours guidé reçoivent la même valeur
  const [first, second, third] = flute.tries
  const baseText = first === second && second === third ? first : String(base?.frequency ?? '').replace('.', ',')
  const setBase = (text) => change({ tries: [text, text, text] })

  // Le micro remplit la prochaine case attendue : la note du tube nu, puis chaque trou
  let listenFor = null
  if (isTubeComplete(flute) && !base) listenFor = 'base'
  else if (next >= 0 && rows[next].position !== null) listenFor = 'hole'
  const heard = (frequency) => {
    const rounded = Math.round(frequency * 10) / 10
    if (listenFor === 'base') setBase(sanitizeNumericInput(String(rounded)))
    else change(setFrequency(flute, next, rounded))
  }

  return (
    <div className="g-page wide">
      <TopBar explain={options.explain} onExplain={() => updateOptions({ explain: !options.explain })}>
        {flute.holes.length > 0 && ready && <Link className="g-sheet-link" to="/fiche">{t('guide.drill.see_sheet')}</Link>}
      </TopBar>
      <main className="g-workshop">
        <div className="g-heading">
          <h1>{base ? t(`guide.sheet.${flute.type}`, { note: noteName(base.frequency) }) : t('workshop.title')}</h1>
          <button type="button" className="g-second" disabled={history.length === 0} onClick={undo}>{t('workshop.undo')}</button>
        </div>
        <div className="g-measures">
          <label>
            {t('workshop.type')}
            <select value={flute.type} onChange={(event) => change({ type: event.target.value })}>
              <option value="transverse">{t('guide.tube.transverse')}</option>
              <option value="duct">{t('guide.tube.duct')}</option>
            </select>
          </label>
          {TUBE_FIELDS.map((field) => (
            <label key={field}>
              {t(`workshop.${field}`)}
              <span className="g-unit" data-unit={field === 'temperature' ? '°C' : 'mm'}>
                <input
                  inputMode="decimal"
                  autoComplete="off"
                  placeholder={flute.model?.[field]}
                  value={flute[field]}
                  onChange={(event) => change({ [field]: sanitizeNumericInput(event.target.value) })}
                />
              </span>
            </label>
          ))}
          <label>
            {t('workshop.base')}
            <span className="g-unit" data-unit="Hz">
              <input inputMode="decimal" autoComplete="off" value={baseText} onChange={(event) => setBase(sanitizeNumericInput(event.target.value))} />
            </span>
          </label>
          <label>
            {t('workshop.scale')}
            <select
              value={flute.scale}
              onChange={(event) => {
                const scale = event.target.value
                const sameCount = getSemitones({ ...flute, scale }).length === getSemitones(flute).length
                change({ scale, diameters: sameCount ? flute.diameters : null })
              }}
            >
              {Object.keys(SCALES).map((scale) => <option key={scale} value={scale} disabled={SCALES[scale].length < started}>{t(`guide.note.${scale}`)}</option>)}
              {flute.semitones && <option value="custom" disabled={flute.semitones.length < started}>{t('guide.note.custom')}</option>}
            </select>
          </label>
        </div>
        {options.explain && <Explanation topic="workshop_base" />}

        {tubeProblem && <TubeProblem problem={tubeProblem} onFix={change} />}
        {thinWall && <TubeProblem problem={thinWall} onFix={change} />}
        {!tubeProblem && base && isTubeFilled(flute) && <BaseProblem flute={flute} />}
        {(!base || !isTubeFilled(flute)) && !tubeProblem && <p role="status">{t('workshop.fill')}</p>}
        {ready && (
          <>
            <div className="g-scroll">
              <FluteBar ruler holes={rows} length={readTube(flute).length} label={t('workshop.drawing')} />
            </div>
            <p>{t('workshop.fix_hint')}</p>
            <HoleTable flute={flute} rows={rows} onChange={change} />
          </>
        )}
        <div className="g-tools">
          {listenFor && (
            <section>
              <h2>{listenFor === 'base' ? t('workshop.listen_base') : t('workshop.listen_hole', { number: next + 1, note: noteName(rows[next].target) })}</h2>
              <Tuner key={`${listenFor}${next}`} target={listenFor === 'hole' ? rows[next].target : undefined} onNote={heard} />
            </section>
          )}
          {ready && (
            <section>
              <h2>{t('workshop.holes')}</h2>
              <div className="g-pair">
                <button type="button" className="g-second" disabled={!more} onClick={() => change(more)}>{t('workshop.add')}</button>
                <button type="button" className="g-second" disabled={!fewer} onClick={() => change(fewer)}>{t('workshop.remove')}</button>
              </div>
              {options.explain && <Explanation topic="workshop_loop" />}
            </section>
          )}
        </div>
      </main>
    </div>
  )
}

export default WorkshopPage
