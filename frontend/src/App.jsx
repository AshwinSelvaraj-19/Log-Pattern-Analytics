import { useState, useEffect, useRef, useMemo, useId, lazy, Suspense } from 'react'
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  CodeXml,
  Database,
  FileSearch,
  FileText,
  Globe,
  KeyRound,
  Layers,
  Radio,
  RotateCcw,
  ScanLine,
  ShieldAlert,
  Waves,
} from 'lucide-react'
import { LazyMotion, domAnimation, m, useMotionValue, useSpring } from 'motion/react'

const Workspace = lazy(() => import('./Workspace.jsx'))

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
    Date.parse(`${m[3]}-${String(month + 1).padStart(2, '0')}-${m[1].padStart(2, '0')}T${m[4]}${m[5]}`) || 0
  )
}
function evidence(report) {
  const unique = new Map()
  for (const d of report?.detections || [])
    for (const raw of d.evidence || []) {
      const text = String(raw),
        url = text.match(/"([A-Z]+) (\S+) HTTP\//)?.[2] || (text.startsWith('/') ? text : '')
      const row = { text, ip: d.ip, time: lineTime(text), path: url.split('?')[0], type: d.attack_type }
      const id = d.ip + '|' + text
      const prior = unique.get(id)
      if (prior) {
        if (!prior.types.includes(row.type)) prior.types.push(row.type)
      } else unique.set(id, { ...row, types: [row.type] })
    }
  return [...unique.values()].sort((a, b) => b.time - a.time)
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
  const events = [{ time: now, ip, path, text, type: s.name, weight: count }, ...(prev?.events || [])].slice(
    0,
    180,
  )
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
  const [loadingRuns, setLoadingRuns] = useState(false)
  const [mode, setMode] = useState('sample'),
    [state, setState] = useState('Loading'),
    [busy, setBusy] = useState(true),
    [error, setError] = useState('')
  const [pause, setPause] = useState(false),
    [speed, setSpeed] = useState(1),
    [scenario, setScenario] = useState(null)
  const [alerts, setAlerts] = useState([]),
    [rates, setRates] = useState([]),
    [updated, setUpdated] = useState(0)
  const session = useRef({}),
    histSeq = useRef(0),
    healthSeq = useRef(0)
  async function check() {
    const id = ++healthSeq.current
    try {
      const h = await request('/api/health')
      if (id === healthSeq.current) setHealth(h)
      return true
    } catch {
      if (id === healthSeq.current) setHealth(false)
      return false
    }
  }
  async function history() {
    const id = ++histSeq.current
    setLoadingRuns(true)
    try {
      const h = await request('/api/history?limit=' + prefs.limit)
      if (id === histSeq.current) {
        setRuns(h)
        setHistoryError(false)
      }
    } catch {
      if (id === histSeq.current) setHistoryError(true)
    } finally {
      if (id === histSeq.current) setLoadingRuns(false)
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
        return row
      })
      .sort((a, b) => b.time - a.time)
    c.seen = new Map(rows.map((d) => [keyOf(d), d]))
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
    alerts,
    rates,
    updated,
    historyError,
    loadingRuns,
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

// Fully animated 3D CYBER TRACE mark: the approved layered-triangle artwork
// extruded into stacked SVG planes (translateZ depth) inside a CSS 3D scene —
// continuous tilt/rotation, orbiting ring + satellite, glow pulse and a shine
// sweep. Transform/opacity only; reduced-motion and motion-off freeze it into
// an attractive static mark (see styles.css).
function LogoMark({ size = 34 }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '')
  const face = (cls, front) => (
    <svg className={`logo3dFace ${cls}`} viewBox="0 0 100 92" aria-hidden="true" focusable="false">
      {front && (
        <defs>
          <linearGradient id={`lg${uid}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#ff5c70" />
            <stop offset="0.45" stopColor="#f5223d" />
            <stop offset="1" stopColor="#a30d24" />
          </linearGradient>
          <linearGradient id={`ls${uid}`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#fff" stopOpacity="0" />
            <stop offset="0.5" stopColor="#fff" stopOpacity="0.85" />
            <stop offset="1" stopColor="#fff" stopOpacity="0" />
          </linearGradient>
          <clipPath id={`lc${uid}`}>
            <path d="M50 4 L96 86 L78 86 L50 34 L22 86 L4 86 Z" />
          </clipPath>
        </defs>
      )}
      <g strokeLinejoin="round">
        <path
          d="M50 4 L96 86 L78 86 L50 34 L22 86 L4 86 Z"
          fill={front ? `url(#lg${uid})` : '#5c0716'}
        />
        <path d="M50 22 L82 80 L70 80 L50 44 L30 80 L18 80 Z" fill="#0a0a0b" />
        <path d="M50 34 L72 74 L62 74 L50 52 L38 74 L28 74 Z" fill={front ? '#ff2b45' : '#7d0a1e'} />
        <path d="M50 50 L62 70 L38 70 Z" fill="#0a0a0b" />
        <path
          d="M14 86 H86"
          fill="none"
          stroke={front ? '#ff344c' : '#5c0716'}
          strokeWidth="5"
        />
        {front && (
          <>
            <path d="M30 60 l6 -3 M64 57 l6 3" stroke="#fff" strokeWidth="2.4" opacity="0.8" fill="none" />
            <path d="M50 4 L22 86" stroke="#ffb3bc" strokeWidth="2" opacity="0.55" fill="none" />
            <g clipPath={`url(#lc${uid})`}>
              <rect className="logo3dShine" x="-70" y="-10" width="42" height="112" fill={`url(#ls${uid})`} />
            </g>
          </>
        )}
      </g>
    </svg>
  )
  return (
    <span className="logo3d" style={{ width: size, height: size }} aria-hidden="true">
      <span className="logo3dGlow" />
      <span className="logo3dOrbit">
        <span className="logo3dSat" />
      </span>
      <span className="logo3dCore">
        {face('logo3dBack', false)}
        {face('logo3dMid', false)}
        {face('logo3dFront', true)}
      </span>
    </span>
  )
}

// Landing-only particle field. Coastlines sampled from Natural Earth (110m,
// via world-atlas). Each pair is a half-open land interval on one latitude.
// prettier-ignore
const landRuns = [
  [], [], [], [],
  [1,3], [3,33], [3,14,14,39], [3,15,18,45],
  [5,16,17,18,19,20,22,50], [5,17,21,22,25,56], [4,19,24,25,26,63], [6,21,30,69],
  [7,24,34,74], [10,16,19,27,38,81], [13,14,14,15,19,24,25,26,26,30,41,87], [30,32,45,93],
  [30,32,32,34,49,50,50,51,51,70,71,99], [32,33,33,35,56,57,58,59,59,61,62,74,76,102], [34,35,35,37,67,68,70,79,82,106], [75,83,87,109],
  [39,40,80,83,97,99,100,103,105,110,110,113], [42,43], [44,45], [],
  [], [], [], [],
  [], [], [], [56,59],
  [56,57,57,58,58,59], [57,60], [59,62], [60,64],
  [61,66,145,146], [63,68], [64,69], [66,70,216,218],
  [67,68,68,73,220,223], [69,74,211,212,227,228], [70,76,76,77,214,216,231,233], [71,77,217,218,219,220],
  [72,80,242,243], [74,83,225,226,245,248], [75,86,225,232,249,250,251,252], [76,88,228,236],
  [78,89,231,240,256,257], [79,89,89,93,146,148,217,220,231,232,233,243], [81,95,148,154,220,226,234,236,237,247], [82,96,149,157,223,232,236,250],
  [82,98,150,160,225,254], [84,100,152,163,228,257], [85,102,153,166,230,260], [86,104,154,168,232,263],
  [87,105,156,170,234,266], [88,106,156,171,180,181,236,267], [89,108,158,175,181,184,238,269], [90,112,159,176,183,186,240,270],
  [91,115,160,178,184,188,243,272,285,286], [91,116,161,178,186,190,246,273,286,287], [92,117,161,180,188,191,252,274], [92,118,162,182,189,193,254,275],
  [92,119,162,184,190,194,256,271,272,276,303,304], [0,91,120,163,188,191,196,242,259,271,274,278], [90,121,165,189,195,198,262,271,276,279], [89,121,166,190,196,198,264,265,267,272,277,279],
  [90,123,167,191,198,199,269,274,279,280], [89,124,168,192,272,273,280,281], [89,125,169,192,298,299], [89,127,169,193,262,264,267,268,287,289,298,299],
  [89,128,170,193,259,260,262,263,264,265,266,267,269,271,282,285,287,289], [88,128,170,193,252,258,281,288], [87,128,170,193,252,254,277,278,281,289,291,292], [88,127,170,194,252,253,265,266,268,269,281,289,292,293,293,294],
  [88,126,169,195,250,253,261,262,265,266,267,268,277,278,279,288], [89,123,169,196,250,254,258,264,266,267,268,269,277,280,281,286,294,295], [88,120,168,197,250,253,258,264,266,268,277,279], [88,117,168,198,249,252,257,264,266,267,277,278],
  [89,115,168,199,248,252,257,265,267,271,273,274], [90,116,168,200,248,251,251,253,257,258,258,265,273,274], [91,115,169,201,247,249,250,252,259,265], [91,114,167,202,245,247,249,251,260,264],
  [91,113,151,155,156,159,164,202,244,246,248,251,261,265], [91,108,149,161,163,202,230,231,248,249,262,263,269,270], [87,88,90,107,148,202,229,230,246,247,268,270], [85,88,89,106,147,203,226,227,229,230,245,247,268,270],
  [84,86,88,89,92,95,96,104,146,202,225,227,228,229,244,245,250,251], [82,84,91,95,95,98,102,103,103,104,144,195,197,202,223,227,243,244,247,251,263,264,264,265], [81,84,93,94,95,96,142,194,200,201,222,226,242,243,246,251,262,263,265,266], [80,84,141,193,194,195,221,226,241,243,243,251,263,264],
  [76,83,140,191,192,197,219,224,239,249,259,261], [75,83,140,189,191,198,218,223,238,248,257,259], [70,78,139,187,190,198,216,223,234,236,237,246,256,258], [67,78,139,185,188,199,215,223,233,243,254,256],
  [64,72,74,78,90,94,138,183,186,199,213,222,231,241,243,244], [20,21,62,70,75,77,89,92,137,182,185,199,211,222,229,239,242,243], [19,20,62,69,74,77,85,87,136,180,182,198,208,209,210,222,226,238], [61,68,78,79,82,85,135,179,181,198,206,222,222,223,224,242],
  [57,58,60,67,80,81,134,176,179,195,203,242,245,246], [56,57,59,67,133,175,177,188,190,192,201,242,244,245], [54,55,57,66,79,80,133,172,174,185,185,186,189,190,193,197,198,240], [53,55,56,66,78,80,132,171,172,184,189,239],
  [51,53,55,65,77,79,132,168,170,181,183,237], [51,52,53,66,76,78,132,166,166,167,168,178,180,236], [50,51,52,70,73,74,74,76,132,164,164,176,178,233], [48,50,51,75,130,150,152,159,159,161,161,230],
  [47,75,128,147,151,153,162,227,234,235], [47,75,128,142,160,224,230,232], [44,75,127,139,158,220,228,230,231,232], [43,76,126,127,129,138,157,217,222,224,227,232],
  [41,74,124,125,129,136,144,145,149,150,151,153,154,215,219,221,226,229], [40,73,120,126,135,137,141,143,145,161,164,210,211,212,215,217,224,226], [39,72,72,73,118,125,139,141,143,158,162,206,211,213,221,222], [38,72,116,123,128,129,133,134,136,138,141,156,159,204,205,209,218,219],
  [37,71,115,121,130,132,133,140,140,146,148,153,157,207,214,215], [37,72,113,120,124,125,126,128,131,137,146,150,153,204,211,212,212,213], [36,71,111,119,120,121,123,125,127,135,142,147,150,204,207,211], [35,71,72,74,113,122,124,132,135,136,138,144,146,200,204,205],
  [35,74,111,120,121,131,132,134,135,142,145,197], [34,70,77,78,109,129,129,132,133,141,142,195,197,198], [33,34,34,66,66,69,72,76,105,191,192,193], [32,33,33,65,66,67,71,74,104,187],
  [30,31,31,65,70,71,99,100,103,183,183,185], [29,68,98,101,102,179,180,181], [26,27,28,54,55,68,93,94,96,99,100,175,175,176,183,184], [25,26,27,52,54,66,90,92,93,94,94,96,99,170,178,180],
  [26,50,52,63,89,90,91,93,97,98,102,103,103,164,173,176], [9,10,24,47,51,60,88,89,94,95,95,96,96,97,101,158,168,171], [10,11,23,44,50,58,85,86,93,95,98,155,163,167], [11,12,22,41,49,56,82,83,90,93,96,151,159,162],
  [8,9,9,12,19,39,47,51,52,53,85,87,87,91,93,148,152,153,156,157], [7,12,13,14,16,38,45,49,82,88,89,91,92,148,151,154,154,155], [6,37,44,46,56,59,79,84,86,144,145,146,147,151], [6,36,39,40,46,47,53,56,76,81,83,141,142,147,147,148],
  [3,4,7,35,37,38,43,44,44,45,51,55,63,64,74,79,80,141], [2,3,5,7,7,35,36,37,39,43,49,53,60,63,73,77,78,82,82,83,84,137], [4,5,34,38,41,42,43,46,52,57,60,70,78,80], [3,6,34,37,40,44,51,67,77,78,78,79],
  [1,5,22,24,26,27,33,34,35,36,38,42,49,65,73,75,75,77,84,85], [5,13,14,19,21,25,26,27,27,28,30,31,33,36,41,49,58,63,68,76,78,79,110,111], [5,10,20,23,25,27,28,34,38,46,61,63,74,76,76,102], [12,16,19,21,24,25,26,30,30,31,36,45,66,67,70,71,73,88,88,89,89,90,90,94],
  [15,16,17,18,18,19,19,20,21,22,22,23,24,25,25,26,33,42,62,63,66,67,70,82,85,87], [14,16,20,21,21,22,23,24,31,40,58,59,65,73,80,81], [20,23,29,37,55,56,62,68,74,75,76,77], [14,15,15,16,17,18,26,35,52,53,59,60,60,64,69,70],
  [12,13,18,20,22,32,56,57], [14,15,17,19,20,29,35,36,51,52], [14,15,16,17,19,26,31,33,45,46], [12,13,14,16,17,24,29,30,33,34,40,41],
  [12,15,15,21,21,22], [11,13,15,18], [], [],
  [], [], [], [],
]
const sphereScale = 0.775
const tau = 2 * Math.PI
function spherePoint(lon, lat) {
  const a = (lon * tau) / 360,
    b = (lat * tau) / 360
  return [Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b)]
}

function globeData() {
  const xyz = [],
    info = []
  function add(p, kind, value, seed) {
    xyz.push(...p)
    info.push(kind, value, seed)
  }
  landRuns.forEach((runs, row) => {
    const lat = ((row + 0.5) * 180) / landRuns.length - 90
    const n = Math.round(320 * Math.cos((lat * tau) / 360))
    let edge = 0
    for (let i = 0; i < n; i++) {
      while (edge < runs.length && i >= runs[edge]) edge++
      const land = edge % 2
      if (!land && (i % 2 || row % 2)) continue
      add(spherePoint(((i + 0.5) * 360) / n - 180, lat), land, 0, Math.random())
    }
  })
  // Illustrative routes only. No IP locations or server telemetry are inferred.
  const sites = [
    [-74, 41],
    [-46, -23],
    [-122, 38],
    [0, 51],
    [31, 30],
    [3, 6],
    [28, -26],
    [77, 19],
    [104, 1],
    [139, 36],
    [151, -34],
    [37, 56],
    [-99, 19],
    [116, 40],
    [-18, 65],
    [-158, 21],
  ].map(([lon, lat]) => spherePoint(lon, lat))
  const routes = [
    [0, 3],
    [1, 5],
    [3, 4],
    [4, 7],
    [5, 6],
    [6, 7],
    [7, 8],
    [8, 9],
    [10, 8],
    [11, 13],
    [13, 7],
    [2, 0],
    [12, 1],
    [12, 2],
    [2, 15],
    [15, 9],
    [14, 11],
    [3, 5],
    [9, 10],
  ]
  routes.forEach(([a, b], i) => {
    const start = sites[a],
      end = sites[b]
    const angle = Math.acos(start.reduce((dot, v, j) => dot + v * end[j], 0))
    const steps = Math.ceil(260 * angle)
    for (let j = 0; j <= steps; j++) {
      const t = j / steps
      const lift = 1 + Math.min(0.24, angle * 0.19) * Math.sin(t * Math.PI)
      const x = Math.sin((1 - t) * angle),
        y = Math.sin(t * angle)
      add(
        start.map((v, k) => ((x * v + y * end[k]) * lift) / Math.sin(angle)),
        2,
        t,
        (i * 0.618) % 1,
      )
    }
  })
  sites.forEach((p, i) => add(p, 3, 0, i / sites.length))
  return { xyz: new Float32Array(xyz), info: new Float32Array(info) }
}

// One draw call. The delayed, opposing impulses give each dot a short elastic
// wake without a per-particle GPU simulation or framebuffer feedback.
const globeVertex = `
  attribute vec3 info;
  uniform float size, pixelRatio, seconds, scale;
  uniform vec3 touchNow, touchLag, touchEcho;
  varying vec4 tint;
  varying float marker, phase;
  vec2 displace(vec2 p, vec3 cursor, vec2 noise) {
    vec2 d = p - cursor.xy;
    float f = 1.0 - smoothstep(0.0, 0.32, length(d));
    return cursor.z * f * (d / max(length(d), 0.01) + noise * 0.66);
  }
  void main() {
    vec3 p = mat3(modelMatrix) * position;
    float kind = info.x, seed = info.z;
    marker = 0.0;
    phase = fract(seconds * 0.63 + seed);
    if (p.z < 0.0 && (kind < 1.5 || length(p.xy) < 1.0)) {
      gl_Position = vec4(2., 2., 2., 1.);
      gl_PointSize = 1.;
      return;
    }
    vec2 q = p.xy * scale;
    float angle = seed * 73.3 + info.y * 40.;
    vec2 noise = vec2(cos(angle), sin(angle));
    if (kind < 1.5) {
      q += 0.095 * (displace(q, touchNow, noise) + 0.65 * displace(q, touchLag, noise)
                    - 0.45 * displace(q, touchEcho, noise));
      q += noise * (1.0 - smoothstep(0., 0.85, seconds)) * 0.16;
    }
    float width = clamp(size / 630., 0.65, 1.25);
    float diameter;
    if (kind < 0.5) {
      tint = vec4(0.64,0.69,0.78,0.2 + 0.15 * seed);
      diameter = 1.65 * width;
    } else if (kind < 1.5) {
      float light = 0.54 + p.y * 0.22 - p.x * 0.13 + 0.26 * seed;
      float rim = 1.0 - smoothstep(0., 0.4, p.z);
      vec3 color = mix(vec3(0.96,0.975,1.),vec3(1.,0.19,0.26),rim * smoothstep(-0.25,0.7,p.x));
      tint = vec4(color, light * (0.73 + 0.27 * p.z));
      diameter = (2.2 + seed * 0.86) * width;
    } else if (kind < 2.5) {
      float head = fract(seconds * (0.24 + seed * 0.13) + seed);
      float tail = smoothstep(0.0, 0.23, info.y - head + 0.23) * step(info.y, head);
      float spark = 1.0 - smoothstep(0., 0.015, abs(info.y - head));
      diameter = (1.75 + 1.25 * tail + spark * 3.) * width;
      tint = vec4(1.,0.055 + 0.17*tail + spark*0.64,0.12 + spark*0.7,0.48+0.49*tail);
    } else {
      marker = 1.0;
      diameter = 48. * width;
      tint = vec4(1.,0.08,0.16,1.);
    }
    gl_Position = vec4(q, 0., 1.);
    gl_PointSize = diameter * pixelRatio;
  }`
const globeFragment = `
  varying vec4 tint;
  varying float marker, phase;
  void main() {
    float r = length(gl_PointCoord - 0.5) * 2.0;
    if (r > 1.0) discard;
    if (marker > 0.5) {
      float ring = 1.0 - smoothstep(0.008,0.057,abs(r - 0.22 - 0.72 * phase));
      float glow = exp(-r * 4.2) * 1.5;
      float core = 1.0 - smoothstep(0.11,0.19,r);
      gl_FragColor = vec4(mix(tint.rgb,vec3(1.),core),
        min(1., glow + core + ring * (1. - phase) * 0.9));
    } else {
      gl_FragColor = vec4(tint.rgb, tint.a * (1.0 - smoothstep(0.55,1.0,r)));
    }
  }`

async function loadGlobe(canvas, data, cancelled) {
  const {
    WebGLRenderer,
    Scene,
    OrthographicCamera,
    BufferGeometry,
    BufferAttribute,
    ShaderMaterial,
    Points,
    Vector3,
  } = await import('three')
  if (cancelled()) return
  const context = canvas.getContext('webgl2', { alpha: true, antialias: false, depth: false })
  if (!context) return
  const renderer = new WebGLRenderer({ canvas, context, alpha: true })
  const scene = new Scene()
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 10)
  camera.position.z = 3
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(data.xyz, 3))
  geometry.setAttribute('info', new BufferAttribute(data.info, 3))
  const cursors = [new Vector3(), new Vector3(), new Vector3()]
  const uniforms = {
    seconds: { value: 0 },
    scale: { value: sphereScale },
    size: { value: 0 },
    pixelRatio: { value: 1 },
    touchNow: { value: cursors[0] },
    touchLag: { value: cursors[1] },
    touchEcho: { value: cursors[2] },
  }
  const material = new ShaderMaterial({
    vertexShader: globeVertex,
    fragmentShader: globeFragment,
    uniforms,
    transparent: true,
    depthWrite: false,
    depthTest: false,
  })
  const cloud = new Points(geometry, material)
  cloud.frustumCulled = false
  scene.add(cloud)
  return {
    resize(size, ratio) {
      renderer.setPixelRatio(ratio)
      renderer.setSize(size, size, false)
      uniforms.size.value = size
      uniforms.pixelRatio.value = ratio
    },
    draw(yaw, tilt, time, trail) {
      cloud.rotation.set(tilt, yaw, 0)
      uniforms.seconds.value = time
      cursors.forEach((v, i) => v.set(trail[i].x, trail[i].y, trail[i].power))
      renderer.render(scene, camera)
    },
    dispose() {
      geometry.dispose()
      material.dispose()
      renderer.dispose()
    },
  }
}

// Shared geometry keeps the poster and the WebGL scene registered during load.
// Also works as an interactive 2D projection on devices without WebGL2.
function paintPoster(ctx, { xyz, info }, size, yaw, tilt, pointer) {
  const c = Math.cos(yaw),
    s = Math.sin(yaw),
    ct = Math.cos(tilt),
    st = Math.sin(tilt)
  const mid = size / 2,
    r = mid * sphereScale
  ctx.clearRect(0, 0, size, size)
  const colors = ['#9297ad50', '#e0e4efb5', '#ff233bba', '#fff']
  let prior = -1
  for (let i = 0; i < xyz.length; i += 3) {
    const kind = info[i],
      z = c * xyz[i + 2] - s * xyz[i]
    const a = c * xyz[i] + s * xyz[i + 2],
      b = ct * xyz[i + 1] - st * z
    if (st * xyz[i + 1] + ct * z < 0 && (kind !== 2 || a * a + b * b < 1)) continue
    let x = mid + a * r,
      y = mid - b * r
    if (kind < 2 && pointer.power) {
      const dx = x - mid * (1 + pointer.x),
        dy = y - mid * (1 - pointer.y)
      const force = Math.max(0, 1 - Math.hypot(dx, dy) / (size * 0.16)) * pointer.power
      x += force * (dx + 10 * Math.sin(i))
      y += force * (dy + 10 * Math.cos(i))
    }
    if (prior !== kind) ctx.fillStyle = colors[(prior = kind)]
    if (kind === 3) {
      ctx.fillStyle = '#ff233b'
      ctx.beginPath()
      ctx.arc(x, y, 5, 0, tau)
      ctx.fill()
      ctx.fillStyle = '#fff'
      ctx.beginPath()
      ctx.arc(x, y, 2.2, 0, tau)
      ctx.fill()
    } else {
      const w = kind === 1 ? size / 310 : 1.1
      ctx.fillRect(x - w / 2, y - w / 2, w, w)
    }
  }
}

// Sample the same lines, baseline and font as the semantic heading. Pixels
// are read only on layout/font changes. The HTML stays behind the moving ink.
function sampleTitle(heading, bounds) {
  const mask = document.createElement('canvas')
  const ctx = mask.getContext('2d', { willReadFrequently: true })
  if (!ctx) return null
  const lines = [...heading.children]
  const style = getComputedStyle(heading)
  const fontSize = parseFloat(style.fontSize)
  const spacing = Math.max(1.6, fontSize / 31)
  const particles = []
  for (const [index, line] of lines.entries()) {
    const rect = line.getBoundingClientRect()
    mask.width = Math.ceil(rect.width) + 12
    mask.height = Math.ceil(rect.height) + 12
    ctx.font = style.fontWeight + ' ' + style.fontSize + ' ' + style.fontFamily

    ctx.fillStyle = 'white'
    const baseline = line.lastElementChild.getBoundingClientRect().top - rect.top
    if ('letterSpacing' in ctx) {
      ctx.letterSpacing = style.letterSpacing
      ctx.fillText(line.textContent, 6, 6 + baseline)
    } else {
      // Older canvas engines can use the DOM's actual glyph offsets.
      const range = document.createRange()
      for (let i = 0; i < line.textContent.length; i++) {
        range.setStart(line.firstChild, i)
        range.setEnd(line.firstChild, i + 1)
        ctx.fillText(line.textContent[i], 6 + range.getBoundingClientRect().left - rect.left, 6 + baseline)
      }
    }
    const pixels = ctx.getImageData(0, 0, mask.width, mask.height).data
    for (let y = 0; y < mask.height; y += spacing) {
      for (let x = 0; x < mask.width; x += spacing) {
        const alpha = pixels[(Math.floor(y) * mask.width + Math.floor(x)) * 4 + 3]
        if (alpha < 95) continue
        const a = Math.random() * tau,
          spread = 24 + Math.random() * 80
        particles.push({
          x: rect.left - bounds.left + x - 5.5,
          y: rect.top - bounds.top + y - 5.5,
          dx: 0,
          dy: 0,
          vx: 0,
          vy: 0,
          radius: spacing * (0.38 + 0.09 * Math.random()),
          startX: Math.cos(a) * spread,
          startY: Math.sin(a) * spread * 0.5,
          wait: index * 0.105 + (x / rect.width) * 0.16 + Math.random() * 0.14,
          red: index === lines.length - 1,
        })
      }
    }
  }
  return particles.length ? particles : null
}

function spring(p, mouse, reach, step, strength) {
  const x = p.x - mouse.x,
    y = p.y - mouse.y
  let ax = 0,
    ay = 0
  if (mouse.active && x * x + y * y < reach * reach) {
    const distance = Math.sqrt(x * x + y * y) || 1
    const falloff = (1 - distance / reach) ** 2 * strength
    ax = (x / distance + p.startX * 0.007) * falloff
    ay = (y / distance + p.startY * 0.007) * falloff
  }
  const drag = 0.78 ** step
  p.vx = (p.vx + (ax - p.dx) * 0.116 * step) * drag
  p.vy = (p.vy + (ay - p.dy) * 0.116 * step) * drag
  p.dx += p.vx * step
  p.dy += p.vy * step
}

function startHero(root, motion) {
  const hero = root.querySelector('.ctHero')
  const title = hero.querySelector('h1')
  const stage = hero.querySelector('.ctPlanet')
  const web = stage.querySelector('.ctWeb')
  const poster = stage.querySelector('.ctPoster')
  const field = hero.querySelector('.ctField')
  const ink = field.getContext('2d'),
    flat = poster.getContext('2d')
  if (!ink || !flat) return
  const coarse = matchMedia('(pointer: coarse)').matches
  const data = globeData()
  const mouse = { x: 0, y: 0, active: false }
  const trail = Array.from({ length: 3 }, () => ({ x: 0, y: 0, power: 0 }))
  let width, height, size, dpr, cx, cy, stars, letters, layoutKey
  let yaw = -0.57,
    tilt = 0.38,
    speed = 0,
    dragging = false,
    lastX,
    lastY
  let gpu,
    stopped = false,
    visible = false,
    loading = false
  let raf = 0,
    due = 0,
    last = 0,
    time = 0,
    lastFlat = -1
  // Tiny reusable stamps avoid tessellating thousands of arcs per frame.
  const stamps = ['#ffffff', '#ff3047'].map((color) => {
    const stamp = document.createElement('canvas')
    stamp.width = stamp.height = 12
    const ctx = stamp.getContext('2d')
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.arc(6, 6, 6, 0, tau)
    ctx.fill()
    return stamp
  })
  // Cache small groups separately so a fingertip-sized disturbance does
  // not require repainting the entire headline particle by particle.
  function groupLetters(particles) {
    const tiles = new Map()
    for (const p of particles || []) {
      const x = Math.floor(p.x / 76) * 76,
        y = Math.floor(p.y / 76) * 76
      const key = x + ',' + y
      if (!tiles.has(key)) tiles.set(key, { x, y, dots: [], rest: 0, cache: null })
      tiles.get(key).dots.push(p)
    }
    return [...tiles.values()]
  }

  function layout() {
    if (stopped) return
    const b = hero.getBoundingClientRect(),
      box = stage.getBoundingClientRect()
    if (!b.width || !b.height || !box.width) return
    const key = [
      b.width,
      b.height,
      box.width,
      box.left - b.left,
      box.top - b.top,
      devicePixelRatio,
      document.fonts?.status,
      title.offsetHeight,
      title.firstElementChild.offsetTop,
    ].join('/')
    if (layoutKey === key) return
    layoutKey = key
    width = b.width
    height = b.height
    size = Math.round(box.width)
    cx = box.left - b.left + size / 2
    cy = box.top - b.top + size / 2
    dpr = Math.min(
      devicePixelRatio || 1,
      coarse ? 1.5 : 1.8,
      Math.max(1, Math.sqrt(3200000 / (width * height))),
    )
    field.width = Math.round(width * dpr)
    field.height = Math.round(height * dpr)
    ink.setTransform(dpr, 0, 0, dpr, 0, 0)
    poster.width = poster.height = Math.round(size * dpr)
    flat.setTransform(dpr, 0, 0, dpr, 0, 0)
    gpu?.resize(size, dpr)
    stars = Array.from({ length: Math.min(330, Math.ceil((width * height) / 2900)) }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      dx: 0,
      dy: 0,
      vx: 0,
      vy: 0,
      startX: Math.random() * 200 - 100,
      startY: Math.random() * 200 - 100,
      radius: 0.4 + Math.random() * 0.85,
    }))
    if (motion) {
      title.classList.remove('isSampled')
      try {
        letters = groupLetters(sampleTitle(title, b))
      } catch {
        letters = []
      }
    }
    lastFlat = -1
    if (!gpu) paintPoster(flat, data, size, yaw, tilt, trail[0])
    schedule()
  }

  function paintText(step) {
    if (!letters?.length) return
    for (const tile of letters) {
      const left = tile.x - 4,
        top = tile.y - 4
      if (mouse.active && Math.abs(mouse.x - tile.x - 38) < 110 && Math.abs(mouse.y - tile.y - 38) < 110)
        tile.rest = 1
      else tile.rest = Math.max(0, tile.rest - step / 60)
      const asleep = time > 1.4 && tile.rest === 0
      if (asleep && tile.cache) {
        ink.drawImage(tile.cache, left, top, tile.cache.width / dpr, tile.cache.height / dpr)
        continue
      }
      let ctx = ink
      if (asleep) {
        const cache = document.createElement('canvas')
        cache.width = cache.height = Math.ceil(84 * dpr)
        const local = cache.getContext('2d')
        if (local) {
          tile.cache = cache
          ctx = local
          ctx.setTransform(dpr, 0, 0, dpr, -left * dpr, -top * dpr)
        }
      }
      for (const p of tile.dots) {
        if (tile.rest) spring(p, mouse, 72, step, mouse.pull ? -19 : 27)
        else p.dx = p.dy = p.vx = p.vy = 0
        const t = Math.min(1, Math.max(0, (time - p.wait) / 0.86))
        const drift = t === 1 ? 0 : (1 - t) ** 3 * Math.cos(t * 5)
        const x = p.x + p.dx + p.startX * drift
        const y = p.y + p.dy + p.startY * drift
        const r = p.radius
        ctx.drawImage(stamps[p.red ? 1 : 0], x - r, y - r, r * 2, r * 2)
      }
      if (asleep && tile.cache)
        ink.drawImage(tile.cache, left, top, tile.cache.width / dpr, tile.cache.height / dpr)
    }
    if (!title.classList.contains('isSampled')) title.classList.add('isSampled')
  }

  function render(now) {
    raf = 0
    if (now < due - 0.75) {
      schedule()
      return
    }
    due = Math.max(due + 1000 / 60, now + 1000 / 120)
    const dt = last ? Math.min(0.5, (now - last) / 1000) : 1 / 60
    const step = Math.min(1.8, dt * 60)
    last = now
    time += dt
    if (!dragging) {
      yaw += ((coarse ? 0.055 : 0.094) + speed) * dt
      speed *= 0.94 ** step
    }
    for (let i = 0; i < trail.length; i++) {
      const p = trail[i],
        prev = trail[i - 1]
      const amount = 1 - (i ? 0.82 : 0.5) ** step
      const active = mouse.active
      const power = prev ? prev.power : active ? (mouse.pull ? -0.75 : 1) : 0
      if (prev || active) {
        const x = prev ? prev.x : ((mouse.x - cx) * 2) / size
        const y = prev ? prev.y : ((cy - mouse.y) * 2) / size
        const ease = Math.abs(p.power) < 0.01 ? 1 : amount
        p.x += (x - p.x) * ease
        p.y += (y - p.y) * ease
      }
      p.power += (power - p.power) * amount
    }
    if (gpu) gpu.draw(yaw, tilt, time, trail)
    else if (now - lastFlat >= 32 || lastFlat < 0) {
      paintPoster(flat, data, size, yaw, tilt, trail[0])
      lastFlat = now
    }
    ink.clearRect(0, 0, width, height)
    for (const p of stars) {
      spring(p, mouse, 115, step, mouse.pull ? -48 : 54)
      const x = p.x + p.dx + 6 * Math.sin(time * 0.4 + p.startX)
      const y = p.y + p.dy + 8 * Math.sin(time * 0.3 + p.startY)
      if ((x - cx) ** 2 + (y - cy) ** 2 < (size * 0.39) ** 2) continue
      ink.globalAlpha = 0.31 + Math.sin(time + p.startX) * 0.18
      ink.drawImage(stamps[p.startX < -45 ? 1 : 0], x - p.radius, y - p.radius, 2 * p.radius, 2 * p.radius)
    }
    ink.globalAlpha = 1
    paintText(step)
    schedule()
  }
  function schedule() {
    if (stopped || !motion || !visible || document.hidden || !size || raf) return
    raf = requestAnimationFrame(render)
  }
  function sync() {
    cancelAnimationFrame(raf)
    raf = last = due = 0
    if (!visible || document.hidden || !motion || stopped) return
    schedule()
    if (!loading) {
      loading = true
      loadGlobe(web, data, () => stopped)
        .then((scene) => {
          if (!scene) return
          if (stopped) {
            scene.dispose()
            return
          }
          gpu = scene
          gpu.resize(size, dpr)
          gpu.draw(yaw, tilt, time, trail)
          stage.classList.add('hasGPU')
        })
        .catch(fallback)
    }
  }
  function fallback() {
    gpu?.dispose()
    gpu = null
    stage.classList.remove('hasGPU')
    lastFlat = -1
  }
  function move(e) {
    if (!motion) return
    if (dragging && stage.hasPointerCapture(e.pointerId)) {
      const dx = e.clientX - lastX
      yaw += dx * 0.008
      tilt = Math.min(1, Math.max(-0.65, tilt + (e.clientY - lastY) * 0.007))
      speed = Math.min(2, Math.max(-2, dx * 0.06))
      lastX = e.clientX
      lastY = e.clientY
    }
    if (e.pointerType === 'touch') return
    const b = hero.getBoundingClientRect()
    mouse.x = e.clientX - b.left
    mouse.y = e.clientY - b.top
    mouse.active = true
    mouse.pull = !!(e.buttons & 1)
  }
  function down(e) {
    if (!motion || e.button !== 0 || !e.isPrimary) return
    move(e)
    if (!stage.contains(e.target)) return
    dragging = true
    lastX = e.clientX
    lastY = e.clientY
    stage.setPointerCapture(e.pointerId)
  }
  function up() {
    dragging = false
    mouse.pull = false
  }
  function leave() {
    mouse.active = false
    up()
  }
  let dirty = 0
  function invalidate() {
    if (dirty || stopped) return
    dirty = requestAnimationFrame(() => {
      dirty = 0
      layout()
    })
  }
  layout()
  const resize = new ResizeObserver(invalidate)
  resize.observe(hero)
  resize.observe(stage)
  resize.observe(title)
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    sync()
  })
  observer.observe(hero)
  document.fonts?.ready.then(() => {
    layoutKey = null
    invalidate()
  })
  document.addEventListener('visibilitychange', sync)
  window.addEventListener('resize', invalidate)
  window.addEventListener('blur', leave)
  window.addEventListener('scroll', leave, { passive: true })
  web.addEventListener('webglcontextlost', fallback)
  hero.addEventListener('pointermove', move)
  hero.addEventListener('pointerdown', down)
  hero.addEventListener('pointerup', up)
  hero.addEventListener('pointerleave', leave)
  hero.addEventListener('pointercancel', leave)
  stage.addEventListener('lostpointercapture', up)
  return () => {
    stopped = true
    cancelAnimationFrame(dirty)
    cancelAnimationFrame(raf)
    observer.disconnect()
    resize.disconnect()
    document.removeEventListener('visibilitychange', sync)
    window.removeEventListener('resize', invalidate)
    window.removeEventListener('blur', leave)
    window.removeEventListener('scroll', leave)
    web.removeEventListener('webglcontextlost', fallback)
    hero.removeEventListener('pointermove', move)
    hero.removeEventListener('pointerdown', down)
    hero.removeEventListener('pointerup', up)
    hero.removeEventListener('pointerleave', leave)
    hero.removeEventListener('pointercancel', leave)
    stage.removeEventListener('lostpointercapture', up)
    title.classList.remove('isSampled')
    stage.classList.remove('hasGPU')
    gpu?.dispose()
  }
}

function LandingPointer() {
  const x = useMotionValue(-500),
    y = useMotionValue(-500)
  const ease = { stiffness: 330, damping: 28, mass: 0.6 }
  const ringX = useSpring(x, ease),
    ringY = useSpring(y, ease)
  const ref = useRef(null)
  useEffect(() => {
    const node = ref.current
    function move(e) {
      if (e.pointerType === 'touch') {
        hide()
        return
      }
      if (!node.classList.contains('shown')) {
        ringX.jump(e.clientX)
        ringY.jump(e.clientY)
      }
      x.set(e.clientX)
      y.set(e.clientY)
      node.classList.add('shown')
      node.classList.toggle('hot', !!e.target.closest('button, a, .ctPlanet'))
    }
    function hide() {
      node.classList.remove('shown')
    }
    window.addEventListener('pointermove', move)
    document.documentElement.addEventListener('pointerleave', hide)
    window.addEventListener('blur', hide)
    return () => {
      window.removeEventListener('pointermove', move)
      document.documentElement.removeEventListener('pointerleave', hide)
      window.removeEventListener('blur', hide)
    }
  }, [x, y, ringX, ringY])
  return (
    <div className="ctCursor" ref={ref} aria-hidden="true">
      <m.div className="ctGlow" style={{ x, y }} />
      <m.div className="ctDot" style={{ x, y }} />
      <m.div className="ctRing" style={{ x: ringX, y: ringY }} />
    </div>
  )
}

const detectionTypes = [
  [
    KeyRound,
    'Brute force',
    'Spot repeated login failures from a single address and inspect the timing of each attempt.',
  ],
  [Database, 'SQL injection', 'Find suspicious database queries embedded in URLs and search parameters.'],
  [
    CodeXml,
    'Cross-site scripting',
    'Review script patterns in decoded requests alongside the original log entry.',
  ],
  [Layers, 'Directory traversal', 'Identify paths that try to reach files outside the website directory.'],
  [FileSearch, 'Sensitive files', 'See requests for exposed credentials, backups and configuration files.'],
  [
    ScanLine,
    'Scanning and flooding',
    'Trace automated probes and bursts of requests back to their source IP.',
  ],
]
const workflow = [
  ['Collect', 'Upload a log, explore the sample or watch Nginx access logs in the local lab.'],
  ['Detect', 'The analyzer parses each entry and checks it against attack patterns.'],
  ['Investigate', 'Review the evidence, IP threat score and MITRE ATT&CK mapping.'],
  ['Report', 'Export the findings as JSON or CSV for the next review.'],
]

function Landing({ enter, motion, d }) {
  const root = useRef(null)
  useEffect(() => startHero(root.current, motion), [motion])
  const stats = [
    [FileText, fmt(d.report?.total_events), 'Log events'],
    [Globe, fmt(d.report?.unique_ips), 'Unique IPs'],
    [ShieldAlert, fmt(d.report?.detections?.length), 'Detections'],
    [Activity, '0–100', 'IP score range'],
  ]
  const source = d.scenario
    ? 'Simulation'
    : d.mode === 'live'
      ? 'Live log'
      : d.mode === 'upload'
        ? 'Uploaded log'
        : 'Sample log'
  const lift = (delay = 0) =>
    motion
      ? {
          initial: { opacity: 0, y: 12 },
          animate: { opacity: 1, y: 0 },
          transition: { duration: 0.62, delay, ease: [0.2, 0.75, 0.22, 1] },
        }
      : {}
  const reveal = motion
    ? {
        initial: { opacity: 0.45, y: 16 },
        whileInView: { opacity: 1, y: 0 },
        viewport: { once: true, amount: 0.05 },
        transition: { duration: 0.55 },
      }
    : {}
  return (
    <LazyMotion features={domAnimation}>
      <div className="ctLanding" data-motion={motion} ref={root}>
        {motion && <LandingPointer />}
        <header className="ctTop ctWrap">
          <span className="ctBrand">
            <LogoMark />
            <b>
              CYBER <em>TRACE</em>
            </b>
          </span>
          <nav aria-label="Landing page">
            <a href="#coverage">What it detects</a>
            <a href="#workflow">How it works</a>
          </nav>
          <button className="ctButton ctOpen" onClick={() => enter(0)}>
            Open dashboard <ArrowUpRight />
          </button>
        </header>
        <section className="ctHero" aria-labelledby="ctHeadline">
          <canvas className="ctField" aria-hidden="true" />
          <div className="ctWrap ctComposition">
            <div className="ctCopy">
              <m.div className="ctKicker" {...lift()}>
                <Activity /> Log pattern analyzer
              </m.div>
              <m.h1
                id="ctHeadline"
                aria-label="Detect attacks hiding in your logs."
                initial={motion ? { opacity: 0.35 } : false}
                animate={{ opacity: 1 }}
                transition={{ duration: motion ? 0.78 : 0 }}
              >
                <span>
                  Detect attacks
                  <i aria-hidden="true" />
                </span>{' '}
                <span>
                  hiding in
                  <i aria-hidden="true" />
                </span>{' '}
                <span>
                  your logs.
                  <i aria-hidden="true" />
                </span>
              </m.h1>
              <m.p {...lift(0.16)}>
                Trace suspicious requests to their source, score each IP and inspect the evidence behind every
                detection.
              </m.p>
              <m.div className="ctActions" {...lift(0.25)}>
                <button className="ctButton ctPrimary" onClick={() => enter(2)}>
                  View detections <ArrowRight />
                </button>
                <button className="ctButton" onClick={() => enter(1)}>
                  <Radio /> Live monitor
                </button>
              </m.div>
            </div>
            <div className="ctVisual">
              <div
                className="ctPlanet"
                role="img"
                aria-label="Illustrative globe showing example attack routes"
              >
                <div className="ctAtmosphere" />
                <svg viewBox="0 0 600 600" className="ctScope" aria-hidden="true">
                  <circle cx="300" cy="300" r="268" strokeDasharray="1 7.77" strokeWidth="5" />
                  <circle cx="300" cy="300" r="282" strokeWidth="0.7" />
                  <path d="M6 300h34m520 0h34M300 6v34m0 520v34" />
                  <path
                    stroke="#ff3047"
                    strokeWidth="2"
                    d="M99 102A282 282 0 0 1 166 52M501 498A282 282 0 0 1 434 548"
                  />
                </svg>
                <canvas className="ctPoster" aria-hidden="true" />
                <canvas className="ctWeb" aria-hidden="true" />
              </div>
              <div className="ctCaption">
                <span>Illustrative routes</span>
                {motion && (
                  <span>
                    <RotateCcw /> Drag to rotate
                  </span>
                )}
              </div>
            </div>
          </div>
        </section>
        <div className="ctWrap">
          <section className="ctStats" aria-label="Analysis summary">
            <div className="ctSource">
              <span>Data source</span>
              <b>{d.report ? source : d.error ? 'Unavailable' : 'Loading…'}</b>
            </div>
            {stats.map(([Icon, v, label]) => (
              <div key={label}>
                <Icon aria-hidden="true" />
                <b>{v}</b>
                <span>{label}</span>
              </div>
            ))}
          </section>
          <m.section {...reveal} className="ctSection" id="coverage">
            <div className="ctKicker">What it detects</div>
            <h2>Attack patterns in web logs</h2>
            <div className="ctCards">
              {detectionTypes.map(([Icon, name, body]) => (
                <article key={name}>
                  <Icon aria-hidden="true" />
                  <h3>{name}</h3>
                  <p>{body}</p>
                </article>
              ))}
            </div>
          </m.section>
          <m.section {...reveal} className="ctSection" id="workflow">
            <div className="ctKicker">How it works</div>
            <h2>From log entry to report</h2>
            <ol className="ctSteps">
              {workflow.map(([name, body], i) => (
                <li key={name}>
                  <span>0{i + 1}</span>
                  <h3>{name}</h3>
                  <p>{body}</p>
                </li>
              ))}
            </ol>
            <div className="ctEnd">
              <p>
                CYBER TRACE flags suspicious activity for review. It never blocks traffic. Attack simulation
                stays inside the local Docker lab.
              </p>
              <button className="ctButton ctPrimary" onClick={() => enter(0)}>
                Enter CYBER TRACE <ArrowRight />
              </button>
            </div>
          </m.section>
          <footer className="ctFoot">
            <span className="ctBrand">
              <LogoMark size={22} />
              <b>
                CYBER <em>TRACE</em>
              </b>
            </span>
            <span>Security log analysis · Mini-SIEM</span>
          </footer>
        </div>
      </div>
    </LazyMotion>
  )
}

export default function App() {
  const [prefs, setPrefs] = useState(preferences)
  const [entry, enter] = useState(null)
  const reduced = useMotion()
  const motion = prefs.motion && !reduced
  const d = { ...useAnalyzer(prefs), motion }
  useEffect(() => {
    try {
      localStorage.setItem('cybertrace-preferences-v2', JSON.stringify(prefs))
    } catch {}
  }, [prefs])
  function switchView(index) {
    window.scrollTo(0, 0)
    enter(index)
  }
  if (entry == null) return <Landing motion={motion} d={d} enter={switchView} />
  return (
    <Suspense
      fallback={
        <div className="boot" role="status">
          <LogoMark />
          Opening workspace…
        </div>
      }
    >
      <Workspace
        {...{ d, prefs, setPrefs, defaults, reduced, entry, scenarios, LogoMark }}
        home={() => switchView(null)}
      />
    </Suspense>
  )
}
