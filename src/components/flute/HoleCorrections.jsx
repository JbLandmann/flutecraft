import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { deleteRow, setDiameter, setFrequency, setPosition } from '../../flute/edit'
import { roundTenth } from '../../flute/numbers'
import { planHoles } from '../../flute/plan'
import { useFluteNotes } from '../../hooks/useNoteName'
import { useRefusals } from '../../hooks/useRefusals'
import NumberField from '../fields/NumberField'
import SizeField from '../fields/SizeField'
import Tuner from '../sound/Tuner'
import OvalFields from './OvalFields'

// Trous déjà percés, à corriger sur place : chaque mesure se retape, la note se réécoute
function HoleCorrections({ flute, onChange }) {
  const { t } = useTranslation()
  const fluteNotes = useFluteNotes()
  const refusals = useRefusals(flute)
  const [listening, setListening] = useState(null)
  if (flute.holes.length === 0) return null

  const notes = fluteNotes(flute)
  const targets = planHoles(flute).map((hole) => hole.target)
  const field = (index, name, unit, check, setter, doubt) => (
    <label>
      <span>{t(`workshop.short.${name}`)} <small>{unit}</small></span>
      <NumberField
        key={flute.holes[index][name]}
        value={flute.holes[index][name]}
        check={check}
        doubt={doubt}
        onCommit={(value) => onChange(setter(flute, index, value))}
      />
    </label>
  )

  return (
    <details className="g-settings g-corrections">
      <summary>{t('workshop.correct')}</summary>
      <p>{t('workshop.correct_hint')}</p>
      {flute.holes.map((hole, index) => (
        <details key={index} className="g-settings" name="corrections" open={hole.replay || undefined}>
          <summary>{t('workshop.hole_title', { number: index + 1, note: notes[index + 1] })}{' : '}{hole.position} mm</summary>
          <div className="g-pair">
            {field(index, 'position', 'mm', refusals.position, setPosition, refusals.doubtPosition(index))}
            {field(index, 'frequency', 'Hz', refusals.frequency, setFrequency)}
          </div>
          <SizeField label={t('workshop.short.diameter')} value={hole.diameter} check={refusals.diameter} onCommit={(value) => onChange(setDiameter(flute, index, value))} />
          <details className="g-settings" open={hole.oval !== undefined}>
            <summary>{t('workshop.oval.question')}</summary>
            <OvalFields flute={flute} index={index} hole={hole} onChange={onChange} />
          </details>
          {hole.replay && (
            <p className="g-warning">
              {t('workshop.replay')}{' '}
              <button type="button" className="g-link" onClick={() => onChange(setFrequency(flute, index, hole.frequency))}>{t('workshop.same_note')}</button>
            </p>
          )}
          {listening === index ? (
            <Tuner
              autoStart
              target={targets[index]}
              targetName={notes[index + 1]}
              onNote={(heard) => {
                setListening(null)
                onChange(setFrequency(flute, index, roundTenth(heard)))
              }}
            />
          ) : (
            <div className="g-pair">
              <button type="button" className="g-second" onClick={() => setListening(index)}>{t('workshop.listen_again')}</button>
              <button
                type="button"
                className="g-second"
                aria-label={t('workshop.erase_hole', { number: index + 1 })}
                onClick={() => {
                  if (!window.confirm(t('workshop.confirm_erase', { number: index + 1, position: hole.position }))) return
                  setListening(null)
                  onChange(deleteRow(flute, index))
                }}
              >
                {t('workshop.columns.delete')}
              </button>
            </div>
          )}
        </details>
      ))}
    </details>
  )
}

export default HoleCorrections
