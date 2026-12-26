import { Outlet } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import FlutesProvider from './FlutesProvider'
import '../../site.css'

function SiteLayout() {
  const { i18n } = useTranslation()

  return (
    <div className="site" lang={i18n.language}>
      <FlutesProvider>
        <Outlet />
      </FlutesProvider>
    </div>
  )
}

export default SiteLayout
