import { useState, useEffect, useRef } from 'react'
import { motion as M, useInView } from 'motion/react'
import {
  Activity,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  FlaskConical,
  Pause,
  Play,
  Radio,
  RotateCcw,
  ScrollText,
} from 'lucide-react'
import { Panel, Button, Empty, Pill, Select } from './ui'
import { fmt, stamp } from './report'
import { Feed } from './Insights'
import NetworkScene from './NetworkScene'

function Ticker({ d, inspect }) {
  const [idx, set] = useState(0),
    [hover, hold] = useState(false)
  const logs = d.logs,
    root = useRef(null),
    visible = useInView(root)
  useEffect(() => {
    if (!hover) set(0)
  }, [d.mode, d.scenario?.id, d.updated])
  useEffect(() => {
    if (!visible || d.pause || !d.motion || logs.length < 2 || hover) return
    const id = setInterval(() => {
      if (!document.hidden) set((i) => (i + 1) % logs.length)
    }, 4400 / d.speed)
    return () => clearInterval(id)
  }, [d.speed, d.motion, d.pause, logs.length, hover, visible])
  const current = idx % Math.max(logs.length, 1),
    item = logs[current]
  return (
    <div ref={root}>
      <Panel
        title={d.scenario ? 'Simulated events' : 'Evidence ticker'}
        icon={ScrollText}
        action={
          item && (
            <div className="flow">
              <Button
                aria-label="Previous record"
                disabled={logs.length < 2}
                className="iconOnly"
                onClick={() => set((current + logs.length - 1) % logs.length)}
              >
                <ChevronLeft />
              </Button>
              <code>
                {current + 1} / {logs.length}
              </code>
              <Button
                aria-label="Next record"
                disabled={logs.length < 2}
                className="iconOnly"
                onClick={() => set((current + 1) % logs.length)}
              >
                <ChevronRight />
              </Button>
            </div>
          )
        }
      >
        {item ? (
          <div
            className="ticker"
            onMouseEnter={() => hold(true)}
            onMouseLeave={() => hold(false)}
            onFocus={() => hold(true)}
            onBlur={() => hold(false)}
          >
            <button className="sourceLink" onClick={() => inspect(item.ip)}>
              {item.ip} <ArrowRight />
            </button>
            <code>{item.time ? stamp(item.time) : 'Untimed'}</code>
            <M.pre
              key={item.text + current}
              initial={d.motion ? { opacity: 0.4, x: 10 } : false}
              animate={{ opacity: 1, x: 0 }}
            >
              {item.text}
            </M.pre>
          </div>
        ) : (
          <Empty>No evidence records yet.</Empty>
        )}
      </Panel>
    </div>
  )
}

function Controls({ d, scenarios, select, studio, go }) {
  const demo = !!d.scenario
  return (
    <div className="transport">
      <div className="flow">
        <Radio />
        <b>{demo ? 'Browser simulation' : d.mode === 'live' ? 'Live reports' : 'Evidence replay'}</b>
        {demo && <Button onClick={() => select('sample')}>End demo</Button>}
        {studio && (
          <Button onClick={() => go(1)}>
            Live Monitor <ArrowRight />
          </Button>
        )}
      </div>
      <div className="flow">
        {!studio && (
          <Select
            label="Play scenario"
            value={d.scenario?.id ?? ''}
            set={(id) => {
              if (id !== '') select('demo', null, scenarios[Number(id)])
            }}
            items={[['', 'Play scenario…'], ...scenarios.map((s) => [s.id, s.name])]}
          />
        )}
        <Select
          label="Playback speed"
          value={d.speed}
          set={(v) => d.setSpeed(Number(v))}
          items={[0.5, 1, 1.5, 2].map((n) => [n, n + '×'])}
        />
        <Button disabled={!d.report} onClick={d.toggle}>
          {d.pause ? <Play /> : <Pause />}
          {d.pause ? 'Resume' : 'Pause'}
        </Button>
      </div>
    </div>
  )
}
function Studio({ scenarios, d, select, go }) {
  return (
    <Panel title="Scenario studio" icon={FlaskConical} action={<span className="tag">Local simulation</span>}>
      <p className="note">
        Choose a synthetic playback. It replaces the active report in this tab without sending traffic or
        saving a run.
      </p>
      <div className="scenarioGrid">
        {scenarios.map(({ id, name, Icon, description, severity }, i) => {
          const active = d.scenario?.id === id
          return (
            <M.button
              className="scenario"
              data-level={severity || 'Low'}
              key={id}
              aria-pressed={active}
              whileTap={d.motion ? { scale: 0.98 } : undefined}
              onClick={() => select('demo', null, scenarios[i])}
            >
              <span className="spread">
                <Icon />
                {severity ? <Pill level={severity} /> : <small>Baseline</small>}
              </span>
              <b>{name}</b>
              <span>{description}</span>
              <strong>
                {active ? (
                  <>
                    <RotateCcw />
                    Restart
                  </>
                ) : (
                  <>
                    <Play />
                    Play
                  </>
                )}
              </strong>
            </M.button>
          )
        })}
      </div>
    </Panel>
  )
}
export default function Monitor(props) {
  const { d, page } = props,
    studio = page === 5
  return (
    <>
      {studio && <Studio {...props} />}
      {(!studio || d.scenario) && (
        <>
          <Controls {...props} studio={studio} />
          <div className="monitorGrid">
            <NetworkScene d={d} />
            {studio ? (
              <Panel title="Playback" icon={Activity}>
                <M.div
                  className="playback"
                  key={d.scenario.id}
                  initial={d.motion ? { opacity: 0, y: 10 } : false}
                  animate={{ opacity: 1, y: 0 }}
                >
                  <h3>{d.scenario.name}</h3>
                  <small>{d.pause ? 'Paused' : 'Running'} · simulated data</small>
                  <dl>
                    {[
                      ['Events', d.report?.total_events],
                      ['Retained batches', d.logs.length],
                      ['Rule matches', d.alerts.length],
                      ['HTTP status', d.scenario.status],
                    ].map(([title, n]) => (
                      <div key={title} className="spread">
                        <dt>{title}</dt>
                        <dd>{fmt(n)}</dd>
                      </div>
                    ))}
                  </dl>
                  <p>Up to 180 batches are kept in memory.</p>
                </M.div>
              </Panel>
            ) : (
              <Feed {...props} rail />
            )}
          </div>
          <Ticker key={d.mode} {...props} />
          {!studio && (
            <p className="note">
              Speed changes the visual playback and demo cadence only. Pausing live mode holds the latest
              report until you resume.
            </p>
          )}
        </>
      )}
    </>
  )
}
