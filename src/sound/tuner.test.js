import { describe, expect, it } from 'vitest'
import { centsBetween } from './pitch.js'
import { FRAME_SIZE, createNoteCollector, createPitchReader, createRepeatCollector } from './tuner.js'

const SAMPLE_RATE = 48000

// Bruit reproductible, pour que le test donne toujours le même résultat
function makeNoise(seed = 1) {
  let state = seed
  return () => {
    state = (state * 16807) % 2147483647
    return (state / 2147483647) * 2 - 1
  }
}

// Son proche d'une flûte : quelques harmoniques et du souffle
function fluteFrame(frequency, { harmonics = [1, 0.4, 0.15], breath = 0.05, level = 0.2, sampleRate = SAMPLE_RATE } = {}) {
  const noise = makeNoise()
  return Float32Array.from({ length: FRAME_SIZE }, (_, i) => {
    const phase = (2 * Math.PI * frequency * i) / sampleRate
    const tone = harmonics.reduce((sum, gain, h) => sum + gain * Math.sin(phase * (h + 1)), 0)
    return level * (tone + breath * noise())
  })
}

describe('lecture de la hauteur', () => {
  const notes = [196, 262, 350, 393, 441, 524, 589, 700, 880, 1175, 1400]

  it.each([44100, 48000])('lit une note de flûte à 3 cents près (%i Hz)', (sampleRate) => {
    const read = createPitchReader()
    for (const note of notes) {
      const heard = read(fluteFrame(note, { sampleRate }), sampleRate)
      expect(Math.abs(centsBetween(heard, note)), `${note} Hz`).toBeLessThan(3)
    }
  })

  it('ne confond pas la note et son octave quand la deuxième harmonique domine', () => {
    const read = createPitchReader()
    for (const note of notes) {
      const heard = read(fluteFrame(note, { harmonics: [0.5, 1, 0.2] }), SAMPLE_RATE)
      expect(Math.abs(centsBetween(heard, note)), `${note} Hz`).toBeLessThan(5)
    }
  })

  it('ignore le souffle seul et le silence', () => {
    const read = createPitchReader('high')
    expect(read(fluteFrame(440, { harmonics: [], breath: 1 }), SAMPLE_RATE)).toBeNull()
    expect(read(new Float32Array(FRAME_SIZE), SAMPLE_RATE)).toBeNull()
  })

  it('entend un son faible seulement si la sensibilité le permet', () => {
    const quiet = fluteFrame(440, { level: 0.003 })
    expect(createPitchReader('low')(quiet, SAMPLE_RATE)).toBeNull()
    expect(createPitchReader('high')(quiet, SAMPLE_RATE)).toBeCloseTo(440, 0)
  })
})

describe('note tenue', () => {
  // Joue une suite de lectures espacées de 40 ms et renvoie la première note retenue
  const play = (frequencies, holdMs = 1000) => {
    const collect = createNoteCollector(holdMs)
    for (const [i, frequency] of frequencies.entries()) {
      const { note } = collect(frequency, i * 40)
      if (note !== null) return { note, after: i * 40 }
    }
    return null
  }
  const held = (frequency, count) => Array(count).fill(frequency)

  it('attend que la note ait tenu assez longtemps', () => {
    expect(play(held(440, 20))).toBeNull()
    expect(play(held(440, 40))).toEqual({ note: 440, after: 1000 })
    expect(play(held(440, 40), 2000)).toBeNull()
  })

  it("oublie l'attaque du souffle", () => {
    const attack = [400, 410, 420, 430]
    expect(play([...attack, ...held(440, 40)]).note).toBe(440)
  })

  it('accepte un léger vibrato et rend la valeur du milieu', () => {
    const vibrato = Array.from({ length: 40 }, (_, i) => 440 * 2 ** ((10 * Math.sin(i / 2)) / 1200))
    expect(Math.abs(centsBetween(play(vibrato).note, 440))).toBeLessThan(5)
  })

  it('repart de zéro après un silence, mais tolère une lecture manquée', () => {
    expect(play([...held(440, 15), ...held(null, 10), ...held(440, 15)])).toBeNull()
    expect(play([...held(440, 15), null, ...held(440, 15)]).note).toBe(440)
  })
})

describe('stabilisation', () => {
  it('oublie le début d’une note qui met du temps à se poser', () => {
    const collect = createNoteCollector(3000)
    let answer = { note: null }
    for (let time = 0; answer.note === null; time += 40) answer = collect(time < 900 ? 430 : 440, time)
    expect(answer.note).toBe(440)
  })
})

describe('plusieurs essais de la même note', () => {
  // Joue des morceaux [fréquence ou null, durée en ms] et renvoie toutes les réponses
  function play(parts, options) {
    const collect = createRepeatCollector({ holdMs: 1000, pauseMs: 2000, count: 3, ...options })
    const answers = []
    let time = 0
    for (const [frequency, duration] of parts) {
      for (let elapsed = 0; elapsed < duration; elapsed += 40) {
        const answer = collect(frequency, time)
        answers.push({ ...answer, heard: [...answer.heard] })
        time += 40
        if (answer.result) return answers
      }
    }
    return answers
  }
  // Le musicien attend la fin de chaque compte à rebours
  const tries = (frequencies) => frequencies.flatMap((frequency) => [[null, 2000], [frequency, 1100]])
  const last = (answers) => answers[answers.length - 1]

  it('enchaîne les essais et garde la note du milieu', () => {
    expect(last(play(tries([266.9, 269.6, 268]))).result).toEqual({ frequency: 268, even: true })
  })

  it('compte à rebours avant chaque essai', () => {
    const answers = play([[null, 2000], [440, 40]])
    expect(answers[0]).toMatchObject({ phase: 'countdown', seconds: 2 })
    expect(answers[30]).toMatchObject({ phase: 'countdown', seconds: 1 })
    expect(last(answers).phase).toBe('listen')
  })

  it('n’écoute rien pendant le compte à rebours', () => {
    expect(last(play([[440, 1900]])).heard).toEqual([])
  })

  it('signale des essais qui se contredisent, comme le trou 5 de la première vraie flûte', () => {
    expect(last(play(tries([441.3, 419.4, 420]))).result).toEqual({ frequency: 420, even: false })
  })

  it('ne compte pas trois fois la même note tenue sans pause', () => {
    const answer = last(play([[null, 2000], [268, 9000]]))
    expect(answer).toMatchObject({ phase: 'release', heard: [268], result: null })
  })
})
