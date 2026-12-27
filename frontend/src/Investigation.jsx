import { useContext, useMemo, useState } from 'react'
import { motion as M, AnimatePresence } from 'motion/react'
import {
  ArrowRight,
  ChevronRight,
  Fingerprint,
  ScrollText,
  ShieldAlert,
  FileSearch,
  Activity,
  Copy,
  Crosshair,
  Download,
  ListFilter,
} from 'lucide-react'
import { fmt, stamp, bucket, aggregate, eventId, levels, includes, ipOrder, severityRank } from './report'
import { Panel, Pill, Button, Rows, Empty, SearchBox, Select, Meter, Link, Count, Depth, Effects, Modal, ease } from './ui'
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
function BarRank({ rows, empty }) {
  const max = Math.max(1, ...rows.map((r) => r[1]))
  if (!rows.length) return <Empty>{empty}</Empty>
  return (
    <div className="ipBars">
      {rows.map(([name, n], i) => (
        <div className="ipBarRow rowIn" key={name} style={{ '--i': Math.min(6, i) }}>
          <span title={name}>{name}</span>
          <Meter n={n} max={max} label={name} index={i} />
          <strong>
            <Count n={n} index={i} />
          </strong>
        </div>
      ))}
    </div>
  )
}
function Timeline({ logs }) {
  const on = useContext(Effects)
  const bins = bucket(logs.map((l) => ({ time: l.time, weight: l.weight || 1 })))
  if (!bins.length)
    return <Empty>No timestamped evidence for this address in the current report.</Empty>
  const max = Math.max(1, ...bins.map((b) => b[1]))
  return (
    <div>
      <div className="ipTimeline" role="img" aria-label="Evidence volume over time">
        {bins.map(([t, n], i) => (
          <span className="ipTimeCol" key={t} title={`${new Date(t).toLocaleString()} · ${fmt(n)}`}>
            <M.i
              initial={on ? { scaleY: 0 } : false}
              animate={{ scaleY: Math.max(0.06, n / max) }}
              transition={{ duration: on ? 0.5 : 0, delay: on ? Math.min(12, i) * 0.035 : 0, ease }}
            />
          </span>
        ))}
      </div>
      <div className="ipTimeAxis">
        <time>{stamp(bins[0][0])}</time>
        <span>evidence / minute</span>
        <time>{stamp(bins[bins.length - 1][0])}</time>
      </div>
    </div>
  )
}
function EvidenceDrawer({ a, close }) {
  return (
    <Modal kind="drawer" title={a.attack_type} close={close}>
      <div className="stack ipDrawer">
        <div className="flow">
          <Pill level={a.severity} />
          <span className="tag">{a.mitre || 'Unmapped'}</span>
          <span className="tag">
            {fmt(a.count)} {a.count === 1 ? 'hit' : 'hits'}
          </span>
          {!!a.time && <small>{new Date(a.time).toLocaleString()}</small>}
        </div>
        <p>{a.recommendation}</p>
        {(a.evidence || []).map((line, i) => (
          <pre key={i}>{line}</pre>
        ))}
        {!a.evidence?.length && <Empty>No sample evidence lines returned for this rule.</Empty>}
      </div>
    </Modal>
  )
}
export function Dossier({ d, ip, go, full = false }) {
  const score = d.report?.threat_scores?.[ip]
  const alerts = d.alerts.filter((a) => a.ip === ip),
    logs = d.logs.filter((a) => a.ip === ip)
  const [q, query] = useState(''),
    [open, setOpen] = useState(null),
    [copied, setCopied] = useState(false)
  if (!ip) return <Empty>Select a scored address to inspect its evidence.</Empty>
  if (!full) {
    return (
      <div className="stack">
        <Panel extra="identity">
          <div className="spread">
            <h2>
              <Fingerprint />
              {ip}
            </h2>
            {score && <Pill level={score.level} />}
          </div>
          {score ? (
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
            <p>There is no current score for this address.</p>
          )}
          <div className="flow">
            <Button className="primary" onClick={() => go(3, { ip })}>
              Full investigation <ArrowRight />
            </Button>
            <Link onClick={() => go(4, { q: ip })}>Filter logs</Link>
          </div>
        </Panel>
        <Panel title="Source evidence" icon={ScrollText} index={2}>
          <Rows
            rows={logs}
            render={(row, i) => <LogLine key={row.time + '-' + i} row={row} index={i} />}
          />
        </Panel>
      </div>
    )
  }
  const hits = alerts.reduce((sum, a) => sum + (a.count || 0), 0)
  const times = [...logs.map((l) => l.time), ...alerts.map((a) => a.time)].filter(Boolean)
  const mitre = aggregate(alerts, (a) => a.mitre || 'Unmapped', (a) => a.count || 1)
  const top = [...alerts].sort((a, b) => severityRank(a) - severityRank(b) || b.count - a.count)[0]
  const blockLine = `${ip}  # CYBER TRACE ${score?.level || 'Unrated'} ${score?.score ?? '—'}/100 · ${hits} hits`
  async function copyBlock() {
    try {
      await navigator.clipboard.writeText(blockLine)
    } catch {
      const el = document.createElement('textarea')
      el.value = blockLine
      document.body.append(el)
      el.select()
      document.execCommand('copy')
      el.remove()
    }
    setCopied(true)
    setTimeout(() => setCopied(false), 1800)
  }
  function downloadBlock() {
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([blockLine + '\n'], { type: 'text/plain' }))
    a.download = `cybertrace-blocklist-${ip}.txt`
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 2000)
  }
  return (
    <div className="stack ipDossier">
      <Depth className="panel ipHero" index={0}>
        <div className="ipHeroMain" data-level={score?.level}>
          <div className="ipIdentity">
            <span className="ipKicker">
              <Fingerprint /> Source dossier
            </span>
            <h2>{ip}</h2>
            {score && <Pill level={score.level} />}
          </div>
          <div className="ipScore">
            <span>Threat score</span>
            <strong>
              {score ? <Count n={score.score} /> : '—'}
              <small> / 100</small>
            </strong>
            {score && <Meter n={score.score} label="Threat score" level={score.level} />}
          </div>
        </div>
        <dl className="ipMeta">
          <div>
            <dt>Total hits</dt>
            <dd>
              <Count n={hits} index={1} />
            </dd>
          </div>
          <div>
            <dt>Rules matched</dt>
            <dd>
              <Count n={alerts.length} index={2} />
            </dd>
          </div>
          <div>
            <dt>Evidence lines</dt>
            <dd>
              <Count n={logs.length} index={3} />
            </dd>
          </div>
          <div>
            <dt>First seen</dt>
            <dd>{times.length ? new Date(Math.min(...times)).toLocaleString() : '—'}</dd>
          </div>
          <div>
            <dt>Last seen</dt>
            <dd>{times.length ? new Date(Math.max(...times)).toLocaleString() : '—'}</dd>
          </div>
        </dl>
      </Depth>
      <div className="ipGrid">
        <Panel title="Attack timeline" icon={Activity} index={1} extra="ipCell">
          <Timeline logs={logs} />
        </Panel>
        <Panel title="MITRE ATT&CK techniques" icon={Crosshair} index={2} extra="ipCell">
          <BarRank rows={mitre} empty="No MITRE techniques mapped for this address." />
        </Panel>
        <Panel title="Evidence by rule" icon={ScrollText} index={3} extra="ipCell ipEvidence">
          <SearchBox value={q} set={query} label="Search this source" />
          <Rows
            key={ip + q}
            rows={alerts.filter((a) =>
              includes(q, a.attack_type, a.mitre, a.recommendation, ...(a.evidence || [])),
            )}
            empty={q ? 'No rules match your search.' : 'No rules matched.'}
            reset={q ? () => query('') : null}
            render={(a, i) => (
              <div className="ipEvidenceRow rowIn" key={eventId(a)} style={{ '--i': Math.min(6, i) }}>
                <Pill level={a.severity} />
                <div className="ipEvidenceMain">
                  <b title={a.attack_type}>{a.attack_type}</b>
                  <small title={a.evidence?.[0] || a.mitre || ''}>
                    {a.evidence?.[0] || a.mitre || 'No sample line'}
                  </small>
                </div>
                <span className="ipHits">
                  {fmt(a.count)} {a.count === 1 ? 'hit' : 'hits'}
                </span>
                <Button className="iconOnly" aria-label={'Open evidence for ' + a.attack_type} onClick={() => setOpen(a)}>
                  <ChevronRight />
                </Button>
              </div>
            )}
          />
        </Panel>
        <Panel title="Recommended action" icon={ShieldAlert} index={4} extra="ipCell">
          <p className="ipAdvice">
            {top?.recommendation ||
              'No rule matched this address. Keep monitoring before taking action.'}
          </p>
          <p className="note">
            Detection shows evidence, not proof of compromise. Review before blocking.
          </p>
          <div className="ipActions">
            <Button className="primary" onClick={copyBlock}>
              <Copy /> {copied ? 'Copied' : 'Copy blocklist entry'}
            </Button>
            <Button onClick={downloadBlock}>
              <Download /> Download blocklist
            </Button>
            <Button onClick={() => go(2, { q: ip })}>
              <ListFilter /> View detections
            </Button>
            <Button onClick={() => go(4, { q: ip })}>
              <ScrollText /> Filter logs
            </Button>
          </div>
        </Panel>
      </div>
      {open && <EvidenceDrawer a={open} close={() => setOpen(null)} />}
    </div>
  )
}
export function Investigation({ d, route, go }) {
  const [chosen, choose] = useState(route.ip || ''),
    [q, query] = useState(''),
    [level, filter] = useState(''),
    [sort, order] = useState('score')
  const on = useContext(Effects)
  const hitsByIp = useMemo(() => {
    const map = new Map()
    for (const a of d.alerts) map.set(a.ip, (map.get(a.ip) || 0) + (a.count || 0))
    return map
  }, [d.alerts])
  const rows = d.scores
    .filter(([ip, s]) => (!level || s.level === level) && includes(q, ip, ...(s.attack_types || [])))
    .sort(([a, x], [b, y]) =>
      sort === 'ip' ? ipOrder(a, b) : sort === 'asc' ? x.score - y.score : y.score - x.score,
    )
  const current = rows.find(([ip]) => ip === chosen)?.[0] || rows[0]?.[0]
  function pick(ip, focus = false) {
    choose(ip)
    if (matchMedia('(max-width:850px)').matches && !focus)
      requestAnimationFrame(() =>
        document.getElementById('dossier')?.scrollIntoView({ block: 'start' }),
      )
  }
  function keys(e) {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return
    e.preventDefault()
    const i = rows.findIndex(([ip]) => ip === current)
    const next = rows[Math.min(rows.length - 1, Math.max(0, i + (e.key === 'ArrowDown' ? 1 : -1)))]
    if (!next) return
    pick(next[0], true)
    requestAnimationFrame(() =>
      document.querySelector(`[data-ip="${CSS.escape(next[0])}"]`)?.focus({ preventScroll: false }),
    )
  }
  return (
    <div className="investigate ipPage">
      <Panel title="Scored addresses" icon={Fingerprint} extra="ipRail">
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
        {rows.length ? (
          <div className="ipCards" role="listbox" aria-label="Scored addresses" onKeyDown={keys}>
            {rows.map(([ip, s], index) => (
              <button
                key={ip}
                data-ip={ip}
                role="option"
                aria-selected={current === ip}
                data-level={s.level}
                className="ipCard rowIn"
                style={{ '--i': Math.min(6, index) }}
                onClick={() => pick(ip)}
              >
                {current === ip && (
                  <M.span
                    className="ipCardBed"
                    layoutId={on ? 'ipPick' : undefined}
                    transition={{ type: 'spring', stiffness: 430, damping: 34 }}
                  />
                )}
                <span className="ipCardTop">
                  <code>{ip}</code>
                  <Pill level={s.level} />
                </span>
                <span className="ipCardRisk">
                  <Meter n={s.score} level={s.level} label={'Risk for ' + ip} index={index} />
                  <strong>
                    <Count n={s.score} index={index} />
                  </strong>
                </span>
                <small>
                  {fmt(hitsByIp.get(ip) || 0)} hits · {(s.attack_types || []).length} rules
                </small>
              </button>
            ))}
          </div>
        ) : (
          <Empty reset={q || level ? () => { query(''); filter('') } : null}>
            {q || level ? 'No results match your filters.' : 'No addresses have threat scores.'}
          </Empty>
        )}
        <p className="note ipKeys">Use ↑ ↓ to move between addresses.</p>
      </Panel>
      <div id="dossier">
        <AnimatePresence mode="wait" initial={false}>
          {current && (
            <M.div
              key={current}
              initial={on ? { opacity: 0, y: 10 } : false}
              animate={{ opacity: 1, y: 0 }}
              exit={on ? { opacity: 0, y: -8 } : undefined}
              transition={{ duration: on ? 0.22 : 0, ease }}
            >
              <Dossier full d={d} ip={current} go={go} />
            </M.div>
          )}
        </AnimatePresence>
        {!current && <Empty>Select a scored address to inspect its evidence.</Empty>}
      </div>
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
