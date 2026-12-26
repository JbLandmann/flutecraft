import { describe, expect, it, vi } from 'vitest'
import { FADE_SECONDS, MAX_GAIN, TONE_SECONDS, VOLUME_GAINS, canPlayTone, playTone, toneGain } from './referenceTone.js'

function fakeContext() {
  const gain = {
    setValueAtTime: vi.fn(),
    linearRampToValueAtTime: vi.fn(),
    cancelScheduledValues: vi.fn(),
    setTargetAtTime: vi.fn(),
  }
  const oscillator = { frequency: {}, connect: (node) => node, start: vi.fn(), stop: vi.fn() }
  return {
    gain,
    oscillator,
    context: {
      currentTime: 10,
      destination: {},
      createOscillator: () => oscillator,
      createGain: () => ({ gain, connect: (node) => node }),
    },
  }
}

describe('son de référence', () => {
  it('ne dépasse jamais le volume maximal, même avec un réglage inconnu', () => {
    for (const volume of [...Object.keys(VOLUME_GAINS), 'maximum', undefined, 1]) {
      expect(toneGain(volume)).toBeLessThanOrEqual(MAX_GAIN)
    }
    expect(MAX_GAIN).toBeLessThanOrEqual(0.15)
  })

  it('refuse les sons trop graves, trop aigus ou sans valeur', () => {
    expect([60, 5000, NaN, undefined].some(canPlayTone)).toBe(false)
    expect([350, 700, 1400].every(canPlayTone)).toBe(true)
    expect(playTone(fakeContext().context, 5000, 'low')).toBeNull()
  })

  it("part du silence, monte en douceur et s'arrête tout seul", () => {
    const { context, gain, oscillator } = fakeContext()
    playTone(context, 440, 'high')
    expect(gain.setValueAtTime).toHaveBeenNthCalledWith(1, 0, 10)
    expect(gain.linearRampToValueAtTime).toHaveBeenNthCalledWith(1, MAX_GAIN, 10 + FADE_SECONDS)
    expect(gain.linearRampToValueAtTime).toHaveBeenLastCalledWith(0, 10 + TONE_SECONDS)
    expect(oscillator.stop).toHaveBeenCalledWith(10 + TONE_SECONDS)
  })

  it("s'arrête à la demande sans coupure brusque", () => {
    const { context, gain, oscillator } = fakeContext()
    const stop = playTone(context, 440, 'low')
    context.currentTime = 11
    stop()
    expect(gain.setTargetAtTime).toHaveBeenCalledWith(0, 11, 0.03)
    expect(oscillator.stop).toHaveBeenLastCalledWith(11.2)
  })
})
