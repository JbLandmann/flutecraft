import { describe, expect, it } from 'vitest'
import {
  addHole, cutTube, deleteRow, finishDraft, removeHole, setDiameter, setFrequency, setOval, setPlannedDiameter,
  setPosition, setRemainingDiameters, setScale, settleDraft, shiftNote,
} from './edit.js'
import { checkPosition, doubtPosition } from './entries.js'
import { EMPTY_FLUTE } from './flute.js'
import { planHoles } from './plan.js'
import { workshopRows } from './rows.js'

const empty = { ...EMPTY_FLUTE, length: '450', innerDiameter: '20', wallThickness: '3', tries: ['350', '350', '350'] }
const apply = (flute, changes) => ({ ...flute, ...changes })

describe('Atelier', () => {
  it("suit un trou de l'avant-trou à la note juste", () => {
    let flute = apply(empty, setFrequency(empty, 0, 383))
    expect(flute.holes).toEqual([{ position: planHoles(empty)[0].planned, diameter: 4.5, frequency: 383 }])
    const { result } = workshopRows(flute)[0]
    expect(result.kind).toBe('widen')

    flute = apply(flute, setDiameter(flute, 0, result.widenTo))
    expect(workshopRows(flute)[0]).toMatchObject({ state: 'finished', diameter: result.widenTo, frequency: 383, result: { kind: 'replay' } })
    expect(planHoles(flute)[1].planned).toBe(planHoles({ ...flute, holes: [{ ...flute.holes[0], frequency: 1 }] })[1].planned)

    flute = apply(flute, setFrequency(flute, 0, 392))
    expect(workshopRows(flute)[0].result.kind).toBe('good')
    expect(workshopRows(flute)[1].state).toBe('next')
  })

  it('garde la position réelle et déplace les trous suivants', () => {
    const drilled = apply(empty, setPosition(empty, 0, 355))
    const rows = workshopRows(drilled)
    expect(rows[0]).toMatchObject({ position: 355, planned: planHoles(empty)[0].planned, drilled: true })
    expect(rows[1].planned).not.toBe(planHoles(empty)[1].planned)
    expect(setFrequency(drilled, 0, 400).holes[0].position).toBe(355)
  })

  it('un trou prévu plus petit se rapproche de l’embouchure', () => {
    const smaller = apply(empty, setPlannedDiameter(empty, 0, 6))
    expect(planHoles(smaller)[0].planned).toBeLessThan(planHoles(empty)[0].planned)
    expect(smaller.diameters).toEqual([6, 7, 7, 7, 7])
  })

  it('change la taille des trous restants sans toucher aux trous percés', () => {
    const [first, second] = planHoles(empty)
    const flute = { ...empty, holes: [{ position: first.planned, diameter: 7, frequency: first.target }] }
    const wider = apply(flute, setRemainingDiameters(flute, 8))
    expect(wider.diameters).toEqual([7, 8, 8, 8, 8])
    expect(planHoles(wider)[1].planned).toBeGreaterThan(second.planned)
    expect(planHoles(wider)[0].position).toBe(first.planned)
  })

  it('garde la taille choisie en changeant de gamme', () => {
    const flute = apply(empty, setRemainingDiameters(empty, 6))
    expect(setScale(flute, 'major')).toEqual({ scale: 'major', diameters: Array(6).fill(6) })
    expect(setScale(apply(flute, setPlannedDiameter(flute, 0, 8)), 'major').diameters).toBeNull()
    expect(setScale(empty, 'major').diameters).toBeNull()
  })

  it('signale une octave au lieu de conseiller un diamètre', () => {
    const flute = apply(empty, setFrequency(empty, 0, 786))
    expect(workshopRows(flute)[0].result.kind).toBe('octave')
  })

  it('déplace une note sans croiser ses voisines, même si le trou est percé', () => {
    expect(shiftNote(empty, 0, 1).semitones).toEqual([3, 4, 7, 9, 12])
    expect(shiftNote(apply(empty, shiftNote(empty, 0, 1)), 0, 1)).toBeNull()
    expect(shiftNote(apply(empty, setFrequency(empty, 0, 392)), 0, 1).semitones).toEqual([3, 4, 7, 9, 12])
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

  // Flûte réelle de JB : 720 mm, base à 217 Hz, trous mesurés du bas vers l'embouchure
  const realHoles = [[525, 6, 269.6], [488, 7, 289.8], [417, 6, 328.7], [384, 7, 356.9], [303, 7, 441.3]]
    .map(([position, diameter, frequency]) => ({ position, diameter, frequency }))
  const real = { ...empty, length: '720', wallThickness: '4', tries: ['217', '217', '217'] }

  it('efface un trou saisi par erreur et garde les autres mesures', () => {
    const mistake = { position: 720, diameter: 6, frequency: 217 }
    const flute = { ...real, ...addHole(real), holes: [mistake, ...realHoles] }
    expect(workshopRows(flute)[0].result.kind).toBe('end')
    const fixed = apply(flute, deleteRow(flute, 0))
    expect(fixed.holes).toEqual(realHoles)
    expect(apply(fixed, deleteRow(fixed, 5)).semitones).toEqual([2, 4, 7, 9, 12])
  })

  it('range un trou oublié à sa place', () => {
    const [first, forgotten, ...others] = realHoles
    let flute = { ...real, holes: [first, ...others] }
    expect(doubtPosition(flute, 4, forgotten.position)).toBeNull()
    flute = apply(flute, setPosition(flute, 4, forgotten.position))
    flute = apply(flute, setDiameter(flute, 4, forgotten.diameter))
    flute = apply(flute, setFrequency(flute, 4, forgotten.frequency))
    expect(flute.holes).toEqual(realHoles)
  })

  it('accepte tout trou percé dans le tube, mais demande confirmation s’il étonne', () => {
    const flute = { ...real, holes: realHoles.slice(0, 1) }
    expect(checkPosition(flute, 720)).toBe('outside')
    expect(checkPosition(flute, 0)).toBe('outside')
    for (const position of [5, 48.8, 523, 715]) expect(checkPosition(flute, position)).toBeNull()
    expect(doubtPosition(flute, 1, 715)).toBe('end')
    expect(doubtPosition(flute, 1, 48.8)).toBe('top')
    expect(doubtPosition(flute, 1, 523)).toBe('touches')
    expect(doubtPosition(flute, 0, 523)).toBeNull()
  })

  it('range un trou percé plus bas et fait rejouer ceux du dessus', () => {
    const holes = [{ position: 364, diameter: 7, frequency: 392 }]
    const draft = { step: 'done', position: 400, diameter: 6, frequency: 380 }
    expect(finishDraft({ ...empty, holes, draft })).toEqual({
      holes: [{ position: 400, diameter: 6, frequency: 380 }, { ...holes[0], replay: true }], draft: null,
    })
  })

  it('reconnaît la note du tube nu saisie pour le premier trou', () => {
    const flute = apply(real, setFrequency(real, 0, 217))
    expect(workshopRows(flute)[0].result.kind).toBe('base')
  })

  it('remplace chaque mesure d’un trou sans toucher aux autres', () => {
    let flute = { ...real, holes: realHoles }
    flute = apply(flute, setPosition(flute, 0, 520))
    flute = apply(flute, setDiameter(flute, 0, 6.5))
    expect(flute.holes[0]).toEqual({ position: 520, diameter: 6.5, frequency: 269.6, replay: true })
    flute = apply(flute, setFrequency(flute, 0, 265))
    expect(flute.holes).toEqual([{ position: 520, diameter: 6.5, frequency: 265 }, ...realHoles.slice(1)])
  })

  it('compte un trou ovale comme le trou rond de même surface', () => {
    let flute = apply(empty, setOval(empty, 0, [6, 8]))
    expect(workshopRows(flute)[0]).toMatchObject({ state: 'next', diameter: 6.9, oval: [6, 8] })
    flute = apply(flute, setFrequency(flute, 0, 383))
    expect(flute.holes[0]).toMatchObject({ diameter: 6.9, oval: [6, 8], frequency: 383 })
    const round = { ...flute, holes: [{ ...flute.holes[0], oval: undefined }] }
    expect(workshopRows(flute)[1].planned).toBe(workshopRows(round)[1].planned)

    flute = apply(flute, setOval(flute, 0, [7, 9]))
    expect(flute.holes[0]).toMatchObject({ diameter: 7.9, oval: [7, 9], replay: true })
    flute = apply(flute, setDiameter(flute, 0, 8))
    expect(flute.holes[0].oval).toBeUndefined()
    flute = apply(flute, setOval(flute, 0, [7, 9]))
    flute = apply(flute, setOval(flute, 0, [9, 9]))
    expect(flute.holes[0]).toMatchObject({ diameter: 9, replay: true })
    expect(flute.holes[0].oval).toBeUndefined()
  })

  it('reprend un trou joué dans le parcours guidé', () => {
    const guided = { ...empty, draft: { step: 'widen', position: 373, diameter: 6, frequency: 383 } }
    expect(settleDraft(guided)).toMatchObject({ draft: null, holes: [{ position: 373, diameter: 6, frequency: 383 }] })
    expect(settleDraft(empty)).toBe(empty)
  })
})

describe('cutTube', () => {
  it('garde les trous restants mais fait rejouer toutes les notes', () => {
    const cut = cutTube({
      ...EMPTY_FLUTE, length: '500', innerDiameter: '20', wallThickness: '4', tries: ['216', '216', '216'],
      holes: [{ position: 525, diameter: 7, frequency: 267 }, { position: 488, diameter: 7, frequency: 286 }],
      draft: { step: 'done', position: 417, diameter: 7, frequency: 324 },
    })
    expect(cut.tries).toEqual(['', '', ''])
    expect(cut.holes).toEqual([{ position: 488, diameter: 7, frequency: 286, replay: true }])
    expect(cut.draft).toEqual({ step: 'play', position: 417, diameter: 7, frequency: null })
  })
})
