import { describe, expect, it } from 'vitest'
import { FRAME_SIZE, centsBetween, createNoteCollector, createPitchReader, createRepeatCollector } from './tuner.js'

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

describe('plusieurs essais de la même note', () => {
  // Joue chaque note 1,2 s, avec un silence entre deux ; renvoie la dernière réponse
  function playTries(frequencies, silenceMs = 500) {
    const collect = createRepeatCollector(1000, 3)
    let time = 0
    let answer
    for (const frequency of frequencies) {
      for (const [value, duration] of [[frequency, 1200], [null, silenceMs]]) {
        for (let elapsed = 0; elapsed < duration; elapsed += 40) {
          answer = collect(value, time)
          time += 40
          if (answer.result) return answer
        }
      }
    }
    return answer
  }

  it('garde la note du milieu', () => {
    expect(playTries([266.9, 269.6, 268]).result).toEqual({ frequency: 268, even: true })
  })

  it('signale des essais qui se contredisent, comme le trou 5 de la première vraie flûte', () => {
    expect(playTries([441.3, 419.4, 420]).result).toEqual({ frequency: 420, even: false })
  })

  it('ne compte pas trois fois la même note tenue sans pause', () => {
    const { heard, result } = playTries([268, 268, 268], 0)
    expect(heard).toEqual([268])
    expect(result).toBeNull()
  })
})
