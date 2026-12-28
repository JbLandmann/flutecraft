import { useTranslation } from 'react-i18next'
import { getSemitones, readBaseNote } from '../flute/flute'
import { spellNote, spellScale } from '../sound/pitch'

// Écrit une note dans la langue du site (do ré mi, ou C D E)
function useWriteNote() {
  const { t } = useTranslation()
  return ([letter, sign]) => t('guide.notes', { returnObjects: true })[letter] + sign
}

// Nom de la note la plus proche
export function useNoteName() {
  const write = useWriteNote()
  return (frequency) => write(spellNote(frequency))
}

// Noms des notes d'une flûte : celle du tube nu, puis celle de chaque trou
export function useFluteNotes() {
  const write = useWriteNote()
  return (flute) => spellScale(readBaseNote(flute).frequency, getSemitones(flute)).map(write)
}
