import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import TopBar from '../../components/layout/TopBar'
import { getSemitones, isFinished, readBaseNote } from '../../flute/flute'
import { isBlank } from '../../flute/record'
import { isReadyToDrill } from '../../flute/tube'
import { useNoteName } from '../../hooks/useNoteName'
import { useFlutes } from '../../storage/useFlutes'
import heroPhone from './hero-phone.svg'
import heroWide from './hero-wide.svg'

function FluteRow({ flute }) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const noteName = useNoteName()
  const { open, remove } = useFlutes()

  const ready = isReadyToDrill(flute)
  const total = getSemitones(flute).length
  const name = ready
    ? t(`guide.sheet.${flute.type}`, { note: noteName(readBaseNote(flute).frequency) })
    : t(`guide.tube.${flute.type}`)
  const go = (path) => {
    open(flute.id)
    navigate(path)
  }

  const workshop = flute.mode === 'workshop'
  const guided = ready ? '/percer' : '/tube'
  let action = { path: guided, label: t('home.resume') }
  if (ready && isFinished(flute)) action = { path: '/fiche', label: t('guide.drill.see_sheet') }
  else if (workshop) action = { path: '/atelier', label: t('home.resume') }

  return (
    <li>
      <span>
        <strong>{name}{flute.length && `, ${flute.length} mm`}</strong><br />
        {t(ready ? 'home.progress' : 'home.measuring', { done: flute.holes.length, total })}
      </span>
      <span className="g-row-actions">
        <button
          type="button"
          className="g-link"
          aria-label={t('home.remove_label', { name })}
          onClick={() => window.confirm(t('home.confirm')) && remove(flute.id)}
        >
          {t('home.remove')}
        </button>
        <button type="button" className="g-link" onClick={() => go(workshop ? guided : '/atelier')}>{t(workshop ? 'home.in_guide' : 'home.in_workshop')}</button>
        <button type="button" className="g-second" onClick={() => go(action.path)}>{action.label}</button>
      </span>
    </li>
  )
}

function HomePage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { flutes, startNew } = useFlutes()
  const kept = flutes.filter((flute) => !isBlank(flute) || flute.model).sort((a, b) => b.updatedAt - a.updatedAt)
  const start = (path) => {
    startNew()
    navigate(path)
  }

  return (
    <main>
      <div className="g-hero">
        <picture>
          <source media="(max-width: 500px)" srcSet={heroPhone} />
          <img src={heroWide} alt={t('home.drawing')} />
        </picture>
        <div className="g-page wide">
          <TopBar />
          <h1>{t('home.title')}</h1>
          <p>{t('home.intro')}</p>
        </div>
      </div>
      <div className="g-page wide g-home">
        <div className="g-doors">
          <button type="button" className="first" onClick={() => start('/tube')}>
            <strong>{t('home.first')}</strong>
            <span>{t('home.first_hint')}</span>
          </button>
          <button type="button" onClick={() => start('/atelier')}>
            <strong>{t('home.again')}</strong>
            <span>{t('home.again_hint')}</span>
          </button>
        </div>
        {kept.length > 0 && (
          <section>
            <h2>{t('home.mine')}</h2>
            <ul>{kept.map((flute) => <FluteRow key={flute.id} flute={flute} />)}</ul>
          </section>
        )}
        <p className="g-note">{t('home.local')}</p>
      </div>
    </main>
  )
}

export default HomePage
