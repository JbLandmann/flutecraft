import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { isPlayable } from '../../utils/drilling'
import { parseNumericInput } from '../../utils/inputHelpers'
import { MAX_FREQUENCY, MIN_FREQUENCY } from '../../utils/tuner'

/**
 * Explique pourquoi une note tapée ne permet pas de continuer. Attend la sortie du champ :
 * « 3 » est peut-être le début de « 350 ».
 */
function NoteHint({ values, children }) {
  const { t } = useTranslation()
  const [typing, setTyping] = useState(false)
  const refused = values.some((value) => value !== '' && !isPlayable(parseNumericInput(value)))

  return (
    <div className="g-hinted" onChange={() => setTyping(true)} onBlur={() => setTyping(false)}>
      {children}
      {refused && !typing && (
        <p className="g-warning" role="status">{t('guide.problem.range', { lowest: MIN_FREQUENCY, highest: MAX_FREQUENCY })}</p>
      )}
    </div>
  )
}

export default NoteHint
