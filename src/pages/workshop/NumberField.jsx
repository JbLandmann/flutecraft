import { useState } from 'react'
import { parseNumericInput, sanitizeNumericInput } from '../../utils/inputHelpers'

const asText = (value) => (value === null || value === undefined ? '' : String(value).replace('.', ','))

/**
 * Nombre validé en quittant le champ ou avec Entrée, pour ne pas recalculer sur « 3 »
 * quand on tape « 392 ». `check` renvoie la raison d'un refus, ou null. Une valeur
 * refusée reste visible avec sa raison, sans rien changer à la flûte.
 * À monter avec key={value} pour suivre les changements venus d'ailleurs.
 */
function NumberField({ value, check, onCommit, ...props }) {
  const [text, setText] = useState(asText(value))
  const [problem, setProblem] = useState(null)

  const commit = () => {
    const typed = parseNumericInput(text)
    if (text === '' || typed === value) {
      setText(asText(value))
      setProblem(null)
      return
    }
    const refused = check(typed)
    setProblem(refused)
    if (!refused) onCommit(typed)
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
      {problem && <small className="g-refused" role="status">{problem}</small>}
    </>
  )
}

export default NumberField
