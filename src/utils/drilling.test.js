import { describe, expect, it } from 'vitest'
import { calculateEmbouchureCorrection } from './acoustics.js'
import {
  EMPTY_FLUTE, IN_TUNE_CENTS, SCALES, adviseHole, isReadyToDrill, isTubeComplete,
  expectedBaseRange, findMisheardHole, findSizeProblems, findThinWall, findTubeProblem, findWideGaps, planHoles, predictionErrors, previewPosition, readBaseNote, smallestFittingDiameter, suspectNote,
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

describe('saisies', () => {
  it('attend un tube complet et trois essais', () => {
    expect(isTubeComplete(EMPTY_FLUTE)).toBe(false)
    expect(isTubeComplete({ ...flute, innerDiameter: '19,5' })).toBe(true)
    expect(readBaseNote({ ...flute, tries: ['350', '', '351'] })).toBeNull()
    expect(readBaseNote(flute)).toMatchObject({ frequency: 350, steady: true })
    expect(readBaseNote({ ...flute, tries: ['340', '350', '360'] }).steady).toBe(false)
    expect(isReadyToDrill(flute)).toBe(true)
  })

  it('part de la note jouée, même plus haute que prévu', () => {
    const high = { ...flute, tries: ['400', '400', '401'] }
    expect(isReadyToDrill(high)).toBe(true)
    expect(planHoles(high).every((hole) => hole.position !== null)).toBe(true)
  })

  it('reconnaît des mesures en centimètres et propose les bonnes', () => {
    const fix = { length: '450', innerDiameter: '20', wallThickness: '3' }
    const inCentimetres = { ...flute, length: '45', innerDiameter: '2', wallThickness: '0,3' }
    expect(isReadyToDrill(inCentimetres)).toBe(false)
    expect(findTubeProblem(inCentimetres)).toEqual({ kind: 'unit', fix })
    expect(findTubeProblem({ ...flute, length: '45' })).toEqual({ kind: 'unit', fix })
    expect(isReadyToDrill({ ...inCentimetres, ...fix })).toBe(true)
  })

  it('corrige des unités mélangées, comme au premier essai sur une vraie flûte', () => {
    const typed = { ...flute, length: '72', innerDiameter: '20', wallThickness: '0,4', tries: ['216', '217', '218'] }
    const { fix } = findTubeProblem(typed)
    expect(fix).toEqual({ length: '720', innerDiameter: '20', wallThickness: '4' })
    const holes = planHoles({ ...typed, ...fix })
    expect(holes.every((hole) => hole.position !== null)).toBe(true)
  })

  it('signale une paroi très fine sans bloquer, car le métal peut l’être', () => {
    const thin = { ...flute, wallThickness: '0,4' }
    expect(findThinWall(thin).fix).toEqual({ wallThickness: '4' })
    expect(isReadyToDrill(thin)).toBe(true)
    expect(findThinWall(flute)).toBeNull()
  })

  it('repère un diamètre extérieur saisi à la place de la paroi', () => {
    expect(findTubeProblem({ ...flute, wallThickness: '26' }).kind).toBe('wall')
    expect(findTubeProblem({ ...flute, length: '120', innerDiameter: '80' }).kind).toBe('bore')
    expect(findTubeProblem(flute)).toBeNull()
  })

  it('reconnaît deux mesures inversées, sans les confondre avec des centimètres', () => {
    const tube = { ...flute, length: '267,5', innerDiameter: '1,9', wallThickness: '11,9' }
    expect(findTubeProblem(tube)).toEqual({ kind: 'swap_wall', fix: { innerDiameter: '11,9', wallThickness: '1,9' } })
    expect(findTubeProblem({ ...flute, length: '20', innerDiameter: '720', wallThickness: '4' }))
      .toEqual({ kind: 'swap_length', fix: { length: '720', innerDiameter: '20' } })
    expect(findTubeProblem({ ...flute, length: '720', innerDiameter: '2', wallThickness: '4' }).kind).toBe('unit')
  })

  it.each([['180', '10', '2'], ['300', '12', '2'], ['450', '20', '3'], ['600', '19', '4']])(
    'trouve une place à chaque trou pour toute note vraisemblable (%s mm)', (length, innerDiameter, wallThickness) => {
      const tube = { ...flute, length, innerDiameter, wallThickness }
      const { low, high } = expectedBaseRange(tube)
      for (const scale of Object.keys(SCALES)) {
        for (const frequency of [low, (low + high) / 2, high - 0.1]) {
          const holes = planHoles({ ...tube, scale, tries: Array(3).fill(String(frequency)) })
          expect(holes.every((hole) => hole.position !== null)).toBe(true)
        }
      }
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

  it('ne conseille pas un trou impossible à boucher', () => {
    const { widenTo } = adviseHole(flute, { position: 440, diameter: 6, frequency: 352 }, 393)
    expect(widenTo).toBeLessThanOrEqual(12)
    expect(adviseHole(flute, { position: 440, diameter: 12, frequency: 356 }, 393).widenTo).toBeNull()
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
})

describe('mesures et notes douteuses', () => {
  it('reconnaît des degrés Fahrenheit et refuse les températures impossibles', () => {
    expect(findTubeProblem({ ...flute, temperature: '68' })).toEqual({ kind: 'fahrenheit', fix: { temperature: '20' } })
    expect(findTubeProblem({ ...flute, temperature: '200' })).toEqual({ kind: 'temperature' })
    expect(findTubeProblem({ ...flute, temperature: '-50' })).toEqual({ kind: 'temperature' })
    expect(findTubeProblem({ ...flute, temperature: '35' })).toBeNull()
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
