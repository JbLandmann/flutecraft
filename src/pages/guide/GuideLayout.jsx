import { NavLink, Outlet } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import TopBar from '../../components/Site/TopBar'
import { useFlutes } from '../../hooks/useFlutes'
import { usePersistentState } from '../../hooks/usePersistentState'
import { isFinished, isReadyToDrill, isTubeComplete } from '../../utils/drilling'

function GuideLayout() {
  const { t } = useTranslation()
  const { current: flute, update } = useFlutes()
  const [options, updateOptions] = usePersistentState('flutecraft-guide', { explain: true })

  const ready = isReadyToDrill(flute)
  const steps = [
    { path: '/tube', name: 'tube', open: true },
    { path: '/note', name: 'note', open: isTubeComplete(flute) },
    { path: '/percer', name: 'drill', open: ready },
    { path: '/fiche', name: 'sheet', open: ready && isFinished(flute) },
  ]
  // La flûte se rouvrira là où elle a été modifiée en dernier
  const updateFlute = (changes) => update({ ...changes, mode: 'guide' })

  return (
    <div className="g-page">
      <TopBar explain={options.explain} onExplain={() => updateOptions({ explain: !options.explain })} />
      <nav className="g-steps" aria-label={t('guide.steps_label')}>
        {steps.map((step) => (step.open
          ? <NavLink key={step.name} to={step.path}>{t(`guide.steps.${step.name}`)}</NavLink>
          : <span key={step.name}>{t(`guide.steps.${step.name}`)}</span>))}
      </nav>
      <main>
        <Outlet context={{ flute, updateFlute, explain: options.explain }} />
      </main>
    </div>
  )
}

export default GuideLayout
