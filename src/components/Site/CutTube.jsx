import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { parseNumericInput } from '../../utils/inputHelpers'
import { cutTube } from '../../utils/workshop'

/**
 * Longueur raccourcie alors que des notes sont déjà jouées : le tube a-t-il été coupé, ou la
 * mesure seulement corrigée ? À monter en permanence, pour connaître la longueur d'avant.
 */
function CutTube({ flute, hidden = false, onChange }) {
  const { t } = useTranslation()
  const [before, setBefore] = useState(flute.length)
  const played = flute.tries.some((value) => value !== '')
  const length = parseNumericInput(flute.length)
  if (hidden || !played || !(length > 0 && length < parseNumericInput(before))) return null

  return (
    <div className="g-problem" role="status">
      <p className="g-warning">{t('cut.question')}</p>
      <div className="g-pair">
        <button
          type="button"
          className="g-second"
          onClick={() => {
            setBefore(flute.length)
            onChange(cutTube(flute))
          }}
        >
          {t('cut.yes')}
        </button>
        <button type="button" className="g-second" onClick={() => setBefore(flute.length)}>{t('cut.no')}</button>
      </div>
    </div>
  )
}

export default CutTube
