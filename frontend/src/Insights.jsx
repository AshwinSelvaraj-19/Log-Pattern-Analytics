import { useState, useMemo, useContext, useId } from 'react'
import { motion as M } from 'motion/react'
import {
  Activity,
  Boxes,
  ChartNoAxesColumn,
  ChevronRight,
  CircleDot,
  Crosshair,
  FileStack,
  Fingerprint,
  Globe,
  Layers,
  Link2,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react'
import { aggregate, bucket, eventId, fmt, levels, stamp } from './report'
import { Effects, Count, Empty, Link, Meter, Panel, Pill, RiskRow, Select, ease } from './ui'

const tones = ['#ff3956', '#ff824e', '#f5bf50', '#4ed5a8']
function Metrics({ d }) {
  const rows = [
    ['Log events', FileStack, d.report?.total_events],
    ['Unique IPs', Globe, d.report?.unique_ips],
    ['Detections', ShieldAlert, d.report ? d.alerts.length : null],
    ['Flagged IPs', Fingerprint, d.report ? d.scores.length : null],
  ]
  return (
    <div className="metrics">
      {rows.map(([name, Icon, n], i) => (
        <Panel key={name} index={i} extra="stat">
          <svg className="ripple" viewBox="0 0 150 84" aria-hidden="true">
            {Array.from({ length: 18 }, (_, j) => (
              <path
                key={j}
                d={
                  'M0 ' +
                  (74 + j * 2) +
                  ' Q50 ' +
                  (18 + 14 * i + j * 2) +
                  ' 84 ' +
                  (49 - j * 1.6) +
                  ' T170 ' +
                  (6 + j * 3.6)
                }
              />
            ))}
          </svg>
          <div className="statLabel">
            <Icon />
            {name}
          </div>
          <strong>
            <Count n={n} />
          </strong>
        </Panel>
      ))}
    </div>
  )
}
function Severity({ d, go }) {
  const on = useContext(Effects),
    [focus, hover] = useState(null)
  const total = d.alerts.length
  let offset = 0
  const rows = levels.map((name, i) => {
    const n = d.alerts.filter((a) => a.severity === name).length
    const part = (100 * n) / (total || 1),
      start = offset
    offset += part
    return { name, n, part, start, color: tones[i] }
  })
  return (
    <Panel title="Alert severity" icon={CircleDot} index={2} extra="severity">
      {!total ? (
        <Empty>No detections in this report.</Empty>
      ) : (
        <div className="severityBody">
          <div className="wheel" aria-hidden="true">
            <svg viewBox="0 0 130 130">
              <circle
                cx="65"
                cy="65"
                r="63"
                fill="none"
                stroke="#555461"
                strokeWidth="2"
                strokeDasharray="0.7 3.26"
              />
              <circle cx="65" cy="65" r="50" fill="none" stroke="#24252b" strokeWidth="14" />
              {rows.map(
                ({ name, n, part, start, color }, i) =>
                  n > 0 && (
                    <M.circle
                      key={name}
                      cx="65"
                      cy="65"
                      pathLength="100"
                      r="50"
                      fill="none"
                      stroke={color}
                      onClick={() => go(2, { level: name })}
                      style={{ cursor: 'pointer' }}
                      strokeDashoffset={-start}
                      transform="rotate(-90 65 65)"
                      onMouseEnter={() => hover(i)}
                      onMouseLeave={() => hover(null)}
                      initial={on ? { strokeDasharray: '0 100' } : false}
                      animate={{
                        strokeDasharray:
                          Math.max(part - (part === 100 ? 0 : Math.min(part * 0.1, 1)), 0) + ' 100',
                        strokeWidth: focus === i ? 18 : 14,
                        opacity: focus === null || i === focus ? 1 : 0.4,
                      }}
                      transition={{ duration: on ? 0.48 : 0, ease }}
                    />
                  ),
              )}
            </svg>
            <span>{focus === null ? <ShieldCheck /> : <b>{Math.round(rows[focus].part)}%</b>}</span>
          </div>
          <div className="legend">
            {rows.map(({ name, n, part, color }, i) => (
              <button
                key={name}
                style={{ '--tone': color }}
                aria-label={name + ' · ' + n + ' detections'}
                onFocus={() => hover(i)}
                onBlur={() => hover(null)}
                onMouseEnter={() => hover(i)}
                onMouseLeave={() => hover(null)}
                onClick={() => go(2, { level: name })}
              >
                <i />
                {name}
                <b>{n}</b>
                <small>{Math.round(part)}%</small>
              </button>
            ))}
          </div>
        </div>
      )}
    </Panel>
  )
}
function Timeline({ d }) {
  const on = useContext(Effects),
    id = useId().replaceAll(':', ''),
    [active, set] = useState(null),
    [unit, choose] = useState('evidence')
  const live = d.mode === 'live',
    demo = !!d.scenario
  const rows = useMemo(
    () => (live ? d.rates : bucket(unit === 'evidence' ? d.logs : d.alerts)),
    [live, d.rates, d.logs, d.alerts, unit],
  )
  const peak = Math.max(1, ...rows.map((r) => r[1]))
  const step = Math.ceil(peak / 4),
    max = step * 4
  const coord = rows.map(([time, n], i) => ({
    x: rows.length > 1 ? (100 * i) / (rows.length - 1) : 50,
    y: 100 - (n / max) * 100,
    n,
    time,
  }))
  const line = coord.map(({ x, y }, i) => (i ? 'L' : 'M') + x + ' ' + y).join(' ')
  const selected = coord.find((c) => c.time === active)
  const hint = live
    ? 'New events since connection'
    : demo && unit === 'evidence'
      ? 'Simulated events'
      : unit === 'evidence'
        ? 'Timestamped evidence'
        : 'Latest known time per detection'
  const dates =
    coord.length && new Date(coord[0].time).toDateString() !== new Date(coord.at(-1).time).toDateString()
  const labelEvery = Math.max(1, Math.ceil((coord.length - 1) / (dates ? 3 : 5)))
  return (
    <Panel
      title={live ? 'Live traffic' : 'Activity timeline'}
      icon={Activity}
      extra="timeline"
      index={1}
      action={
        live ? (
          <span className="tag">Per minute</span>
        ) : (
          <Select
            label="Timeline measure"
            value={unit}
            set={(v) => {
              choose(v)
              set(null)
            }}
            items={[
              ['evidence', demo ? 'Events' : 'Evidence'],
              ['findings', 'Detections'],
            ]}
          />
        )
      }
    >
      {!rows.length ? (
        <Empty>No timestamped records for this measure.</Empty>
      ) : (
        <>
          <div
            className="chartNote"
            title={
              live
                ? 'Change in report totals after the first snapshot'
                : 'Up to 30 represented minutes, equally spaced. Empty intervals are omitted.'
            }
          >
            <i />
            {hint} · {live ? 'by minute' : 'active minutes'}
          </div>
          <div className={dates ? 'plot dated' : 'plot'}>
            {[0, 1, 2, 3, 4].map((j) => (
              <div className="guide" key={j} style={{ top: j * 25 + '%' }}>
                <small>{fmt(max - j * step)}</small>
              </div>
            ))}
            <svg key={unit} role="img" aria-label={hint} viewBox="0 0 100 100" preserveAspectRatio="none">
              <defs>
                <clipPath id={id + '-draw'}>
                  <M.rect
                    x="0"
                    y="-3"
                    height="106"
                    initial={on ? { width: 0 } : false}
                    animate={{ width: 101 }}
                    transition={{ duration: on ? 0.55 : 0, ease }}
                  />
                </clipPath>
                <linearGradient id={id} x1="0%" x2="0%" y1="0%" y2="100%">
                  <stop stopColor="#ff2647" stopOpacity=".42" />
                  <stop offset="1" stopColor="#ff2647" stopOpacity=".015" />
                </linearGradient>
              </defs>
              {coord.length > 1 && (
                <>
                  <M.path
                    initial={on ? { opacity: 0 } : false}
                    animate={{ opacity: 1 }}
                    transition={{ duration: on ? 0.5 : 0 }}
                    d={line + ' L100 100 L0 100 Z'}
                    fill={'url(#' + id + ')'}
                  />
                  <path
                    clipPath={'url(#' + id + '-draw)'}
                    d={line}
                    fill="none"
                    stroke="#ff3851"
                    strokeWidth="2.5"
                    strokeLinejoin="round"
                    vectorEffect="non-scaling-stroke"
                  />
                </>
              )}
            </svg>
            {coord.map(({ time, n, x, y }, i) => {
              const tip = new Date(time).toLocaleString('en-GB', {
                month: 'short',
                day: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
              })
              const show =
                i === coord.length - 1 || i === 0 || (!(i % labelEvery) && coord.length - 1 - i >= labelEvery)
              return (
                <div key={time} className="point" style={{ left: x + '%' }}>
                  {show && (
                    <small>
                      {dates && (
                        <>
                          {tip.slice(0, 6)}
                          <br />
                        </>
                      )}
                      {stamp(time).slice(0, 5)}
                    </small>
                  )}
                  <button
                    aria-label={tip + ' · ' + fmt(n) + ' ' + hint}
                    className={active === time ? 'selected' : ''}
                    style={{ width: 'min(42px, ' + 100 / Math.max(coord.length - 1, 1) + 'cqw)' }}
                    onFocus={() => set(time)}
                    onMouseEnter={() => set(time)}
                    onMouseLeave={() => set(null)}
                    onBlur={() => set(null)}
                    onClick={() => set(time)}
                    onKeyDown={(e) => {
                      if (e.key === 'Escape') set(null)
                    }}
                  >
                    <i style={{ top: y + '%' }} />
                  </button>
                </div>
              )
            })}
            {selected && (
              <M.div
                key={selected.time}
                role="tooltip"
                className="hoverTip"
                initial={on ? { opacity: 0, y: 4 } : false}
                animate={{ opacity: 1, y: 0 }}
                style={{ left: 'clamp(0px,calc(' + selected.x + '% - 60px),100% - 120px)' }}
              >
                {new Date(selected.time).toLocaleDateString('en-GB', { month: 'short', day: 'numeric' })} ·{' '}
                {stamp(selected.time).slice(0, 5)}
                <b>{fmt(selected.n)}</b>
              </M.div>
            )}
          </div>
        </>
      )}
    </Panel>
  )
}
export function Feed({ d, go, inspect, rail = false }) {
  const alerts = d.alerts.slice(0, rail ? 4 : Math.min(5, Math.max(3, d.scores.length)))
  return (
    <Panel
      title={rail ? 'Alert stream' : 'Recent detections'}
      icon={ShieldAlert}
      action={<Link onClick={() => go(2, { level: '' })}>View all</Link>}
      index={3}
      extra={rail ? 'rail' : 'recent'}
    >
      {!alerts.length ? (
        <Empty>No detections yet.</Empty>
      ) : (
        <div className="feed">
          {alerts.map((a, i) => (
            <button
              key={eventId(a)}
              className="feedRow rowIn"
              style={{ '--i': i }}
              onClick={() => inspect(a.ip)}
            >
              <Pill level={a.severity} />
              <span className="feedName">
                <b>{a.attack_type}</b>
                <code>{a.ip}</code>
              </span>
              <span className="feedTime">
                <code>{a.time ? stamp(a.time) : 'Untimed'}</code>
                <small>
                  {fmt(a.count)} {a.count === 1 ? 'hit' : 'hits'}
                </small>
              </span>
              <ChevronRight />
            </button>
          ))}
        </div>
      )}
    </Panel>
  )
}
export function Overview(props) {
  const { d, go, inspect } = props
  return (
    <>
      <Metrics {...props} />
      <div className="overviewGrid">
        <Timeline d={d} />
        <Severity {...props} />
        <Feed {...props} />
        <Panel
          title="Top attacker IPs"
          icon={Crosshair}
          index={4}
          extra="topRisk"
          action={<Link onClick={() => go(3)}>Investigate</Link>}
        >
          {d.scores.length ? (
            <>
              <div className="axisTitle">
                <span>Source address</span>
                <span>Risk / 100</span>
              </div>
              {d.scores.slice(0, 5).map((row) => (
                <RiskRow key={row[0]} row={row} open={inspect} />
              ))}
            </>
          ) : (
            <Empty>No scored IP addresses.</Empty>
          )}
        </Panel>
      </div>
    </>
  )
}
export function TechniqueCharts({ d, filter }) {
  const cats = aggregate(
      d.alerts,
      (a) => a.attack_type,
      (a) => a.count,
    ),
    tech = aggregate(d.alerts, (a) => a.mitre)
  if (!cats.length) return null
  return (
    <div className="pair">
      <Panel title="Detection categories" icon={Layers} action={<small>Rule hits</small>}>
        <div className="ranks">
          {cats.map(([name, n]) => (
            <button key={name} onClick={() => filter(name)}>
              <span>{name}</span>
              <b>{fmt(n)}</b>
              <Meter n={n} max={cats[0][1]} label={name} />
            </button>
          ))}
        </div>
      </Panel>
      <Panel title="MITRE ATT&CK" icon={Boxes} action={<small>Detections</small>} index={1}>
        {tech.length ? (
          <div className="heat">
            {tech.map(([name, n]) => {
              const [key, ...words] = name.split(' ')
              return (
                <button
                  key={name}
                  onClick={() => filter(key)}
                  style={{ '--heat': 8 + (26 * n) / tech[0][1] + '%' }}
                >
                  <code>{key}</code>
                  <strong>{n}</strong>
                  <small>{words.join(' ') || 'Technique'}</small>
                </button>
              )
            })}
          </div>
        ) : (
          <Empty>No mapped techniques.</Empty>
        )}
      </Panel>
    </div>
  )
}
const httpNames = {
  200: 'OK',
  201: 'Created',
  204: 'No content',
  301: 'Moved',
  302: 'Found',
  304: 'Cached',
  400: 'Bad request',
  401: 'Unauthorized',
  403: 'Forbidden',
  404: 'Not found',
  429: 'Rate limited',
  500: 'Server error',
  502: 'Bad gateway',
  503: 'Unavailable',
}
export function LogCharts({ d, filter }) {
  const codes = Object.entries(d.report?.status_counts || {}),
    totalResponses = codes.reduce((sum, entry) => sum + entry[1], 0),
    max = Math.max(1, ...codes.map((r) => r[1])),
    on = useContext(Effects)
  const paths = aggregate(
    d.logs,
    (r) => r.path,
    (r) => r.weight || 1,
  ).slice(0, 5)
  if (!codes.length && !paths.length) return null
  return (
    <div className={codes.length && paths.length ? 'pair' : 'stack'}>
      {!!codes.length && (
        <Panel title="HTTP responses" icon={ChartNoAxesColumn} action={<small>Parsed HTTP statuses</small>}>
          <div className="httpBars">
            {codes.map(([code, n]) => (
              <div
                key={code}
                tabIndex={0}
                role="img"
                aria-label={code + ' ' + (httpNames[code] || '') + ', ' + n + ' responses'}
                style={{
                  '--tone': { 2: '#4ed5a8', 3: '#94a8ff', 4: '#ff934d', 5: '#ff3851' }[code[0]] || '#a0a1ac',
                }}
              >
                <b>{fmt(n)}</b>
                <span>
                  <M.i
                    initial={on ? { scaleY: 0 } : false}
                    animate={{ scaleY: n / max }}
                    transition={{ duration: on ? 0.5 : 0, ease }}
                  />
                </span>
                <code>{code}</code>
                <small>{httpNames[code] || 'HTTP'}</small>
                <em>{((100 * n) / (totalResponses || 1)).toFixed(1)}%</em>
              </div>
            ))}
          </div>
        </Panel>
      )}
      {!!paths.length && (
        <Panel title="Top paths" icon={Link2} action={<small>Evidence only</small>} index={1}>
          <div className="ranks">
            {paths.map(([path, n]) => (
              <button key={path} onClick={() => filter(path)}>
                <code>{path}</code>
                <b>{fmt(n)}</b>
                <Meter n={n} label={path} max={paths[0][1]} />
              </button>
            ))}
          </div>
        </Panel>
      )}
    </div>
  )
}
