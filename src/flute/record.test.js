import { describe, expect, it } from 'vitest'
import { EMPTY_FLUTE } from './flute.js'
import { planHoles } from './plan.js'
import { cleanFlute, copyAsModel, decodeFlute, encodeFlute, isBlank } from './record.js'

const flute = {
  ...EMPTY_FLUTE,
  length: '450',
  innerDiameter: '19,5',
  wallThickness: '3',
  tries: ['349', '349,8', '352'],
  holes: [
    { position: 373, diameter: 8.5, frequency: 392.1 },
    { position: 327, diameter: 9, frequency: 440 },
  ],
}
const encode = (record) => btoa(JSON.stringify(record))

describe('partage par lien', () => {
  it('rend la même fiche après un aller-retour', () => {
    const code = encodeFlute(flute)
    expect(code).toMatch(/^[\w-]+$/)
    const received = decodeFlute(code)
    expect(received.holes).toEqual(flute.holes)
    expect(received.scale).toBe('pentatonic')
    expect(planHoles(received)).toEqual(planHoles(flute))
  })

  it('garde les deux mesures d’un trou ovale', () => {
    const oval = { ...flute, holes: [{ ...flute.holes[0], oval: [8, 9] }, flute.holes[1]] }
    expect(decodeFlute(encodeFlute(oval)).holes).toEqual(oval.holes)
    expect(cleanFlute({ ...oval, holes: [{ ...flute.holes[0], oval: [8] }] })).toBeNull()
  })

  it('garde une gamme personnalisée', () => {
    const custom = { ...flute, scale: 'custom', semitones: [2, 3, 7] }
    expect(decodeFlute(encodeFlute(custom)).semitones).toEqual([2, 3, 7])
  })

  it('refuse un lien abîmé ou fabriqué', () => {
    const good = [1, 0, [450, 20, 3, 20], 350, [2, 4], [[373, 9, 392]]]
    expect(decodeFlute(encode(good))).not.toBeNull()
    const bad = [
      '', 'pas un lien', encodeFlute(flute).slice(0, -12), 'A'.repeat(5000),
      encode(null), encode([2, ...good.slice(1)]),
      encode([1, 0, [450, 20, 3, 20], 350, [4, 2], [[373, 9, 392]]]),
      encode([1, 0, [450, 20, 3, 20], 350, [2, 4], [['<b>', 9, 392]]]),
      encode([1, 0, [450, 20, 3, 20], 350, [2], [[373, 9, 392], [327, 9, 440]]]),
      encode([1, 0, [450, 20, 3, 20], 7, [2, 4], [[373, 9, 392]]]),
    ]
    for (const code of bad) expect(decodeFlute(code), code.slice(0, 40)).toBeNull()
  })
})

describe('flûtes gardées', () => {
  it('complète une ancienne flûte et écarte une flûte inutilisable', () => {
    expect(cleanFlute({ length: '450' })).toEqual({ ...EMPTY_FLUTE, length: '450' })
    for (const raw of [null, 'x', { scale: 'toString' }, { scale: 'custom' }, { holes: [{}] }, { draft: { step: 'done' } }]) {
      expect(cleanFlute(raw)).toBeNull()
    }
  })

  it('refait une flûte sans reprendre ses mesures ni ses trous', () => {
    const complete = { ...flute, scale: 'custom', semitones: [2, 4] }
    const copy = copyAsModel(complete)
    expect(copy).toMatchObject({ length: '', holes: [], semitones: [2, 4], diameters: [8.5, 9] })
    expect(copy.model.innerDiameter).toBe('19,5')
    expect(isBlank(copy)).toBe(true)
    expect(cleanFlute(copy)).toEqual(copy)
  })

  it('garde dans le lien qu’une flûte était déjà percée', () => {
    expect(decodeFlute(encodeFlute({ ...flute, drilled: true })).drilled).toBe(true)
    expect(decodeFlute(encodeFlute(flute)).drilled).toBe(false)
  })
})
