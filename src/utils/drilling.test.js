import { describe, expect, it } from 'vitest'
import { calculateEmbouchureCorrection } from './acoustics.js'
import {
  EMPTY_FLUTE, IN_TUNE_CENTS, SCALES, adviseHole, drillSizes, isBasePossible, isReadyToDrill, isTubeComplete,
  planHoles, readBaseNote, readTube, suspectNote,
} from './drilling.js'
import { centsBetween } from './tuner.js'

const flute = {
  ...EMPTY_FLUTE, length: '450', innerDiameter: '20', wallThickness: '3', tries: ['349', '350', '352'],
}

// Note que jouerait le vrai tube, un peu différent de ce qui a été mesuré
function playRealTube(holes, realTube, baseFrequency) {
  const embouchure = calculateEmbouchureCorrection(baseFrequency, [], realTube)
  let low = 150
  let high = 1500
  while (high - low > 0.01) {
    const middle = (low + high) / 2
    if (calculateEmbouchureCorrection(middle, holes, realTube) > embouchure) low = middle
    else high = middle
  }
  return low
}

// Suit le parcours comme à l'écran : avant-trou, note, agrandissement, trou suivant
function drillWholeFlute(start, realTube) {
  let current = start
  const base = readBaseNote(start).frequency
  const { pilot } = drillSizes(readTube(start).innerDiameter)
  for (let i = 0; i < SCALES[start.scale].length; i++) {
    const { position, target } = planHoles(current)[i]
    const hole = { position, diameter: pilot }
    for (let turn = 0; turn < 10; turn++) {
      hole.frequency = playRealTube([...current.holes, hole], realTube, base)
      const { widenTo } = adviseHole(current, hole, target)
      if (widenTo === null) break
      hole.diameter = widenTo
    }
    current = { ...current, holes: [...current.holes, hole] }
  }
  return planHoles(current)
}

describe('saisies', () => {
  it('attend un tube complet et trois essais', () => {
    expect(isTubeComplete(EMPTY_FLUTE)).toBe(false)
    expect(isTubeComplete({ ...flute, innerDiameter: '19,5' })).toBe(true)
    expect(readBaseNote({ ...flute, tries: ['350', '', '351'] })).toBeNull()
    expect(readBaseNote(flute)).toEqual({ frequency: 350, steady: true })
    expect(readBaseNote({ ...flute, tries: ['340', '350', '360'] }).steady).toBe(false)
    expect(isReadyToDrill(flute)).toBe(true)
  })

  it("refuse une note de base jouée à l'octave", () => {
    expect(isBasePossible({ ...flute, tries: ['700', '701', '702'] })).toBe(false)
  })

  it('repère une note qui fausserait la suite', () => {
    expect(suspectNote(1048, 524)).toBe('octave')
    expect(suspectNote(400, 524)).toBe('far')
    expect(suspectNote(504, 524)).toBeNull()
  })
})

describe('parcours de perçage', () => {
  const realTubes = {
    'conforme aux mesures': { length: 450, innerDiameter: 20, wallThickness: 3, temperature: 20 },
    'plus étroit et plus épais': { length: 450, innerDiameter: 19, wallThickness: 3.8, temperature: 20 },
    'plus large et plus fin': { length: 450, innerDiameter: 21, wallThickness: 2.4, temperature: 20 },
  }

  for (const scale of Object.keys(SCALES)) {
    it.each(Object.entries(realTubes))(`finit juste en gamme ${scale} sur un tube %s`, (_, realTube) => {
      const holes = drillWholeFlute({ ...flute, scale }, realTube)
      for (const hole of holes) {
        expect(hole.finished).toBe(true)
        expect(Math.abs(centsBetween(hole.frequency, hole.target))).toBeLessThanOrEqual(IN_TUNE_CENTS)
      }
    })
  }

  it('déplace les trous à venir quand un trou a été percé ailleurs', () => {
    const planned = planHoles(flute)
    const real = { length: 450, innerDiameter: 20, wallThickness: 3, temperature: 20 }
    const shifted = { position: planned[0].position - 8, diameter: 9 }
    shifted.frequency = playRealTube([shifted], real, 350)
    const after = planHoles({ ...flute, holes: [shifted] })
    expect(after[1].position).not.toBe(planned[1].position)
    expect(after[1].target).toBe(planned[1].target)
  })

  it('ne conseille pas un trou impossible à boucher', () => {
    const { widenTo } = adviseHole(flute, { position: 440, diameter: 6, frequency: 352 }, 393)
    expect(widenTo).toBeLessThanOrEqual(12)
    expect(adviseHole(flute, { position: 440, diameter: 12, frequency: 356 }, 393).widenTo).toBeNull()
  })
})
