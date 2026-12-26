import { useTranslation } from 'react-i18next'
import { useNoteName } from '../../hooks/useNoteName'
import { isPlayable, readTube } from '../../utils/drilling'
import { setDiameter, setFrequency, setPlannedDiameter, setPosition, shiftNote } from '../../utils/workshop'
import NumberField from './NumberField'

const COLUMNS = ['hole', 'note', 'planned_diameter', 'planned', 'position', 'diameter', 'frequency', 'result']

function Result({ row }) {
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
      <small>{t('workshop.cents', { cents: signed })}</small>
    </>
  )
}

function HoleTable({ flute, rows, onChange }) {
  const { t } = useTranslation()
  const noteName = useNoteName()
  const tube = readTube(flute)
  const isDiameter = (value) => value >= 2 && value <= tube.innerDiameter

  return (
    <div className="g-scroll">
      <table className="g-holes">
        <thead>
          <tr>{COLUMNS.map((column) => <th key={column} scope="col">{t(`workshop.columns.${column}`)}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map((row, index) => {
            const label = (column) => t('workshop.cell_label', { column: t(`workshop.columns.${column}`), number: index + 1 })
            const open = row.state !== 'waiting'
            const started = row.state === 'finished' || row.drilled
            // Un trou reste entre le précédent, plus bas, et le suivant déjà percé
            const below = rows[index - 1]?.position ?? tube.length
            const above = rows[index + 1]?.state === 'finished' ? rows[index + 1].position : 0
            const shift = (direction) => shiftNote(flute, index, direction)

            return (
              <tr key={index} className={row.state}>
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
                    accept={isDiameter}
                    onCommit={(value) => onChange(setPlannedDiameter(flute, index, value))}
                  />
                </td>
                <td className="g-planned">{row.planned ?? '–'}</td>
                <td>
                  <NumberField
                    key={started ? row.position : 'empty'}
                    aria-label={label('position')}
                    value={started ? row.position : null}
                    disabled={!open}
                    accept={(value) => value > above && value < below}
                    onCommit={(value) => onChange(setPosition(flute, index, value))}
                  />
                </td>
                <td>
                  <NumberField
                    key={open ? row.diameter : 'empty'}
                    aria-label={label('diameter')}
                    value={open ? row.diameter : null}
                    disabled={!open || row.position === null}
                    accept={isDiameter}
                    onCommit={(value) => onChange(setDiameter(flute, index, value))}
                  />
                </td>
                <td>
                  <NumberField
                    key={row.frequency ?? 'empty'}
                    aria-label={label('frequency')}
                    value={row.frequency}
                    disabled={!open || row.position === null}
                    accept={isPlayable}
                    onCommit={(value) => onChange(setFrequency(flute, index, value))}
                  />
                </td>
                <td><Result row={row} /></td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

export default HoleTable
