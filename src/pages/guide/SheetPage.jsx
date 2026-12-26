import { Navigate, useNavigate, useOutletContext } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useNoteName } from '../../hooks/useNoteName'
import { EMPTY_FLUTE, IN_TUNE_CENTS, isReadyToDrill, planHoles, readBaseNote } from '../../utils/drilling'
import { centsBetween } from '../../utils/tuner'

function SheetPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const noteName = useNoteName()
  const { flute, updateFlute } = useOutletContext()
  if (!isReadyToDrill(flute) || flute.holes.length === 0) return <Navigate to="/tube" replace />

  const holes = planHoles(flute).filter((hole) => hole.finished)
  const errors = holes.map((hole) => Math.round(centsBetween(hole.frequency, hole.target)))
  const worst = Math.max(...errors.map(Math.abs))
  const signed = (cents) => (cents > 0 ? `+${cents}` : `${cents}`.replace('-', '−'))

  const startOver = () => {
    if (!window.confirm(t('guide.sheet.confirm'))) return
    updateFlute(EMPTY_FLUTE)
    navigate('/tube')
  }

  return (
    <div className="g-stack">
      <h1>{t(worst <= IN_TUNE_CENTS ? 'guide.sheet.title_good' : 'guide.sheet.title')}</h1>
      <p>{t('guide.sheet.worst', { cents: worst })}</p>
      <p>
        <strong>{t(`guide.sheet.${flute.type}`, { note: noteName(readBaseNote(flute).frequency) })}</strong><br />
        {t('guide.sheet.tube', { length: flute.length, bore: flute.innerDiameter, wall: flute.wallThickness })}
      </p>
      <table className="g-sheet">
        <thead>
          <tr>
            {['hole', 'position', 'diameter', 'note', 'cents'].map((column) => (
              <th key={column} scope="col">{t(`guide.sheet.${column}`)}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {holes.map((hole, index) => (
            <tr key={index}>
              <th scope="row">{index + 1}</th>
              <td><strong>{t('guide.number', { value: hole.position })}</strong></td>
              <td>{t('guide.number', { value: hole.diameter })}</td>
              <td>{noteName(hole.target)}</td>
              <td>{signed(errors[index])}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p>{t('guide.sheet.origin')}</p>
      <button type="button" className="g-main" onClick={() => window.print()}>{t('guide.sheet.print')}</button>
      <button type="button" className="g-second" onClick={startOver}>{t('guide.sheet.start_over')}</button>
    </div>
  )
}

export default SheetPage
