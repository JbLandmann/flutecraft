import { describe, expect, it } from 'vitest'
import { EMPTY_FLUTE, SCALES, readBaseNote } from './flute.js'
import { planHoles } from './plan.js'
import { expectedBaseRange, findThinWall, findTubeProblem, isReadyToDrill, isTubeComplete, judgeBaseNote } from './tube.js'

const flute = {
  ...EMPTY_FLUTE, length: '450', innerDiameter: '20', wallThickness: '3', tries: ['349', '350', '352'],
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

  it('reconnaît des degrés Fahrenheit et refuse les températures impossibles', () => {
    expect(findTubeProblem({ ...flute, temperature: '68' })).toEqual({ kind: 'fahrenheit', fix: { temperature: '20' } })
    expect(findTubeProblem({ ...flute, temperature: '200' })).toEqual({ kind: 'temperature' })
    expect(findTubeProblem({ ...flute, temperature: '-50' })).toEqual({ kind: 'temperature' })
    expect(findTubeProblem({ ...flute, temperature: '35' })).toBeNull()
  })

  it('ne juge une note étonnante que loin de la fourchette', () => {
    const judge = (hz) => judgeBaseNote({
      type: 'transverse', length: '720', innerDiameter: '20', wallThickness: '4', temperature: '20', tries: [hz, hz, hz], holes: [],
    })
    // 175 Hz s'affichait « très grave », entre 175 et 236 Hz
    expect(['175', '170', '216', '236'].map(judge)).toEqual([null, null, null, null])
    expect(['150', '300', '432'].map(judge)).toEqual(['too_low', 'too_high', 'octave'])
  })
})
