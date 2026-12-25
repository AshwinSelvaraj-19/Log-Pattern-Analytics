import { useEffect, useRef, useState } from 'react'
import Chart from 'chart.js/auto'

const SEVERITY_COLORS = {
  Critical: '#ef4444',
  High: '#f97316',
  Medium: '#eab308',
  Low: '#22c55e',
}

export default function App() {
  const [report, setReport] = useState(null)
  const [mode, setMode] = useState('sample')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const chartRef = useRef(null)
  const chartInstance = useRef(null)
  const socketRef = useRef(null)

  async function load(path, options) {
    setLoading(true)
    setError('')
    try {
      const res = await fetch(path, options)
      if (!res.ok) throw new Error(`Request failed: ${res.status}`)
      setReport(await res.json())
    } catch (e) {
      setError(`Cannot reach analyzer backend. Is Docker running? (${e.message})`)
    } finally {
      setLoading(false)
    }
  }

  function stopLive() {
    socketRef.current?.close()
    socketRef.current = null
  }

  function showSample() {
    stopLive()
    setMode('sample')
    load('/api/analyze/sample')
  }

  function showLive() {
    stopLive()
    setMode('live')
    load('/api/live')
    const proto = window.location.protocol === 'https:' ? 'wss' : 'ws'
    const ws = new WebSocket(`${proto}://${window.location.host}/ws/live`)
    socketRef.current = ws
    ws.onmessage = (event) => setReport(JSON.parse(event.data))
    ws.onerror = () => setError('Live connection failed. Showing last loaded report.')
  }

  async function upload(event) {
    const file = event.target.files?.[0]
    if (!file) return
    stopLive()
    setMode('upload')
    const form = new FormData()
    form.append('file', file)
    load('/api/analyze/upload', { method: 'POST', body: form })
  }

  useEffect(() => {
    showSample()
    return stopLive
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const detections = report?.detections ?? []
  const scores = Object.entries(report?.threat_scores ?? {})

  useEffect(() => {
    if (!chartRef.current) return
    const counts = ['Critical', 'High', 'Medium', 'Low'].map(
      (s) => detections.filter((d) => d.severity === s).length,
    )
    chartInstance.current?.destroy()
    chartInstance.current = new Chart(chartRef.current, {
      type: 'doughnut',
      data: {
        labels: ['Critical', 'High', 'Medium', 'Low'],
        datasets: [{
          data: counts,
          backgroundColor: Object.values(SEVERITY_COLORS),
          borderColor: '#0b1220',
        }],
      },
      options: { plugins: { legend: { labels: { color: '#cbd5e1' } } } },
    })
  }, [report])

  return (
    <main>
      <header>
        <h1>Cybersecurity Log Pattern Analyzer</h1>
        <p>Real-time mini-SIEM: demo website logs → attack detection → threat score → report</p>
      </header>

      <section className="controls">
        <button className={mode === 'sample' ? 'active' : ''} onClick={showSample}>
          Sample log
        </button>
        <button className={mode === 'live' ? 'active' : ''} onClick={showLive}>
          Live demo site {mode === 'live' && <span className="dot" />}
        </button>
        <label className={`upload ${mode === 'upload' ? 'active' : ''}`}>
          Upload log file
          <input type="file" accept=".log,.txt,.gz" onChange={upload} hidden />
        </label>
        {loading && <span>Analysing…</span>}
      </section>

      {error && <p className="error">{error}</p>}
      {report?.note && <p className="note">{report.note}</p>}

      <section className="cards">
        <div className="card"><strong>{report?.total_events ?? 0}</strong><span>Log events</span></div>
        <div className="card"><strong>{report?.unique_ips ?? 0}</strong><span>Unique IPs</span></div>
        <div className="card danger"><strong>{detections.length}</strong><span>Detections</span></div>
        <div className="card danger">
          <strong>{detections.filter((d) => d.severity === 'Critical').length}</strong>
          <span>Critical</span>
        </div>
      </section>

      <section className="grid">
        <div className="panel">
          <h2>Severity</h2>
          <canvas ref={chartRef} height="220" />
        </div>
        <div className="panel">
          <h2>Threat score by IP</h2>
          {scores.length === 0 && <p>No suspicious IPs detected.</p>}
          {scores.map(([ip, s]) => (
            <div className="score" key={ip}>
              <div className="score-head">
                <code>{ip}</code>
                <span style={{ color: SEVERITY_COLORS[s.level] }}>
                  {s.score}/100 {s.level}
                </span>
              </div>
              <div className="bar">
                <div style={{ width: `${s.score}%`, background: SEVERITY_COLORS[s.level] }} />
              </div>
              <small>{s.attack_types.join(', ')}</small>
            </div>
          ))}
        </div>
      </section>

      <section className="panel">
        <h2>Detections</h2>
        {detections.length === 0 && <p>No attacks detected in this log.</p>}
        <table>
          <thead>
            <tr><th>Severity</th><th>Attack</th><th>Source IP</th><th>Count</th><th>MITRE</th><th>Fix</th></tr>
          </thead>
          <tbody>
            {detections.map((d, i) => (
              <tr key={i}>
                <td><span className="pill" style={{ background: SEVERITY_COLORS[d.severity] }}>{d.severity}</span></td>
                <td>{d.attack_type}</td>
                <td><code>{d.ip}</code></td>
                <td>{d.count}</td>
                <td>{d.mitre}</td>
                <td>{d.recommendation}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <footer>
        Detection only — analyse logs you own. Simulate attacks only on the local demo site.
      </footer>
    </main>
  )
}
