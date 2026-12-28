import '@fontsource-variable/funnel-display'
import '@fontsource-variable/funnel-sans'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { startAnalytics } from './lib/analytics.ts'
import { isPortfolio } from './lib/route.ts'

// Both HTML files load this one, and each page's code is fetched only when it is the one being opened.
const { default: Page } = await (isPortfolio(window.location.pathname) ? import('./Portfolio.tsx') : import('./App.tsx'))

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Page />
  </StrictMode>,
)
startAnalytics()
