import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import Layout from './components/Layout'
import Dashboard from './pages/Dashboard'
import Elders from './pages/Elders'
import ElderDetail from './pages/ElderDetail'
import Alerts from './pages/Alerts'
import Stats from './pages/Stats'
import Simulator from './pages/Simulator'

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Layout />}>
          <Route index element={<Navigate to="/dashboard" replace />} />
          <Route path="dashboard" element={<Dashboard />} />
          <Route path="elders" element={<Elders />} />
          <Route path="elders/:id" element={<ElderDetail />} />
          <Route path="alerts" element={<Alerts />} />
          <Route path="stats" element={<Stats />} />
          <Route path="simulator" element={<Simulator />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}
