import { useTranslation } from 'react-i18next'

// Part du dessin réservée au bouchon, au-dessus de l'embouchure
const CORK = 0.08

// Hauteur du dessin (site.css) et écart minimal entre deux distances écrites, en px
const HEIGHT = 600
const LABEL_GAP = 19

// De combien remonter chaque distance écrite pour qu'elle ne couvre pas celle du dessous
function labelShifts(holes, length) {
  const shifts = holes.map(() => 0)
  let last = Infinity
  holes
    .map(({ position }, index) => ({ index, y: (position / length) * (1 - CORK) * HEIGHT, placed: position !== null }))
    .filter(({ placed }) => placed)
    .sort((a, b) => b.y - a.y)
    .forEach(({ index, y }) => {
      last = Math.min(y, last - LABEL_GAP)
      shifts[index] = last - y
    })
  return shifts
}

// La flûte vue de face, embouchure en haut, avec ses trous à l'échelle
function FluteColumn({ holes, current, drilled, length }) {
  const { t } = useTranslation()
  const shifts = labelShifts(holes, length)
  const top = (position) => `${(CORK + (position / length) * (1 - CORK)) * 100}%`

  return (
    <div className="g-flute" role="img" aria-label={t('guide.drill.flute_label', { number: current + 1, position: holes[current].position })}>
      <span className="g-flute-tube" />
      <span className="g-flute-mouth" style={{ top: top(0) }} />
      <span className="g-flute-label" style={{ top: top(0) }}>0</span>
      {holes.map((hole, index) => {
        if (hole.position === null) return null
        const state = index === current ? (drilled ? 'now drilled' : 'now') : hole.finished ? 'finished' : ''
        return (
          <span key={index} className={state} style={{ top: top(hole.position) }}>
            <i />
            <b style={{ marginTop: shifts[index] }}>{Math.round(hole.position)}</b>
          </span>
        )
      })}
    </div>
  )
}

export default FluteColumn
