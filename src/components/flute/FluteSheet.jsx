import { useTranslation } from 'react-i18next'
import { IN_TUNE_CENTS } from '../../flute/advice'
import { isFinished, readBaseNote, readTube } from '../../flute/flute'
import { roundTenth } from '../../flute/numbers'
import { planHoles } from '../../flute/plan'
import { useNoteName } from '../../hooks/useNoteName'
import { centsBetween } from '../../sound/pitch'
import FluteBar from './FluteBar'

// Fiche d'une flûte qui a au moins un trou terminé
function FluteSheet({ flute, title }) {
  const { t } = useTranslation()
  const noteName = useNoteName()

  const holes = planHoles(flute).filter((hole) => hole.finished)
  const errors = holes.map((hole) => Math.round(centsBetween(hole.frequency, hole.target)))
  const worst = Math.max(...errors.map(Math.abs))
  const signed = (cents) => (cents > 0 ? `+${cents}` : `${cents}`.replace('-', '−'))
  const inTune = worst <= IN_TUNE_CENTS && isFinished(flute)

  return (
    <>
      <h1>{title ?? t(inTune ? 'guide.sheet.title_good' : 'guide.sheet.title')}</h1>
      <p>{t(flute.drilled ? 'guide.sheet.worst_checked' : 'guide.sheet.worst', { cents: worst })}</p>
      <FluteBar holes={holes.map(({ position }) => ({ position }))} length={readTube(flute).length} label={t('guide.sheet.drawing')} />
      <p>
        <strong>{t(`guide.sheet.${flute.type}`, { note: noteName(readBaseNote(flute).frequency) })}</strong><br />
        {t('guide.sheet.tube', { length: flute.length, bore: flute.innerDiameter, wall: flute.wallThickness })}<br />
        {t('guide.sheet.played', { frequency: roundTenth(readBaseNote(flute).frequency), temperature: flute.temperature })}
      </p>
      <table className="g-sheet">
        <thead>
          <tr>
            {['hole', 'position', 'diameter', 'note', 'frequency', 'cents'].map((column) => (
              <th key={column} scope="col">{t(`guide.sheet.${column}`)}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {holes.map((hole, index) => (
            <tr key={index}>
              <th scope="row">{index + 1}</th>
              <td><strong>{t('guide.number', { value: hole.position })}</strong></td>
              <td>{(hole.oval ?? [hole.diameter]).map((value) => t('guide.number', { value })).join(' × ')}</td>
              <td>{noteName(hole.target)}</td>
              <td>{t('guide.number', { value: Math.round(hole.frequency) })}</td>
              <td>{signed(errors[index])}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p>
        {t(`guide.sheet.origin_${flute.type}`)}
        {holes.some((hole) => hole.oval) && ` ${t('guide.sheet.oval')}`}
      </p>
    </>
  )
}

export default FluteSheet
