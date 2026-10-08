import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import './index.css'
import App from './App.jsx'
import { WellnessProvider } from './state/WellnessContext.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <WellnessProvider><App /></WellnessProvider>
    </BrowserRouter>
  </StrictMode>,
)
