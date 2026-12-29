/**
 * Nombres tapés à la main : gardés en texte, avec une virgule, comme la personne les a écrits.
 */

// Garde les chiffres, un signe moins au début et une seule virgule ; un point devient une virgule
export function sanitizeNumericInput(value) {
  const text = value.replace(/\./g, ',').replace(/[^\d,-]/g, '')
  const [whole, ...decimals] = text.replace(/-/g, '').split(',')
  return (text.startsWith('-') ? '-' : '') + whole + (decimals.length > 0 ? `,${decimals.join('')}` : '')
}

// Nombre correspondant, ou NaN si la case est vide ou incomplète
export const parseNumericInput = (text) => (text ? parseFloat(text.replace(',', '.')) : NaN)

export const numberToText = (value) => String(value).replace('.', ',')

export const roundTenth = (value) => Math.round(value * 10) / 10

export const roundHalf = (value) => Math.round(value * 2) / 2

// Les forets faciles à trouver vont de millimètre en millimètre, pas de demi-tailles
export const isDrillSize = (diameter) => Number.isInteger(diameter)
