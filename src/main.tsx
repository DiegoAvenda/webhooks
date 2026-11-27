import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { startMsw } from './mocks/browser.ts'

const bootstrap = async (): Promise<void> => {
  // Start MSW in development and production (static demo mode)
  if (typeof window !== 'undefined') {
    await startMsw()
  }

  const root = document.getElementById('root')
  if (!root) throw new Error('Root element not found')

  createRoot(root).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
}

bootstrap().catch(console.error)
