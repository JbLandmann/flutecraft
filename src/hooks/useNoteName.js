import { useTranslation } from 'react-i18next'
import { getClosestNote } from '../utils/calculations'

// Nom de la note la plus proche, dans la langue du site (do ré mi, ou C D E)
export function useNoteName() {
  const { t } = useTranslation()
  return (frequency) => t('guide.notes', { returnObjects: true })[getClosestNote(frequency).index]
}
