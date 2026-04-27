import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { Home } from './Home.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <Home onEnter={(weather) => {
      if (weather === 'sunny') {
        window.location.href = 'http://localhost:5191/'
      } else if (weather === 'rain') {
        window.location.href = 'http://localhost:5192/'
      } else if (weather === 'snow') {
        window.location.href = 'http://localhost:5193/'
      }
    }} />
  </StrictMode>,
)
