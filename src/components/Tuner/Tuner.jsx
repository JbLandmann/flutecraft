import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { useTuner } from '../../hooks/useTuner'
import { useReferenceTone } from '../../hooks/useReferenceTone'
import { usePersistentState } from '../../hooks/usePersistentState'
import { VOLUME_GAINS, canPlayTone } from '../../utils/referenceTone'
import { DEFAULT_TUNER_SETTINGS, HOLD_DURATIONS, REPEAT_COUNTS, SENSITIVITY_LEVELS, centsBetween } from '../../utils/tuner'
import { useNoteName } from '../../hooks/useNoteName'
import PitchGauge from './PitchGauge'

function Choice({ label, options, value, onChange }) {
  return (
    <fieldset className="g-choice">
      <legend>{label}</legend>
      <div>
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            aria-pressed={option.value === value}
            onClick={() => onChange(option.value)}
          >
            {option.label}
          </button>
        ))}
      </div>
    </fieldset>
  )
}

// Écoute une note au micro. Avec `target`, montre l'écart et peut faire entendre la note visée.
// `autoStart` : le clic qui a affiché l'accordeur vaut déjà demande d'écoute.
// `single` : une seule note par écoute, quand la page demande elle-même plusieurs essais.
function Tuner({ target, autoStart = false, single = false, onNote }) {
  const { t } = useTranslation()
  const noteName = useNoteName()
  const [settings, update] = usePersistentState('flutecraft-tuner', DEFAULT_TUNER_SETTINGS)
  const { status, reading, start, stop } = useTuner({ ...settings, repeat: single ? 1 : settings.repeat }, onNote)
  const tone = useReferenceTone()

  const startNow = useRef(autoStart ? start : null)
  useEffect(() => {
    if (!startNow.current) return undefined
    const timer = setTimeout(() => startNow.current(), 0)
    return () => clearTimeout(timer)
  }, [])

  const active = status === 'asking' || status === 'listening'
  const problem = ['silent', 'uneven', 'denied', 'unavailable'].includes(status)
  const heardText = reading.heard.map((frequency) => t('guide.number', { value: Math.round(frequency * 10) / 10 })).join(' · ')
  const choices = (group, values) => values.map((value) => ({ value, label: t(`guide.tuner.${group}.${value}`) }))

  return (
    <div className="g-tuner">
      {active ? (
        <div className="g-live">
          {!single && settings.repeat > 1 && (
            <p>
              <strong>{t('guide.tuner.attempt', { number: Math.min(reading.heard.length + 1, settings.repeat), total: settings.repeat })}</strong>
              {heardText && ` ${heardText} Hz`}
            </p>
          )}
          <p className="g-live-note">
            {reading.frequency
              ? <><strong>{noteName(reading.frequency)}</strong> {Math.round(reading.frequency)} Hz</>
              : t(status === 'asking' ? 'guide.tuner.asking' : reading.waiting ? 'guide.tuner.again' : 'guide.tuner.waiting')}
          </p>
          {target && <PitchGauge cents={reading.frequency ? centsBetween(reading.frequency, target) : null} />}
          <progress max="1" value={reading.progress} aria-label={t('guide.tuner.hold_progress')} />
          <button type="button" className="g-second" onClick={stop}>{t('guide.tuner.stop')}</button>
        </div>
      ) : (
        <button
          type="button"
          className="g-main"
          onClick={() => {
            // Le micro ne doit pas mesurer le son de l'appareil
            tone.silence()
            start()
          }}
        >
          {t('guide.tuner.listen')}
        </button>
      )}
      {problem && <p className="g-warning" role="status">{t(`guide.tuner.${status}`, { heard: heardText })}</p>}
      {status === 'uneven' && (
        <button type="button" className="g-second" onClick={() => onNote(reading.uneven)}>
          {t('guide.tuner.keep_middle', { frequency: Math.round(reading.uneven * 10) / 10 })}
        </button>
      )}

      {canPlayTone(target) && !active && (
        <button
          type="button"
          className="g-second"
          onClick={() => (tone.playing ? tone.silence() : tone.play(target, settings.volume))}
        >
          {tone.playing ? t('guide.tuner.stop_tone') : t('guide.tuner.play_tone')}
        </button>
      )}

      {!active && (
        <details className="g-settings">
          <summary>{t('guide.tuner.settings')}</summary>
          <Choice
            label={t('guide.tuner.sensitivity_label')}
            options={choices('sensitivity', Object.keys(SENSITIVITY_LEVELS))}
            value={settings.sensitivity}
            onChange={(sensitivity) => update({ sensitivity })}
          />
          <Choice
            label={t('guide.tuner.hold_label')}
            options={HOLD_DURATIONS.map((value) => ({ value, label: `${value} s` }))}
            value={settings.hold}
            onChange={(hold) => update({ hold })}
          />
          {!single && (
            <Choice
              label={t('guide.tuner.repeat_label')}
              options={REPEAT_COUNTS.map((value) => ({ value, label: String(value) }))}
              value={settings.repeat}
              onChange={(repeat) => update({ repeat })}
            />
          )}
          {canPlayTone(target) && (
            <>
              <Choice
                label={t('guide.tuner.volume_label')}
                options={choices('volume', Object.keys(VOLUME_GAINS))}
                value={settings.volume}
                onChange={(volume) => update({ volume })}
              />
              <p>{t('guide.tuner.volume_hint')}</p>
            </>
          )}
        </details>
      )}
    </div>
  )
}

export default Tuner
