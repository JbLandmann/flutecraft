import { describe, expect, it } from 'vitest'
import { centsBetween } from '../sound/pitch.js'
import { calculateEmbouchureCorrection } from './acoustics.js'
import { IN_TUNE_CENTS, adviseHole } from './advice.js'
import { EMPTY_FLUTE, SCALES, readBaseNote } from './flute.js'
import { planHoles, predictionErrors, previewPosition } from './plan.js'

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
  for (let i = 0; i < SCALES[start.scale].length; i++) {
    const { position, target, pilot } = planHoles(current)[i]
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

  it('donne une flûte finie juste, une fois les trous du haut percés et bouchés', () => {
    // Tube étroit et épais : ne rien corriger laisserait la dernière note trop haute de plus de 10 cents
    const real = { length: 330, innerDiameter: 13, wallThickness: 5, temperature: 20 }
    const start = { ...flute, length: '330', innerDiameter: '13', wallThickness: '5', tries: ['470', '470', '470'], scale: 'major' }
    const holes = planHoles(start)
    const play = (open) => playRealTube(holes.map((hole, i) => ({ ...hole, closed: i >= open })), real, 470)
    const base = play(0)
    expect(centsBetween(470, base)).toBeGreaterThan(10)
    SCALES.major.forEach((semitones, i) => {
      expect(Math.abs(centsBetween(play(i + 1), base) - semitones * 100)).toBeLessThan(3)
    })
  })

  it('retrouve une flûte déjà percée, jouée avec les trous du haut bouchés', () => {
    const real = { length: 330, innerDiameter: 13, wallThickness: 5, temperature: 20 }
    const holes = [[260, 6], [235, 7], [215, 6], [190, 6]].map(([position, diameter]) => ({ position, diameter }))
    const play = (open) => playRealTube(holes.map((hole, i) => ({ ...hole, closed: i >= open })), real, 470)
    const known = {
      ...flute, length: '330', innerDiameter: '13', wallThickness: '5', tries: Array(3).fill(String(play(0))),
      holes: holes.map((hole, i) => ({ ...hole, frequency: play(i + 1) })),
    }
    const worst = (one) => Math.max(...predictionErrors(one).map(Math.abs))
    expect(worst({ ...known, drilled: true })).toBeLessThan(0.5)
    expect(worst(known)).toBeGreaterThan(3)
  })

  it('déplace les trous à venir quand un trou a été percé ailleurs', () => {
    const planned = planHoles(flute)
    const real = { length: 450, innerDiameter: 20, wallThickness: 3, temperature: 20 }
    const shifted = { position: planned[0].position - 8, diameter: 9 }
    shifted.frequency = playRealTube([shifted], real, 350)
    const after = planHoles({ ...flute, holes: [shifted] })
    expect(after[1].position).not.toBe(planned[1].position)
    expect(Math.abs(centsBetween(after[1].target, planned[1].target))).toBeLessThan(1)
  })

  it('ne suit qu’à moitié une note soufflée trop fort', () => {
    const real = { length: 450, innerDiameter: 20, wallThickness: 3, temperature: 20 }
    const hole = { position: planHoles(flute)[0].position, diameter: 9 }
    const fair = playRealTube([hole], real, 350)
    const shift = (frequency) =>
      planHoles({ ...flute, holes: [{ ...hole, frequency }] })[1].position - planHoles({ ...flute, holes: [{ ...hole, frequency: fair }] })[1].position
    // 30 cents de trop : le trou suivant bouge, mais de moins de 10 mm
    expect(Math.abs(shift(fair * 2 ** (30 / 1200)))).toBeGreaterThan(0)
    expect(Math.abs(shift(fair * 2 ** (30 / 1200)))).toBeLessThan(10)
  })
})

describe('trou percé ailleurs que prévu', () => {
  const [first, second] = planHoles(flute)
  const holeOne = { position: first.position, diameter: 7, frequency: first.target }

  it('dit ce que la position change pour la note', () => {
    expect(Math.abs(previewPosition(flute, first.position).cents)).toBeLessThan(5)
    expect(previewPosition(flute, first.position - 10).cents).toBeGreaterThan(20)
    expect(previewPosition(flute, first.position + 10).cents).toBeLessThan(-20)
  })

  it('donne son rang et sa note visée à un trou percé plus bas', () => {
    const started = { ...flute, holes: [holeOne] }
    expect(previewPosition(started, second.position)).toMatchObject({ rank: 1, target: expect.closeTo(second.target, 0) })
    expect(previewPosition(started, first.position + 20)).toMatchObject({ rank: 0, target: expect.closeTo(first.target, 0) })
  })

  it('mesure l’écart entre la note prévue et la note entendue', () => {
    const [exact] = predictionErrors({ ...flute, holes: [holeOne] })
    const [high] = predictionErrors({ ...flute, holes: [{ ...holeOne, frequency: first.target * 2 ** (40 / 1200) }] })
    expect(Math.abs(exact)).toBeLessThan(5)
    expect(high - exact).toBeCloseTo(40, -1)
    expect(predictionErrors({ ...flute, holes: [{ ...holeOne, replay: true }] })).toEqual([])
  })
})
