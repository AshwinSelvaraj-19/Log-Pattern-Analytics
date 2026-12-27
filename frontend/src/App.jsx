import {
  Chart,
  BarController,
  BarElement,
  CategoryScale,
  LinearScale,
  LineController,
  LineElement,
  PointElement,
  Filler,
  Tooltip,
} from 'chart.js'
import { useState, useEffect, useRef, useMemo } from 'react'
import {
  ShieldAlert,
  ShieldCheck,
  Activity,
  LayoutDashboard,
  Fingerprint,
  FileSearch,
  FlaskConical,
  FileText,
  Settings2,
  Radio,
  Database,
  Upload,
  ChevronRight,
  ArrowUpRight,
  Play,
  Pause,
  RotateCcw,
  Menu,
  X,
  TriangleAlert,
  Globe,
  Layers,
  ScanLine,
  KeyRound,
  CodeXml,
  Waves,
  Download,
  Search,
  Clock3,
  Server,
  ChartNoAxesCombined,
  Check,
  Terminal,
  Filter,
  ArrowRight,
  History,
  RefreshCw,
  Box,
  Link2,
  Info,
  ChevronsRight,
  Eye,
} from 'lucide-react'
import NetworkScene from './NetworkScene.jsx'

Chart.register(
  BarController,
  BarElement,
  CategoryScale,
  LinearScale,
  LineController,
  LineElement,
  PointElement,
  Filler,
  Tooltip,
)
const pages = [
  'Overview',
  'Live Monitor',
  'Detections',
  'IP Investigation',
  'Log Explorer',
  'Attack Simulator',
  'Reports',
  'Settings',
]
const navIcons = [
  LayoutDashboard,
  Radio,
  ShieldAlert,
  Fingerprint,
  FileSearch,
  FlaskConical,
  FileText,
  Settings2,
]
const levels = ['Critical', 'High', 'Medium', 'Low']
const severityColors = ['#e01e37', '#f97316', '#f59e0b', '#22c55e']
const scenarios = [
  ['Normal', Globe, null, '', '/products', 200, 0, 'Routine browsing'],
  ['Brute Force', KeyRound, 'High', 'T1110', '/login', 401, 76, 'Authentication failures'],
  ['SQL Injection', Database, 'Critical', 'T1190', '/search', 403, 96, 'Suspicious query pattern'],
  ['XSS', CodeXml, 'High', 'T1059.007', '/comment', 403, 72, 'Script pattern in input'],
  ['Scanning', ScanLine, 'Medium', 'T1595', '/admin', 404, 49, 'Repeated path probes'],
  ['Flooding', Waves, 'High', 'T1499', '/', 429, 80, 'Request rate spike'],
].map(([name, Icon, severity, mitre, path, status, score, description], id) => ({
  name,
  Icon,
  severity,
  mitre,
  path,
  status,
  score,
  description,
  id,
}))
const fmt = (n) => (n == null ? '—' : Number(n).toLocaleString('en-US'))
const stamp = (n) => (n ? new Date(n).toLocaleTimeString('en-GB', { hour12: false }) : '—')
const defaults = {
  motion: true,
  compact: false,
  poll: true,
  critical: false,
  limit: 40,
}
function preferences() {
  try {
    const p = { ...defaults, ...JSON.parse(localStorage.getItem('cybertrace-preferences-v2') || 'null') }
    return p
  } catch {
    return defaults
  }
}
function useMotion() {
  const [reduced, set] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches)
  useEffect(() => {
    const media = matchMedia('(prefers-reduced-motion: reduce)'),
      update = () => set(media.matches)
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [])
  return reduced
}
async function request(url, options) {
  const r = await fetch(url, options)
  if (!r.ok) {
    const e = await r.json().catch(() => null)
    throw Error(e?.detail || 'Analyzer returned HTTP ' + r.status)
  }
  return r.json()
}
const keyOf = (d) => [d.ip, d.attack_type, d.mitre].join('|')
function lineTime(text) {
  const m = String(text).match(/\[(\d\d?)\/(\w{3})\/(\d{4}):([\d:]+) ([+-]\d{4})\]/)
  if (!m) return 0
  const month = 'JanFebMarAprMayJunJulAugSepOctNovDec'.indexOf(m[2]) / 3
  return (
    Date.parse(
      `${m[3]}-${String(month + 1).padStart(2, '0')}-${m[1].padStart(2, '0')}T${m[4]}${m[5]}`,
    ) || 0
  )
}
function evidence(report) {
  const unique = new Map()
  for (const d of report?.detections || [])
    for (const raw of d.evidence || []) {
      const text = String(raw),
        url = text.match(/"([A-Z]+) (\S+) HTTP\//)?.[2] || (text.startsWith('/') ? text : '')
      const row = { text, ip: d.ip, time: lineTime(text), path: url.split('?')[0], type: d.attack_type }
      unique.set(d.ip + '|' + text, row)
    }
  return [...unique.values()].sort((a, b) => b.time - a.time)
}
function bucket(rows) {
  const map = new Map()
  for (const { time, weight = 1 } of rows)
    if (time) {
      const t = Math.floor(time / 60000) * 60000
      map.set(t, (map.get(t) || 0) + weight)
    }
  return [...map].sort(([a], [b]) => a - b).slice(-30)
}

// Simulation builds only in-memory reports. No requests are sent to a target or to history.
function demoFrame(s, prev, index) {
  const now = Date.now(),
    attack = !!s.severity,
    ip = attack ? '172.28.0.40' : '172.28.0.50'
  const count = (s.id === 5 ? 32 : attack ? 4 : 2) + (index % 4)
  const total = (prev?.total_events || 0) + count
  const path = attack ? s.path : ['/', '/products', '/search', '/help'][index % 4]
  const text = `${ip}   ${s.id === 1 ? 'POST' : 'GET'} ${path}   ${s.status}   ×${count}   ${s.description}`
  const events = [
    { time: now, ip, path, text, type: s.name, weight: count },
    ...(prev?.events || []),
  ].slice(0, 180)
  const d = {
    ip,
    severity: s.severity,
    attack_type: s.name,
    mitre: s.mitre,
    count,
    evidence: [text],
    recommendation: 'Review the simulated pattern against the configured detection rules.',
    time: now,
  }
  const detections = attack ? [d, ...(prev?.detections || [])].slice(0, 180) : []
  return {
    source: 'simulation · ' + s.name,
    events,
    total_events: total,
    unique_ips: 1,
    skipped_lines: 0,
    detections,
    status_counts: { [s.status]: total },
    threat_scores: attack ? { [ip]: { level: s.severity, score: s.score, attack_types: [s.name] } } : {},
  }
}

function useAnalyzer(prefs) {
  const [report, setReport] = useState(null),
    [health, setHealth] = useState(null),
    [runs, setRuns] = useState([]),
    [historyError, setHistoryError] = useState(false)
  const [mode, setMode] = useState('sample'),
    [state, setState] = useState('Loading'),
    [busy, setBusy] = useState(true),
    [error, setError] = useState('')
  const [pause, setPause] = useState(false),
    [speed, setSpeed] = useState(1),
    [scenario, setScenario] = useState(null),
    [signal, setSignal] = useState(null)
  const [alerts, setAlerts] = useState([]),
    [rates, setRates] = useState([]),
    [updated, setUpdated] = useState(0)
  const session = useRef({}),
    serial = useRef(0),
    histSeq = useRef(0),
    healthSeq = useRef(0)
  async function check() {
    const id = ++healthSeq.current
    try {
      const h = await request('/api/health')
      if (id === healthSeq.current) setHealth(h)
    } catch {
      if (id === healthSeq.current) setHealth(false)
    }
  }
  async function history() {
    const id = ++histSeq.current
    try {
      const h = await request('/api/history?limit=' + prefs.limit)
      if (id === histSeq.current) {
        setRuns(h)
        setHistoryError(false)
      }
    } catch {
      if (id === histSeq.current) setHistoryError(true)
    }
  }
  function emit(r, c) {
    if (c !== session.current) return
    if (c.paused) {
      c.pending = r
      return
    }
    const now = Date.now(),
      last = c.last
    const reset = last && r.total_events < last.total_events
    const prev = reset ? null : last
    const old = prev ? c.seen : new Map()
    let newest
    const rows = (r.detections || [])
      .map((d) => {
        const item = old?.get(keyOf(d))
        const changed = !item || item.count < d.count
        const times = (d.evidence || []).map(lineTime).filter(Boolean)
        const time = d.time || (prev && changed ? now : item?.time || Math.max(0, ...times))
        const row = {
          ...d,
          time,
          observed: !!(prev && changed && !d.time) || (!changed && item?.observed),
        }
        if (changed && (!newest || time > newest.time)) newest = row
        return row
      })
      .sort((a, b) => b.time - a.time)
    c.seen = new Map(rows.map((d) => [keyOf(d), d]))
    if (c.demo) newest = rows[0]
    if (newest) setSignal({ id: ++serial.current, severity: newest.severity, time: Date.now() })
    else if (!rows.length) setSignal(null)
    if (c.live) {
      const t = Math.floor(now / 60000) * 60000
      if (!prev) c.bins = new Map([[t, 0]])
      else {
        const start = Math.max(c.minute, t - 29 * 60000)
        for (let k = start; k <= t; k += 60000) if (!c.bins.has(k)) c.bins.set(k, 0)
        c.bins.set(t, (c.bins.get(t) || 0) + r.total_events - prev.total_events)
        if (c.bins.size > 30) c.bins = new Map([...c.bins].slice(-30))
      }
      c.minute = t
      setRates([...c.bins])
    }
    c.last = r
    setAlerts(rows)
    setUpdated(now)
    setReport(r)
    setBusy(false)
    setError('')
  }
  function stop() {
    const c = session.current
    session.current = {}
    c.abort?.abort()
    c.ws?.close()
    clearInterval(c.timer)
  }
  function start(source, file, choice) {
    if (file && (!file.size || file.size > 5242880)) {
      setError('Choose a non-empty log up to 5 MB.')
      return
    }
    stop()
    const c = {
      abort: new AbortController(),
      live: source === 'live',
      demo: source === 'demo',
      index: 0,
    }
    session.current = c
    setMode(source)
    setScenario(choice ? { ...choice } : null)
    setPause(false)
    setBusy(!choice)
    setError('')
    setReport(null)
    setSignal(null)
    setAlerts([])
    setRates([])
    setUpdated(0)
    if (choice) {
      setState('Simulation')
      emit(demoFrame(choice, null, c.index++), c)
      return
    }
    setState(c.live ? 'Connecting' : 'Loading')
    const opts = { signal: c.abort.signal }
    if (file) {
      opts.method = 'POST'
      opts.body = new FormData()
      opts.body.append('file', file)
    }
    request(file ? '/api/analyze/upload' : c.live ? '/api/live' : '/api/analyze/sample', opts)
      .then((r) => {
        if (c !== session.current) return
        if (!c.received) emit(r, c)
        if (!c.live) setState('Ready')
      })
      .catch((e) => {
        if (c === session.current && !c.received) {
          setError(e.message)
          setBusy(false)
          if (!c.live) setState('Unavailable')
        }
      })
    if (!c.live) return
    try {
      const ws = (c.ws = new WebSocket(
        (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws/live',
      ))
      ws.onopen = () => {
        if (c === session.current) setState('Connected')
      }
      ws.onmessage = (e) => {
        if (c !== session.current) return
        try {
          const r = JSON.parse(e.data)
          if (!Array.isArray(r.detections)) throw Error()
          c.received = true
          emit(r, c)
        } catch {
          setError('Invalid WebSocket report. Waiting for the next update.')
        }
      }
      ws.onclose = ws.onerror = () => {
        if (c === session.current) setState('Disconnected')
      }
    } catch {
      setState('Disconnected')
    }
  }
  function toggle() {
    const c = session.current
    c.paused = !pause
    setPause(c.paused)
    if (!c.paused && c.pending) {
      emit(c.pending, c)
      delete c.pending
    }
  }
  useEffect(() => {
    const timer = setTimeout(() => {
      start('sample')
      check()
    }, 0)
    return () => {
      clearTimeout(timer)
      stop()
    }
  }, [])
  useEffect(() => {
    if (!scenario || pause) return
    const c = session.current
    const id = (c.timer = setInterval(() => {
      if (!document.hidden && c === session.current) emit(demoFrame(scenario, c.last, c.index++), c)
    }, 3000 / speed))
    return () => clearInterval(id)
  }, [scenario, pause, speed, mode])
  useEffect(() => {
    if (mode !== 'live' || !prefs.poll) return
    check()
    const id = setInterval(() => {
      if (!document.hidden) check()
    }, 10000)
    return () => clearInterval(id)
  }, [mode, prefs.poll])
  useEffect(() => {
    if (mode !== 'live' || pause || state !== 'Connected') return
    const id = setInterval(() => {
      const c = session.current,
        t = Math.floor(Date.now() / 60000) * 60000
      if (c.live && c.last && t > c.minute) {
        c.bins.set(t, 0)
        c.bins = new Map([...c.bins].slice(-30))
        c.minute = t
        setRates([...c.bins])
      }
    }, 3000)
    return () => clearInterval(id)
  }, [mode, pause, state])
  const logs = useMemo(() => report?.events || evidence(report), [report])
  const scores = useMemo(
    () => Object.entries(report?.threat_scores || {}).sort((a, b) => b[1].score - a[1].score),
    [report],
  )
  return {
    report,
    health,
    runs,
    mode,
    state,
    busy,
    error,
    pause,
    speed,
    scenario,
    signal,
    alerts,
    rates,
    updated,
    historyError,
    logs,
    scores,
    check,
    history,
    toggle,
    setSpeed,
    start,
    setError,
  }
}

function Card({ title, icon: Icon, action, children, extra = '' }) {
  return (
    <section className={'panel ' + extra}>
      <div className="panelTitle">
        <h2>
          {Icon && <Icon />}
          {title}
        </h2>
        {action}
      </div>
      {children}
    </section>
  )
}
function Empty({ children }) {
  return (
    <div className="empty">
      <Info />
      {children}
    </div>
  )
}
function Pill({ level }) {
  return <span className={'pill ' + level}>{level}</span>
}
function Count({ value, motion, opening, skip }) {
  const ref = useRef(null),
    prior = useRef(0)
  useEffect(() => {
    const el = ref.current,
      from = prior.current
    prior.current = value || 0
    if (!motion || value == null || value === from) {
      el.textContent = fmt(value)
      return
    }
    const start = performance.now() + (opening ? 1330 : 0)
    let id
    function step(t) {
      let k = Math.max(0, Math.min(1, (t - start) / 540))
      el.textContent = fmt(Math.round(from + (value - from) * (1 - (1 - k) ** 3)))
      if (k < 1) id = requestAnimationFrame(step)
    }
    id = requestAnimationFrame(step)
    return () => cancelAnimationFrame(id)
  }, [motion, value, skip])
  return <strong ref={ref} aria-label={fmt(value)} />
}
function Metrics({ data: d, motion, opening, skip }) {
  const r = d.report
  const stats = [
    ['Log events', r?.total_events, Layers, '#e01e37'],
    ['Unique IPs', r?.unique_ips, Globe, '#d4d4d8'],
    ['Detections', r && d.alerts.length, ScanLine, '#f97316'],
    ['Critical', r && d.alerts.filter((x) => x.severity === 'Critical').length, ShieldAlert, '#ff2b45'],
  ]
  return (
    <section className="metrics">
      {stats.map(([label, value, Icon, color], j) => (
        <div
          key={label}
          style={{ '--ink': color }}
          className={'panel metric ' + (d.busy ? 'loading' : '')}
        >
          <span className="stamp">
            <Icon />
          </span>
          <div>
            <span>{label}</span>
            <Count value={value} motion={motion} opening={opening} skip={skip} />
          </div>
          <svg viewBox="0 0 96 68" aria-hidden="true">
            {Array.from({ length: 14 }, (_, i) => (
              <path
                key={i}
                d={`M-2 ${65 + i} C 36 ${74 - i * 2} 49 ${-15 + 10 * j + i * 5} 99 ${29 + i * 2 - j * 7}`}
                fill="none"
                stroke="currentColor"
                opacity={0.44 - i * 0.021}
              />
            ))}
          </svg>
        </div>
      ))}
    </section>
  )
}
// Chart.js owns the scale, cursor interaction and easing. Value labels follow the
// actual animated coordinates, so there is no second counter timer to drift.
function Plot({ rows, kind = 'bar', unit, motion, opening, skip }) {
  const canvas = useRef(null)
  const chartRef = useRef(null)
  const started = useRef(performance.now())
  const series = JSON.stringify(rows)
  useEffect(() => {
    const el = canvas.current
    const styles = getComputedStyle(el)
    const token = (k) => styles.getPropertyValue(k).trim()
    const accent = token('--ac'),
      muted = token('--muted'),
      ink = token('--text')
    const bars = kind === 'bar',
      dark = true
    const data = JSON.parse(series)
    const labels = data.map(([k]) => k),
      values = data.map(([, n]) => n)
    const color = (i) => data[i]?.[2] || accent
    const gradient = ({ chart, dataIndex }) => {
      const area = chart.chartArea,
        c = color(dataIndex)
      if (!area) return c
      const g = chart.ctx.createLinearGradient(0, area.top, 0, area.bottom)
      if (bars) {
        g.addColorStop(0, c)
        g.addColorStop(0.64, c + 'cc')
        g.addColorStop(1, c + (dark ? '48' : '60'))
      } else {
        g.addColorStop(0, c + '75')
        g.addColorStop(1, c + '00')
      }
      return g
    }
    const valueLabels = {
      id: 'traceValues',
      afterDatasetsDraw(chart) {
        if (!bars) return
        const {
          ctx,
          scales: { y },
        } = chart
        ctx.save()
        ctx.font = 'bold 12px "JetBrains Mono", monospace'
        ctx.textAlign = 'center'
        ctx.textBaseline = 'bottom'
        chart.getDatasetMeta(0).data.forEach((bar, i) => {
          const value = Math.max(0, Math.min(values[i], Math.round(y.getValueForPixel(bar.y))))
          ctx.fillStyle = bar.active ? color(i) : ink
          ctx.fillText(
            fmt(value),
            bar.x,
            bar.y - 6,
            Math.max(20, chart.chartArea.width / values.length - 3),
          )
        })
        ctx.restore()
      },
    }
    const font = { family: '"JetBrains Mono", monospace', size: 10.5 }
    function init() {
      if (chartRef.current) return
      const wait = opening && !skip ? Math.max(0, 1090 - (performance.now() - started.current)) : 0
      const dataset = bars
        ? {
            data: values,
            backgroundColor: gradient,
            hoverBackgroundColor: (ctx) => color(ctx.dataIndex),
            borderColor: (ctx) => color(ctx.dataIndex),
            borderWidth: { top: 2, right: 0, bottom: 0, left: 0 },
            borderRadius: { topLeft: 8, topRight: 8 },
            maxBarThickness: 52,
            categoryPercentage: 0.78,
            barPercentage: 0.81,
          }
        : {
            data: values,
            borderColor: accent,
            borderWidth: 2.6,
            backgroundColor: gradient,
            fill: 'origin',
            cubicInterpolationMode: 'monotone',
            pointRadius: 4,
            pointHoverRadius: 6,
            pointHitRadius: 14,
            pointBackgroundColor: dark ? '#04291f' : '#ffffff',
            pointBorderColor: accent,
            pointBorderWidth: 2,
            pointHoverBackgroundColor: accent,
            pointHoverBorderColor: ink,
          }
      chartRef.current = new Chart(el, {
        type: kind,
        data: { labels, datasets: [dataset] },
        plugins: [valueLabels],
        options: {
          responsive: true,
          maintainAspectRatio: false,
          devicePixelRatio: Math.min(2, devicePixelRatio),
          layout: { padding: { top: bars ? 22 : 9, left: 3, right: 7 } },
          animation: motion
            ? {
                duration: 700,
                easing: 'easeOutQuart',
                delay: (ctx) =>
                  ctx.type === 'data' && ctx.mode === 'default'
                    ? wait + Math.min(420, ctx.dataIndex * (bars ? 85 : 40))
                    : 0,
              }
            : false,
          transitions: { active: { animation: { duration: motion ? 130 : 0 } } },
          interaction: { mode: 'index', axis: 'x', intersect: false },
          onHover: (_, points) => {
            el.style.cursor = points.length ? 'crosshair' : 'default'
          },
          scales: {
            x: {
              offset: bars || labels.length === 1,
              grid: { display: false },
              border: { display: false },
              ticks: {
                color: muted,
                font,
                maxRotation: 0,
                autoSkip: !bars,
                maxTicksLimit: 6,
                padding: 6,
              },
            },
            y: {
              beginAtZero: true,
              suggestedMax: 1,
              border: { display: false, dash: [4, 5] },
              ticks: { precision: 0, color: muted, font, maxTicksLimit: 5, padding: 8 },
              grid: { drawTicks: false, color: dark ? '#d6ffe916' : '#3554781a' },
            },
          },
          plugins: {
            tooltip: {
              displayColors: false,
              backgroundColor: dark ? '#041912f7' : '#12283ef5',
              borderColor: dark ? '#49efab88' : '#ffffff55',
              borderWidth: 1,
              cornerRadius: 10,
              padding: 12,
              titleColor: '#f4fffa',
              bodyColor: dark ? '#65ffbc' : '#e6eeff',
              titleFont: { family: 'Inter', weight: 'bold', size: 12 },
              bodyFont: { ...font, size: 12 },
              callbacks: {
                title: (items) => (unit === 'responses' ? 'HTTP ' + items[0].label : items[0].label),
                label: (ctx) =>
                  fmt(ctx.parsed.y) + ' ' + (ctx.parsed.y === 1 ? unit.slice(0, -1) : unit),
              },
            },
          },
        },
      })
    }
    const observer = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) {
        init()
        observer.disconnect()
      }
    })
    if (motion) observer.observe(el.parentElement)
    else init()
    return () => {
      observer.disconnect()
      chartRef.current?.destroy()
      chartRef.current = null
    }
  }, [series, kind, unit, motion, skip])
  const [cursor, setCursor] = useState(-1)
  function point(index) {
    const chart = chartRef.current
    if (!chart) return
    const selection = index < 0 ? [] : [{ datasetIndex: 0, index }]
    const p = chart.getDatasetMeta(0).data[index]
    chart.setActiveElements(selection)
    chart.tooltip.setActiveElements(selection, p ? { x: p.x, y: p.y } : { x: 0, y: 0 })
    chart.update('none')
    setCursor(index)
  }
  return (
    <div className="plotScroll">
      <div
        className="plot"
        style={{ minWidth: kind === 'bar' ? Math.max(0, rows.length * 56 + 32) : 0 }}
      >
        <canvas
          ref={canvas}
          tabIndex={0}
          role="img"
          aria-label={unit + ' · ' + rows.map(([k, v]) => k + ' ' + fmt(v)).join(', ')}
          onBlur={() => point(-1)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') point(-1)
            if (!['ArrowLeft', 'ArrowRight'].includes(e.key)) return
            e.preventDefault()
            point(
              ((cursor < 0 && e.key === 'ArrowLeft' ? 0 : Math.min(cursor, rows.length - 1)) +
                (e.key === 'ArrowLeft' ? -1 : 1) +
                rows.length) %
                rows.length,
            )
          }}
        />
      </div>
    </div>
  )
}
const httpMeta = {
  200: ['OK', '#22c55e'],
  201: ['Created', '#22c55e'],
  204: ['No Content', '#22c55e'],
  301: ['Moved', '#a1a1aa'],
  302: ['Found', '#a1a1aa'],
  400: ['Bad Request', '#f59e0b'],
  401: ['Unauthorized', '#e01e37'],
  403: ['Forbidden', '#f59e0b'],
  404: ['Not Found', '#f97316'],
  429: ['Too Many Requests', '#f97316'],
  500: ['Server Error', '#991b1b'],
  502: ['Bad Gateway', '#991b1b'],
  503: ['Unavailable', '#991b1b'],
}
function Distribution({ data: d, status = false }) {
  const rows = status
    ? Object.entries(d.report?.status_counts || {}).sort((a, b) => Number(a[0]) - Number(b[0]))
    : levels.map((level, i) => [
        level,
        d.alerts.filter((a) => a.severity === level).length,
        severityColors[i],
      ])
  const total = rows.reduce((sum, [, v]) => sum + Number(v), 0)
  const max = Math.max(1, ...rows.map(([, v]) => Number(v)))
  let acc = 0
  const R = 52, C = 2 * Math.PI * R
  return (
    <Card
      title={status ? 'HTTP status' : 'Detections by severity'}
      icon={status ? Server : ShieldAlert}
      action={
        <span className="tag">
          {fmt(total)} {status ? 'responses' : 'alerts'}
        </span>
      }
    >
      {d.busy ? (
        <div className="chartLoading" />
      ) : !rows.length ? (
        <Empty>No HTTP codes in this report.</Empty>
      ) : status ? (
        <div className="httpGraph" role="img" aria-label={'HTTP status · ' + rows.map(([k, v]) => k + ' ' + fmt(v)).join(', ')}>
          {rows.map(([code, v]) => {
            const [meaning, color] = httpMeta[code] || ['Status', '#a1a1aa']
            const pct = total ? Math.round((100 * Number(v)) / total) : 0
            return (
              <div className="httpCol" key={code} title={`HTTP ${code} ${meaning} · ${fmt(v)} · ${pct}%`}>
                <b>{fmt(v)}</b>
                <div className="httpTrack">
                  <i style={{ height: Math.max(3, (100 * Number(v)) / max) + '%', background: color }} />
                </div>
                <code>{code}</code>
                <small>{meaning}</small>
                <small>{pct}%</small>
              </div>
            )
          })}
        </div>
      ) : (
        <div className="severityRing">
          <svg viewBox="0 0 140 140" role="img" aria-label={rows.map(([k, v]) => k + ' ' + v).join(', ')}>
            <circle cx="70" cy="70" r={R} className="ringBase" />
            {rows.map(([level, v, color]) => {
              const frac = total ? Number(v) / total : 0
              const el = (
                <circle
                  key={level}
                  cx="70" cy="70" r={R}
                  className="ringSeg"
                  stroke={color}
                  strokeDasharray={`${Math.max(0, frac * C - 3)} ${C}`}
                  strokeDashoffset={-acc * C}
                >
                  <title>{level}: {v} ({total ? Math.round(frac * 100) : 0}%)</title>
                </circle>
              )
              acc += frac
              return el
            })}
            <text x="70" y="68" className="ringTotal">{fmt(total)}</text>
            <text x="70" y="86" className="ringSub">detections</text>
          </svg>
          <ul className="ringLegend">
            {rows.map(([level, v, color]) => (
              <li key={level}>
                <i style={{ background: color }} />
                <span>{level}</span>
                <b>{fmt(v)}</b>
                <small>{total ? Math.round((100 * Number(v)) / total) : 0}%</small>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Card>
  )
}
function Timeline({ data: d, visual }) {
  const live = d.mode === 'live',
    demo = !!d.scenario
  const pts = live ? d.rates : bucket(d.logs.filter((l) => l.path))
  return (
    <Card
      title="Requests per minute"
      icon={ChartNoAxesCombined}
      action={<span className="tag">{live ? 'Observed Δ' : demo ? 'Simulation' : 'Evidence only'}</span>}
    >
      {d.busy ? (
        <div className="chartLoading" />
      ) : pts.length ? (
        <Plot
          kind="line"
          unit={live ? 'events' : 'requests'}
          rows={pts.map(([t, v]) => [stamp(t).slice(0, 5), v])}
          {...visual}
        />
      ) : (
        <Empty>No timed requests in this report.</Empty>
      )}
    </Card>
  )
}
function Meter({ value, max, index, tint, description }) {
  const target = Math.min(100, (100 * value) / Math.max(max, 1))
  return (
    <span className="meter" title={description} style={{ '--tint': tint || 'var(--ac)' }}>
      <i key={target} style={{ width: target + '%', animationDelay: (index % 8) * 60 + 'ms' }} />
    </span>
  )
}

function Scores({ data: d, open, all = false }) {
  return (
    <Card title="Top attacker IPs" icon={Fingerprint} action={<span className="tag">Threat score / 100</span>}>
      <div className="scores gaugeScores">
        {d.scores.slice(0, all ? undefined : 5).map(([ip, s]) => {
          const color = severityColors[Math.max(0, levels.indexOf(s.level))]
          const R = 30, C = 2 * Math.PI * R
          return (
            <button key={ip} onClick={() => open(ip)} title={'Investigate ' + ip}>
              <span className="gauge">
                <svg viewBox="0 0 76 76" aria-hidden="true">
                  <circle cx="38" cy="38" r={R} className="ringBase" />
                  <circle
                    cx="38" cy="38" r={R} className="ringSeg" stroke={color}
                    strokeDasharray={`${(Math.min(100, s.score) / 100) * C} ${C}`}
                  />
                </svg>
                <b>{s.score}</b>
              </span>
              <span className="gaugeInfo">
                <code>{ip}</code>
                <Pill level={s.level} />
                <small>{s.attack_types?.join(' · ') || 'Scored source'}</small>
                <span className="segments" aria-hidden="true">
                  {Array.from({ length: 20 }, (_, i) => (
                    <i key={i} style={i < Math.round(s.score / 5) ? { background: color } : undefined} />
                  ))}
                </span>
              </span>
              <ChevronRight />
            </button>
          )
        })}
        {!d.scores.length && <Empty>No IP risk scores in this report.</Empty>}
      </div>
    </Card>
  )
}
function MoreStats({ data: d, open }) {
  const paths = new Map(),
    tech = new Map()
  d.logs.forEach(({ path, weight = 1 }) => {
    if (path) paths.set(path, (paths.get(path) || 0) + weight)
  })
  d.alerts.forEach((a) => {
    if (a.mitre) tech.set(a.mitre, (tech.get(a.mitre) || 0) + 1)
  })
  return (
    <div className="three">
      <Card title="Top URLs" icon={Link2} action={<small>{d.scenario ? 'Demo' : 'Evidence'}</small>}>
        {[...paths]
          .sort((a, b) => b[1] - a[1])
          .slice(0, 5)
          .map(([path, n], i, sorted) => (
            <div className="url" key={path}>
              <code title={path}>{path}</code>
              <b>
                <Count value={n} motion={d.motion} />
              </b>
              <Meter index={i} value={n} max={sorted[0][1]} description={path + ' · ' + n} />
            </div>
          ))}
        {!paths.size && <Empty>No URL evidence returned.</Empty>}
      </Card>
      <Scores data={d} open={open} />
      <Card title="MITRE ATT&CK" icon={Box} action={<small>Alerts</small>}>
        <div className="heat">
          {[...tech].map(([key, n]) => (
            <div
              key={key}
              title={key}
              style={{ '--hot': 7 + (36 * n) / Math.max(...tech.values()) + '%' }}
            >
              <code>{key.split(' ')[0]}</code>
              <b>{n}</b>
              <small>{key.split(' ').slice(1).join(' ')}</small>
            </div>
          ))}
        </div>
        {!tech.size && <Empty>No techniques mapped.</Empty>}
      </Card>
    </div>
  )
}
function AlertRail({ data: d, inspect, go }) {
  const rows = d.alerts.slice(0, 8)
  const max = Math.max(1, ...rows.map((a) => a.count || 0))
  return (
    <Card
      title="Alert feed"
      icon={Radio}
      extra="feed"
      action={
        <button className="link" onClick={() => go(2)}>
          View all <ArrowUpRight />
        </button>
      }
    >
      <div className="alertChart">
        {rows.map((a, i) => {
          const color = severityColors[Math.max(0, levels.indexOf(a.severity))]
          return (
            <button key={keyOf(a) + i} onClick={() => inspect(a.ip)} title={a.evidence?.at(-1) || a.mitre}>
              <span className="alertHead">
                <Pill level={a.severity} />
                <strong>{a.attack_type}</strong>
                <b style={{ color }}>{fmt(a.count)} {a.count === 1 ? 'hit' : 'hits'}</b>
              </span>
              <span className="alertTrack">
                <i style={{ width: Math.max(2, (100 * (a.count || 0)) / max) + '%', background: color }} />
              </span>
              <span className="alertMeta">
                <code>{a.ip} · {a.mitre}</code>
                <time>{a.time ? stamp(a.time) : 'Untimed'}</time>
              </span>
            </button>
          )
        })}
        {!d.alerts.length && <Empty>{d.busy ? 'Checking report…' : 'No alerts in this source.'}</Empty>}
        {!!rows.length && <div className="alertScale"><span>0</span><span>hits</span><span>{fmt(max)}</span></div>}
      </div>
    </Card>
  )
}
function Ticker({ data: d, motion }) {
  const [i, set] = useState(0)
  useEffect(() => {
    set(0)
  }, [d.updated])
  useEffect(() => {
    if (!motion || d.pause || d.scenario || d.logs.length < 2) return
    const t = setInterval(() => set((n) => n + 1), 3000 / d.speed)
    return () => clearInterval(t)
  }, [motion, d.pause, d.speed, d.scenario, d.logs.length, d.updated])
  const row = d.logs[i % (d.logs.length || 1)]
  return (
    <div className="ticker panel">
      <Terminal />
      <b>{d.scenario ? 'Demo stream' : d.mode === 'live' ? 'Live evidence' : 'Evidence replay'}</b>
      <code key={row?.text} title={row?.text}>
        {row?.text ||
          d.report?.note ||
          (d.report
            ? `${d.report.total_events} events · No evidence excerpts available`
            : 'Waiting for a report…')}
      </code>
    </div>
  )
}
function LogRows({ logs, title = 'Evidence timeline' }) {
  const [limit, set] = useState(30)
  return (
    <Card title={title} icon={Clock3} action={<small>{fmt(logs.length)} rows</small>}>
      {logs.slice(0, limit).map((l, i) => (
        <div className="logRow" key={i}>
          <time>{l.time ? new Date(l.time).toLocaleString() : 'Untimed'}</time>
          <span>{l.type}</span>
          <code>{l.text}</code>
        </div>
      ))}
      {!logs.length && <Empty>No matching evidence excerpts.</Empty>}
      {logs.length > limit && (
        <button className="btn" onClick={() => set(limit + 30)}>
          Show more
        </button>
      )}
    </Card>
  )
}
function Dossier({ data: d, ip, open }) {
  const s = d.report?.threat_scores?.[ip]
  if (!ip)
    return (
      <Card title="Source details" icon={Fingerprint}>
        <Empty>Select a scored IP from a report to investigate.</Empty>
      </Card>
    )
  return (
    <div className="stack">
      <Card title="IP investigation" icon={Fingerprint} action={s && <Pill level={s.level} />}>
        <div className="identity">
          <code>{ip}</code>
          <strong>
            {s?.score ?? '—'}
            <small> / 100</small>
          </strong>
        </div>
        <p>{s?.attack_types?.join(' · ') || 'No current score for this address.'}</p>
        {open && (
          <button className="btn" onClick={() => open(ip)}>
            Open full investigation <ArrowRight />
          </button>
        )}
      </Card>
      <LogRows logs={d.logs.filter((row) => row.ip === ip)} />
    </div>
  )
}
function Incidents({ d, open, initial }) {
  const [severity, set] = useState(initial ? 'Critical' : ''),
    [q, query] = useState(''),
    [limit, more] = useState(25)
  const rows = d.alerts.filter(
    (a) =>
      (!severity || severity === a.severity) &&
      [a.ip, a.attack_type, a.mitre, a.recommendation, ...(a.evidence || [])]
        .join(' ')
        .toLowerCase()
        .includes(q.toLowerCase()),
  )
  return (
    <Card
      title="Incident queue"
      icon={ShieldAlert}
      action={<span className="tag">{rows.length} findings</span>}
    >
      <div className="tools">
        <label>
          <Search />
          <input
            value={q}
            onChange={(e) => query(e.target.value)}
            placeholder="Search IP, evidence or technique"
          />
        </label>
        <select aria-label="Severity" value={severity} onChange={(e) => set(e.target.value)}>
          <option value="">All severities</option>
          {levels.map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
      </div>
      {rows.slice(0, limit).map((a, i) => (
        <details className="incident" key={keyOf(a) + i}>
          <summary>
            <Pill level={a.severity} />
            <b>{a.attack_type}</b>
            <code>{a.ip}</code>
            <span>
              {a.count} {a.count === 1 ? 'hit' : 'hits'}
            </span>
            <ChevronRight />
          </summary>
          <p>
            {a.mitre} · {a.recommendation}
          </p>
          {a.evidence?.map((x, j) => (
            <code key={j}>{x}</code>
          ))}
          <button className="btn" onClick={() => open(a.ip)}>
            Investigate IP <ArrowRight />
          </button>
        </details>
      ))}
      {!rows.length && <Empty>No matching incidents.</Empty>}
      {limit < rows.length && (
        <button className="btn" onClick={() => more(limit + 25)}>
          Load more
        </button>
      )}
    </Card>
  )
}
function Explorer({ d }) {
  const [q, set] = useState('')
  return (
    <div className="stack">
      <div className="tools">
        <label>
          <Search />
          <input placeholder="Filter log evidence" value={q} onChange={(e) => set(e.target.value)} />
        </label>
      </div>
      <LogRows
        logs={d.logs.filter((l) => (l.text + l.ip + l.type).toLowerCase().includes(q.toLowerCase()))}
        title={d.scenario ? 'Simulated traffic' : 'Detection evidence'}
      />
      <HistoryCard d={d} />
    </div>
  )
}
function HistoryCard({ d }) {
  return (
    <Card
      title="Saved analyses"
      icon={History}
      action={
        <button className="link" onClick={d.history}>
          <RefreshCw />
          Refresh
        </button>
      }
    >
      <p>SQLite history · Browser-local time</p>
      {d.historyError ? (
        <Empty>History unavailable. Refresh to retry.</Empty>
      ) : d.runs.length ? (
        <div className="tableBox">
          <table>
            <thead>
              <tr>
                {['Run', 'Date', 'Source', 'Events', 'Detections'].map((x) => (
                  <th key={x}>{x}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {d.runs.map((r) => (
                <tr key={r.id}>
                  <td>#{r.id}</td>
                  <td>{new Date(r.created_at).toLocaleString()}</td>
                  <td>{r.source}</td>
                  <td>{r.total_events}</td>
                  <td>{r.detections}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <Empty>No saved runs yet.</Empty>
      )}
    </Card>
  )
}
function download(report, csv) {
  const columns = ['severity', 'attack_type', 'ip', 'count', 'mitre', 'recommendation']
  const escape = (v) =>
    '"' +
    String(v ?? '')
      .replace(/^\s*[=+@\-\t\r]/, "'$&")
      .replaceAll('"', '""') +
    '"'
  const payload = csv
    ? [
        columns.join(','),
        ...report.detections.map((d) => columns.map((k) => escape(d[k])).join(',')),
      ].join('\r\n')
    : JSON.stringify(report, null, 2)
  const a = document.createElement('a')
  a.href = URL.createObjectURL(
    new Blob([payload], { type: csv ? 'text/csv;charset=utf-8' : 'application/json' }),
  )
  a.download =
    'cybertrace-' + (report.events ? 'simulation-' : '') + (csv ? 'alerts.csv' : 'report.json')
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 2000)
}
function Reports({ d }) {
  return (
    <>
      <Card
        title="Current analysis"
        icon={FileText}
        action={<span className="tag">{d.report?.run_id ? 'Run #' + d.report.run_id : d.state}</span>}
      >
        <p>
          {d.report?.source || d.mode} · {fmt(d.report?.total_events)} events ·{' '}
          {fmt(d.report?.skipped_lines)} skipped · {fmt(d.report?.unique_ips)} unique IPs
        </p>
        <div className="actions">
          <button className="btn primary" disabled={!d.report} onClick={() => download(d.report, false)}>
            <Download />
            Report JSON
          </button>
          <button className="btn" disabled={!d.report} onClick={() => download(d.report, true)}>
            <Download />
            Detections CSV
          </button>
        </div>
      </Card>
      <HistoryCard d={d} />
    </>
  )
}

function Settings({ d, prefs, set, reduced }) {
  const change = (k, v) => set((p) => ({ ...p, [k]: v }))
  const toggle = (key, title, desc, disabled = false) => (
    <button
      role="switch"
      aria-checked={!!prefs[key] && !disabled}
      disabled={disabled}
      className="switch"
      onClick={() => change(key, !prefs[key])}
    >
      <span>
        <b>{title}</b>
        <small>{desc}</small>
      </span>
      <i />
    </button>
  )
  return (
    <>
      <div className="two">
        <Card title="Appearance" icon={Eye} action={<button onClick={() => set(defaults)} className="link"><RotateCcw />Reset</button>}>
          {toggle(
            'motion',
            'Animated workspace',
            reduced
              ? 'Reduced motion is enabled on this device.'
              : 'Camera drift, packet flow and transitions',
            reduced,
          )}
          {toggle('compact', 'Compact layout', 'Tighter tables and panels')}
        </Card>
        <Card title="Monitoring" icon={Radio}>
          {toggle('poll', 'Refresh health', 'Check FastAPI every 10 seconds in live mode.')}
          <p>
            Socket · <code>/ws/live</code>
          </p>
          <p>Live log · {d.health ? (d.health.live_log_exists ? 'Available' : 'Absent') : 'Unknown'}</p>
          <button className="btn" onClick={d.check}>
            <RefreshCw />
            Check health
          </button>
        </Card>
        <Card title="Detections" icon={Filter}>
          {toggle('critical', 'Critical first view', 'Open the queue filtered to critical alerts.')}
          <p>Detection thresholds are controlled by the backend. Totals include every severity.</p>
        </Card>
        <Card title="Data & storage" icon={Database}>
          <label className="row">
            History limit
            <select value={prefs.limit} onChange={(e) => change('limit', Number(e.target.value))}>
              {[10, 20, 40, 100].map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </label>
          <p>SQLite · Local history</p>
          <p>
            Supabase ·{' '}
            {d.health
              ? d.health.supabase_configured
                ? 'URL configured, sync unverified'
                : 'Optional, unconfigured'
              : 'Unknown'}
          </p>
          <p>Only preferences are saved in this browser.</p>
        </Card>
      </div>
    </>
  )
}
function Scenarios({ d, play, full = false }) {
  return (
    <div className={full ? 'scenarioGrid' : 'scenarioStrip'}>
      {scenarios.map((s) => (
        <button
          key={s.id}
          className={full ? 'scenarioCard' : 'btn'}
          aria-pressed={s.id === d.scenario?.id}
          onClick={() => play(s)}
          style={{ '--orb': severityColors[levels.indexOf(s.severity)] || '#03ae9a' }}
        >
          {full ? (
            <>
              <div className="mini">
                <i />
                <span>
                  <s.Icon />
                </span>
                <span>
                  <Globe />
                </span>
              </div>
              <strong>
                {s.name}
                <Play />
              </strong>
              <small>{s.description}</small>
            </>
          ) : (
            <>
              <s.Icon />
              {s.name}
            </>
          )}
        </button>
      ))}
    </div>
  )
}
function CommandMenu({ close, go, investigate, addresses, upload }) {
  const modal = useRef(),
    [query, setQuery] = useState(''),
    [index, highlight] = useState(0)
  const items = [
    ...pages.map((name, i) => [name, 'Page', navIcons[i], () => go(i)]),
    ['Upload log', 'Action', Upload, upload],
    ...addresses.map(([ip]) => [ip, 'IP investigation', Fingerprint, () => investigate(ip)]),
  ]
    .filter(([label, group]) => (label + ' ' + group).toLowerCase().includes(query.trim().toLowerCase()))
    .slice(0, 40)
  useEffect(() => {
    const el = modal.current
    el.showModal()
    el.querySelector('input').focus()
    return () => el.close()
  }, [])
  const active = Math.min(index, items.length - 1)
  useEffect(() => {
    modal.current.querySelector('[aria-selected=true]')?.scrollIntoView({ block: 'nearest' })
  }, [active])
  function choose(i) {
    if (!items[i]) return
    close()
    items[i][3]()
  }
  return (
    <dialog
      ref={modal}
      aria-label="Quick search"
      onCancel={close}
      className="palette"
      onClick={(e) => {
        if (e.target === modal.current) close()
      }}
    >
      <section>
        <div className="commandInput">
          <Search />
          <input
            role="combobox"
            aria-label="Find a page or IP"
            aria-controls="commands"
            aria-expanded="true"
            aria-activedescendant={active >= 0 ? 'cmd-' + active : undefined}
            value={query}
            placeholder="Find a page or IP…"
            onChange={(e) => {
              setQuery(e.target.value)
              highlight(0)
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') choose(active)
              if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && items.length) {
                e.preventDefault()
                highlight((active + items.length + (e.key === 'ArrowDown' ? 1 : -1)) % items.length)
              }
            }}
          />
          <button onClick={close} aria-label="Close search">
            <X />
          </button>
        </div>
        <div role="listbox" id="commands">
          {items.map(([label, group, Icon], i) => (
            <button
              tabIndex={-1}
              role="option"
              aria-selected={active === i}
              key={group + label}
              id={'cmd-' + i}
              onClick={() => choose(i)}
            >
              <Icon />
              {label}
              <small>{group}</small>
            </button>
          ))}
          {!items.length && <Empty>No matches in the current workspace.</Empty>}
        </div>
        <div className="shortcuts">↑ ↓ Navigate · Enter Select · Esc Close</div>
      </section>
    </dialog>
  )
}


// Layered-triangle CYBER TRACE mark (transparent, no tile/box), recreated as SVG
// from the approved reference artwork so no binary asset is needed.
function LogoMark({ size = 34 }) {
  return (
    <svg className="logoMark" width={size} height={size} viewBox="0 0 100 92" aria-hidden="true">
      <g fill="none" stroke="#e01e37" strokeLinejoin="round">
        <path d="M50 4 L96 86 L78 86 L50 34 L22 86 L4 86 Z" fill="#e01e37" stroke="none" opacity="0.95" />
        <path d="M50 22 L82 80 L70 80 L50 44 L30 80 L18 80 Z" fill="#0a0a0b" stroke="none" />
        <path d="M50 34 L72 74 L62 74 L50 52 L38 74 L28 74 Z" fill="#ff2b45" stroke="none" />
        <path d="M50 50 L62 70 L38 70 Z" fill="#0a0a0b" stroke="none" />
        <path d="M14 86 H86" strokeWidth="5" />
        <path d="M30 60 l6 -3 M64 57 l6 3" stroke="#fff" strokeWidth="2.4" opacity="0.75" />
      </g>
    </svg>
  )
}

// Interactive 3D globe: dotted sphere with depth shading, lat/long lines,
// pulsing red nodes, red arcs and tilted orbit rings with satellites.
// Drag/touch to rotate; pauses off-screen; static frame for reduced motion.
function Globe3D({ motion }) {
  const ref = useRef(null)
  useEffect(() => {
    const canvas = ref.current
    const ctx = canvas.getContext('2d')
    let raf, visible = true, destroyed = false
    let rot = 0.6, tilt = 0.42, vel = 0.007, dragging = false, lastX = 0, lastY = 0
    let parX = 0, parY = 0
    const pts = []
    for (let lat = -75; lat <= 75; lat += 7.5)
      for (let lon = 0; lon < 360; lon += 7.5) {
        const la = (lat * Math.PI) / 180, lo = (lon * Math.PI) / 180
        pts.push([Math.cos(la) * Math.cos(lo), Math.sin(la), Math.cos(la) * Math.sin(lo)])
      }
    const nodes = [[0.4, 0.5], [2.2, 0.2], [3.6, -0.35], [5.1, 0.65], [1.2, -0.6], [4.4, 0.1]].map(
      ([lo, la]) => [Math.cos(la) * Math.cos(lo), Math.sin(la), Math.cos(la) * Math.sin(lo)],
    )
    function project([x, y, z], R, cx, cy) {
      const cr = Math.cos(rot), sr = Math.sin(rot)
      let X = x * cr + z * sr, Z = -x * sr + z * cr, Y = y
      const ct = Math.cos(tilt), st = Math.sin(tilt)
      const Y2 = Y * ct - Z * st, Z2 = Y * st + Z * ct
      return [cx + X * R, cy - Y2 * R, Z2]
    }
    function draw(now) {
      const w = canvas.clientWidth, h = canvas.clientHeight
      if (!w || !h) return
      const dpr = Math.min(2, devicePixelRatio || 1)
      if (canvas.width !== w * dpr) { canvas.width = w * dpr; canvas.height = h * dpr }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, w, h)
      const R = Math.min(w, h) * 0.36, cx = w / 2 + parX * 10, cy = h / 2 + parY * 8
      // orbit rings (behind half, then front half via depth split)
      const rings = [
        { rx: R * 1.42, ry: R * 0.42, a: -0.32, col: 'rgba(224,30,55,0.85)', sat: 0.0016, ph: 0 },
        { rx: R * 1.58, ry: R * 0.5, a: 0.24, col: 'rgba(212,212,216,0.4)', sat: -0.0011, ph: 2.4 },
      ]
      const ringPt = (r, t) => {
        const x = Math.cos(t) * r.rx, y = Math.sin(t) * r.ry
        return [cx + x * Math.cos(r.a) - y * Math.sin(r.a), cy + x * Math.sin(r.a) + y * Math.cos(r.a), Math.sin(t)]
      }
      for (const r of rings) {
        ctx.strokeStyle = r.col; ctx.lineWidth = 1.2; ctx.beginPath()
        for (let t = Math.PI; t <= Math.PI * 2.01; t += 0.05) {
          const [x, y] = ringPt(r, t); t === Math.PI ? ctx.moveTo(x, y) : ctx.lineTo(x, y)
        }
        ctx.stroke()
      }
      // lat/long lines
      ctx.lineWidth = 0.6
      for (let lat = -60; lat <= 60; lat += 30) {
        ctx.strokeStyle = 'rgba(212,212,216,0.16)'; ctx.beginPath()
        for (let lon = 0; lon <= 360; lon += 6) {
          const la = (lat * Math.PI) / 180, lo = (lon * Math.PI) / 180
          const [x, y, z] = project([Math.cos(la) * Math.cos(lo), Math.sin(la), Math.cos(la) * Math.sin(lo)], R, cx, cy)
          if (z < -0.05) continue
          lon === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)
        }
        ctx.stroke()
      }
      // dotted sphere, depth shaded
      for (const p of pts) {
        const [x, y, z] = project(p, R, cx, cy)
        const front = (z + 1) / 2
        ctx.fillStyle = `rgba(228,228,231,${0.08 + front * 0.62})`
        ctx.beginPath(); ctx.arc(x, y, 0.7 + front * 1.5, 0, 7); ctx.fill()
      }
      // red arcs between nodes
      ctx.strokeStyle = 'rgba(224,30,55,0.55)'; ctx.lineWidth = 1.1
      for (let i = 0; i < nodes.length; i++) {
        const a = project(nodes[i], R, cx, cy), b = project(nodes[(i + 2) % nodes.length], R, cx, cy)
        if (a[2] < 0 || b[2] < 0) continue
        ctx.beginPath(); ctx.moveTo(a[0], a[1])
        ctx.quadraticCurveTo((a[0] + b[0]) / 2, Math.min(a[1], b[1]) - R * 0.35, b[0], b[1]); ctx.stroke()
      }
      // pulsing red nodes
      nodes.forEach((n, i) => {
        const [x, y, z] = project(n, R, cx, cy)
        if (z < -0.1) return
        const pulse = motion ? 1 + 0.45 * Math.sin(now / 480 + i * 1.7) : 1
        ctx.fillStyle = 'rgba(255,43,69,0.28)'
        ctx.beginPath(); ctx.arc(x, y, 7 * pulse, 0, 7); ctx.fill()
        ctx.fillStyle = '#ff2b45'
        ctx.beginPath(); ctx.arc(x, y, 2.6, 0, 7); ctx.fill()
      })
      for (const r of rings) {
        ctx.strokeStyle = r.col; ctx.lineWidth = 1.2; ctx.beginPath()
        for (let t = 0; t <= Math.PI + 0.01; t += 0.05) {
          const [x, y] = ringPt(r, t); t === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)
        }
        ctx.stroke()
        const t = r.ph + (motion ? now * r.sat : 0)
        const [sx, sy] = ringPt(r, t)
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(sx, sy, 2.6, 0, 7); ctx.fill()
        ctx.fillStyle = '#e01e37'; ctx.beginPath(); ctx.arc(sx, sy, 1.5, 0, 7); ctx.fill()
      }
    }
    function frame(now) {
      if (destroyed) return
      if (visible && !document.hidden) {
        if (motion && !dragging) { rot += vel; vel += (0.007 - vel) * 0.02 }
        draw(now)
      }
      raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting })
    io.observe(canvas)
    const down = (e) => { dragging = true; lastX = e.clientX; lastY = e.clientY; canvas.setPointerCapture?.(e.pointerId) }
    const move = (e) => {
      const rect = canvas.getBoundingClientRect()
      parX = ((e.clientX - rect.left) / rect.width - 0.5) * 2
      parY = ((e.clientY - rect.top) / rect.height - 0.5) * 2
      if (!dragging) return
      rot += (e.clientX - lastX) * 0.008
      tilt = Math.max(-0.2, Math.min(1.1, tilt + (e.clientY - lastY) * 0.005))
      vel = (e.clientX - lastX) * 0.0006
      lastX = e.clientX; lastY = e.clientY
      if (!motion) draw(performance.now())
    }
    const up = () => { dragging = false }
    canvas.addEventListener('pointerdown', down)
    canvas.addEventListener('pointermove', move)
    canvas.addEventListener('pointerup', up)
    canvas.addEventListener('pointercancel', up)
    return () => {
      destroyed = true; cancelAnimationFrame(raf); io.disconnect()
      canvas.removeEventListener('pointerdown', down)
      canvas.removeEventListener('pointermove', move)
      canvas.removeEventListener('pointerup', up)
      canvas.removeEventListener('pointercancel', up)
    }
  }, [motion])
  return <canvas ref={ref} className="globe3d" aria-label="Interactive 3D globe. Drag to rotate." role="img" />
}

function Hero({ d, go, motion }) {
  return (
    <section className="hero">
      <div className="heroLeft">
        <span className="heroLabel">AI LOG SECURITY</span>
        <h2>See every attack pattern in your logs.</h2>
        <ul className="heroChecks">
          <li><Check /> Brute force, SQL injection &amp; XSS detection</li>
          <li><Check /> Threat score for every source IP</li>
          <li><Check /> MITRE ATT&amp;CK mapping with evidence</li>
        </ul>
      </div>
      <Globe3D motion={motion} />
      <div className="heroRight">
        <p>
          CYBER TRACE reads web and auth logs, scores risky IPs from 0–100 and shows the
          evidence — detection only, it never blocks traffic.
        </p>
        <div className="actions">
          <button className="btn primary" onClick={() => go(2)}>View detections</button>
          <button className="btn outline" onClick={() => go(1)}>Live monitor</button>
        </div>
        <small>{d.scenario ? 'Simulation · ' + d.scenario.name : d.mode === 'live' ? 'Live WebSocket' : 'Sample log'} · {d.state}</small>
      </div>
    </section>
  )
}
function Landing({ enter, motion, d }) {
  const cursorRef = useRef(null), ringRef = useRef(null), glowRef = useRef(null)
  useEffect(() => {
    if (matchMedia('(pointer: coarse)').matches) return
    let x = innerWidth / 2, y = innerHeight / 2, rx = x, ry = y, raf
    const move = (e) => {
      x = e.clientX; y = e.clientY
      const hot = e.target.closest('button, a, canvas, [role="button"]')
      ringRef.current?.classList.toggle('hot', !!hot)
      if (cursorRef.current) cursorRef.current.style.transform = `translate(${x}px,${y}px)`
      if (glowRef.current) glowRef.current.style.transform = `translate(${x - 260}px,${y - 260}px)`
    }
    const loop = () => {
      rx += (x - rx) * 0.16; ry += (y - ry) * 0.16
      if (ringRef.current) ringRef.current.style.transform = `translate(${rx}px,${ry}px)`
      raf = requestAnimationFrame(loop)
    }
    addEventListener('pointermove', move); raf = requestAnimationFrame(loop)
    const io = new IntersectionObserver((es) => es.forEach((e) => e.isIntersecting && e.target.classList.add('in')), { threshold: 0.18 })
    document.querySelectorAll('.reveal').forEach((el) => io.observe(el))
    return () => { removeEventListener('pointermove', move); cancelAnimationFrame(raf); io.disconnect() }
  }, [])
  const stats = [
    [d?.report?.total_events ?? 33, 'log events analysed'],
    [d?.report?.unique_ips ?? 5, 'unique source IPs'],
    [d?.alerts?.length ?? 7, 'detections found'],
    ['0–100', 'threat score per IP'],
  ]
  const detects = [
    ['Brute force', 'Repeated failed logins from one IP, scored by speed and volume.'],
    ['SQL injection', 'Database attack payloads hidden in URLs and search fields.'],
    ['Cross-site scripting', 'Script injection attempts in requests, decoded before matching.'],
    ['Directory traversal', 'Path escapes like ../../ trying to read files outside the site.'],
    ['Sensitive-file probing', 'Scans for .env, config, backup and admin paths.'],
    ['Scanner & flooding', 'Known scanner tools and request floods, capped in the local lab.'],
  ]
  const steps = [
    ['Website writes logs', 'Demo site in Docker records every request in access.log.'],
    ['Analyzer watches live', 'Parser normalises each line and runs detection rules.'],
    ['IP gets a threat score', 'Correlation + MITRE ATT&CK mapping, evidence attached.'],
    ['Dashboard + report', 'Alerts, charts, investigation and JSON/CSV export.'],
  ]
  return (
    <div className="landing">
      <div className="cursorGlow" ref={glowRef} aria-hidden="true" />
      <div className="cursorDot" ref={cursorRef} aria-hidden="true" />
      <div className="cursorRing" ref={ringRef} aria-hidden="true" />
      <header className="landingTop">
        <span className="landingBrand"><LogoMark /> CYBER <span>TRACE</span></span>
        <button className="btn outline magnet" onClick={() => enter(0)}>Open dashboard <ArrowRight /></button>
      </header>
      <section className="landingHero">
        <div className="landingLeft">
          <span className="heroLabel">AI LOG SECURITY</span>
          <h1>Detect attacks<br />hiding<br />in your <span>logs.</span></h1>
          <ul className="landingChecks">
            <li><Check /> Log analysis</li>
            <li><Check /> Threat scoring</li>
            <li><Check /> MITRE ATT&amp;CK mapping</li>
          </ul>
        </div>
        <Globe3D motion />
        <div className="landingRight">
          <p>CYBER TRACE reads website logs, finds attack patterns, gives each attacker IP a threat score, and shows everything in one simple dashboard.</p>
          <div className="landingActions">
            <button className="btn primary magnet" onClick={() => enter(2)}>View detections <ArrowRight /></button>
            <button className="btn outline magnet" onClick={() => enter(1)}>Live monitor <ArrowRight /></button>
          </div>
          <small className="landingHint">Drag the globe · Scroll for details</small>
        </div>
      </section>
      <section className="landingStats reveal">
        {stats.map(([v, label]) => <span key={label}><b>{v}</b><small>{label}</small></span>)}
      </section>
      <section className="landingSection reveal">
        <span className="heroLabel">WHAT IT DETECTS</span>
        <h2>Attack patterns, caught from plain log lines.</h2>
        <div className="landingCards">
          {detects.map(([t, body]) => <article key={t}><h3>{t}</h3><p>{body}</p></article>)}
        </div>
      </section>
      <section className="landingSection reveal">
        <span className="heroLabel">HOW IT WORKS</span>
        <h2>From raw log to evidence in four steps.</h2>
        <ol className="landingSteps">
          {steps.map(([t, body], i) => <li key={t}><b>{i + 1}</b><div><h3>{t}</h3><p>{body}</p></div></li>)}
        </ol>
        <p className="landingNote">Detection only — CYBER TRACE shows evidence and the recommended fix, it never blocks traffic blindly. Attack simulation runs in the local Docker lab only.</p>
        <button className="btn primary magnet landingCta" onClick={() => enter(0)}>Enter CYBER TRACE <ArrowRight /></button>
      </section>
      <footer className="landingFoot">
        <span><LogoMark size={18} /> CYBER TRACE · Mini-SIEM</span>
        <span>FastAPI · React · Three.js · SQLite</span>
      </footer>
    </div>
  )
}

function TrustStrip({ d }) {
  const stats = [
    [fmt(d.report?.total_events), 'log events analysed'],
    [fmt(d.report?.unique_ips), 'unique source IPs'],
    [fmt(d.report ? d.alerts.length : null), 'detections found'],
    [fmt(d.report ? d.alerts.filter((a) => a.severity === 'Critical').length : null), 'critical alerts'],
  ]
  return (
    <section className="trustStrip">
      <h2>Trusted signals from your own logs</h2>
      <div>
        {stats.map(([v, label]) => (
          <span key={label}><b>{v}</b><small>{label}</small></span>
        ))}
      </div>
    </section>
  )
}
function Flowchart() {
  const steps = ['Attack traffic', 'Demo website', 'access.log + auth.log', 'Analyzer + threat score', 'Dashboard + report']
  return (
    <Card title="How it works" icon={Activity}>
      <ol className="flowchart">
        {steps.map((step, i) => (
          <li key={step}>
            <span className="flowBox"><b>{i + 1}</b>{step}</span>
            {i < steps.length - 1 && <ArrowRight className="flowArrow" aria-hidden="true" />}
          </li>
        ))}
      </ol>
    </Card>
  )
}

export default function App() {
  const [prefs, setPrefs] = useState(preferences),
    reduced = useMotion(),
    motion = prefs.motion && !reduced
  const opening = false,
    skipped = true
  const [page, setPage] = useState(0),
    [menu, setMenu] = useState(false),
    [focus, setFocus] = useState(null),
    [drawer, setDrawer] = useState(''),
    [ip, setIP] = useState('')
  const [commands, setCommands] = useState(false)
  const [entered, setEntered] = useState(false)
  const visual = { motion, opening, skip: skipped }
  useEffect(() => {
    const key = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setMenu(false)
        setCommands((v) => !v)
      }
    }
    document.addEventListener('keydown', key)
    return () => document.removeEventListener('keydown', key)
  }, [opening])
  const file = useRef(),
    dialog = useRef()
  const d = { ...useAnalyzer(prefs), motion },
    demo = d.scenario,
    live = d.mode === 'live'
  useEffect(() => {
    try {
      localStorage.setItem('cybertrace-preferences-v2', JSON.stringify(prefs))
    } catch {}
  }, [prefs])
  useEffect(() => {
    const fn = (e) => {
      if (e.key === 'Escape' && !document.querySelector('dialog[open]')) {
        setDrawer('')
        setMenu(false)
        setFocus(null)
      }
    }
    window.addEventListener('keydown', fn)
    return () => window.removeEventListener('keydown', fn)
  }, [])
  useEffect(() => {
    if ([4, 6].includes(page)) d.history()
  }, [page, d.report?.run_id, prefs.limit])
  useEffect(() => {
    if (drawer) dialog.current?.focus({ preventScroll: true })
  }, [drawer])
  function go(n) {
    setPage(n)
    setMenu(false)
    setDrawer('')
    setFocus(null)
    window.scrollTo(0, 0)
  }
  function investigate(address) {
    setIP(address)
    go(3)
  }
  function inspect(address) {
    setFocus(0)
    setDrawer(address)
    const stage = document.querySelector('.stage')
    if (
      stage &&
      (stage.getBoundingClientRect().top < 0 || stage.getBoundingClientRect().top > innerHeight * 0.34)
    )
      stage.scrollIntoView({ block: 'start', behavior: motion ? 'smooth' : 'instant' })
  }
  function select(mode, file, scenario) {
    setDrawer('')
    setIP('')
    setFocus(null)
    d.start(mode, file, scenario)
  }
  function play(s) {
    select('demo', null, s)
  }
  const current = d.scores.some(([addr]) => addr === ip) ? ip : d.scores[0]?.[0]
  const graph = (
    <NetworkScene
      {...{
        motion,
        dark: true,
        focus,
        setFocus,
        scenario: demo,
        skip: skipped,
        intro: opening,
        signal: d.signal,
        pause: d.pause,
        speed: d.speed,
        health: d.health,
        traffic: !!d.report?.total_events,
      }}
    >
      {page === 1 && (
        <div className="scenarios">
          <div className="row">
            <b>
              <FlaskConical />
              Scenario playback
            </b>
            <small>Local simulation</small>
          </div>
          <Scenarios d={d} play={play} />
        </div>
      )}
    </NetworkScene>
  )
  const player = (
    <div className="player">
      <button className="btn" onClick={d.toggle} aria-label={d.pause ? 'Resume stream' : 'Pause stream'}>
        {d.pause ? <Play /> : <Pause />}
        {d.pause ? 'Resume' : 'Pause'}
      </button>
      <select
        value={d.speed}
        onChange={(e) => d.setSpeed(Number(e.target.value))}
        aria-label="Playback speed"
        title="Visual and demo speed. Live server cadence stays unchanged."
      >
        {[0.5, 1, 1.5, 2].map((x) => (
          <option key={x} value={x}>
            {x}×
          </option>
        ))}
      </select>
    </div>
  )
  if (!entered)
    return <Landing motion={motion} d={d} enter={(n) => { setEntered(true); go(n) }} />
  return (
    <div
      className="workspace"
      data-motion={motion}
      data-compact={prefs.compact}
    >
      {commands && (
        <CommandMenu
          close={() => setCommands(false)}
          addresses={d.scores}
          go={go}
          investigate={investigate}
          upload={() => file.current.click()}
        />
      )}
      <div className="shell">
        {menu && (
          <button className="veil" aria-label="Close navigation" onClick={() => setMenu(false)} />
        )}
        <aside className={'sidebar panel ' + (menu ? 'open' : '')}>
          <div className="brand" role="button" tabIndex={0} title="Back to landing page" onClick={() => setEntered(false)} onKeyDown={(e) => e.key === 'Enter' && setEntered(false)}>
            <LogoMark />
            <b>
              CYBER <span>TRACE</span>
            </b>
            <button
              className="square mobile right"
              aria-label="Close menu"
              onClick={() => setMenu(false)}
            >
              <X />
            </button>
          </div>
          <nav>
            {pages.map((name, i) => {
              const Icon = navIcons[i]
              return (
                <div key={name}>
                  {[0, 2, 5].includes(i) && (
                    <small>{i === 0 ? 'Monitor' : i === 2 ? 'Investigate' : 'Workspace'}</small>
                  )}
                  <button aria-current={page === i ? 'page' : undefined} onClick={() => go(i)}>
                    <Icon />
                    {name}
                    {i === 2 && d.alerts.length > 0 ? <b>{d.alerts.length}</b> : null}
                  </button>
                </div>
              )
            })}
          </nav>
          <div className="sideBottom">
            <div className="health">
              <i className={'status ' + (d.health ? 'green' : '')} />
              <div>
                {d.health ? 'API online' : d.health === false ? 'API offline' : 'Checking API'}
                <small>FastAPI · SQLite</small>
              </div>
              <Server />
            </div>
          </div>
        </aside>
        <main>
          <header className="topbar">
            <button className="square mobile" onClick={() => setMenu(true)} aria-label="Open navigation">
              <Menu />
            </button>
            <div className="headline">
              <h1>{page === 0 ? 'Security overview' : pages[page]}</h1>
              <div className="subtitle">
                <i
                  className={
                    'status ' +
                    (demo ? 'orange' : d.state === 'Ready' || d.state === 'Connected' ? 'green' : '')
                  }
                />
                {demo
                  ? 'Simulation'
                  : live
                    ? 'WebSocket'
                    : d.mode === 'upload'
                      ? 'Uploaded log'
                      : 'Sample log'}{' '}
                · {d.pause ? 'Paused · ' : ''}
                {demo ? demo.name : d.state}
                {d.updated ? ' · ' + stamp(d.updated) : ''}
              </div>
            </div>
            <button
              className="commandOpen"
              aria-label="Open quick search"
              title="Quick search (Ctrl or ⌘ + K)"
              onClick={() => setCommands(true)}
            >
              <Search />
              <span>Search</span>
              <kbd>{/Mac|iPhone|iPad/.test(navigator.platform) ? '⌘ K' : 'Ctrl K'}</kbd>
            </button>
            <div className="sources">
              <div className="segment">
                <button aria-pressed={d.mode === 'sample'} onClick={() => select('sample')}>
                  <Database />
                  Sample
                </button>
                <button aria-pressed={live} onClick={() => select('live')} title="Live WebSocket">
                  <Radio />
                  Live<span> WebSocket</span>
                </button>
              </div>
              <button className="btn primary" onClick={() => file.current.click()}>
                <Upload />
                Upload<span> log</span>
              </button>
              <input
                type="file"
                hidden
                ref={file}
                accept=".log,.txt,.gz"
                onChange={(e) => {
                  const f = e.target.files?.[0]
                  e.target.value = ''
                  if (f) select('upload', f)
                }}
              />
            </div>
          </header>
          {d.error && (
            <div className="notice error" role="alert">
              <TriangleAlert />
              {d.error}
              <button className="link right" onClick={() => d.setError('')}>
                <X />
              </button>
            </div>
          )}
          {live &&
            (d.state === 'Disconnected' ||
              d.report?.note ||
              (!d.report?.total_events && !d.busy && !d.health?.live_log_exists)) && (
              <div className="notice">
                <Info />
                <span>
                  {d.state === 'Disconnected'
                    ? 'WebSocket disconnected. Last received data stays visible.'
                    : d.report?.note || 'No live traffic available.'}
                </span>
                <button className="link" onClick={() => select('live')}>
                  Reconnect
                </button>
                <button className="link" onClick={() => play(scenarios[0])}>
                  Play demo
                </button>
              </div>
            )}
          {(demo || page === 1 || page === 5 || live) && (
            <div className={'transport ' + (demo ? 'demo' : '')}>
              <div>
                {demo ? (
                  <>
                    <FlaskConical />
                    <b>Simulation · {demo.name}</b>
                    <button className="link" onClick={() => select('sample')}>
                      End demo
                    </button>
                  </>
                ) : (
                  <>
                    <Activity />
                    <b>
                      {live
                        ? 'Live reports'
                        : d.mode === 'upload'
                          ? 'Upload analysis'
                          : 'Sample analysis'}
                    </b>
                    <small>{live ? 'Speed affects visuals only' : 'Report evidence replay'}</small>
                  </>
                )}
              </div>
              {player}
            </div>
          )}
          <div className="stack content" key={page}>
            {[1, 5].includes(page) && (
              <Metrics data={d} motion={motion} opening={opening} skip={skipped} />
            )}
            {page === 0 && (
              <>
                <Hero d={d} go={go} motion={motion} />
                <TrustStrip d={d} />
                <Metrics data={d} motion={motion} opening={opening} skip={skipped} />
                <Flowchart />
                <div className="analytics">
                  <Distribution visual={visual} data={d} />
                  <Distribution visual={visual} data={d} status />
                </div>
                <div className="two">
                  <AlertRail data={d} inspect={inspect} go={go} />
                  <Scores data={d} open={investigate} />
                </div>
                {graph}
                <Timeline visual={visual} data={d} />
              </>
            )}
            {page === 1 && (
              <>
                <div className="monitor">
                  {graph}
                  <AlertRail data={d} inspect={inspect} go={go} />
                </div>
                <Ticker data={d} motion={motion} />
                <div className="analytics">
                  <Timeline visual={visual} data={d} />
                  <Distribution visual={visual} data={d} status />
                </div>
                <MoreStats data={d} open={investigate} />
              </>
            )}
            {page === 2 && (
              <>
                <div className="two">
                  <Distribution data={d} visual={visual} />
                  <Distribution data={d} visual={visual} status />
                </div>
                <Incidents d={d} initial={prefs.critical} open={investigate} />
                <MoreStats data={d} open={investigate} />
              </>
            )}
            {page === 3 && (
              <div className="two investigate">
                <Scores data={d} all open={setIP} />
                <Dossier data={d} ip={current} />
              </div>
            )}
            {page === 4 && <Explorer d={d} />}
            {page === 5 && (
              <>
                <Card
                  title="Scenario studio"
                  icon={FlaskConical}
                  action={<span className="tag">Local simulation</span>}
                >
                  <p>
                    Choose a playback to animate the network and review synthetic reports. No traffic
                    leaves this browser.
                  </p>
                  <Scenarios full d={d} play={play} />
                </Card>
                {graph}
                <Ticker data={d} motion={motion} />
                <button className="btn" onClick={() => go(1)}>
                  Open Live Monitor <ArrowRight />
                </button>
              </>
            )}
            {page === 6 && (
              <>
                <Reports d={d} />
                <div className="two">
                  <Distribution data={d} visual={visual} />
                  <Distribution data={d} visual={visual} status />
                </div>
              </>
            )}
            {page === 7 && <Settings {...{ d, prefs, set: setPrefs, reduced }} />}
          </div>
          <footer>
            <span>
              <LogoMark size={18} />
              CYBER TRACE · Mini-SIEM
            </span>
            <span>Lab model · Illustrative packet flow</span>
          </footer>
        </main>
      </div>
      {drawer && (
        <aside
          className="drawer panel"
          ref={dialog}
          role="dialog"
          aria-label="IP investigation"
          tabIndex={-1}
        >
          <div className="row">
            <b>Source inspection</b>
            <button
              className="square"
              aria-label="Close investigation"
              onClick={() => {
                setDrawer('')
                setFocus(null)
              }}
            >
              <X />
            </button>
          </div>
          <p>
            The simulator node represents the source role. The evidence below identifies the reported IP.
          </p>
          <Dossier data={d} ip={drawer} open={investigate} />
        </aside>
      )}
    </div>
  )
}
