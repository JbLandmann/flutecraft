import { useEffect } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import FlutesProvider from './FlutesProvider'
import '../../site.css'

function SiteLayout() {
  const { i18n } = useTranslation()
  const { pathname } = useLocation()

  // Sinon une page s'ouvre à la hauteur où l'on avait laissé la précédente
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])

  return (
    <div className="site" lang={i18n.language}>
      <FlutesProvider>
        <Outlet />
      </FlutesProvider>
    </div>
  )
}

export default SiteLayout
