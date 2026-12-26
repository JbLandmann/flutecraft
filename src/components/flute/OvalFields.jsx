import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { setOval } from '../../flute/edit'
import { useRefusals } from '../../hooks/useRefusals'
import SizeField from '../fields/SizeField'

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
      {SIDES.map((name, side) => (
        <SizeField key={name} label={t(`workshop.oval.${name}`)} value={sizes[side]} check={refusals.diameter} onCommit={commit(side)} />
      ))}
      <p>{hole.oval ? t('workshop.oval.same_as', { diameter: hole.diameter }) : t('workshop.oval.hint')}</p>
    </div>
  )
}

export default OvalFields
