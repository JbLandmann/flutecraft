import { Fragment, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNoteName } from '../../hooks/useNoteName'
import { useRefusals } from '../../hooks/useRefusals'
import { readBaseNote } from '../../utils/drilling'
import { deleteRow, setDiameter, setFrequency, setPlannedDiameter, setPosition, shiftNote } from '../../utils/workshop'
import NumberField from '../../components/Site/NumberField'
import OvalFields from '../../components/Site/OvalFields'
import Tuner from '../../components/Tuner/Tuner'

const COLUMNS = ['hole', 'note', 'planned_diameter', 'planned', 'position', 'diameter', 'frequency', 'result', 'delete']

function Result({ row, onSameNote }) {
  const { t } = useTranslation()
  if (row.state === 'waiting') return null
  if (row.state === 'next') {
    if (row.position === null) return <strong className="g-warning">{t('workshop.no_place')}</strong>
    return <strong>{t(row.drilled ? 'workshop.to_play' : 'workshop.to_drill')}</strong>
  }

  const { kind, cents, widenTo } = row.result
  const signed = `${cents > 0 ? '+' : cents < 0 ? '−' : ''}${Math.abs(cents)}`
  return (
    <>
      <strong className={kind === 'good' ? undefined : 'g-warning'}>{t(`workshop.result.${kind}`, { diameter: widenTo })}</strong>
      {kind === 'replay'
        ? <button type="button" className="g-link" onClick={onSameNote}>{t('workshop.same_note')}</button>
        : <small>{t('workshop.cents', { cents: signed })}</small>}
    </>
  )
}

// L'accordeur s'ouvre sous la ligne écoutée, et son résultat remplace la note de cette ligne
function ListenRow({ title, target, autoStart, onNote }) {
  return (
    <tr className="listen">
      <td colSpan={COLUMNS.length}>
        <div>
          <strong>{title}</strong>
          <Tuner target={target} autoStart={autoStart} onNote={onNote} />
        </div>
      </td>
    </tr>
  )
}

/**
 * `listening` : ligne choisie pour le micro ('base', un numéro de trou), ou null pour
 * proposer la prochaine note attendue.
 */
function HoleTable({ flute, rows, listening, onListen, onBase, onChange }) {
  const { t } = useTranslation()
  const noteName = useNoteName()
  const base = readBaseNote(flute).frequency
  const refusals = useRefusals(flute)
  const [shaping, setShaping] = useState(null)
  const next = rows.findIndex((row) => row.state === 'next' && row.position !== null)
  const open = listening ?? (next >= 0 ? next : null)
  const heard = (index) => (frequency) => {
    onListen(null)
    const rounded = Math.round(frequency * 10) / 10
    if (index === 'base') onBase(rounded)
    else onChange(setFrequency(flute, index, rounded))
  }
  const listenButton = (index, name) => (
    <button type="button" className="g-listen" aria-label={name} aria-pressed={listening === index} onClick={() => onListen(listening === index ? null : index)}>
      {t('workshop.listen')}
    </button>
  )

  return (
    <div className="g-scroll">
      <table className="g-holes">
        <thead>
          <tr>{COLUMNS.map((column) => <th key={column} scope="col">{t(`workshop.columns.${column}`)}</th>)}</tr>
        </thead>
        <tbody>
          <tr className="base">
            <th scope="row">{t('workshop.tube_row')}</th>
            <td><strong>{noteName(base)}</strong></td>
            <td colSpan="4">{t('workshop.tube_row_hint')}</td>
            <td><div className="g-shift"><strong>{t('guide.number', { value: base })}</strong>{listenButton('base', t('workshop.listen_base'))}</div></td>
            <td colSpan="2" />
          </tr>
          {open === 'base' && <ListenRow autoStart title={t('workshop.listen_base')} onNote={heard('base')} />}
          {rows.map((row, index) => {
            const label = (column) => t('workshop.cell_label', { column: t(`workshop.columns.${column}`), number: index + 1 })
            const reachable = row.state !== 'waiting'
            const started = row.state === 'finished' || row.drilled
            const shift = (direction) => shiftNote(flute, index, direction)

            return (
              <Fragment key={index}>
              <tr className={row.state}>
                <th scope="row">{index + 1}</th>
                <td>
                  <div className="g-shift">
                    <button type="button" aria-label={t('workshop.lower', { number: index + 1 })} disabled={!shift(-1)} onClick={() => onChange(shift(-1))}>−</button>
                    <strong>{noteName(row.target)}</strong>
                    <button type="button" aria-label={t('workshop.raise', { number: index + 1 })} disabled={!shift(1)} onClick={() => onChange(shift(1))}>+</button>
                  </div>
                </td>
                <td>
                  <NumberField
                    key={row.plannedDiameter}
                    aria-label={label('planned_diameter')}
                    value={row.plannedDiameter}
                    disabled={started}
                    check={refusals.diameter}
                    onCommit={(value) => onChange(setPlannedDiameter(flute, index, value))}
                  />
                </td>
                <td className="g-planned">{row.planned ?? '–'}</td>
                <td>
                  <NumberField
                    key={started ? row.position : 'empty'}
                    aria-label={label('position')}
                    value={started ? row.position : null}
                    disabled={!reachable}
                    check={refusals.position(index)}
                    onCommit={(value) => onChange(setPosition(flute, index, value))}
                  />
                </td>
                <td>
                  <NumberField
                    key={reachable ? row.diameter : 'empty'}
                    aria-label={label('diameter')}
                    value={reachable ? row.diameter : null}
                    disabled={!reachable || row.position === null}
                    check={refusals.diameter}
                    onCommit={(value) => onChange(setDiameter(flute, index, value))}
                  />
                  {reachable && row.position !== null && (
                    <button
                      type="button"
                      className="g-link g-shape"
                      aria-label={t('workshop.oval.title', { number: index + 1 })}
                      aria-expanded={shaping === index}
                      onClick={() => setShaping(shaping === index ? null : index)}
                    >
                      {row.oval ? row.oval.map((value) => t('guide.number', { value })).join(' × ') : t('workshop.oval.question')}
                    </button>
                  )}
                </td>
                <td>
                  <div className="g-shift">
                    <div>
                      <NumberField
                        key={row.frequency ?? 'empty'}
                        aria-label={label('frequency')}
                        value={row.frequency}
                        disabled={!reachable || row.position === null}
                        check={refusals.frequency}
                        onCommit={(value) => onChange(setFrequency(flute, index, value))}
                      />
                    </div>
                    {reachable && row.position !== null && listenButton(index, t('workshop.listen_hole', { number: index + 1, note: noteName(row.target) }))}
                  </div>
                </td>
                <td><Result row={row} onSameNote={() => onChange(setFrequency(flute, index, row.frequency))} /></td>
                <td>
                  <button
                    type="button"
                    className="g-delete"
                    aria-label={t(started ? 'workshop.erase_hole' : 'workshop.remove_hole', { number: index + 1 })}
                    disabled={!deleteRow(flute, index)}
                    onClick={() => onChange(deleteRow(flute, index))}
                  >
                    ×
                  </button>
                </td>
              </tr>
              {shaping === index && reachable && (
                <tr className="listen">
                  <td colSpan={COLUMNS.length}>
                    <div>
                      <strong>{t('workshop.oval.title', { number: index + 1 })}</strong>
                      <OvalFields flute={flute} index={index} hole={row} onChange={onChange} />
                    </div>
                  </td>
                </tr>
              )}
              {open === index && (
                <ListenRow
                  key={listening === index ? 'chosen' : 'next'}
                  autoStart={listening === index}
                  title={t('workshop.listen_hole', { number: index + 1, note: noteName(row.target) })}
                  target={row.target}
                  onNote={heard(index)}
                />
              )}
              </Fragment>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

export default HoleTable
