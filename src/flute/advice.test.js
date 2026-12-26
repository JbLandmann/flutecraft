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
})
