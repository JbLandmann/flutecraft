import { useTranslation } from 'react-i18next'

// Lettre dans un rond, posée sur son trait de mesure, comme à côté des cases à remplir
function Letter({ x, y, children }) {
  return (
    <>
      <circle cx={x} cy={y} r="15" />
      <text x={x} y={y + 6.5}>{children}</text>
    </>
  )
}

// Pointe de flèche : `turn` en degrés, 0 vers la droite
function Arrow({ x, y, turn }) {
  return <path className="tip" d="M0 0L-9 -4.5V4.5Z" transform={`translate(${x} ${y}) rotate(${turn})`} />
}

/**
 * Le tube vu de face et sa coupe, avec les trois mesures à prendre. La longueur part du centre
 * de l'embouchure sur une traversière, et du biseau (bord aval de la fenêtre) sur une flûte à conduit.
 */
function TubeSketch({ type, focused }) {
  const { t } = useTranslation()
  const mark = (field) => (focused === field ? 'on' : undefined)
  const duct = type === 'duct'
  const start = duct ? 84 : 52

  return (
    <svg className="g-sketch" viewBox="0 0 440 212" role="img" aria-label={t(`guide.tube.sketch_${type}`)}>
      <defs>
        <linearGradient id="sketch-bamboo" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#d9b65c" />
          <stop offset=".28" stopColor="#f6e3a1" />
          <stop offset=".6" stopColor="#d9b65c" />
          <stop offset="1" stopColor="#9a7a2c" />
        </linearGradient>
      </defs>
      <g className="tube">
        <path fill="url(#sketch-bamboo)" d={duct ? 'M8 102Q8 95 16 93L44 86H292V134H44L16 127Q8 125 8 118Z' : 'M8 86H292V134H8Z'} />
        <path fill="#9a7a2c" opacity=".5" d="M126 86h3v48h-3zM214 86h3v48h-3z" />
        {duct ? (
          <>
            <path fill="#6b5016" d="M8 102Q8 95 11 94.5V125.5Q8 125 8 118Z" />
            <path fill="#1d1608" d="M68 100H84V120H68Z" />
            <path fill="#f9ecbd" d="M84 100L108 104V116L84 120Z" />
          </>
        ) : (
          <>
            <path fill="#6b5016" d="M8 86h7v48h-7z" />
            <ellipse cx="52" cy="110" rx="12" ry="9" fill="#1d1608" />
          </>
        )}
        <path fill="#d9b65c" fillRule="evenodd" d="M328 110a42 42 0 1 0 84 0a42 42 0 1 0 -84 0ZM342 110a28 28 0 1 0 56 0a28 28 0 1 0 -56 0Z" />
      </g>
      <g className={mark('length')}>
        <path className="guide" d={`M${start} ${duct ? 98 : 110}V28M292 84V28`} />
        <path d={`M${start} 36H292`} />
        <Arrow x={start} y={36} turn={180} />
        <Arrow x={292} y={36} turn={0} />
        <Letter x={(start + 292) / 2} y={36}>A</Letter>
      </g>
      <g className={mark('innerDiameter')}>
        <path className="guide" d="M342 110V174M398 110V174" />
        <path d="M342 168H398" />
        <Arrow x={342} y={168} turn={180} />
        <Arrow x={398} y={168} turn={0} />
        <Letter x={370} y={193}>B</Letter>
      </g>
      <g className={mark('wallThickness')}>
        <path className="guide" d="M370 68H428M370 82H428" />
        <path d="M420 68V44M420 82V104" />
        <Arrow x={420} y={68} turn={90} />
        <Arrow x={420} y={82} turn={270} />
        <Letter x={420} y={36}>C</Letter>
      </g>
    </svg>
  )
}

export default TubeSketch
