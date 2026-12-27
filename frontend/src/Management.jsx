import { useEffect, useState } from 'react'
import { motion as M } from 'motion/react'
import {
  Database,
  Download,
  Eye,
  FileText,
  Filter,
  History,
  Radio,
  RefreshCw,
  RotateCcw,
  Table2,
} from 'lucide-react'
import { download, fmt, includes } from './report'
import { Panel, Button, Rows, Empty, SearchBox, Select, Loading } from './ui'

export function Reports({ d, prefs }) {
  const [q, set] = useState(''),
    [sort, order] = useState('new'),
    [receipt, notify] = useState('')
  const r = d.report
  useEffect(() => {
    d.history()
  }, [prefs.limit, r?.run_id])
  function save(csv) {
    download(r, csv)
    notify((csv ? 'Detections CSV' : 'Report JSON') + ' download requested.')
  }
  const runs = d.runs
    .filter((a) => includes(q, a.source, '#' + a.id))
    .sort((a, b) =>
      sort === 'new' ? b.id - a.id : sort === 'old' ? a.id - b.id : b.detections - a.detections,
    )
  return (
    <>
      <Panel
        title="Current analysis"
        icon={FileText}
        action={
          <span className="tag">
            {r?.run_id ? 'Run #' + r.run_id : d.scenario ? 'Simulation' : 'Snapshot'}
          </span>
        }
      >
        {d.busy ? (
          <Loading />
        ) : !r ? (
          <Empty>Choose an analysis source to export a report.</Empty>
        ) : (
          <>
            <dl className="summary">
              {[
                ['Events', r.total_events],
                ['Unique IPs', r.unique_ips],
                ['Detections', d.alerts.length],
                ['Skipped lines', r.skipped_lines],
              ].map(([label, n]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{fmt(n)}</dd>
                </div>
              ))}
            </dl>
            <div className="exports">
              {['Report JSON', 'Detections CSV'].map((title, i) => {
                const Icon = i ? Table2 : FileText
                return (
                  <button key={title} onClick={() => save(!!i)}>
                    <Icon />
                    <span>
                      <b>{title}</b>
                      <small>
                        {i
                          ? 'Rule, severity, IP, hit count, technique and action'
                          : 'Full snapshot with evidence and scores'}
                      </small>
                    </span>
                    <Download />
                  </button>
                )
              })}
            </div>
            {receipt && (
              <div className="note" role="status">
                {receipt}
              </div>
            )}
          </>
        )}
      </Panel>
      <Panel
        title="Analysis history"
        icon={History}
        action={
          <Button onClick={d.history} disabled={d.loadingRuns}>
            <RefreshCw />
            Refresh
          </Button>
        }
        index={1}
      >
        <p className="note">SQLite run summaries. Browser simulations and WebSocket updates are excluded.</p>
        <div className="tools">
          <SearchBox label="Filter by run or source" value={q} set={set} />
          <Select
            label="Order history"
            value={sort}
            set={order}
            items={[
              ['new', 'Newest first'],
              ['old', 'Oldest first'],
              ['alerts', 'Most detections'],
            ]}
          />
        </div>
        {d.historyError ? (
          <Empty>History could not be loaded. Refresh to retry.</Empty>
        ) : d.loadingRuns ? (
          <Loading />
        ) : (
          <Rows
            rows={runs}
            key={q}
            empty={q ? 'No matching runs.' : 'No saved analyses.'}
            render={(row, i) => (
              <div className="historyLine rowIn" key={row.id} style={{ '--i': Math.min(i, 6) }}>
                <code>#{row.id}</code>
                <span>
                  <b>{row.source}</b>
                  <small>{new Date(row.created_at).toLocaleString()}</small>
                </span>
                <span>{fmt(row.total_events)} events</span>
                <span>{fmt(row.detections)} detections</span>
              </div>
            )}
          />
        )}
      </Panel>
    </>
  )
}
export function Preferences({ d, prefs, setPrefs, reduced, defaults }) {
  const [result, show] = useState('')
  function change(key, value) {
    show('')
    setPrefs((p) => ({ ...p, [key]: value }))
  }
  function toggle(key, label, hint, disabled = false) {
    const active = prefs[key] && !disabled
    return (
      <button
        className="setting"
        key={key}
        role="switch"
        aria-label={label}
        disabled={disabled}
        aria-checked={active}
        onClick={() => change(key, !active)}
      >
        <span>
          <b>{label}</b>
          <small>{hint}</small>
        </span>
        <span className="track">
          <M.i animate={{ x: active ? 17 : 0 }} transition={{ duration: d.motion ? 0.2 : 0 }} />
        </span>
      </button>
    )
  }
  return (
    <>
      <div className="spread">
        <p>Preferences apply to this browser.</p>
        <Button
          onClick={() => {
            setPrefs(defaults)
            show('Defaults restored')
          }}
        >
          <RotateCcw />
          Reset defaults
        </Button>
      </div>
      <div className="pair settings">
        <Panel title="Appearance" icon={Eye}>
          {toggle(
            'motion',
            'Animated workspace',
            reduced
              ? 'Your device requests reduced motion.'
              : 'Page transitions, chart animation and packet flow.',
            reduced,
          )}
          {toggle('compact', 'Compact layout', 'Reduce spacing between panels and rows.')}
        </Panel>
        <Panel title="Monitoring" icon={Radio} index={1}>
          {toggle('poll', 'Refresh health', 'Check the API every 10 seconds in live mode.')}
          <p>Live log · {d.health ? (d.health.live_log_exists ? 'Available' : 'Absent') : 'Unknown'}</p>
          <div className="flow">
            <code>/ws/live</code>
            <Button
              onClick={async () => {
                show('Checking…')
                show((await d.check()) ? 'API reachable' : 'API unavailable')
              }}
            >
              <RefreshCw />
              Check health
            </Button>
          </div>
        </Panel>
        <Panel title="Detections" icon={Filter} index={2}>
          {toggle('critical', 'Critical first view', 'Start the detection queue with the Critical filter.')}
          <p>Filters affect the queue only. Detection rules and scoring run on the server.</p>
        </Panel>
        <Panel title="Data and storage" icon={Database} index={3}>
          <div className="spread">
            <b>History limit</b>
            <Select
              label="History limit"
              value={prefs.limit}
              set={(v) => change('limit', Number(v))}
              items={[10, 20, 40, 100].map((n) => [n, n + ' runs'])}
            />
          </div>
          <p>SQLite · Local analysis history</p>
          <p>
            Supabase ·{' '}
            {d.health
              ? d.health.supabase_configured
                ? 'URL configured, sync unverified'
                : 'Optional, unconfigured'
              : 'Unknown'}
          </p>
        </Panel>
      </div>
      {result && (
        <p className="note" role="status">
          {result}
        </p>
      )}
    </>
  )
}
