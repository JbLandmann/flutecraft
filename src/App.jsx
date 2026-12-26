import { Routes, Route, Navigate } from 'react-router-dom'
import LayoutSingle from './components/Layout/LayoutSingle'
import XiaoPage from './pages/XiaoPage'
import AcousticalPage from './pages/AcousticalPage'
import BenadePage from './pages/BenadePage'
import GuideLayout from './pages/guide/GuideLayout'
import TubePage from './pages/guide/TubePage'
import NotePage from './pages/guide/NotePage'
import DrillPage from './pages/guide/DrillPage'
import SheetPage from './pages/guide/SheetPage'
import './App.css'

function App() {
  return (
    <Routes>
      <Route path="/" element={<LayoutSingle />}>
        <Route index element={<Navigate to="/tube" replace />} />
        <Route path="/xiao" element={<XiaoPage />} />
        <Route path="/acoustic" element={<AcousticalPage />} />
        <Route path="/benade" element={<BenadePage />} />
      </Route>
      <Route element={<GuideLayout />}>
        <Route path="/tube" element={<TubePage />} />
        <Route path="/note" element={<NotePage />} />
        <Route path="/percer" element={<DrillPage />} />
        <Route path="/fiche" element={<SheetPage />} />
      </Route>
    </Routes>
  )
}

export default App
