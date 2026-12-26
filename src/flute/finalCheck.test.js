import { describe, expect, it } from 'vitest'
import { checkErrors, doubtCheckedNote, findRetouch, finishCheck, retouchHole } from './finalCheck.js'
import { EMPTY_FLUTE } from './flute.js'

// Flûte finie dont les notes suivent la gamme pentatonique depuis 216 Hz
const above = (semitones, cents = 0) => 216 * 2 ** ((semitones * 100 + cents) / 1200)
const positions = [592, 516, 413, 363, 282]
const flute = {
  ...EMPTY_FLUTE, length: '720', innerDiameter: '20', wallThickness: '4', tries: ['217', '217', '217'],
  holes: positions.map((position, i) => ({ position, diameter: 7, frequency: above([2, 4, 7, 9, 12][i]), replay: i === 1 })),
}
const notes = [216, above(2), above(4), above(7, -40), above(9), above(12)]

describe('vérification de la flûte finie', () => {
  it('reprend toutes les notes rejouées', () => {
    const changes = finishCheck(flute, notes)
    expect(changes.tries).toEqual(['216', '216', '216'])
    expect(changes.drilled).toBe(true)
    expect(changes.holes.map((hole) => hole.frequency)).toEqual(notes.slice(1))
    expect(changes.holes.some((hole) => hole.replay)).toBe(false)
    expect(checkErrors(flute, notes)).toEqual([-8, 0, 0, -40, 0, 0])
  })

  it('propose de retoucher un seul trou, le plus bas, sauf ceux à laisser', () => {
    const checked = { ...flute, ...finishCheck(flute, notes) }
    const retouch = findRetouch(checked)
    expect(retouch).toMatchObject({ index: 2, kind: 'widen', cents: -40 })
    expect(retouch.widenTo).toBeGreaterThan(7)
    expect(findRetouch(checked, [2])).toBeNull()

    const sharp = { ...checked, ...finishCheck(checked, [216, above(2, 35), above(4), above(7), above(9), above(12)]) }
    expect(findRetouch(sharp)).toMatchObject({ index: 0, kind: 'high', cents: 35, widenTo: null })
  })

  it('fait rejouer le trou agrandi et ceux du dessus', () => {
    const { changes, notes: left } = retouchHole(flute, notes, 2, 8)
    expect(changes.holes[2]).toMatchObject({ diameter: 8, replay: true })
    expect(left).toEqual([...notes.slice(0, 3), null, null, null])
  })

  it('doute d’une octave, d’un trou resté bouché ou d’un mauvais doigté', () => {
    const started = [216, above(2), null, null, null, null]
    expect(doubtCheckedNote(flute, started, 2, above(4))).toBeNull()
    expect(doubtCheckedNote(flute, started, 2, above(2, 5))).toBe('closed')
    expect(doubtCheckedNote(flute, started, 2, above(16))).toBe('octave')
    expect(doubtCheckedNote(flute, started, 2, above(9))).toBe('far')
    expect(doubtCheckedNote(flute, Array(6).fill(null), 0, 432)).toBe('octave')
  })
})
