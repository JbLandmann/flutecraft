/**
 * Flûte et micro simulés. La flûte suit la même formule que le site : ces parcours vérifient
 * que le site fonctionne dans chaque navigateur, pas que le calcul est juste.
 */
import { calculateEmbouchureCorrection } from '../src/flute/acoustics.js'

export const TUBE = { length: 450, innerDiameter: 20, wallThickness: 3, temperature: 20 }
// Correction d'embouchure d'une traversière ordinaire, en mm
const CORRECTION = 35

// Note jouée avec ces trous ouverts, en Hz
export function play(holes) {
  let low = 100
  let high = 2000
  while (high - low > 0.01) {
    const middle = (low + high) / 2
    if (calculateEmbouchureCorrection(middle, holes, TUBE) > CORRECTION) low = middle
    else high = middle
  }
  return low
}

// Flûte finie, avec ses `open` trous du bas ouverts et les autres bouchés par les doigts
export const finished = (holes, open) => holes.map((hole, i) => ({ ...hole, closed: i >= open }))

export const inFrench = (value) => String(Math.round(value * 10) / 10).replace('.', ',')

// Remplace le micro par un son réglable. À appeler avant d'ouvrir la page
export async function installMicrophone(page) {
  await page.addInitScript(() => {
    let oscillator = null
    let volume = null
    const getUserMedia = async () => {
      const context = new AudioContext()
      const output = context.createMediaStreamDestination()
      oscillator = context.createOscillator()
      volume = context.createGain()
      volume.gain.value = 0
      oscillator.connect(volume).connect(output)
      oscillator.start()
      return output.stream
    }
    Object.defineProperty(navigator, 'mediaDevices', { value: { getUserMedia }, configurable: true })
    window.blow = (frequency) => {
      if (frequency) oscillator.frequency.value = frequency
      volume.gain.value = frequency ? 0.3 : 0
    }
  })
}

// Souffle chaque fois que le site le demande, et s'arrête entre deux essais
export async function blow(page, frequency, times) {
  for (let i = 0; i < times; i += 1) {
    await page.getByText('Joue et tiens la note').waitFor()
    await page.evaluate((value) => window.blow(value), frequency)
    const heard = page.getByText(/Hz, tiens la note/)
    await heard.waitFor()
    await heard.waitFor({ state: 'detached' })
    await page.evaluate(() => window.blow(null))
  }
}
