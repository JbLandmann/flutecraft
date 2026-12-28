/**
 * Le tube nu : mesures possibles, fautes d'unité, et note que l'on peut en attendre.
 */
import { calculateEffectiveLength, calculateEmbouchureCorrection } from './acoustics.js'
import { readBaseNote, readTube } from './flute.js'
import { numberToText, parseNumericInput } from './numbers.js'

// Températures plausibles pour jouer, en °C
const MIN_TEMPERATURE = -10
const MAX_TEMPERATURE = 45
// Des mesures plus petites sont sans doute en centimètres : aucune flûte n'est aussi petite
const MIN_LENGTH = 100
const MIN_BORE = 4
const MIN_WALL = 1
// Une paroi au moins aussi épaisse, sur un intérieur minuscule, est sans doute le diamètre
const MIN_SWAPPED_BORE = 8
// Une embouchure allonge rarement la colonne d'air davantage : la note serait trop grave
const MAX_CORRECTION_RATIO = 0.35
const MAX_CORRECTION_MARGIN = 80

export function isTubeFilled(flute) {
  const tube = readTube(flute)
  return tube.length > 0 && tube.innerDiameter > 0 && tube.wallThickness > 0 && Number.isFinite(tube.temperature)
}

// Un champ rempli avec 0 ou un nombre négatif : aucune mesure du tube ne peut l'être
export const hasNegativeMeasure = (flute) =>
  ['length', 'innerDiameter', 'wallThickness'].some((field) => flute[field] !== '' && !(parseNumericInput(flute[field]) > 0))

function factorTo(value, minimum) {
  let factor = 1
  while (value * factor < minimum) factor *= 10
  return factor
}

const inText = (value) => numberToText(Number(value.toPrecision(6)))

export const isTemperaturePossible = (value) => value >= MIN_TEMPERATURE && value <= MAX_TEMPERATURE

/**
 * Mesure du tube impossible, ou null. À appeler sur un tube rempli.
 * kind : 'swap_length' (longueur et diamètre intervertis) ou 'swap_wall' (diamètre et paroi),
 *        `fix` les remet dans l'ordre, 'unit' (centimètres ou mètres, `fix` donne les champs corrigés),
 *        'wall' (diamètre extérieur à la place de la paroi), 'bore',
 *        'fahrenheit' (`fix` donne les degrés Celsius) ou 'temperature'.
 */
export function findTubeProblem(flute) {
  const { length, innerDiameter, wallThickness, temperature } = readTube(flute)
  if (innerDiameter >= MIN_LENGTH && length >= MIN_BORE && length < innerDiameter / 2) {
    return { kind: 'swap_length', fix: { length: inText(innerDiameter), innerDiameter: inText(length) } }
  }
  // Une vraie paroi dépasse rarement le tiers de l'intérieur ; « 2 et 4 » reste sans doute 2 cm et 4 mm
  if (length >= MIN_LENGTH && innerDiameter >= MIN_WALL && wallThickness >= MIN_SWAPPED_BORE && wallThickness > innerDiameter * 3) {
    return { kind: 'swap_wall', fix: { innerDiameter: inText(wallThickness), wallThickness: inText(innerDiameter) } }
  }
  if (length < MIN_LENGTH || innerDiameter < MIN_BORE) {
    return {
      kind: 'unit',
      fix: {
        length: inText(length * factorTo(length, MIN_LENGTH)),
        innerDiameter: inText(innerDiameter * factorTo(innerDiameter, MIN_BORE)),
        // Les unités sont parfois mélangées : « 72, 20 et 0,4 » veut dire 720, 20 et 4 mm
        wallThickness: inText(wallThickness * factorTo(wallThickness, MIN_WALL)),
      },
    }
  }
  if (innerDiameter >= length / 2) return { kind: 'bore' }
  if (wallThickness >= innerDiameter) return { kind: 'wall' }
  if (!isTemperaturePossible(temperature)) {
    const celsius = Math.round(((temperature - 32) * 5) / 9)
    return temperature > 0 && isTemperaturePossible(celsius)
      ? { kind: 'fahrenheit', fix: { temperature: inText(celsius) } }
      : { kind: 'temperature' }
  }
  return null
}

// Paroi étonnamment fine : possible en métal, mais souvent écrite en centimètres. Ne bloque pas.
export function findThinWall(flute) {
  const { wallThickness } = readTube(flute)
  if (wallThickness >= MIN_WALL) return null
  return { kind: 'thin', fix: { wallThickness: inText(wallThickness * factorTo(wallThickness, MIN_WALL)) } }
}

export const isTubeComplete = (flute) => isTubeFilled(flute) && findTubeProblem(flute) === null

export const isReadyToDrill = (flute) => isTubeComplete(flute) && readBaseNote(flute) !== null

/**
 * Notes attendues pour ce tube, en Hz. Hors de là, une mesure ou le souffle est à vérifier.
 * La note jouée reste un fait : elle fait douter, elle ne bloque pas.
 */
export function expectedBaseRange(flute) {
  const tube = readTube(flute)
  const { temperature } = tube
  // La longueur acoustique et la fréquence sont inversement proportionnelles
  const high = calculateEffectiveLength(1, temperature) /
    (calculateEffectiveLength(1000, temperature) - calculateEmbouchureCorrection(1000, [], tube))
  const correction = Math.max(tube.length * MAX_CORRECTION_RATIO, MAX_CORRECTION_MARGIN)
  const low = calculateEffectiveLength(1, temperature) / (calculateEffectiveLength(high, temperature) + correction)
  return { low, high }
}

// La moitié de la note irait bien avec le tube : on a sans doute joué l'octave
function looksLikeOctave(flute) {
  const { frequency } = readBaseNote(flute)
  const { low, high } = expectedBaseRange(flute)
  return frequency / 2 >= low && frequency / 2 <= high
}

// Le bas de la fourchette est une estimation : ne rien dire à moins d'un demi-ton
const LOW_MARGIN = 2 ** (1 / 12)

// Note étonnante pour ce tube : 'octave', 'too_high', 'too_low', ou null
export function judgeBaseNote(flute) {
  if (looksLikeOctave(flute)) return 'octave'
  const { frequency } = readBaseNote(flute)
  const { low, high } = expectedBaseRange(flute)
  // Comparées comme elles s'affichent : « 236 Hz, plus haut que 236 » ne veut rien dire
  if (Math.round(frequency) > Math.round(high)) return 'too_high'
  return frequency * LOW_MARGIN < low ? 'too_low' : null
}

export const isDrillingStarted = (flute) => flute.holes.length > 0 || flute.draft !== null
