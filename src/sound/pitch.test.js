import { describe, expect, it } from 'vitest'
import { SCALES } from '../flute/flute.js'
import { noteAbove, spellNote, spellScale } from './pitch.js'

const LETTERS = ['do', 'ré', 'mi', 'fa', 'sol', 'la', 'si']
const DO = 261.63
const write = (notes) => notes.map(([letter, sign]) => LETTERS[letter] + sign).join(' ')
const scaleFrom = (root, scale) => write(spellScale(noteAbove(DO, root), SCALES[scale]))

describe('noms des notes', () => {
  it('écrit une note seule sous son nom le plus courant', () => {
    const notes = Array.from({ length: 12 }, (_, i) => spellNote(noteAbove(DO, i)))
    expect(write(notes)).toBe('do do♯ ré mi♭ mi fa fa♯ sol la♭ la si♭ si')
  })

  it('ne mélange pas dièses et bémols dans une gamme', () => {
    expect(scaleFrom(4, 'major')).toBe('mi fa♯ sol♯ la si do♯ ré♯')
    expect(scaleFrom(9, 'major')).toBe('la si do♯ ré mi fa♯ sol♯')
    expect(scaleFrom(5, 'major')).toBe('fa sol la si♭ do ré mi')
    expect(scaleFrom(8, 'major')).toBe('la♭ si♭ do ré♭ mi♭ fa sol')
    expect(scaleFrom(1, 'pentatonic')).toBe('do♯ ré♯ fa sol♯ la♯ do♯')
    expect(scaleFrom(11, 'pentatonic')).toBe('si do♯ ré♯ fa♯ sol♯ si')
    // Sol mineur : si♭, pas la♯
    expect(write(spellScale(noteAbove(DO, 7), [3, 5, 7, 10, 12]))).toBe('sol si♭ do ré fa sol')
  })

  it('garde les mêmes écarts quand le tube sonne entre deux notes', () => {
    for (let cents = -49; cents <= 49; cents += 1) {
      expect(write(spellScale(noteAbove(DO, 2 + cents / 100), SCALES.major))).toBe('ré mi fa♯ sol la si do♯')
    }
  })
})
