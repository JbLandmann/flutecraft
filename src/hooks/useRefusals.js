import { useTranslation } from 'react-i18next'
import { MIN_DIAMETER, checkDiameter, checkPosition, doubtPosition, positionRange } from '../flute/entries'
import { readTube } from '../flute/flute'
import { isTemperaturePossible } from '../flute/tube'
import { MAX_FREQUENCY, MIN_FREQUENCY, isPlayable } from '../sound/pitch'

// Pour chaque mesure, la raison d'un refus dans la langue du site, ou null
export function useRefusals(flute) {
  const { t } = useTranslation()
  const limits = {
    ...positionRange(flute), length: readTube(flute).length, smallest: MIN_DIAMETER, widest: readTube(flute).innerDiameter, lowest: MIN_FREQUENCY, highest: MAX_FREQUENCY,
  }
  const explain = (key) => key && t(`workshop.refused.${key}`, limits)

  return {
    position: (value) => explain(checkPosition(flute, value)),
    // Pas un refus : une question à laquelle répondre oui suffit
    doubtPosition: (index) => (value) => {
      const doubt = doubtPosition(flute, index, value)
      return doubt && t(`workshop.doubt.${doubt}`, { position: value })
    },
    diameter: (value) => explain(checkDiameter(flute, value)),
    frequency: (value) => explain(isPlayable(value) ? null : 'frequency'),
    measure: (value) => explain(value > 0 ? null : 'measure'),
    temperature: (value) => explain(isTemperaturePossible(value) ? null : 'temperature'),
  }
}
