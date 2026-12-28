/**
 * Hauteurs des notes, en Hz : tout le reste du site passe par ces quelques règles.
 */

// Notes que le site sait écouter
export const MIN_FREQUENCY = 80
export const MAX_FREQUENCY = 3000

const A4 = 440
const A_INDEX = 9

export const isPlayable = (frequency) => frequency >= MIN_FREQUENCY && frequency <= MAX_FREQUENCY

export const centsBetween = (frequency, reference) => 1200 * Math.log2(frequency / reference)

export const noteAbove = (frequency, semitones) => frequency * Math.pow(2, semitones / 12)

// Les douze notes, écrites avec des dièses ou avec des bémols : lettre (0 pour do, 6 pour si) et signe
const SHARPS = [[0, ''], [0, '♯'], [1, ''], [1, '♯'], [2, ''], [3, ''], [3, '♯'], [4, ''], [4, '♯'], [5, ''], [5, '♯'], [6, '']]
const FLATS = [[0, ''], [1, '♭'], [1, ''], [2, '♭'], [2, ''], [3, ''], [4, '♭'], [4, ''], [5, '♭'], [5, ''], [6, '♭'], [6, '']]
// Écriture la plus courante d'une note seule : do♯ et fa♯, mais mi♭, la♭ et si♭
const USUAL = SHARPS.map((note, i) => ([3, 8, 10].includes(i) ? FLATS[i] : note))
// Lettres à parcourir pour chaque nombre de demi-tons : une tierce saute toujours deux lettres
const LETTER_STEPS = [0, 1, 1, 2, 2, 3, 4, 4, 5, 5, 6, 6]

const wrap = (value, size) => ((value % size) + size) % size

// Note de la gamme tempérée la plus proche : 0 pour do, jusqu'à 11 pour si
const closestNoteIndex = (frequency) => wrap(Math.round(12 * Math.log2(frequency / A4)) + A_INDEX, 12)

// Note la plus proche, sans savoir de quelle gamme elle vient : [lettre, signe]
export const spellNote = (frequency) => USUAL[closestNoteIndex(frequency)]

/**
 * Notes d'une gamme, à partir de la fréquence de la première : [[lettre, signe], ...].
 * Elles se comptent en demi-tons depuis la première, et non d'après leur propre fréquence :
 * sur un tube qui sonne entre deux notes, quelques cents suffiraient à changer un nom.
 * Une gamme ne mélange pas dièses et bémols : mi majeur s'écrit mi, fa♯, sol♯, et non la♭.
 */
export function spellScale(frequency, semitones) {
  const root = closestNoteIndex(frequency)
  const [rootLetter, rootSign] = USUAL[root]
  const spell = (names) => semitones.map((value) => names[(root + value) % 12])
  const mistakes = (names) =>
    spell(names).filter(([letter], i) => wrap(letter - rootLetter, 7) !== LETTER_STEPS[semitones[i] % 12]).length
  const flat = rootSign ? rootSign === '♭' : mistakes(FLATS) < mistakes(SHARPS)
  return [USUAL[root], ...spell(flat ? FLATS : SHARPS)]
}
