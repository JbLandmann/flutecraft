import { describe, expect, it } from 'vitest'
import { rateConfidence } from './confidence.js'
import { EMPTY_FLUTE } from './flute.js'
import { planHoles } from './plan.js'

const flute = { ...EMPTY_FLUTE, length: '450', innerDiameter: '20', wallThickness: '3', tries: ['350', '350', '351'] }
const kinds = (rated) => rated.reasons.map((reason) => reason.kind)
const withHole = (cents) => {
  const [{ position, target }] = planHoles(flute)
  return { ...flute, holes: [{ position, diameter: 7, frequency: target * 2 ** (cents / 1200) }] }
}

describe('confiance dans le calcul', () => {
  it('reste moyenne tant qu’aucun trou n’est joué', () => {
    expect(rateConfidence(flute)).toEqual({ level: 'medium', reasons: [{ kind: 'untested' }] })
  })

  it('suit les écarts des trous joués', () => {
    expect(rateConfidence(withHole(0)).level).toBe('good')
    expect(rateConfidence(withHole(35)).level).toBe('medium')
    expect(rateConfidence(withHole(-90)).level).toBe('low')
  })

  it('baisse avec une note étonnante, des essais irréguliers ou une octave', () => {
    const high = rateConfidence({ ...flute, tries: ['400', '400', '400'] })
    expect(high.level).toBe('medium')
    expect(kinds(high)).toContain('surprising')
    expect(rateConfidence({ ...flute, tries: ['400', '410', '400'] }).level).toBe('low')
    expect(kinds(rateConfidence({ ...flute, tries: ['700', '700', '700'] }))).toContain('octave')
  })

  it('baisse quand les trois derniers trous s’écartent du même côté', () => {
    // Traversière irlandaise conique : chaque écart reste assez petit pour ne pas alerter seul
    const holes = [[427.9, 6.2, 328.6], [386.6, 10.2, 369.9], [359.8, 9.1, 396.5], [305.8, 7.4, 447.3]]
      .map(([position, diameter, frequency]) => ({ position, diameter, frequency }))
    const irish = {
      ...EMPTY_FLUTE, scale: 'major', length: '517,9', innerDiameter: '12,8', wallThickness: '5,1', temperature: '25', tries: ['289,1', '289,1', '289,1'],
    }
    expect(rateConfidence({ ...irish, holes: holes.slice(0, 2) }).level).toBe('good')
    const four = rateConfidence({ ...irish, holes })
    expect(four.level).toBe('medium')
    expect(kinds(four)).toContain('sharp')
  })

  it('garde confiance sur une vraie flûte en bambou', () => {
    const holes = [[525, 7, 266.9], [488, 7, 285.9], [417, 6, 323.7], [384, 7, 353.3], [303, 7, 419.4]]
      .map(([position, diameter, frequency]) => ({ position, diameter, frequency }))
    const real = { ...EMPTY_FLUTE, length: '720', innerDiameter: '20', wallThickness: '4', tries: ['216', '216', '217'], holes }
    expect(rateConfidence(real).level).toBe('good')
  })
})
