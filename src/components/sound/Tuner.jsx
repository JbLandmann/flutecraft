import { useEffect, useId, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { suspectNote } from '../../flute/advice'
import { roundTenth } from '../../flute/numbers'
import { useNoteName } from '../../hooks/useNoteName'
import { useReferenceTone } from '../../hooks/useReferenceTone'
import { useTuner } from '../../hooks/useTuner'
import { centsBetween } from '../../sound/pitch'
import { VOLUME_GAINS, canPlayTone } from '../../sound/referenceTone'
import { DEFAULT_TUNER_SETTINGS, HOLD_SECONDS, PAUSE_SECONDS, REPEAT_COUNTS, SENSITIVITY_LEVELS } from '../../sound/tuner'
import { KEYS } from '../../storage/storage'
import { usePersistentState } from '../../storage/usePersistentState'
import PitchGauge from './PitchGauge'

// Plus près que cela de la note visée, c'est elle qu'on entend
const HALF_SEMITONE_CENTS = 50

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
// `targetName` : son nom dans la gamme de la flûte, repris tant que la note entendue en est proche.
// `autoStart` : le clic qui a affiché l'accordeur vaut déjà demande d'écoute.
// Un seul appui suffit pour tous les essais : les mains restent sur la flûte.
// `tries` et `onEach` : la page fixe le nombre d'essais et reçoit chaque note séparément.
// `title` et `action` : pour jouer des notes différentes à la suite, ce qu'il faut jouer
// maintenant et le texte du bouton.
function Tuner({ target, targetName, autoStart = false, tries, title, action, onStart, onNote, onEach }) {
  const { t } = useTranslation()
  const noteName = useNoteName()
  const [settings, update] = usePersistentState(KEYS.tuner, DEFAULT_TUNER_SETTINGS)
  const { status, reading, start, stop } = useTuner({ ...settings, repeat: tries ?? settings.repeat }, { onNote, onEach })
  const tone = useReferenceTone()
  const dialog = useRef(null)
  const titleId = useId()
  const panel = useRef(null)
  // Le nombre d'essais demandé peut baisser pendant l'écoute, à mesure que la page se remplit
  const [total, setTotal] = useState(tries ?? settings.repeat)
  const begin = () => {
    setTotal(tries ?? settings.repeat)
    onStart?.()
    start()
  }

  const startNow = useRef(autoStart ? begin : null)
  useEffect(() => {
    if (!startNow.current) return undefined
    const timer = setTimeout(() => startNow.current(), 0)
    return () => clearTimeout(timer)
  }, [])

  // À dire pendant l'essai : après trois essais, il est trop tard
  const octave = target && reading.frequency && suspectNote(reading.frequency, target) === 'octave'
  const nearTarget = target && reading.frequency && Math.abs(centsBetween(reading.frequency, target)) < HALF_SEMITONE_CENTS
  const heardName = reading.frequency && (nearTarget ? targetName : noteName(reading.frequency))
  const active = status === 'asking' || status === 'listening'
  // Les mains sont sur la flûte : l'écoute doit se voir en entier sans défiler
  useEffect(() => {
    if (active) panel.current.scrollIntoView({ block: 'nearest' })
  }, [active, reading.phase])
  const problem = ['silent', 'uneven', 'denied', 'unavailable'].includes(status)
  const heardText = reading.heard.map((frequency) => t('guide.number', { value: roundTenth(frequency) })).join(' · ')
  const choices = (group, values) => values.map((value) => ({ value, label: t(`guide.tuner.${group}.${value}`) }))
  const seconds = (values) => values.map((value) => ({ value, label: `${value} s` }))

  return (
    <div className="g-tuner">
      {active ? (
        <div className="g-live" ref={panel}>
          {title && <p className="g-lead">{title}</p>}
          {!title && total > 1 && (
            <p>
              <strong>{t('guide.tuner.attempt', { number: Math.min(reading.heard.length + 1, total), total })}</strong>
              {heardText && ` ${heardText} Hz`}
            </p>
          )}
          {status === 'asking' && <p className="g-live-note">{t('guide.tuner.asking')}</p>}
          {reading.phase === 'countdown' && (
            <p className="g-countdown">
              <strong>{reading.seconds}</strong>
              {t(reading.heard.length ? 'guide.tuner.rest' : 'guide.tuner.get_ready')}
            </p>
          )}
          {reading.phase === 'release' && <p className="g-countdown">{t('guide.tuner.release')}</p>}
          {reading.phase === 'listen' && (
            <p className="g-countdown">
              {reading.frequency
                ? <><strong>{heardName}</strong> {t(octave ? 'guide.tuner.octave' : 'guide.tuner.keep_going', { frequency: Math.round(reading.frequency) })}</>
                : t('guide.tuner.waiting')}
            </p>
          )}
          {target && <PitchGauge cents={reading.phase === 'listen' && reading.frequency ? centsBetween(reading.frequency, target) : null} />}
          <progress max="1" value={reading.progress} aria-label={t('guide.tuner.hold_progress')} />
          <button type="button" className="g-second" onClick={stop}>{t('guide.tuner.stop')}</button>
        </div>
      ) : (
        <div className="g-listen-row">
          <button
            type="button"
            className="g-main"
            onClick={() => {
              // Le micro ne doit pas mesurer le son de l'appareil
              tone.silence()
              begin()
            }}
          >
            {action ?? t((tries ?? settings.repeat) > 1 ? 'guide.tuner.listen_all' : 'guide.tuner.listen', { count: tries ?? settings.repeat })}
          </button>
          <button type="button" className="g-second" aria-haspopup="dialog" onClick={() => dialog.current.showModal()}>{t('guide.tuner.settings')}</button>
        </div>
      )}
      {problem && <p className="g-warning" role="status">{t(`guide.tuner.${status}`, { heard: heardText })}</p>}
      {status === 'uneven' && (
        <button type="button" className="g-second" onClick={() => onNote(reading.uneven)}>
          {t('guide.tuner.keep_middle', { frequency: roundTenth(reading.uneven) })}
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

      {/* Par-dessus la page, pour que rien ne bouge derrière. Un clic à côté la ferme */}
      <dialog ref={dialog} className="g-dialog" aria-labelledby={titleId} onClick={(event) => event.target === event.currentTarget && event.currentTarget.close()}>
        <div className="g-stack">
          <h2 id={titleId}>{t('guide.tuner.settings')}</h2>
          <Choice
            label={t('guide.tuner.sensitivity_label')}
            options={choices('sensitivity', Object.keys(SENSITIVITY_LEVELS))}
            value={settings.sensitivity}
            onChange={(sensitivity) => update({ sensitivity })}
          />
          <Choice
            label={t('guide.tuner.hold_label')}
            options={seconds(HOLD_SECONDS)}
            value={settings.holdSeconds}
            onChange={(holdSeconds) => update({ holdSeconds })}
          />
          <Choice
            label={t('guide.tuner.pause_label')}
            options={seconds(PAUSE_SECONDS)}
            value={settings.pauseSeconds}
            onChange={(pauseSeconds) => update({ pauseSeconds })}
          />
          {!tries && (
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
          <button type="button" className="g-main" onClick={() => dialog.current.close()}>{t('guide.tuner.close')}</button>
        </div>
      </dialog>
    </div>
  )
}

export default Tuner
