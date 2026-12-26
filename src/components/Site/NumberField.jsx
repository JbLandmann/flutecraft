import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { parseNumericInput, sanitizeNumericInput } from '../../utils/inputHelpers'

const asText = (value) => (value === null || value === undefined ? '' : String(value).replace('.', ','))

/**
 * Nombre validé en quittant le champ ou avec Entrée, pour ne pas recalculer sur « 3 »
 * quand on tape « 392 ». `check` renvoie la raison d'un refus, ou null. Une valeur
 * refusée reste visible avec sa raison, sans rien changer à la flûte. `doubt` renvoie la
 * question à confirmer avant de garder une valeur étonnante, ou null.
 * À monter avec key={value} pour suivre les changements venus d'ailleurs.
 */
function NumberField({ value, check, doubt, onCommit, ...props }) {
  const [text, setText] = useState(asText(value))
  const { t } = useTranslation()
  const [problem, setProblem] = useState(null)
  const [question, setQuestion] = useState(null)

  const commit = () => {
    setQuestion(null)
    const typed = parseNumericInput(text)
    if (text === '' || typed === value) {
      setText(asText(value))
      setProblem(null)
      return
    }
    const refused = check(typed)
    setProblem(refused)
    if (refused) return
    const doubted = doubt?.(typed) ?? null
    setQuestion(doubted)
    if (!doubted) onCommit(typed)
  }

  return (
    <>
      <input
        {...props}
        inputMode="decimal"
        autoComplete="off"
        aria-invalid={problem !== null}
        value={text}
        onChange={(event) => setText(sanitizeNumericInput(event.target.value))}
        onBlur={commit}
        onKeyDown={(event) => event.key === 'Enter' && event.currentTarget.blur()}
      />
      {question && (
        <small className="g-refused" role="status">
          {question}{' '}
          <button type="button" className="g-link" onClick={() => onCommit(parseNumericInput(text))}>{t('workshop.doubt.yes')}</button>
        </small>
      )}
      {problem && <small className="g-refused" role="status">{problem}</small>}
    </>
  )
}

export default NumberField
