import { useState } from 'react'

function getBadgeClass(cloudEnv) {
  const normalized = (cloudEnv || '').toUpperCase()
  if (normalized.includes('PUBLIC')) return 'badge badge-public'
  if (normalized.includes('PRIVATE')) return 'badge badge-private'
  return 'badge badge-local'
}

export default function App() {
  const env = window.__ENV__ || {
    CLOUD_ENV: 'LOCAL_DEV',
    HYPERVISOR: 'LOCAL_HOST',
    SERVER_NAME: 'localhost',
    DEPLOYED_AT: 'Unknown',
  }

  const [healthStatus, setHealthStatus] = useState(null)
  const [checking, setChecking] = useState(false)

  async function checkHealth() {
    setChecking(true)
    setHealthStatus(null)
    try {
      const response = await fetch('/health', { cache: 'no-store' })
      const contentType = response.headers.get('content-type') || ''
      if (!response.ok || !contentType.includes('application/json')) {
        setHealthStatus({
          ok: false,
          message: 'Dev mode active — /health responds with JSON when served via Docker.',
        })
        return
      }
      const data = await response.json()
      setHealthStatus({
        ok: true,
        message: `HTTP ${response.status} — ${data.status || 'healthy'}`,
      })
    } catch (err) {
      setHealthStatus({
        ok: false,
        message: `Health check failed: ${err.message}`,
      })
    } finally {
      setChecking(false)
    }
  }

  const rows = [
    { label: 'Environment', value: env.CLOUD_ENV },
    { label: 'Hypervisor', value: env.HYPERVISOR },
    { label: 'Server', value: env.SERVER_NAME },
    { label: 'Deployed', value: env.DEPLOYED_AT },
  ]

  return (
    <main className="page">
      <section className="sheet">
        <header className="header">
          <div>
            <h1>Hybrid Cloud</h1>
            <p className="subtitle">Deployment status</p>
          </div>
          <span className={getBadgeClass(env.CLOUD_ENV)}>
            <span className="dot" aria-hidden="true" />
            {env.CLOUD_ENV}
          </span>
        </header>

        <dl className="spec-list">
          {rows.map((row) => (
            <div className="spec-row" key={row.label}>
              <dt>{row.label}</dt>
              <dd>{row.value}</dd>
            </div>
          ))}
        </dl>

        <footer className="footer">
          <button className="btn" onClick={checkHealth} disabled={checking}>
            {checking ? 'Checking...' : 'Check /health'}
          </button>
          <span className="hint">AWS Lambda target</span>
        </footer>

        {healthStatus && (
          <div className={`alert ${healthStatus.ok ? 'alert-ok' : 'alert-info'}`}>
            {healthStatus.message}
          </div>
        )}
      </section>
    </main>
  )
}
