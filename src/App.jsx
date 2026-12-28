import { Navigate, Route, Routes } from 'react-router-dom'
import SiteLayout from './components/layout/SiteLayout'
import CheckPage from './pages/check/CheckPage'
import DrillPage from './pages/guide/drill/DrillPage'
import GuideLayout from './pages/guide/GuideLayout'
import NotePage from './pages/guide/NotePage'
import ScalePage from './pages/guide/ScalePage'
import TubePage from './pages/guide/TubePage'
import HomePage from './pages/home/HomePage'
import SharedPage from './pages/sheet/SharedPage'
import SheetPage from './pages/sheet/SheetPage'
import WorkshopPage from './pages/workshop/WorkshopPage'

function App() {
  return (
    <Routes>
      <Route element={<SiteLayout />}>
        <Route path="/" element={<HomePage />} />
        <Route element={<GuideLayout />}>
          <Route path="/tube" element={<TubePage />} />
          <Route path="/note" element={<NotePage />} />
          <Route path="/gamme" element={<ScalePage />} />
          <Route path="/percer" element={<DrillPage />} />
        </Route>
        <Route path="/atelier" element={<WorkshopPage />} />
        <Route path="/verifier" element={<CheckPage />} />
        <Route path="/fiche" element={<SheetPage />} />
        <Route path="/partage/:code" element={<SharedPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}

export default App
