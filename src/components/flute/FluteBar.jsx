// Part du dessin réservée au bouchon, avant l'embouchure
const CORK = 0.08

/**
 * La flûte couchée, embouchure à gauche. `ruler` ajoute les distances sous chaque trou.
 * `numbered` met plutôt leur numéro, et la distance s'il y a la place : tient sur un téléphone.
 */
function FluteBar({ holes, length, ruler = false, numbered = false, label }) {
  const left = (position) => `${(CORK + (position / length) * (1 - CORK)) * 100}%`
  const shown = holes.map((hole, i) => ({ ...hole, number: i + 1 })).filter((hole) => hole.position !== null && hole.position <= length)

  return (
    <div className={ruler ? 'g-bar ruler' : 'g-bar'} role="img" aria-label={label}>
      <div className="g-bar-tube">
        <span className="g-bar-mouth" style={{ left: left(0) }} />
        {shown.map((hole, index) => (
          <span key={index} className={`g-bar-hole ${hole.state ?? 'finished'}`} style={{ left: left(hole.position) }} />
        ))}
      </div>
      {numbered && (
        <div className="g-bar-numbers">
          <span style={{ left: left(0) }}>&nbsp;<small>0 mm</small></span>
          {shown.map(({ number, position }) => (
            <span key={number} style={{ left: left(position) }}>{number}<small>{Math.round(position)}</small></span>
          ))}
        </div>
      )}
      {ruler && (
        <div className="g-bar-ruler">
          <span style={{ left: left(0) }}>0</span>
          {shown.map((hole, index) => (
            <span key={index} className={hole.state} style={{ left: left(hole.position) }}>{Math.round(hole.position)}</span>
          ))}
        </div>
      )}
    </div>
  )
}

export default FluteBar
