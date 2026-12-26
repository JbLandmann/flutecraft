import { useTranslation } from 'react-i18next'

// Coupe du tube avec les trois mesures à prendre
function TubeSketch({ focused }) {
  const { t } = useTranslation()
  const mark = (field) => (focused === field ? 'on' : undefined)

  return (
    <svg className="g-sketch" viewBox="0 0 350 150" role="img" aria-label={t('guide.tube.sketch')}>
      <rect x="4" y="52" width="292" height="46" rx="3" fill="#c9c074" />
      <rect x="4" y="52" width="292" height="9" fill="#8c8840" />
      <rect x="4" y="89" width="292" height="9" fill="#8c8840" />
      <rect x="4" y="61" width="18" height="28" fill="#6e4a2a" />
      <rect x="34" y="51" width="16" height="11" fill="#fbfdf8" />
      <g className={mark('length')}>
        <path d="M42 40V18M296 46V18M42 26H296" />
        <text x="169" y="19">A</text>
      </g>
      <g className={mark('innerDiameter')}>
        <path d="M302 61H318M302 89H318M311 61V89" />
        <text x="331" y="81">B</text>
      </g>
      <g className={mark('wallThickness')}>
        <path d="M200 89H226M200 98H226M213 98V118" />
        <text x="213" y="136">C</text>
      </g>
    </svg>
  )
}

export default TubeSketch
