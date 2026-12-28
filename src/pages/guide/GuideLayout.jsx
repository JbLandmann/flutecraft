import { NavLink, Outlet } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import TopBar from '../../components/layout/TopBar'
import { isReadyToDrill, isTubeComplete } from '../../flute/tube'
import { KEYS } from '../../storage/storage'
import { useFlutes } from '../../storage/useFlutes'
import { usePersistentState } from '../../storage/usePersistentState'

function GuideLayout() {
  const { t } = useTranslation()
  const { current: flute, update } = useFlutes()
  const [options, updateOptions] = usePersistentState(KEYS.guide, { explain: true })

  const ready = isReadyToDrill(flute)
  const steps = [
    { path: '/tube', name: 'tube', open: true },
    { path: '/note', name: 'note', open: isTubeComplete(flute) },
    { path: '/gamme', name: 'scale', open: ready },
    { path: '/percer', name: 'drill', open: ready },
    { path: '/fiche', name: 'sheet', open: ready && flute.holes.length > 0 },
  ]
  // La flûte se rouvrira là où elle a été modifiée en dernier
  const updateFlute = (changes) => update({ ...changes, mode: 'guide' })

  return (
    <div className="g-page">
      <TopBar
        explain={options.explain}
        onExplain={() => updateOptions({ explain: !options.explain })}
        steps={(
          <nav className="g-steps" aria-label={t('guide.steps_label')}>
            {steps.map((step) => (step.open
              ? <NavLink key={step.name} to={step.path}>{t(`guide.steps.${step.name}`)}</NavLink>
              : <span key={step.name}>{t(`guide.steps.${step.name}`)}</span>))}
          </nav>
        )}
      />
      <main>
        <Outlet context={{ flute, updateFlute, explain: options.explain }} />
      </main>
    </div>
  )
}

export default GuideLayout
