import { describe, expect, it } from 'vitest'
import { adviseHole, suspectNote } from './advice.js'
import { EMPTY_FLUTE } from './flute.js'

const flute = {
  ...EMPTY_FLUTE, length: '450', innerDiameter: '20', wallThickness: '3', tries: ['349', '350', '352'],
}

describe('conseil après une note', () => {
  it('repère une note qui fausserait la suite', () => {
    expect(suspectNote(1048, 524)).toBe('octave')
    expect(suspectNote(400, 524)).toBe('far')
    expect(suspectNote(504, 524)).toBeNull()
  })

  it('ne conseille pas un trou impossible à boucher', () => {
    const { widenTo } = adviseHole(flute, { position: 440, diameter: 6, frequency: 352 }, 393)
    expect(widenTo).toBeLessThanOrEqual(12)
    expect(adviseHole(flute, { position: 440, diameter: 12, frequency: 356 }, 393).widenTo).toBeNull()
  })

  it('ne conseille que des forets entiers, puis la lime sans dépasser le foret suivant', () => {
    const widen = (diameter, frequency) => adviseHole(flute, { position: 355, diameter, frequency }, 393).widenTo
    for (let diameter = 3; diameter <= 9; diameter += 1) {
      for (let frequency = 360; frequency < 390; frequency += 1) {
        const size = widen(diameter, frequency)
        expect(Number.isInteger(size) || size === diameter + 0.5).toBe(true)
        expect(size).toBeGreaterThan(diameter)
      }
    }
  })
})
