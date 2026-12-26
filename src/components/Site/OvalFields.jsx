import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useRefusals } from '../../hooks/useRefusals'
import { setOval } from '../../utils/workshop'
import NumberField from './NumberField'

const SIDES = ['along', 'across']

/**
 * Les deux mesures d'un trou ovale. Rien ne change tant qu'il en manque une.
 * `hole` : trou terminé ou en cours, avec `oval` s'il a déjà été mesuré ainsi.
 */
function OvalFields({ flute, index, hole, onChange }) {
  const { t } = useTranslation()
  const refusals = useRefusals(flute)
  const [pending, setPending] = useState([null, null])
  const sizes = pending.map((value, side) => value ?? hole.oval?.[side] ?? null)

  const commit = (side) => (value) => {
    const next = sizes.map((size, i) => (i === side ? value : size))
    if (next.includes(null)) {
      setPending(next)
      return
    }
    setPending([null, null])
    onChange(setOval(flute, index, next))
  }

  return (
    <div className="g-oval">
      <div className="g-pair">
        {SIDES.map((name, side) => (
          <label key={name}>
            <span>{t(`workshop.oval.${name}`)} <small>mm</small></span>
            <NumberField key={sizes[side] ?? 'empty'} value={sizes[side]} check={refusals.diameter} onCommit={commit(side)} />
          </label>
        ))}
      </div>
      <p>{hole.oval ? t('workshop.oval.same_as', { diameter: hole.diameter }) : t('workshop.oval.hint')}</p>
    </div>
  )
}

export default OvalFields
