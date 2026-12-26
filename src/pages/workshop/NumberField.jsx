import { useState } from 'react'
import { parseNumericInput, sanitizeNumericInput } from '../../utils/inputHelpers'

const asText = (value) => (value === null || value === undefined ? '' : String(value).replace('.', ','))

/**
 * Nombre validé en quittant le champ ou avec Entrée, pour ne pas recalculer sur « 3 »
 * quand on tape « 392 ». Une valeur refusée laisse l'ancienne.
 * À monter avec key={value} pour suivre les changements venus d'ailleurs.
 */
function NumberField({ value, accept, onCommit, ...props }) {
  const [text, setText] = useState(asText(value))

  const commit = () => {
    const typed = parseNumericInput(text)
    if (typed === value) return
    if (accept(typed)) onCommit(typed)
    else setText(asText(value))
  }

  return (
    <input
      {...props}
      inputMode="decimal"
      autoComplete="off"
      value={text}
      onChange={(event) => setText(sanitizeNumericInput(event.target.value))}
      onBlur={commit}
      onKeyDown={(event) => event.key === 'Enter' && event.currentTarget.blur()}
    />
  )
}

export default NumberField
