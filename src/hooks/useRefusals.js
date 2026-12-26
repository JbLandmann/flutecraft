import { useTranslation } from 'react-i18next'
import { isPlayable, isTemperaturePossible, positionRange, readTube } from '../utils/drilling'
import { MAX_FREQUENCY, MIN_FREQUENCY } from '../utils/tuner'
import { MIN_DIAMETER, checkDiameter, checkPosition } from '../utils/workshop'

// Pour chaque mesure, la raison d'un refus dans la langue du site, ou null
export function useRefusals(flute) {
  const { t } = useTranslation()
  const limits = {
    ...positionRange(flute), smallest: MIN_DIAMETER, widest: readTube(flute).innerDiameter, lowest: MIN_FREQUENCY, highest: MAX_FREQUENCY,
  }
  const explain = (key) => key && t(`workshop.refused.${key}`, limits)

  return {
    position: (index) => (value) => explain(checkPosition(flute, index, value)),
    diameter: (value) => explain(checkDiameter(flute, value)),
    frequency: (value) => explain(isPlayable(value) ? null : 'frequency'),
    measure: (value) => explain(value > 0 ? null : 'measure'),
    temperature: (value) => explain(isTemperaturePossible(value) ? null : 'temperature'),
  }
}
