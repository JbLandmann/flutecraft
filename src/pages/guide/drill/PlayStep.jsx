import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import DecimalInput from '../../../components/fields/DecimalInput'
import NoteHint from '../../../components/fields/NoteHint'
import Tuner from '../../../components/sound/Tuner'
import { repeatsPreviousNote, suspectNote } from '../../../flute/advice'
import { numberToText, parseNumericInput, roundTenth } from '../../../flute/numbers'
import { isPlayable } from '../../../sound/pitch'
import Why from '../Why'

function PlayStep({ flute, number, target, seen, autoStart, onHeard, onPlayed }) {
  const { t } = useTranslation()
  const [typed, setTyped] = useState('')
  const frequency = parseNumericInput(typed)
  const usable = isPlayable(frequency)
  const doubt = (note) => (repeatsPreviousNote(flute, number - 1, note) ? 'closed' : suspectNote(note, target))
  const suspect = usable ? doubt(frequency) : null

  return (
    <>
      <p className="g-lead">{t(number === 1 ? 'guide.drill.play_one' : 'guide.drill.play', { number })}</p>
      <Tuner
        target={target}
        autoStart={autoStart}
        onStart={() => setTyped('')}
        onNote={(heard) => {
          onHeard()
          const note = roundTenth(heard)
          // Une note claire donne tout de suite le conseil ; une note étonnante attend un accord
          if (doubt(note)) setTyped(numberToText(note))
          else onPlayed(note)
        }}
      />
      <NoteHint values={[typed]}>
        <label className="g-heard">
          {t('guide.drill.heard', { target: Math.round(target) })}
          <span className="g-unit" data-unit="Hz">
            <DecimalInput value={typed} onText={setTyped} />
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

export default PlayStep
