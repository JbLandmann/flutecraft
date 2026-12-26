import { useId } from 'react'
import { useTranslation } from 'react-i18next'
import NumberField from './NumberField'

/**
 * Taille en mm : − et + vont au millimètre entier voisin (de 7,5 à 7 ou 8), le reste se tape. Les boutons
 * restent hors du champ, recréé à chaque nouvelle valeur, pour garder le focus.
 * `label` s'affiche au-dessus ; dans un tableau, passer `aria-label` à la place.
 */
function SizeField({ label, 'aria-label': name = label, value, disabled = false, check, onCommit, ...props }) {
  const { t } = useTranslation()
  const id = useId()
  const button = (direction) => {
    const next = direction < 0 ? Math.ceil(value) - 1 : Math.floor(value) + 1
    return (
      <button
        type="button"
        aria-label={t(direction < 0 ? 'size.less' : 'size.more', { name })}
        disabled={disabled || value === null || check(next) !== null}
        onClick={() => onCommit(next)}
      >
        {direction < 0 ? '−' : '+'}
      </button>
    )
  }

  return (
    <div className="g-sizefield">
      {label && <label htmlFor={id}>{label} <small>mm</small></label>}
      <div className="g-stepper">
        {button(-1)}
        <div>
          <NumberField {...props} key={value ?? 'empty'} id={id} aria-label={label ? undefined : name} value={value} disabled={disabled} check={check} onCommit={onCommit} />
        </div>
        {button(1)}
      </div>
    </div>
  )
}

export default SizeField
