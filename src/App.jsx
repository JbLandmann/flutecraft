import { Routes, Route } from 'react-router-dom'
import LayoutSingle from './components/Layout/LayoutSingle'
import SiteLayout from './components/Site/SiteLayout'
import XiaoPage from './pages/XiaoPage'
import AcousticalPage from './pages/AcousticalPage'
import BenadePage from './pages/BenadePage'
import HomePage from './pages/home/HomePage'
import GuideLayout from './pages/guide/GuideLayout'
import TubePage from './pages/guide/TubePage'
import NotePage from './pages/guide/NotePage'
import DrillPage from './pages/guide/DrillPage'
import WorkshopPage from './pages/workshop/WorkshopPage'
import SheetPage from './pages/SheetPage'
import SharedPage from './pages/SharedPage'
import './App.css'

function App() {
  return (
    <Routes>
      <Route element={<SiteLayout />}>
        <Route path="/" element={<HomePage />} />
        <Route element={<GuideLayout />}>
          <Route path="/tube" element={<TubePage />} />
          <Route path="/note" element={<NotePage />} />
          <Route path="/percer" element={<DrillPage />} />
        </Route>
        <Route path="/atelier" element={<WorkshopPage />} />
        <Route path="/fiche" element={<SheetPage />} />
        <Route path="/partage/:code" element={<SharedPage />} />
      </Route>
      <Route element={<LayoutSingle />}>
        <Route path="/xiao" element={<XiaoPage />} />
        <Route path="/acoustic" element={<AcousticalPage />} />
        <Route path="/benade" element={<BenadePage />} />
      </Route>
    </Routes>
  )
}

export default App
