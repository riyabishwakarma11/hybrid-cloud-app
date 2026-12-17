import { Fragment, useEffect, useRef, useState } from 'react'

const STAGES = ['Build', 'Test', 'Security Scan', 'Deploy']
const PROVIDERS = ['AWS', 'Azure', 'GCP', 'Oracle']
const HYPERVISORS = ['VMware', 'KVM', 'Hyper-V']
const PROTOCOLS = ['TCP', 'UDP', 'ICMP']
const ACTIONS = ['Allow', 'Deny']
const STEP_MS = 220

const INFRASTRUCTURE = [
  { id: 'AWS EC2', note: 'Virtual machines' },
  { id: 'AWS Lambda', note: 'Serverless' },
  { id: 'Hypervisors', note: 'Multi-host' },
]

const INITIAL_RULES = [
  { id: 1, port: '22', cidr: '10.0.0.0/8', protocol: 'TCP', action: 'Allow' },
  { id: 2, port: '80', cidr: '0.0.0.0/0', protocol: 'TCP', action: 'Allow' },
  { id: 3, port: '443', cidr: '0.0.0.0/0', protocol: 'TCP', action: 'Allow' },
  { id: 4, port: '8080', cidr: '10.0.0.0/8', protocol: 'TCP', action: 'Allow' },
]

const STAGE_LABEL = {
  idle: 'Idle',
  running: 'Running',
  done: 'Done',
}

function getBadgeClass(cloudEnv) {
  const normalized = (cloudEnv || '').toUpperCase()
  if (normalized.includes('PUBLIC')) return 'badge badge-public'
  if (normalized.includes('PRIVATE')) return 'badge badge-private'
  return 'badge badge-local'
}

function idleStages() {
  return Object.fromEntries(STAGES.map((stage) => [stage, 'idle']))
}

function readEnv() {
  const source = window.__ENV__ || {}
  return {
    CLOUD_ENV: source.CLOUD_ENV || 'LOCAL_DEV',
    HYPERVISOR: source.HYPERVISOR || 'LOCAL_HOST',
    SERVER_NAME: source.SERVER_NAME || 'localhost',
    DEPLOYED_AT: source.DEPLOYED_AT || 'Unknown',
  }
}

function validateRule(rule) {
  const port = Number(rule.port)
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    return 'Port must be a whole number from 1 to 65535.'
  }

  const cidr = rule.cidr.trim()
  const match = cidr.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})(?:\/(\d{1,2}))?$/)
  if (!match) return 'Use an IPv4 address or CIDR, such as 10.0.0.0/8.'

  const octets = [match[1], match[2], match[3], match[4]].map(Number)
  if (octets.some((octet) => octet > 255)) return 'Each IP octet must be between 0 and 255.'

  if (match[5] !== undefined && Number(match[5]) > 32) {
    return 'CIDR prefix must be between 0 and 32.'
  }

  if (!PROTOCOLS.includes(rule.protocol)) return 'Choose TCP, UDP, or ICMP.'
  if (!ACTIONS.includes(rule.action)) return 'Choose Allow or Deny.'
  return ''
}

function serverName(cloud, provider, infra, hypervisors) {
  const providerSlug = provider.toLowerCase()
  if (infra === 'Hypervisors') {
    const slug = hypervisors.map((name) => name.toLowerCase()).join('-')
    if (cloud === 'private') return `${slug}.private.local`
    return `${slug}.${providerSlug}.hybrid`
  }
  if (infra === 'AWS Lambda') return `${providerSlug}-lambda-01`
  return `${providerSlug}-ec2-01`
}

function firewallSummary(rules) {
  if (rules.length === 0) return 'No rules'
  const allow = rules.filter((rule) => rule.action === 'Allow').length
  const deny = rules.length - allow
  const noun = rules.length === 1 ? 'rule' : 'rules'
  return `${rules.length} ${noun}, ${allow} allow, ${deny} deny`
}

function formatWhen(date) {
  return date.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}

function stamp(date) {
  return date.toLocaleTimeString(undefined, {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  })
}

function pipelineScript({ build, cloud, provider, infra, hypervisors, rules, server }) {
  const cloudEnv = cloud === 'public' ? 'PUBLIC_CLOUD' : 'PRIVATE_CLOUD'
  const allow = rules.filter((rule) => rule.action === 'Allow').length
  const deny = rules.length - allow
  const ruleLines = rules.slice(0, 6).map((rule) => ({
    text: `${rule.action.toUpperCase()} ${rule.protocol} ${rule.port} from ${rule.cidr}`,
  }))

  if (rules.length > 6) {
    ruleLines.push({ text: `... and ${rules.length - 6} more rules` })
  }
  if (rules.length === 0) {
    ruleLines.push({ text: 'No firewall rules. Cloud defaults left unchanged.' })
  }

  const openSsh = rules.some(
    (rule) =>
      rule.action === 'Allow' &&
      rule.port === '22' &&
      (rule.cidr === '0.0.0.0/0' || rule.cidr === '0.0.0.0'),
  )
  if (openSsh) ruleLines.push({ text: 'Note: port 22 allows 0.0.0.0/0' })

  const computeLine =
    infra === 'Hypervisors'
      ? { text: `Hypervisors: ${hypervisors.join(', ')}` }
      : { text: `Compute: ${infra}` }

  return {
    Build: [
      { text: `Started build #${build} for hybrid-cloud-react-app` },
      { text: 'Checking out main' },
      { text: 'npm ci && npm run build' },
      { text: 'vite build completed' },
      { text: `docker build -t hybrid-cloud-react-app:${build} .` },
      { text: `Tagged hybrid-cloud-react-app:${build}` },
    ],
    Test: [
      { text: 'Rendering the status card' },
      { text: 'Checking CLOUD_ENV, HYPERVISOR, SERVER_NAME, DEPLOYED_AT' },
      { text: `Firewall table has ${rules.length} rule${rules.length === 1 ? '' : 's'}` },
      { text: 'Tests passed' },
    ],
    'Security Scan': [
      { text: `Scanning ${provider} / ${infra}` },
      ...ruleLines,
      { text: `${allow} allow, ${deny} deny` },
      { text: 'No blocking findings' },
    ],
    Deploy: [
      { text: `CLOUD_ENV=${cloudEnv}` },
      { text: `Provider ${provider}` },
      computeLine,
      { text: `Publishing hybrid-cloud-react-app:${build}` },
      { text: `Reached ${server}` },
      { text: 'Finished: SUCCESS', tone: 'ok' },
    ],
  }
}

export default function App() {
  const [cloud, setCloud] = useState('public')
  const [provider, setProvider] = useState('AWS')
  const [infra, setInfra] = useState('AWS Lambda')
  const [hypervisors, setHypervisors] = useState(['VMware'])
  const [rules, setRules] = useState(() => INITIAL_RULES.map((rule) => ({ ...rule })))
  const [draft, setDraft] = useState(null)
  const [ruleError, setRuleError] = useState('')
  const [formError, setFormError] = useState('')
  const [running, setRunning] = useState(false)
  const [stageState, setStageState] = useState(idleStages)
  const [logs, setLogs] = useState([])
  const [pipelineResult, setPipelineResult] = useState(null)
  const [deployNotice, setDeployNotice] = useState('')
  const [liveMessage, setLiveMessage] = useState('')
  const [pulseKey, setPulseKey] = useState(0)
  const [healthStatus, setHealthStatus] = useState(null)
  const [checking, setChecking] = useState(false)
  const [deployed, setDeployed] = useState(() => {
    const env = readEnv()
    return {
      live: false,
      cloudEnv: env.CLOUD_ENV,
      provider: 'Not deployed',
      infrastructure: 'Not deployed',
      hypervisor: env.HYPERVISOR,
      server: env.SERVER_NAME,
      firewall: 'Not applied',
      deployedAt: env.DEPLOYED_AT,
      hint: 'AWS Lambda target',
    }
  })

  const idRef = useRef(5)
  const buildRef = useRef(1)
  const runningRef = useRef(false)
  const alive = useRef(true)
  const timers = useRef(new Set())
  const logBoxRef = useRef(null)
  const portInputRef = useRef(null)
  const draftId = draft?.id

  useEffect(() => {
    alive.current = true
    const pending = timers.current
    return () => {
      alive.current = false
      pending.forEach((entry) => {
        window.clearTimeout(entry.id)
        entry.resolve()
      })
      pending.clear()
    }
  }, [])

  useEffect(() => {
    const el = logBoxRef.current
    if (!el) return
    el.scrollTop = el.scrollHeight
  }, [logs])

  useEffect(() => {
    if (draftId == null) return
    portInputRef.current?.focus({ preventScroll: true })
  }, [draftId])

  function wait(ms) {
    return new Promise((resolve) => {
      const entry = { id: 0, resolve }
      entry.id = window.setTimeout(() => {
        timers.current.delete(entry)
        resolve()
      }, ms)
      timers.current.add(entry)
    })
  }

  function updateDraft(patch) {
    setDraft((current) => (current ? { ...current, ...patch } : current))
    setRuleError('')
  }

  function startEdit(rule) {
    if (runningRef.current) return
    if (draft && draft.id !== rule.id) {
      setFormError('Save or cancel the firewall rule you are editing.')
      return
    }
    setFormError('')
    setRuleError('')
    setDraft({ ...rule, isNew: false })
  }

  function addRule() {
    if (runningRef.current) return
    if (draft) {
      setFormError('Save or cancel the firewall rule you are editing.')
      return
    }
    const id = idRef.current
    idRef.current += 1
    setRules((current) => [
      ...current,
      { id, port: '', cidr: '', protocol: 'TCP', action: 'Allow' },
    ])
    setDraft({ id, port: '', cidr: '', protocol: 'TCP', action: 'Allow', isNew: true })
    setRuleError('')
    setFormError('')
  }

  function cancelEdit() {
    if (draft?.isNew) {
      setRules((current) => current.filter((rule) => rule.id !== draft.id))
    }
    setDraft(null)
    setRuleError('')
  }

  function saveEdit() {
    if (!draft) return
    const error = validateRule(draft)
    if (error) {
      setRuleError(error)
      return
    }
    const next = {
      id: draft.id,
      port: String(Number(draft.port)),
      cidr: draft.cidr.trim(),
      protocol: draft.protocol,
      action: draft.action,
    }
    setRules((current) => current.map((rule) => (rule.id === next.id ? next : rule)))
    setDraft(null)
    setRuleError('')
    setFormError('')
  }

  function deleteRule(id) {
    setRules((current) => current.filter((rule) => rule.id !== id))
    if (draft?.id === id) {
      setDraft(null)
      setRuleError('')
    }
  }

  function onDraftKeyDown(event) {
    if (event.key === 'Enter') {
      event.preventDefault()
      saveEdit()
    } else if (event.key === 'Escape') {
      event.preventDefault()
      cancelEdit()
    }
  }

  function toggleHypervisor(name) {
    setFormError('')
    setHypervisors((current) => {
      const next = current.includes(name)
        ? current.filter((item) => item !== name)
        : [...current, name]
      return HYPERVISORS.filter((item) => next.includes(item))
    })
  }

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

  async function runPipeline() {
    if (runningRef.current) return
    if (draft) {
      setFormError('Save or cancel the firewall rule you are editing.')
      return
    }

    const selectedHv = HYPERVISORS.filter((name) => hypervisors.includes(name))
    if (infra === 'Hypervisors' && selectedHv.length === 0) {
      setFormError('Select at least one hypervisor for this deployment.')
      return
    }

    const snapshot = {
      cloud,
      provider,
      infra,
      hypervisors: selectedHv,
      rules: rules.map((rule) => ({ ...rule })),
    }
    const build = buildRef.current
    buildRef.current += 1
    const server = serverName(snapshot.cloud, snapshot.provider, snapshot.infra, snapshot.hypervisors)
    const script = pipelineScript({ build, server, ...snapshot })
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const stepDelay = reduceMotion ? 16 : STEP_MS
    const starting = idleStages()
    starting.Build = 'running'

    setFormError('')
    setPipelineResult(null)
    setLogs([])
    setStageState(starting)
    runningRef.current = true
    setRunning(true)

    let nextLogs = []

    try {
      for (const stage of STAGES) {
        if (!alive.current) return
        setStageState((prev) => ({ ...prev, [stage]: 'running' }))

        for (const line of script[stage]) {
          if (!alive.current) return
          nextLogs = [
            ...nextLogs,
            {
              id: `${build}-${nextLogs.length}`,
              time: stamp(new Date()),
              stage,
              text: line.text,
              tone: line.tone || '',
            },
          ]
          setLogs(nextLogs)
          await wait(stepDelay)
        }

        if (!alive.current) return
        setStageState((prev) => ({ ...prev, [stage]: 'done' }))
      }

      if (!alive.current) return

      const cloudEnv = snapshot.cloud === 'public' ? 'PUBLIC_CLOUD' : 'PRIVATE_CLOUD'
      const hypervisorValue =
        snapshot.infra === 'Hypervisors'
          ? snapshot.hypervisors.join(', ')
          : snapshot.infra === 'AWS Lambda'
            ? 'Serverless'
            : 'EC2'
      const notice = `Jenkins build #${build} deployed ${cloudEnv} on ${server}.`

      setDeployed({
        live: true,
        cloudEnv,
        provider: snapshot.provider,
        infrastructure: snapshot.infra,
        hypervisor: hypervisorValue,
        server,
        firewall: firewallSummary(snapshot.rules),
        deployedAt: formatWhen(new Date()),
        hint: `${snapshot.infra} target`,
      })
      setPulseKey((value) => value + 1)
      setDeployNotice(notice)
      setLiveMessage(notice)
      setPipelineResult({
        ok: true,
        message: `Build #${build} finished. Status card updated.`,
      })
    } finally {
      runningRef.current = false
      if (alive.current) setRunning(false)
    }
  }

  const rows = [
    { label: 'Environment', value: deployed.cloudEnv },
    { label: 'Provider', value: deployed.provider, muted: !deployed.live },
    { label: 'Infrastructure', value: deployed.infrastructure, muted: !deployed.live },
    { label: 'Hypervisor', value: deployed.hypervisor },
    { label: 'Server', value: deployed.server },
    { label: 'Firewall', value: deployed.firewall, muted: !deployed.live },
    { label: 'Deployed', value: deployed.deployedAt },
  ]

  return (
    <main className="page">
      <div className="layout">
        <section className="sheet status-card">
          <p className="sr-only" aria-live="polite">
            {liveMessage}
          </p>
          <header className="header">
            <div>
              <h1>Hybrid Cloud</h1>
              <p className="subtitle">Deployment status</p>
            </div>
            <span className={getBadgeClass(deployed.cloudEnv)}>
              <span className="dot" aria-hidden="true" />
              {deployed.cloudEnv}
            </span>
          </header>

          <dl className={pulseKey ? 'spec-list pulse' : 'spec-list'} key={pulseKey}>
            {rows.map((row) => (
              <div className="spec-row" key={row.label}>
                <dt>{row.label}</dt>
                <dd className={row.muted ? 'muted' : undefined}>{row.value}</dd>
              </div>
            ))}
          </dl>

          <footer className="footer">
            <button className="btn" type="button" onClick={checkHealth} disabled={checking}>
              {checking ? 'Checking...' : 'Check /health'}
            </button>
            <span className="hint">{deployed.hint}</span>
          </footer>

          {deployNotice && (
            <div className="alert alert-ok" role="status">
              {deployNotice}
            </div>
          )}

          {healthStatus && (
            <div className={`alert ${healthStatus.ok ? 'alert-ok' : 'alert-info'}`} role="status">
              {healthStatus.message}
            </div>
          )}
        </section>

        <section className="sheet">
          <header className="header">
            <div>
              <h2>Control panel</h2>
              <p className="subtitle">Run the pipeline to publish these choices</p>
            </div>
          </header>

          <fieldset className="config" disabled={running}>
            <legend className="sr-only">Deployment configuration</legend>

            <div className="block">
              <div className="pair">
                <div>
                  <p className="block-label" id="cloud-label">
                    Cloud target
                  </p>
                  <div className="segment" role="radiogroup" aria-labelledby="cloud-label">
                    <label className={cloud === 'public' ? 'segment-btn is-public' : 'segment-btn'}>
                      <input
                        className="cover-input"
                        type="radio"
                        name="cloud"
                        value="public"
                        checked={cloud === 'public'}
                        onChange={() => {
                          setCloud('public')
                          setFormError('')
                        }}
                      />
                      Public Cloud
                    </label>
                    <label className={cloud === 'private' ? 'segment-btn is-private' : 'segment-btn'}>
                      <input
                        className="cover-input"
                        type="radio"
                        name="cloud"
                        value="private"
                        checked={cloud === 'private'}
                        onChange={() => {
                          setCloud('private')
                          setFormError('')
                        }}
                      />
                      Private Cloud
                    </label>
                  </div>
                </div>

                <div>
                  <label className="block-label" htmlFor="provider">
                    Cloud provider
                  </label>
                  <select
                    id="provider"
                    className="select"
                    value={provider}
                    onChange={(event) => {
                      setProvider(event.target.value)
                      setFormError('')
                    }}
                  >
                    {PROVIDERS.map((name) => (
                      <option key={name} value={name}>
                        {name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            <div className="block">
              <p className="block-label" id="infra-label">
                Infrastructure
              </p>
              <div className="choice-grid" role="radiogroup" aria-labelledby="infra-label">
                {INFRASTRUCTURE.map((item) => (
                  <label key={item.id} className={infra === item.id ? 'choice is-on' : 'choice'}>
                    <input
                      className="cover-input"
                      type="radio"
                      name="infrastructure"
                      value={item.id}
                      checked={infra === item.id}
                      onChange={() => {
                        setInfra(item.id)
                        setFormError('')
                      }}
                    />
                    <span className="choice-title">{item.id}</span>
                    <span className="choice-note">{item.note}</span>
                  </label>
                ))}
              </div>
            </div>

            <div className="block">
              <p className="block-label" id="hv-label">
                Multi-hypervisor
              </p>
              <div
                className={infra === 'Hypervisors' ? 'chip-row' : 'chip-row is-muted'}
                role="group"
                aria-labelledby="hv-label"
              >
                {HYPERVISORS.map((name) => (
                  <label key={name} className={hypervisors.includes(name) ? 'chip is-on' : 'chip'}>
                    <input
                      type="checkbox"
                      checked={hypervisors.includes(name)}
                      disabled={infra !== 'Hypervisors'}
                      onChange={() => toggleHypervisor(name)}
                    />
                    {name}
                  </label>
                ))}
              </div>
              {infra !== 'Hypervisors' && (
                <p className="hint help" id="hv-help">
                  Available when infrastructure is Hypervisors.
                </p>
              )}
            </div>

            <div className="block">
              <div className="block-head">
                <p className="block-label" id="firewall-label">
                  Firewall rules
                </p>
                <button className="btn btn-small" type="button" onClick={addRule}>
                  Add rule
                </button>
              </div>
              <div className="table-wrap">
                <table className="rules">
                  <caption className="sr-only">Editable firewall rules</caption>
                  <thead>
                    <tr>
                      <th scope="col">Port</th>
                      <th scope="col">IP / CIDR</th>
                      <th scope="col">Protocol</th>
                      <th scope="col">Allow / Deny</th>
                      <th scope="col">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rules.length === 0 && (
                      <tr>
                        <td className="empty-cell" colSpan={5}>
                          No rules yet.
                        </td>
                      </tr>
                    )}
                    {rules.map((rule) => {
                      const editing = draft?.id === rule.id
                      return (
                        <Fragment key={rule.id}>
                          <tr>
                            {editing ? (
                              <>
                                <td data-label="Port">
                                  <input
                                    ref={portInputRef}
                                    className={ruleError ? 'input has-error' : 'input'}
                                    aria-label="Port"
                                    inputMode="numeric"
                                    autoComplete="off"
                                    placeholder="443"
                                    value={draft.port}
                                    aria-invalid={ruleError ? 'true' : 'false'}
                                    onChange={(event) => updateDraft({ port: event.target.value })}
                                    onKeyDown={onDraftKeyDown}
                                  />
                                </td>
                                <td data-label="IP / CIDR">
                                  <input
                                    className={ruleError ? 'input has-error' : 'input'}
                                    aria-label="IP or CIDR"
                                    autoComplete="off"
                                    spellCheck="false"
                                    placeholder="10.0.0.0/8"
                                    value={draft.cidr}
                                    aria-invalid={ruleError ? 'true' : 'false'}
                                    onChange={(event) => updateDraft({ cidr: event.target.value })}
                                    onKeyDown={onDraftKeyDown}
                                  />
                                </td>
                                <td data-label="Protocol">
                                  <select
                                    className="select"
                                    aria-label="Protocol"
                                    value={draft.protocol}
                                    onChange={(event) => updateDraft({ protocol: event.target.value })}
                                    onKeyDown={onDraftKeyDown}
                                  >
                                    {PROTOCOLS.map((protocol) => (
                                      <option key={protocol} value={protocol}>
                                        {protocol}
                                      </option>
                                    ))}
                                  </select>
                                </td>
                                <td data-label="Allow / Deny">
                                  <select
                                    className="select"
                                    aria-label="Allow or deny"
                                    value={draft.action}
                                    onChange={(event) => updateDraft({ action: event.target.value })}
                                    onKeyDown={onDraftKeyDown}
                                  >
                                    {ACTIONS.map((action) => (
                                      <option key={action} value={action}>
                                        {action}
                                      </option>
                                    ))}
                                  </select>
                                </td>
                                <td data-label="Actions">
                                  <div className="row-actions">
                                    <button className="link-btn" type="button" onClick={saveEdit}>
                                      Save
                                    </button>
                                    <button className="link-btn" type="button" onClick={cancelEdit}>
                                      Cancel
                                    </button>
                                  </div>
                                </td>
                              </>
                            ) : (
                              <>
                                <td data-label="Port">{rule.port}</td>
                                <td data-label="IP / CIDR">{rule.cidr}</td>
                                <td data-label="Protocol">{rule.protocol}</td>
                                <td data-label="Allow / Deny">
                                  <span className={rule.action === 'Allow' ? 'tag tag-allow' : 'tag tag-deny'}>
                                    {rule.action}
                                  </span>
                                </td>
                                <td data-label="Actions">
                                  <div className="row-actions">
                                    <button
                                      className="link-btn"
                                      type="button"
                                      aria-label={`Edit rule on port ${rule.port}`}
                                      onClick={() => startEdit(rule)}
                                    >
                                      Edit
                                    </button>
                                    <button
                                      className="link-btn danger"
                                      type="button"
                                      aria-label={`Delete rule on port ${rule.port}`}
                                      onClick={() => deleteRule(rule.id)}
                                    >
                                      Delete
                                    </button>
                                  </div>
                                </td>
                              </>
                            )}
                          </tr>
                          {editing && ruleError && (
                            <tr>
                              <td className="rule-error" colSpan={5}>
                                {ruleError}
                              </td>
                            </tr>
                          )}
                        </Fragment>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </fieldset>

          <div className="pipeline">
            <p className="block-label">Jenkins CI/CD</p>
            <div className="stages">
              {STAGES.map((stage) => (
                <div className={`stage stage-${stageState[stage]}`} key={stage}>
                  <span className="stage-label">{stage}</span>
                  <span className="stage-meta">{STAGE_LABEL[stageState[stage]]}</span>
                </div>
              ))}
            </div>
            <div
              className="log"
              role="log"
              aria-label="Jenkins pipeline log"
              aria-busy={running}
              ref={logBoxRef}
            >
              {logs.length === 0 && <p className="log-empty">Pipeline output will appear here.</p>}
              {logs.map((line) => (
                <p className="log-line" key={line.id}>
                  <span className="log-time">{line.time}</span>
                  <span className="log-stage">{line.stage}</span>
                  <span className={line.tone === 'ok' ? 'log-text is-ok' : 'log-text'}>{line.text}</span>
                </p>
              ))}
            </div>
          </div>

          {formError && (
            <div className="alert alert-info" role="alert">
              {formError}
            </div>
          )}

          <footer className="footer">
            <button className="btn btn-deploy" type="button" onClick={runPipeline} disabled={running}>
              {running ? 'Running pipeline…' : 'Deploy via Jenkins CI/CD'}
            </button>
            <span className="hint">Simulated build, test, scan, deploy</span>
          </footer>

          {pipelineResult && (
            <div className={`alert ${pipelineResult.ok ? 'alert-ok' : 'alert-info'}`} role="status">
              {pipelineResult.message}
            </div>
          )}
        </section>
      </div>
    </main>
  )
}
