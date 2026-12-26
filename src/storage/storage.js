/**
 * Ce que le site garde dans le navigateur. Changer un de ces noms ferait perdre à chacun
 * ses flûtes ou ses réglages.
 */
export const KEYS = {
  flutes: 'flutecraft-flutes',
  language: 'flutecraft-language',
  guide: 'flutecraft-guide',
  workshop: 'flutecraft-workshop',
  tuner: 'flutecraft-tuner',
}

// Texte gardé, ou null
export function readText(key) {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

// Stockage refusé (navigation privée) : ce qui est saisi vit le temps de la page
export function writeText(key, text) {
  try {
    localStorage.setItem(key, text)
  } catch {
    // Rien d'autre à faire
  }
}
