import { useState } from 'react'
import {
  ArrowRight,
  ChevronRight,
  Fingerprint,
  ScrollText,
  Radar,
  ShieldAlert,
  FileSearch,
} from 'lucide-react'
import { fmt, stamp, eventId, levels, includes, ipOrder, severityRank } from './report'
import { Panel, Pill, Button, Rows, Empty, SearchBox, Select, Meter, RiskRow, Link } from './ui'
import { TechniqueCharts, LogCharts } from './Insights'
const severityOptions = [['', 'All severities'], ...levels]
function filtersActive(query, level) {
  return !!(query || level)
}
function LimitedList({ rows, reset, active, empty, render }) {
  return (
    <Rows
      rows={rows}
      empty={active ? 'No results match your filters.' : empty}
      reset={active ? reset : null}
      render={render}
    />
  )
}
function Finding({ a, inspect, full = false, index }) {
  return (
    <details className="finding rowIn" style={{ '--i': Math.min(6, index) }}>
      <summary>
        <Pill level={a.severity} />
        <b>{a.attack_type}</b>
        {!full && <code>{a.ip}</code>}
        <span>
          {fmt(a.count)} {a.count === 1 ? 'hit' : 'hits'}
        </span>
        <ChevronRight />
      </summary>
      <div className="expanded">
        <div className="flow">
          <span className="tag">{a.mitre || 'Unmapped'}</span>
          {!!a.time && (
            <small>
              {a.observed ? 'Observed' : 'Last evidence'} · {new Date(a.time).toLocaleString()}
            </small>
          )}
        </div>
        <p>{a.recommendation}</p>
        {!full && (
          <>
            {a.evidence?.map((line, i) => (
              <pre key={i}>{line}</pre>
            ))}
            <Button onClick={() => inspect(a.ip)}>
              <Fingerprint />
              Inspect source
            </Button>
          </>
        )}
      </div>
    </details>
  )
}
export function Detections({ d, route, inspect, prefs }) {
  const [q, query] = useState(route.q || ''),
    [level, filter] = useState(route.level ?? (prefs.critical ? 'Critical' : '')),
    [sort, order] = useState('risk')
  const rows = d.alerts
    .filter(
      (a) =>
        (!level || a.severity === level) &&
        includes(q, a.attack_type, a.ip, a.mitre, a.recommendation, ...(a.evidence || [])),
    )
    .sort((a, b) =>
      sort === 'hits'
        ? b.count - a.count
        : sort === 'ip'
          ? ipOrder(a.ip, b.ip)
          : sort === 'time'
            ? b.time - a.time
            : severityRank(a) - severityRank(b) || b.count - a.count,
    )
  function apply(text = '') {
    query(text)
    filter('')
  }
  return (
    <div className="analysisGrid">
      <Panel
        title="Detection queue"
        icon={ShieldAlert}
        action={q || level ? <span className="tag">{fmt(rows.length)} matching</span> : null}
      >
        <div className="tools">
          <SearchBox value={q} set={query} label="Search IP, rule, technique or evidence" />
          <Select label="Severity" value={level} set={filter} items={severityOptions} />
          <Select
            label="Sort detections"
            value={sort}
            set={order}
            items={[
              ['risk', 'Severity first'],
              ['time', 'Newest first'],
              ['hits', 'Most hits'],
              ['ip', 'IP address'],
            ]}
          />
        </div>

        <LimitedList
          key={q + level}
          rows={rows}
          active={filtersActive(q, level)}
          reset={() => apply()}
          empty="No rules matched this report."
          render={(a, i) => <Finding key={eventId(a)} a={a} inspect={inspect} index={i} />}
        />
      </Panel>
      <TechniqueCharts
        d={d}
        filter={(text) => {
          apply(text)
          document.querySelector('.tools input')?.focus({ preventScroll: true })
          window.scrollTo(0, 0)
        }}
      />
    </div>
  )
}
function LogLine({ row, inspect, index }) {
  const parts = row.text.match(/"([A-Z]+) (\S+) HTTP\/[^"]+" (\d{3})/)
  return (
    <article className="logLine rowIn" style={{ '--i': Math.min(6, index) }}>
      <div className="flow">
        {row.time > 0 && (
          <time dateTime={new Date(row.time).toISOString()} title={new Date(row.time).toLocaleString()}>
            {stamp(row.time)}
          </time>
        )}
        {inspect && (
          <button className="sourceLink" onClick={() => inspect(row.ip)}>
            <Fingerprint />
            {row.ip}
          </button>
        )}
        {parts && (
          <span className="tag">
            {parts[1]} · {parts[3]}
          </span>
        )}
        {(row.types || [row.type]).map((type) => (
          <small key={type}>{type}</small>
        ))}
      </div>
      {parts ? (
        <details className="rawLog">
          <summary>
            <code>{parts[2]}</code>
            <ChevronRight />
          </summary>
          <pre>{row.text}</pre>
        </details>
      ) : (
        <pre>{row.text}</pre>
      )}
    </article>
  )
}
export function Dossier({ d, ip, go, full = false }) {
  const score = d.report?.threat_scores?.[ip]
  const alerts = d.alerts.filter((a) => a.ip === ip),
    logs = d.logs.filter((a) => a.ip === ip)
  const [q, query] = useState('')
  if (!ip) return <Empty>Select a scored address to inspect its evidence.</Empty>
  return (
    <div className="stack">
      <Panel extra="identity">
        <div className="spread">
          <h2>
            <Fingerprint />
            {ip}
          </h2>
          {score &&
            (full ? (
              <span className="dossierScore" data-level={score.level}>
                Risk <b>{fmt(score.score)}</b> / 100
              </span>
            ) : (
              <Pill level={score.level} />
            ))}
        </div>
        {!full && score ? (
          <>
            <div className="spread">
              <span>Threat score</span>
              <strong>
                {score.score}
                <small> / 100</small>
              </strong>
            </div>
            <Meter n={score.score} label="Threat score" level={score.level} />
          </>
        ) : (
          !score && <p>There is no current score for this address.</p>
        )}
        <div className="flow">
          {!full && (
            <Button className="primary" onClick={() => go(3, { ip })}>
              Full investigation <ArrowRight />
            </Button>
          )}
          <Link onClick={() => go(4, { q: ip })}>Filter logs</Link>
        </div>
      </Panel>
      {full && (
        <Panel title="Matched rules" icon={Radar} index={1}>
          <Rows
            rows={alerts}
            render={(a, i) => <Finding full key={eventId(a)} a={a} index={i} />}
            empty="No rules matched."
          />
        </Panel>
      )}
      <Panel title="Source evidence" icon={ScrollText} index={2}>
        {full && <SearchBox value={q} set={query} label="Search this source" />}
        <Rows
          key={ip + q}
          rows={logs.filter((l) => includes(q, l.text, ...(l.types || [l.type])))}
          render={(row, i) => <LogLine key={row.time + '-' + i} row={row} index={i} />}
        />
      </Panel>
    </div>
  )
}
export function Investigation({ d, route, go }) {
  const [chosen, choose] = useState(route.ip || ''),
    [q, query] = useState(''),
    [level, filter] = useState(''),
    [sort, order] = useState('score')
  const rows = d.scores
    .filter(([ip, s]) => (!level || s.level === level) && includes(q, ip, ...(s.attack_types || [])))
    .sort(([a, x], [b, y]) =>
      sort === 'ip' ? ipOrder(a, b) : sort === 'asc' ? x.score - y.score : y.score - x.score,
    )
  const current = rows.find(([ip]) => ip === chosen)?.[0] || rows[0]?.[0]
  return (
    <div className="investigate">
      <Panel title="Scored addresses" icon={Fingerprint}>
        <div className="tools">
          <SearchBox value={q} set={query} label="Search IP or rule" />
          <Select label="Risk level" value={level} set={filter} items={severityOptions} />
          <Select
            label="Order addresses"
            value={sort}
            set={order}
            items={[
              ['score', 'Highest risk'],
              ['asc', 'Lowest risk'],
              ['ip', 'IP address'],
            ]}
          />
        </div>
        <LimitedList
          key={q + level}
          rows={rows}
          active={q || level}
          reset={() => {
            query('')
            filter('')
          }}
          empty="No addresses have threat scores."
          render={(row, index) => (
            <RiskRow
              index={index}
              key={row[0]}
              row={row}
              selected={current === row[0]}
              open={(ip) => {
                choose(ip)
                if (matchMedia('(max-width:850px)').matches)
                  requestAnimationFrame(() =>
                    document.getElementById('dossier')?.scrollIntoView({ block: 'start' }),
                  )
              }}
            />
          )}
        />
      </Panel>
      <div id="dossier">{current && <Dossier full key={current} d={d} ip={current} go={go} />}</div>
    </div>
  )
}
export function Explorer({ d, route, inspect }) {
  const [q, query] = useState(route.q || ''),
    [rule, filter] = useState(''),
    [sort, order] = useState('desc')
  const types = (r) => r.types || [r.type]
  const choices = [...new Set(d.logs.flatMap(types))]
  const exact = d.scores.some(([ip]) => ip === q.trim())
  const path = d.logs.some((row) => row.path && row.path === q.trim())
  const rows = d.logs
    .filter(
      (row) =>
        (!rule || types(row).includes(rule)) &&
        (exact
          ? row.ip === q.trim()
          : path
            ? row.path === q.trim()
            : includes(q, row.text, row.ip, ...types(row))),
    )
    .sort((a, b) =>
      sort === 'ip' ? ipOrder(a.ip, b.ip) : sort === 'desc' ? b.time - a.time : a.time - b.time,
    )
  function apply(text = '') {
    filter('')
    query(text)
    document.querySelector('.tools input')?.focus({ preventScroll: true })
    document.querySelector('.tools')?.scrollIntoView({ block: 'center' })
  }
  return (
    <div className="analysisGrid">
      <Panel
        title={d.scenario ? 'Simulated events' : 'Evidence records'}
        icon={FileSearch}
        index={2}
        action={<span className="tag">{fmt(rows.length)} matching</span>}
      >
        <p className="note">
          {d.scenario
            ? 'Browser playback · latest 180 batches.'
            : 'The analyzer returns selected evidence and paths. Identical lines for one IP are grouped.'}
        </p>
        <div className="tools">
          <SearchBox value={q} set={query} label="Search lines, paths or IPs" />
          <Select label="Detection type" items={[['', 'All rules'], ...choices]} value={rule} set={filter} />
          <Select
            label="Sort evidence"
            items={[
              ['desc', 'Newest first'],
              ['asc', 'Oldest first'],
              ['ip', 'IP address'],
            ]}
            value={sort}
            set={order}
          />
        </div>

        <LimitedList
          key={q + rule}
          rows={rows}
          reset={() => apply()}
          active={q || rule}
          empty="This report contains no matching evidence."
          render={(row, i) => (
            <LogLine key={row.ip + '-' + row.time + '-' + i} row={row} index={i} inspect={inspect} />
          )}
        />
      </Panel>
      <LogCharts d={d} filter={apply} />
    </div>
  )
}
