import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import DecimalInput from '../../../components/fields/DecimalInput'
import SizeField from '../../../components/fields/SizeField'
import Confidence from '../../../components/flute/Confidence'
import HoleSize from '../../../components/flute/HoleSize'
import { parseNumericInput } from '../../../flute/numbers'
import { useRefusals } from '../../../hooks/useRefusals'
import Why from '../Why'
import ActualPosition from './ActualPosition'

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
      <div className="g-more">
        <details className="g-settings">
          <summary>{t('guide.drill.elsewhere')}</summary>
          <SizeField label={t('guide.drill.used')} value={used} check={refusals.diameter} onCommit={setDrill} />
          <label>
            {t('guide.drill.actual_position')}
            <DecimalInput
              value={actual}
              onFocus={() => setTyping(true)}
              onBlur={() => setTyping(false)}
              onText={setActual}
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
      </div>
    </>
  )
}

export default DrillStep
