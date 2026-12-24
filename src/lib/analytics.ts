// The same Google Analytics property as the rest of sdanish.com.
const MEASUREMENT_ID = 'G-E3TNCLX431'

declare global {
  interface Window {
    dataLayer?: unknown[]
  }
}

/** Counts visits, on the live site only, so previews and local builds stay out of the figures. */
export function startAnalytics() {
  if (!/(^|\.)sdanish\.com$/.test(window.location.hostname)) return
  const queue = (window.dataLayer ??= [])
  // Google's script only reads commands queued as an `arguments` object, not as an array.
  function gtag(..._command: unknown[]) {
    queue.push(arguments)
  }
  gtag('js', new Date())
  gtag('config', MEASUREMENT_ID)
  const script = document.createElement('script')
  script.async = true
  script.src = `https://www.googletagmanager.com/gtag/js?id=${MEASUREMENT_ID}`
  document.head.append(script)
}
