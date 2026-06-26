import { BrowserRouter, Routes, Route } from 'react-router-dom'
import Layout from './components/Layout'
import VoiceCheckModal from './components/VoiceCheckModal'
import Home from './pages/Home'
import Rhythm from './pages/Rhythm'
import Alerts from './pages/Alerts'

export default function App() {
  return (
    <BrowserRouter basename="/family">
      {/* 全局语音确认弹窗，监听 WebSocket voice_check_start */}
      <VoiceCheckModal />
      <Routes>
        <Route path="/" element={<Layout />}>
          <Route index element={<Home />} />
          <Route path="rhythm" element={<Rhythm />} />
          <Route path="alerts" element={<Alerts />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}
