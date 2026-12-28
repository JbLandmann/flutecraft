import { useState } from 'react'
import { useNavigate, useOutletContext } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import DecimalInput from '../../components/fields/DecimalInput'
import BambooTip from '../../components/flute/BambooTip'
import CutTube from '../../components/flute/CutTube'
import TubeProblem from '../../components/flute/TubeProblem'
import { TUBE_FIELDS } from '../../flute/flute'
import { findThinWall, findTubeProblem, hasNegativeMeasure, isTubeFilled } from '../../flute/tube'
import TubeSketch from './TubeSketch'
import Why from './Why'

const LETTERS = { length: 'A', innerDiameter: 'B', wallThickness: 'C' }
const PLACEHOLDERS = { length: '450', innerDiameter: '20', wallThickness: '3', temperature: '20' }

function TubePage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { flute, updateFlute } = useOutletContext()
  const [focused, setFocused] = useState('length')
  const [typing, setTyping] = useState(false)
  // Pas d'alerte pendant la première saisie : « 45 » est peut-être le début de « 450 »
  const [checked, setChecked] = useState(() => isTubeFilled(flute))
  const problem = isTubeFilled(flute) ? findTubeProblem(flute) : null
  const thinWall = isTubeFilled(flute) ? findThinWall(flute) : null

  return (
    <form
      className="g-two"
      onSubmit={(event) => {
        event.preventDefault()
        if (problem) setChecked(true)
        else navigate('/note')
      }}
    >
      <div className="g-stack">
        <h1>{t('guide.tube.title')}</h1>
        {flute.model && <p>{t('guide.tube.model')}</p>}
        <div className="g-pair">
          {['transverse', 'duct'].map((type) => (
            <button
              key={type}
              type="button"
              className="g-card"
              aria-pressed={flute.type === type}
              onClick={() => updateFlute({ type })}
            >
              <strong>{t(`guide.tube.${type}`)}</strong>
              <span>{t(`guide.tube.${type}_hint`)}</span>
            </button>
          ))}
        </div>
        <Why topic={flute.type} />
        <TubeSketch type={flute.type} focused={focused} />
      </div>
      <div className="g-stack">
        {TUBE_FIELDS.map((field) => (
          <div className="g-field" key={field}>
            <span className={focused === field ? 'g-letter on' : 'g-letter'} aria-hidden="true">{LETTERS[field]}</span>
            <label htmlFor={field}>
              {t(`guide.tube.${field}`)}
              <small>{t(field === 'length' ? `guide.tube.length_hint_${flute.type}` : `guide.tube.${field}_hint`)}</small>
            </label>
            <span className="g-unit" data-unit={field === 'temperature' ? '°C' : 'mm'}>
              <DecimalInput
                id={field}
                placeholder={flute.model?.[field] ?? PLACEHOLDERS[field]}
                value={flute[field]}
                onFocus={() => setFocused(field)}
                onBlur={() => setTyping(false)}
                onText={(text) => {
                  setTyping(true)
                  updateFlute({ [field]: text })
                }}
              />
            </span>
          </div>
        ))}
        <Why topic="wall" />
        {!typing && hasNegativeMeasure(flute) && <p className="g-warning" role="status">{t('workshop.refused.measure')}</p>}
        <CutTube flute={flute} hidden={typing || problem !== null} onChange={updateFlute} />
        {!problem && thinWall && <TubeProblem problem={thinWall} onFix={updateFlute} />}
        {checked && problem && <TubeProblem problem={problem} onFix={updateFlute} />}
        <button type="submit" className="g-main" disabled={!isTubeFilled(flute)}>{t('guide.tube.next')}</button>
        <div className="g-more">
          <BambooTip />
          <details className="g-settings">
            <summary>{t('guide.tube.checks')}</summary>
            <p>{t('guide.tube.checks_answer')}</p>
          </details>
        </div>
      </div>
    </form>
  )
}

export default TubePage
