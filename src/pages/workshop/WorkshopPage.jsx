import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import DecimalInput from '../../components/fields/DecimalInput'
import NoteHint from '../../components/fields/NoteHint'
import NumberField from '../../components/fields/NumberField'
import BambooTip from '../../components/flute/BambooTip'
import BaseProblem from '../../components/flute/BaseProblem'
import Confidence from '../../components/flute/Confidence'
import CutTube from '../../components/flute/CutTube'
import FluteBar from '../../components/flute/FluteBar'
import HoleSize from '../../components/flute/HoleSize'
import TubeProblem from '../../components/flute/TubeProblem'
import Explanation from '../../components/layout/Explanation'
import TopBar from '../../components/layout/TopBar'
import Tuner from '../../components/sound/Tuner'
import { addHole, removeHole, setScale, settleDraft } from '../../flute/edit'
import { EMPTY_FLUTE, SCALES, TUBE_FIELDS, countStarted, readBaseNote, readTube } from '../../flute/flute'
import { numberToText, parseNumericInput, roundTenth } from '../../flute/numbers'
import { workshopRows } from '../../flute/rows'
import { findThinWall, findTubeProblem, hasNegativeMeasure, isReadyToDrill, isTubeComplete, isTubeFilled } from '../../flute/tube'
import { useNoteName } from '../../hooks/useNoteName'
import { useRefusals } from '../../hooks/useRefusals'
import { KEYS } from '../../storage/storage'
import { useFlutes } from '../../storage/useFlutes'
import { usePersistentState } from '../../storage/usePersistentState'
import HoleTable from './HoleTable'

const MAX_UNDO = 50

function WorkshopPage() {
  const { t } = useTranslation()
  const noteName = useNoteName()
  const { current, update } = useFlutes()
  const [options, updateOptions] = usePersistentState(KEYS.workshop, { explain: false })

  const flute = settleDraft(current)
  // Versions précédentes, pour rattraper une erreur sans tout ressaisir
  const [history, setHistory] = useState([])
  const [listening, setListening] = useState(null)
  const refusals = useRefusals(flute)
  const change = (changes) => {
    setHistory([...history.slice(1 - MAX_UNDO), Object.fromEntries(Object.keys(EMPTY_FLUTE).map((key) => [key, flute[key]]))])
    update({ holes: flute.holes, draft: flute.draft, ...changes, mode: 'workshop' })
  }
  const undo = () => {
    setListening(null)
    update(history[history.length - 1])
    setHistory(history.slice(0, -1))
  }

  const ready = isReadyToDrill(flute)
  const base = readBaseNote(flute)
  const tubeProblem = isTubeFilled(flute) ? findTubeProblem(flute) : null
  const thinWall = isTubeFilled(flute) && !tubeProblem ? findThinWall(flute) : null
  const rows = ready ? workshopRows(flute) : []
  // Changer de gamme garde les trous percés, donc il en faut au moins autant
  const started = countStarted(flute)
  const more = addHole(flute)
  const fewer = removeHole(flute)

  // Une seule case ici : les trois essais du parcours guidé reçoivent la même valeur
  const [first, second, third] = flute.tries
  const baseText = first === second && second === third ? first : numberToText(base?.frequency ?? '')
  const setBase = (text) => change({ tries: [text, text, text] })

  // Une fois le perçage commencé, une case vidée pour être retapée ne doit pas effacer la page
  const measure = (text, check, onText, props) => (started > 0
    ? <NumberField key={text} value={parseNumericInput(text)} check={check} onCommit={(value) => onText(numberToText(value))} />
    : <DecimalInput {...props} value={text} onText={onText} />)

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
                {measure(
                  flute[field],
                  field === 'temperature' ? refusals.temperature : refusals.measure,
                  (text) => change({ [field]: text }),
                  { placeholder: flute.model?.[field] },
                )}
              </span>
            </label>
          ))}
          <label>
            {t('workshop.base')}
            <NoteHint values={[baseText]}>
              <span className="g-unit" data-unit="Hz">
                {measure(baseText, refusals.frequency, setBase)}
              </span>
            </NoteHint>
          </label>
          <label>
            {t('workshop.scale')}
            <select
              value={flute.scale}
              onChange={(event) => change(setScale(flute, event.target.value))}
            >
              {Object.keys(SCALES).map((scale) => <option key={scale} value={scale} disabled={SCALES[scale].length < started}>{t(`guide.note.${scale}`)}</option>)}
              {flute.semitones && <option value="custom" disabled={flute.semitones.length < started}>{t('guide.note.custom')}</option>}
            </select>
          </label>
        </div>
        {options.explain && <Explanation topic="workshop_base" />}
        {options.explain && flute.holes.length === 0 && <BambooTip />}
        <CutTube flute={flute} hidden={tubeProblem !== null} onChange={change} />

        {tubeProblem && <TubeProblem problem={tubeProblem} onFix={change} />}
        {thinWall && <TubeProblem problem={thinWall} onFix={change} />}
        {!tubeProblem && base && isTubeFilled(flute) && <BaseProblem flute={flute} onChange={change} />}
        {(!base || !isTubeFilled(flute)) && !tubeProblem && <p role="status">{t(hasNegativeMeasure(flute) ? 'workshop.refused.measure' : 'workshop.fill')}</p>}
        {ready && (
          <>
            <div className="g-scroll" tabIndex="0" role="group" aria-label={t('workshop.drawing')}>
              <FluteBar ruler holes={rows} length={readTube(flute).length} label={t('workshop.drawing')} />
            </div>
            <Confidence flute={flute} />
            <HoleSize flute={flute} onChange={change} />
            {options.explain && <Explanation topic="size" />}
            <label className="g-check">
              <input type="checkbox" checked={flute.drilled} onChange={(event) => change({ drilled: event.target.checked })} />
              <span>{t('workshop.drilled')}</span>
            </label>
            {options.explain && <p>{t('workshop.fix_hint')}</p>}
            <HoleTable flute={flute} rows={rows} listening={listening} onListen={setListening} onBase={(value) => setBase(numberToText(value))} onChange={change} />
          </>
        )}
        <div className="g-tools">
          {!base && isTubeComplete(flute) && (
            <section>
              <h2>{t('workshop.listen_base')}</h2>
              <Tuner onNote={(frequency) => setBase(numberToText(roundTenth(frequency)))} />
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
