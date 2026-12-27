import { useState, useMemo, useContext, useId } from 'react'
import { motion as M } from 'motion/react'
import {
  Activity,
  Boxes,
  ChartNoAxesColumn,
  ChevronRight,
  FileWarning,
  Crosshair,
  FileStack,
  Globe,
  Layers,
  Link2,
  ShieldAlert,
} from 'lucide-react'
import { aggregate, bucket, eventId, fmt, levels, stamp } from './report'
import { Effects, Depth, Segments, Count, Empty, Link, Meter, Panel, Pill, RiskRow, Select, ease } from './ui'

function Metrics({ d }) {
  const items = [
    ['Log events', FileStack, d.report.total_events],
    ['Unique IPs', Globe, d.report.unique_ips],
    ['Detections', ShieldAlert, d.alerts.length],
    ['Skipped lines', FileWarning, d.report.skipped_lines],
  ]
  return (
    <div className="metrics">
      {items.map(([name, Icon, n], i) => (
        <Depth key={name} className="stat" index={i}>
          <span className="chipIcon">
            <Icon />
          </span>
          <div>
            <span className="statLabel">{name}</span>
            <strong>
              <Count n={n} />
            </strong>
          </div>
        </Depth>
      ))}
    </div>
  )
}

// Share one zero baseline and the same scale across wrapped rows of status codes.
function Columns({ items, unit, choose }) {
  const on = useContext(Effects)
  const total = items.reduce((a, b) => a + b.n, 0)
  const max = Math.max(1, ...items.map((x) => x.n))
  const steps = Math.min(3, max),
    tick = Math.ceil(max / steps)
  const [focus, highlight] = useState(null)
  const Component = choose ? 'button' : 'div'
  return (
    <div
      className={'columns ' + (choose ? 'levels' : 'httpBars')}
      style={{ '--digits': fmt(tick * steps).length }}
      role="group"
      aria-label={unit}
    >
      {Array.from({ length: Math.ceil(items.length / 4) }, (_, j) => {
        const group = items.slice(j * 4, j * 4 + 4)
        return (
          <div className="columnSet" key={j}>
            <div className="barGrid" aria-hidden="true">
              {Array.from({ length: steps + 1 }, (_, k) => (
                <span key={k} style={{ bottom: (k / steps) * 100 + '%' }}>
                  <small>{fmt(k * tick)}</small>
                </span>
              ))}
            </div>
            {group.map(({ label, n, tone, description }, i) => {
              const part = n / (steps * tick),
                active = focus === label
              const percent = (100 * n) / (total || 1)
              const share =
                percent > 0 && percent < 0.1 ? '<0.1%' : percent.toFixed(1).replace(/\.0$/, '') + '%'
              return (
                <Component
                  key={label}
                  className="column"
                  style={{ '--tone': tone, '--height': part * 100 + '%' }}
                  role={choose ? undefined : 'img'}
                  tabIndex={0}
                  aria-label={label + ' ' + (description || '') + ' · ' + fmt(n) + ' ' + unit + ' · ' + share}
                  onFocus={() => highlight(label)}
                  onBlur={() => highlight(null)}
                  onMouseEnter={() => highlight(label)}
                  onMouseLeave={() => highlight(null)}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') highlight(null)
                  }}
                  onClick={choose ? () => choose(label) : () => highlight(label)}
                >
                  <span className="barWell">
                    <M.i
                      initial={false}
                      animate={on ? undefined : { scaleY: part }}
                      whileInView={on ? { scaleY: part } : undefined}
                      viewport={{ once: true }}
                      style={{ scaleY: on ? 0 : part }}
                      transition={{ duration: on ? 0.48 : 0, delay: on ? i * 0.055 : 0, ease }}
                    />
                    <b>
                      <Count n={n} index={i} />
                    </b>
                  </span>
                  <span className="barKey">{label}</span>
                  {description && <small>{description}</small>}
                  {active && (
                    <M.span
                      className="barTip"
                      role="tooltip"
                      initial={on ? { opacity: 0, y: 4 } : false}
                      animate={{ opacity: 1, y: 0 }}
                    >
                      {share}
                    </M.span>
                  )}
                </Component>
              )
            })}
          </div>
        )
      })}
    </div>
  )
}
function Severity({ d, go }) {
  const items = levels.map((label, i) => ({
    label,
    tone: ['#ff3852', '#ff8146', '#f9c34c', '#49d7ab'][i],
    n: d.alerts.filter((a) => a.severity === label).length,
  }))
  return (
    <Panel
      title="Alert severity"
      icon={ChartNoAxesColumn}
      index={2}
      extra="severity"
      action={<small>Detections</small>}
    >
      {d.alerts.length ? (
        <Columns unit="detections" items={items} choose={(level) => go(2, { level })} />
      ) : (
        <Empty>No detections in this report.</Empty>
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
        live ? null : (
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
export function Feed({ d, go, inspect }) {
  const alerts = d.alerts.slice(0, 5)
  return (
    <Panel
      title="Alert stream"
      icon={ShieldAlert}
      action={<Link onClick={() => go(2, { level: '' })}>View all</Link>}
      index={3}
      extra="rail"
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
                <span>Risk level</span>
                <span>Matched rules</span>
                <span>Risk / 100</span>
              </div>
              {d.scores.slice(0, 5).map((row, i) => (
                <RiskRow key={row[0]} row={row} index={i} open={inspect} />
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
    tech = aggregate(d.alerts, (a) => a.mitre, (a) => a.count)
  const [view, set] = useState(0)
  if (!cats.length) return null

  return (
    <Panel
      extra="analysisRail"
      title="Report breakdown"
      icon={view ? Boxes : Layers}
      action={<small>Rule hits</small>}
    >
      <Segments label="Breakdown" items={['Categories', 'MITRE ATT&CK']} value={view} set={set} />
      <div className="breakdown rowIn" key={view}>
        {view === 0 ? (
          <Ranks items={cats} filter={filter} />
        ) : (
          <>
            {tech.length ? (
              <div className="ranks mitreRanks">
                {tech.map(([name, n], i) => {
                  const [key, ...words] = name.split(' ')
                  return (
                    <button
                      key={name}
                      onClick={() => filter(key)}
                      aria-label={`Filter detections by ${name}, ${n} rule hits`}
                    >
                      <span className="mitreName">
                        <code>{key}</code>
                        <span>{words.join(' ') || 'Technique'}</span>
                      </span>
                      <b>
                        <Count n={n} index={i} />
                      </b>
                      <Meter n={n} max={tech[0][1]} label={name} index={i} />
                    </button>
                  )
                })}
              </div>
            ) : (
              <Empty>No mapped techniques.</Empty>
            )}
          </>
        )}
      </div>
    </Panel>
  )
}
function Ranks({ items, filter }) {
  return (
    <div className="ranks">
      {items.map(([name, n], i) => (
        <button key={name} onClick={() => filter(name)}>
          <span>{name}</span>
          <b>
            <Count n={n} index={i} />
          </b>
          <Meter n={n} max={items[0][1]} label={name} index={i} />
        </button>
      ))}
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
  const [view, set] = useState(0)
  const codes = Object.entries(d.report?.status_counts || {}).map(([label, n]) => ({
    label,
    n,
    tone: { 2: '#4ed5a8', 3: '#94a8ff', 4: '#ff934d', 5: '#ff3851' }[label[0]] || '#a0a1ac',
    description: httpNames[label] || 'HTTP',
  }))
  const paths = aggregate(
    d.logs,
    (r) => r.path,
    (r) => r.weight || 1,
  ).slice(0, 5)
  if (!codes.length && !paths.length) return null
  const showPaths = !!paths.length && (view === 1 || !codes.length)
  return (
    <Panel
      extra="analysisRail"
      title="HTTP analysis"
      icon={showPaths ? Link2 : ChartNoAxesColumn}
      action={<small>{showPaths ? 'Evidence only' : 'All statuses'}</small>}
    >
      {!!codes.length && !!paths.length && (
        <Segments items={['Status', 'Paths']} value={view} set={set} label="Log breakdown" />
      )}
      <div className="breakdown rowIn" key={String(showPaths)}>
        {showPaths ? <Ranks items={paths} filter={filter} /> : <Columns items={codes} unit="responses" />}
      </div>
    </Panel>
  )
}
