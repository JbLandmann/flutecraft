import { sanitizeNumericInput } from '../../flute/numbers'

// Case où taper un nombre. `onText` reçoit le texte nettoyé à chaque frappe
function DecimalInput({ onText, ...props }) {
  return <input {...props} inputMode="decimal" autoComplete="off" onChange={(event) => onText(sanitizeNumericInput(event.target.value))} />
}

export default DecimalInput
