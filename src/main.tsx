import { createRoot } from 'react-dom/client'
import { registerSW } from 'virtual:pwa-register'
import { App } from './ui/App'
import './style.css'

registerSW({
  immediate: true,
  onRegisteredSW(_, registration) {
    if (!registration) return
    setInterval(() => {
      if (navigator.onLine) void registration.update().catch(() => undefined)
    }, 60 * 60 * 1000)
  },
})
createRoot(document.getElementById('root')!).render(<App />)
