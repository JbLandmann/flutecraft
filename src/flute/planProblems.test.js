import { describe, expect, it } from 'vitest'
import { EMPTY_FLUTE, SCALES } from './flute.js'
import { planHoles } from './plan.js'
import { findMisheardHole, findSizeProblems, findWideGaps, smallestFittingDiameter } from './planProblems.js'

describe('taille des trous', () => {
  const flute = { ...EMPTY_FLUTE, length: '450', innerDiameter: '20', wallThickness: '3', tries: ['350', '350', '350'] }
  const sized = (diameter, scale = 'pentatonic') => ({ ...flute, scale, diameters: SCALES[scale].map(() => diameter) })

  it('propose 7 mm, et moins sur un petit tube', () => {
    expect(planHoles(flute)[0].plannedDiameter).toBe(7)
    expect(planHoles({ ...flute, innerDiameter: '12' })[0].plannedDiameter).toBe(5.5)
    expect(findSizeProblems(flute)).toEqual([])
  })

  it('prévient quand un trou est trop grand, trop petit ou trop près du suivant', () => {
    const all = [1, 2, 3, 4, 5]
    expect(findSizeProblems(sized(12))).toEqual([{ kind: 'margin', numbers: all, diameter: 12 }])
    expect(findSizeProblems(sized(10))).toEqual([{ kind: 'wide', numbers: all, diameter: 10 }])
    expect(findSizeProblems({ ...sized(8), innerDiameter: '12' })).toMatchObject([{ kind: 'margin' }])
    expect(findSizeProblems(sized(5, 'major'))).toEqual([{ kind: 'close', numbers: [2, 3] }])
  })

  it('montre tous les trous à problème à la fois', () => {
    expect(findSizeProblems({ ...flute, diameters: [10, 7, 7, 4, 12] })).toEqual([
      { kind: 'margin', numbers: [5], diameter: 12 },
      { kind: 'wide', numbers: [1], diameter: 10 },
      { kind: 'small', numbers: [4], diameter: 4 },
    ])
  })

  it('trouve la plus petite taille qui laisse une place à chaque trou', () => {
    expect(planHoles(sized(4)).some((hole) => hole.position === null)).toBe(true)
    expect(smallestFittingDiameter(sized(4))).toBe(5)
    expect(smallestFittingDiameter({ ...flute, tries: ['216', '216', '216'] })).toBeNull()
  })

  it('signale un écart trop grand, sauf entre les deux mains', () => {
    const [first, second, third] = planHoles(flute).map((hole) => hole.position)
    expect(second - third).toBeGreaterThan(60)
    expect(first - second).toBeLessThan(60)
    expect(findWideGaps(flute)).toEqual([])
    const long = { ...flute, length: '1000', innerDiameter: '25', tries: ['163', '163', '163'] }
    expect(findWideGaps(long).length).toBeGreaterThan(0)
    expect(findWideGaps(long).every(({ gap }) => gap > 60)).toBe(true)
  })

  it('accuse la note du trou, pas le tube, quand la suite ne trouve plus sa place', () => {
    const [first, second] = planHoles(flute)
    const good = { position: first.position, diameter: 7, frequency: first.target }
    const wrong = { position: second.position, diameter: 7, frequency: second.target * 0.7 }
    expect(findMisheardHole({ ...flute, holes: [good] })).toBeNull()
    expect(findMisheardHole({ ...flute, holes: [good, wrong] })).toEqual({ number: 2 })
    expect(findMisheardHole({ ...flute, diameters: Array(5).fill(4) })).toBeNull()
  })
})
