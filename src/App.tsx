// ?no-inline keeps this a separate file. Vite would otherwise embed an SVG this
// small in the JS, and it would not show that assets load through the rewrite.
import logo from './assets/logo.svg?no-inline'

export default function App() {
  return (
    <main>
      <img src={logo} alt="" width="96" height="96" />
      <h1>Market Congress</h1>
      <p>Coming soon</p>
      <a href="https://sdanish.com">Back to sdanish.com</a>
      <small>Research and education only, not investment advice.</small>
    </main>
  )
}
