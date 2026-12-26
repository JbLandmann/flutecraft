import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useRefusals } from '../../hooks/useRefusals'
import SizeField from '../fields/SizeField'

// « C'est agrandi », avec la taille réelle si le foret n'est pas celui conseillé
function WidenButton({ flute, hole, widenTo, onWidened }) {
  const { t } = useTranslation()
  const refusals = useRefusals(flute)
  const [drill, setDrill] = useState(null)
  const used = drill ?? widenTo
  const check = (diameter) => refusals.diameter(diameter) ?? (diameter < hole.diameter ? t('guide.drill.not_smaller', { diameter: hole.diameter }) : null)

  return (
    <>
      <button type="button" className="g-main" onClick={() => onWidened(used)}>{t('guide.drill.widened', { diameter: used })}</button>
      <details className="g-settings">
        <summary>{t('guide.drill.other_drill')}</summary>
        <p>{t('guide.drill.other_drill_hint')}</p>
        <SizeField label={t('guide.drill.real_size')} value={used} check={check} onCommit={setDrill} />
      </details>
    </>
  )
}

export default WidenButton
