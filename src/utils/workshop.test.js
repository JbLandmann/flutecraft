import { describe, expect, it } from 'vitest'
import { EMPTY_FLUTE, planHoles } from './drilling.js'
import {
  addHole, removeHole, setDiameter, setFrequency, setPlannedDiameter, setPosition, settleDraft, shiftNote, workshopRows,
} from './workshop.js'

const empty = { ...EMPTY_FLUTE, length: '450', innerDiameter: '20', wallThickness: '3', tries: ['350', '350', '350'] }
const apply = (flute, changes) => ({ ...flute, ...changes })

describe('Atelier', () => {
  it("suit un trou de l'avant-trou à la note juste", () => {
    let flute = apply(empty, setFrequency(empty, 0, 383))
    expect(flute.holes).toEqual([{ position: planHoles(empty)[0].planned, diameter: 6, frequency: 383 }])
    const { result } = workshopRows(flute)[0]
    expect(result.kind).toBe('widen')

    flute = apply(flute, setDiameter(flute, 0, result.widenTo))
    expect(workshopRows(flute)[0]).toMatchObject({ state: 'next', drilled: true, diameter: result.widenTo })

    flute = apply(flute, setFrequency(flute, 0, 392))
    expect(workshopRows(flute)[0].result.kind).toBe('good')
    expect(workshopRows(flute)[1].state).toBe('next')
  })

  it('garde la position réelle et déplace les trous suivants', () => {
    const drilled = apply(empty, setPosition(empty, 0, 365))
    const rows = workshopRows(drilled)
    expect(rows[0]).toMatchObject({ position: 365, planned: planHoles(empty)[0].planned, drilled: true })
    expect(rows[1].planned).not.toBe(planHoles(empty)[1].planned)
    expect(setFrequency(drilled, 0, 400).holes[0].position).toBe(365)
  })

  it('un trou prévu plus petit se rapproche de l’embouchure', () => {
    const smaller = apply(empty, setPlannedDiameter(empty, 0, 6))
    expect(planHoles(smaller)[0].planned).toBeLessThan(planHoles(empty)[0].planned)
    expect(smaller.diameters).toEqual([6, 9, 9, 9, 9])
  })

  it('signale une octave au lieu de conseiller un diamètre', () => {
    const flute = apply(empty, setFrequency(empty, 0, 786))
    expect(workshopRows(flute)[0].result.kind).toBe('octave')
  })

  it('déplace une note sans croiser ses voisines ni toucher un trou percé', () => {
    expect(shiftNote(empty, 0, 1).semitones).toEqual([3, 4, 7, 9, 12])
    expect(shiftNote(apply(empty, shiftNote(empty, 0, 1)), 0, 1)).toBeNull()
    expect(shiftNote(apply(empty, setFrequency(empty, 0, 392)), 0, 1)).toBeNull()
  })

  it('ajoute et retire des trous sans perdre ceux qui sont percés', () => {
    expect(addHole(empty).semitones).toEqual([2, 4, 7, 9, 12, 14])
    expect(addHole(apply(empty, addHole(empty)))).toBeNull()
    expect(removeHole(empty).semitones).toEqual([2, 4, 7, 9])
    const one = { ...empty, scale: 'custom', semitones: [2, 4], holes: [{ position: 373, diameter: 9, frequency: 393 }] }
    const drilling = { ...one, draft: { step: 'play', position: 327, diameter: 6, frequency: null } }
    expect(removeHole(one).semitones).toEqual([2])
    expect(removeHole(drilling)).toBeNull()
  })

  it('reprend un trou joué dans le parcours guidé', () => {
    const guided = { ...empty, draft: { step: 'widen', position: 373, diameter: 6, frequency: 383 } }
    expect(settleDraft(guided)).toMatchObject({ draft: null, holes: [{ position: 373, diameter: 6, frequency: 383 }] })
    expect(settleDraft(empty)).toBe(empty)
  })
})
